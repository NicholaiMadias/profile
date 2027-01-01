import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEncryptionKey, parseEncryptionKey } from '../lib/pdf-signer/crypto.mjs';
import { createBillingService } from '../lib/pdf-signer/billing.mjs';
import { createMemoryRecords } from '../lib/pdf-signer/record-store.mjs';
import { createArcadeService } from '../lib/arcade/service.mjs';
import { itemById } from '../lib/arcade/catalog.mjs';
import { pointsFor, validateAward, filterProfanity } from '../lib/arcade/rules.mjs';
import { handleArcadeRequest } from '../lib/arcade/handler.mjs';

function harness(env = {}) {
  const records = createMemoryRecords();
  const key = parseEncryptionKey(generateEncryptionKey());
  const billing = createBillingService({
    records,
    encryptionKey: key,
    env: { DONATION_MIN_AMOUNT: '1.01', ...env },
    now: () => new Date('2027-01-15T12:00:00.000Z'),
    sendEmail: async () => ({ sent: true }),
  });
  const service = createArcadeService({
    records,
    encryptionKey: key,
    billing,
    env,
    now: () => new Date('2027-01-15T12:00:00.000Z'),
  });
  return { records, billing, service };
}

test('points are awarded only for plausible play and cannot be bought', async () => {
  const { service } = harness();
  const session = await service.startSession('player@example.com');
  assert.equal(validateAward({ game: 'match3', score: 90000, durationMs: 20000 }), 'That score is outside the plausible range for this game.');
  assert.equal(validateAward({ game: 'lockdown', score: 1, durationMs: 1000 }), 'That play time is outside the plausible range for this game.');
  await assert.rejects(
    () => service.awardPoints(session.token, { game: 'match3', score: 90000, durationMs: 20000, eventId: 'bad' }),
    /plausible/,
  );
  const award = await service.awardPoints(session.token, {
    game: 'lockdown',
    score: 1,
    durationMs: 20000,
    eventId: 'run-1',
  });
  assert.equal(award.earned, pointsFor('lockdown', 1));
  assert.equal(award.points, 30);
  await assert.rejects(
    () => service.awardPoints(session.token, { game: 'lockdown', score: 1, durationMs: 20000, eventId: 'run-1' }),
    /already counted/,
  );
  const me = await service.me(session.token);
  assert.equal(me.points, 30);
});

test('cash and donor credit cannot unlock a competitive item', async () => {
  const multiplayer = itemById('feature-multiplayer');
  assert.equal(multiplayer.cashAllowed, false);
  assert.equal(multiplayer.competitive, true);
  const hidden = itemById('hidden-signal');
  assert.equal(hidden.competitive, false);
  const { service, billing } = harness({ ARCADE_FEATURE_MULTIPLAYER: '1' });
  await billing.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_donate', amount_total: 10000, metadata: { email: 'donor@example.com' } } },
  });
  const session = await service.startSession('donor@example.com');
  const me = await service.me(session.token);
  assert.equal(me.credit.percentOff, 50);
  assert.equal(me.storeCreditCents, 100);
  await assert.rejects(
    () => service.startCashCheckout(session.token, {
      itemId: 'feature-multiplayer',
      successUrl: 'https://example.com/ok',
      cancelUrl: 'https://example.com/no',
    }),
    /non-competitive/,
  );
  const quote = await billing.quoteNonCompetitiveCash('donor@example.com', 200);
  assert.equal(quote.discountCents, 100);
  assert.equal(quote.storeCreditCents, 100);
  assert.equal(quote.chargeCents, 0);
  const unlocked = await service.unlockWithCredit(session.token, 'cosmetic-aurora');
  assert.equal(unlocked.paidWith, 'credit');
  const after = await service.me(session.token);
  assert.equal(after.unlocks.includes('cosmetic-aurora'), true);
  assert.equal(after.storeCreditCents, 0);
});

test('social features stay flagged off and moderation filters posts when enabled', async () => {
  const off = harness();
  const session = await off.service.startSession('writer@example.com');
  await assert.rejects(() => off.service.listChat(session.token), /flagged off/);

  const on = harness({ ARCADE_FEATURE_CHAT: '1', ARCADE_ADMIN_SECRET: 'admin-secret' });
  const writer = await on.service.startSession('writer@example.com');
  for (let i = 0; i < 5; i += 1) {
    await on.service.awardPoints(writer.token, {
      game: 'lockdown',
      score: 1,
      durationMs: 20000,
      eventId: `chat-${i}`,
    });
  }
  await on.service.unlockWithPoints(writer.token, 'feature-chat');
  const posted = await on.service.postChat(writer.token, 'hello shit');
  assert.equal(posted.message.text, 'hello ****');
  assert.equal(filterProfanity('hello shit'), 'hello ****');
  await on.service.reportContent(writer.token, { targetId: posted.message.id, reason: 'spam' });
  await on.service.blockPlayer(writer.token, 'other@example.com');
  const removed = await on.service.adminRemove('admin-secret', { kind: 'chat', id: posted.message.id });
  assert.equal(removed.removed, true);
  const listed = await on.service.listChat(writer.token);
  assert.equal(listed.messages.length, 0);
});

test('arcade handler rejects unsigned point edits and serves the catalog', async () => {
  const { service } = harness();
  const runtime = { ready: true, service, webhookSecret: '', publicOrigin: 'https://nicholai.online' };
  const catalog = await handleArcadeRequest(new Request('https://nicholai.online/api/arcade/catalog'), runtime);
  assert.equal(catalog.status, 200);
  const body = await catalog.json();
  assert.equal(body.rules.cashBuysPoints, false);
  const denied = await handleArcadeRequest(new Request('https://nicholai.online/api/arcade/points', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ game: 'lockdown', score: 1, durationMs: 20000, eventId: 'x' }),
  }), runtime);
  assert.equal(denied.status, 401);
});
