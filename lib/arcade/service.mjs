import { createHash } from 'node:crypto';
import { decryptJson, encryptJson, hashToken, newId, randomToken } from '../pdf-signer/crypto.mjs';
import { normalizeEmail } from '../pdf-signer/pricing.mjs';
import { donorDiscountStatus } from '../donor-discount.mjs';
import { itemById, publicCatalog } from './catalog.mjs';
import { arcadeFlags } from './flags.mjs';
import {
  MAX_AWARDS_PER_GAME_PER_HOUR,
  MAX_AWARDS_PER_HOUR,
  containsProfanity,
  filterProfanity,
  pointsFor,
  validateAward,
} from './rules.mjs';

function playerKey(email) {
  return `arcade-${createHash('sha256').update(email).digest('hex').slice(0, 32)}`;
}

function sessionKey(token) {
  return `asess-${hashToken(token).slice(0, 32)}`;
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function createArcadeService({
  records,
  encryptionKey,
  billing,
  env = process.env,
  now = () => new Date(),
  stripe = null,
}) {
  const flags = () => arcadeFlags(env);

  async function read(key, fallback) {
    const raw = await records.get(key);
    if (!raw) return fallback;
    return decryptJson(raw, encryptionKey);
  }

  async function write(key, value) {
    await records.put(key, encryptJson(value, encryptionKey));
  }

  async function loadPlayer(email) {
    const normalized = normalizeEmail(email);
    const existing = await read(playerKey(normalized), null);
    if (existing) {
      existing.unlocks ||= [];
      existing.awards ||= [];
      existing.blocked ||= [];
      return existing;
    }
    return {
      email: normalized,
      points: 0,
      unlocks: [],
      awards: [],
      blocked: [],
      createdAt: now().toISOString(),
    };
  }

  async function savePlayer(player) {
    await write(playerKey(player.email), player);
  }

  async function requireSession(token) {
    if (!token) throw httpError(401, 'Sign in on the arcade store first.');
    const session = await read(sessionKey(token), null);
    if (!session || Date.parse(session.expiresAt) <= now().getTime()) {
      throw httpError(401, 'That arcade session expired. Sign in again.');
    }
    return session;
  }

  function recentAwards(player, since) {
    return (player.awards || []).filter((award) => Date.parse(award.at) >= since);
  }

  async function socialState() {
    return read('arcade-social', { chat: [], posts: [], clans: [], reports: [], lobbies: [] });
  }

  return {
    flags,

    catalog() {
      return {
        items: publicCatalog(flags()),
        flags: flags(),
        rules: {
          pointsFromPlayOnly: true,
          cashBuysPoints: false,
          ads: false,
        },
      };
    },

    async startSession(email) {
      const player = await loadPlayer(email);
      await savePlayer(player);
      const token = randomToken();
      const expiresAt = new Date(now().getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await write(sessionKey(token), { email: player.email, expiresAt });
      return { token, email: player.email, expiresAt };
    },

    async me(token) {
      const session = await requireSession(token);
      const player = await loadPlayer(session.email);
      const entitlement = billing ? await billing.entitlement(session.email) : null;
      return {
        email: player.email,
        points: player.points,
        unlocks: player.unlocks,
        blocked: player.blocked,
        credit: entitlement?.credit || null,
        storeCreditCents: entitlement?.storeCreditCents || 0,
        flags: flags(),
      };
    },

    async awardPoints(token, body) {
      const session = await requireSession(token);
      const game = String(body?.game || '');
      const score = Number(body?.score);
      const durationMs = Number(body?.durationMs);
      const eventId = String(body?.eventId || '').slice(0, 80);
      const problem = validateAward({ game, score, durationMs });
      if (problem) throw httpError(400, problem);
      if (!eventId) throw httpError(400, 'Send an event id.');
      const player = await loadPlayer(session.email);
      if (player.awards.some((award) => award.eventId === eventId)) {
        throw httpError(409, 'That run was already counted.');
      }
      const hourAgo = now().getTime() - 60 * 60 * 1000;
      const recent = recentAwards(player, hourAgo);
      if (recent.length >= MAX_AWARDS_PER_HOUR) throw httpError(429, 'Too many point awards this hour.');
      if (recent.filter((award) => award.game === game).length >= MAX_AWARDS_PER_GAME_PER_HOUR) {
        throw httpError(429, 'Too many awards for this game this hour.');
      }
      const earned = pointsFor(game, score);
      player.points += earned;
      player.awards.push({ eventId, game, score, durationMs, earned, at: now().toISOString() });
      player.awards = player.awards.slice(-200);
      await savePlayer(player);
      return { earned, points: player.points, game };
    },

    async unlockWithPoints(token, itemId) {
      const session = await requireSession(token);
      const item = itemById(itemId);
      if (!item) throw httpError(404, 'Unknown store item.');
      if (item.flag && !flags()[item.flag]) throw httpError(409, 'That feature is flagged off.');
      const player = await loadPlayer(session.email);
      if (player.unlocks.includes(item.id)) return { unlocks: player.unlocks, points: player.points };
      if (player.points < item.pointsCost) throw httpError(402, 'Not enough points.');
      player.points -= item.pointsCost;
      player.unlocks.push(item.id);
      await savePlayer(player);
      return { unlocks: player.unlocks, points: player.points, paidWith: 'points' };
    },

    // Same shared donor discount view that PDF Signer billing returns for this donor.
    async donorDiscount(token, priceCents = 0) {
      const session = await requireSession(token);
      if (billing?.donorDiscount) return billing.donorDiscount(session.email, priceCents);
      return donorDiscountStatus(null, { now: now(), priceCents });
    },

    async unlockWithCredit(token, itemId) {
      const session = await requireSession(token);
      const item = itemById(itemId);
      if (!item) throw httpError(404, 'Unknown store item.');
      if (!item.cashAllowed || item.competitive) {
        throw httpError(403, 'Donor credit and cash apply only to non-competitive unlocks.');
      }
      if (item.flag && !flags()[item.flag]) throw httpError(409, 'That feature is flagged off.');
      if (!billing) throw httpError(503, 'Donor credit is not configured.');
      const player = await loadPlayer(session.email);
      if (player.unlocks.includes(item.id)) return { unlocks: player.unlocks };
      const quote = await billing.quoteNonCompetitiveCash(session.email, item.cashCents);
      if (quote.chargeCents > 0) throw httpError(402, 'Store credit does not cover this unlock. Use checkout for the rest.');
      await billing.consumeNonCompetitiveCash(session.email, quote);
      player.unlocks.push(item.id);
      await savePlayer(player);
      return { unlocks: player.unlocks, paidWith: 'credit', quote };
    },

    async startCashCheckout(token, { itemId, successUrl, cancelUrl }) {
      const session = await requireSession(token);
      const item = itemById(itemId);
      if (!item) throw httpError(404, 'Unknown store item.');
      if (!item.cashAllowed || item.competitive || item.cashCents <= 0) {
        throw httpError(403, 'Cash and donor discounts apply only to non-competitive unlocks.');
      }
      if (item.flag && !flags()[item.flag]) throw httpError(409, 'That feature is flagged off.');
      if (!billing) throw httpError(503, 'Billing is not configured.');
      const player = await loadPlayer(session.email);
      if (player.unlocks.includes(item.id)) throw httpError(409, 'Already unlocked.');
      const quote = await billing.quoteNonCompetitiveCash(session.email, item.cashCents);
      if (quote.chargeCents <= 0) {
        await billing.consumeNonCompetitiveCash(session.email, quote);
        player.unlocks.push(item.id);
        await savePlayer(player);
        return { unlocked: true, quote };
      }
      if (!stripe?.configured) throw httpError(503, 'Stripe Checkout is not configured.');
      const params = {
        mode: 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: session.email,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]': item.name,
        'line_items[0][price_data][unit_amount]': quote.chargeCents,
        'line_items[0][quantity]': 1,
        'metadata[email]': session.email,
        'metadata[kind]': 'arcade-unlock',
        'metadata[itemId]': item.id,
        'metadata[discountCents]': quote.discountCents,
        'metadata[storeCreditCents]': quote.storeCreditCents,
      };
      const checkout = await stripe.createCheckoutSession(params);
      return { url: checkout.url, id: checkout.id, quote };
    },

    async handleCashEvent(event) {
      if (event.type !== 'checkout.session.completed') return { ignored: true };
      const session = event.data.object;
      if (session.metadata?.kind !== 'arcade-unlock') return { ignored: true };
      const email = normalizeEmail(session.metadata.email);
      const item = itemById(session.metadata.itemId);
      if (!item || !item.cashAllowed || item.competitive) return { ignored: true };
      if (billing) {
        await billing.consumeNonCompetitiveCash(email, {
          discountCents: Number(session.metadata.discountCents || 0),
          storeCreditCents: Number(session.metadata.storeCreditCents || 0),
        });
      }
      const player = await loadPlayer(email);
      if (!player.unlocks.includes(item.id)) player.unlocks.push(item.id);
      await savePlayer(player);
      return { email, itemId: item.id };
    },

    async requireUnlock(token, itemId) {
      const session = await requireSession(token);
      const player = await loadPlayer(session.email);
      if (!player.unlocks.includes(itemId)) throw httpError(403, 'Unlock this first.');
      return { session, player };
    },

    async postChat(token, text) {
      if (!flags().chat) throw httpError(404, 'Arcade chat is flagged off.');
      const { session, player } = await this.requireUnlock(token, 'feature-chat');
      const clean = filterProfanity(String(text || '').trim()).slice(0, 280);
      if (!clean) throw httpError(400, 'Write a short message.');
      const social = await socialState();
      const message = {
        id: newId(),
        email: session.email,
        text: clean,
        filtered: containsProfanity(text),
        at: now().toISOString(),
      };
      social.chat.push(message);
      social.chat = social.chat.slice(-100);
      await write('arcade-social', social);
      return { message, blocked: player.blocked };
    },

    async listChat(token) {
      if (!flags().chat) throw httpError(404, 'Arcade chat is flagged off.');
      const { player } = await this.requireUnlock(token, 'feature-chat');
      const social = await socialState();
      return {
        messages: social.chat.filter((message) => !player.blocked.includes(message.email)),
      };
    },

    async postBlog(token, { title, body }) {
      if (!flags().blog) throw httpError(404, 'Arcade blogging is flagged off.');
      const { session } = await this.requireUnlock(token, 'feature-blog');
      const cleanTitle = filterProfanity(String(title || '').trim()).slice(0, 80);
      const cleanBody = filterProfanity(String(body || '').trim()).slice(0, 2000);
      if (!cleanTitle || !cleanBody) throw httpError(400, 'Add a title and a short post.');
      const social = await socialState();
      const post = { id: newId(), email: session.email, title: cleanTitle, body: cleanBody, at: now().toISOString() };
      social.posts.unshift(post);
      social.posts = social.posts.slice(0, 50);
      await write('arcade-social', social);
      return { post };
    },

    async listBlog(token) {
      if (!flags().blog) throw httpError(404, 'Arcade blogging is flagged off.');
      const { player } = await this.requireUnlock(token, 'feature-blog');
      const social = await socialState();
      return { posts: social.posts.filter((post) => !player.blocked.includes(post.email)) };
    },

    async createClan(token, name) {
      if (!flags().clans) throw httpError(404, 'Arcade clans are flagged off.');
      const { session } = await this.requireUnlock(token, 'feature-clans');
      const clean = filterProfanity(String(name || '').trim()).slice(0, 40);
      if (clean.length < 3) throw httpError(400, 'Clan names need at least 3 characters.');
      const social = await socialState();
      if (social.clans.some((clan) => clan.name.toLowerCase() === clean.toLowerCase())) {
        throw httpError(409, 'That clan name is taken.');
      }
      const clan = { id: newId(), name: clean, owner: session.email, members: [session.email] };
      social.clans.push(clan);
      await write('arcade-social', social);
      return { clan };
    },

    async listClans(token) {
      if (!flags().clans) throw httpError(404, 'Arcade clans are flagged off.');
      await this.requireUnlock(token, 'feature-clans');
      const social = await socialState();
      return { clans: social.clans };
    },

    async joinLobby(token) {
      if (!flags().multiplayer) throw httpError(404, 'Arcade multiplayer is flagged off.');
      const { session } = await this.requireUnlock(token, 'feature-multiplayer');
      const social = await socialState();
      social.lobbies = social.lobbies.filter((lobby) => lobby.email !== session.email);
      social.lobbies.push({ email: session.email, at: now().toISOString() });
      social.lobbies = social.lobbies.slice(-30);
      await write('arcade-social', social);
      return { lobbies: social.lobbies.map((lobby) => ({ at: lobby.at })) };
    },

    async reportContent(token, { targetId, reason }) {
      const session = await requireSession(token);
      const social = await socialState();
      social.reports.push({
        id: newId(),
        reporter: session.email,
        targetId: String(targetId || '').slice(0, 64),
        reason: filterProfanity(String(reason || '').trim()).slice(0, 200),
        at: now().toISOString(),
      });
      await write('arcade-social', social);
      return { reported: true };
    },

    async blockPlayer(token, email) {
      const session = await requireSession(token);
      const blocked = normalizeEmail(email);
      if (blocked === session.email) throw httpError(400, 'You cannot block yourself.');
      const player = await loadPlayer(session.email);
      if (!player.blocked.includes(blocked)) player.blocked.push(blocked);
      await savePlayer(player);
      return { blocked: player.blocked };
    },

    async adminRemove(secret, { kind, id }) {
      const expected = env.ARCADE_ADMIN_SECRET || '';
      if (!expected || secret !== expected) throw httpError(401, 'Admin removal needs ARCADE_ADMIN_SECRET.');
      const social = await socialState();
      if (kind === 'chat') social.chat = social.chat.filter((message) => message.id !== id);
      else if (kind === 'blog') social.posts = social.posts.filter((post) => post.id !== id);
      else throw httpError(400, 'Remove chat or blog posts.');
      await write('arcade-social', social);
      return { removed: true };
    },
  };
}
