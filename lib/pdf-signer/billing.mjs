import { createHash } from 'node:crypto';
import { decryptJson, encryptJson } from './crypto.mjs';
import {
  PRODUCTS,
  addMonthlyBonus,
  applyCreditUse,
  buildDonationReceipt,
  catalog,
  checkoutDiscount,
  donationMinCents,
  donorFreeRequestValueCents,
  donorStoreCreditValueCents,
  lifetimeSeatsLeft,
  mergeDonorCredit,
  monthKey,
  monthlyRequestLimit,
  normalizeEmail,
} from './pricing.mjs';
import { createStripeClient } from './stripe.mjs';

function accountKey(email) {
  return `acct-${createHash('sha256').update(email).digest('hex').slice(0, 32)}`;
}

export function createBillingService({
  records,
  encryptionKey,
  env = process.env,
  now = () => new Date(),
  sendEmail = defaultSendEmail,
  stripeFactory = createStripeClient,
}) {
  const productStripe = stripeFactory(env.STRIPE_SECRET_KEY);
  const donationStripe = stripeFactory(env.DONATION_STRIPE_SECRET_KEY);

  async function read(key, fallback) {
    const raw = await records.get(key);
    if (!raw) return fallback;
    return decryptJson(raw, encryptionKey);
  }

  async function write(key, value) {
    await records.put(key, encryptJson(value, encryptionKey));
  }

  async function loadAccount(email) {
    const normalized = normalizeEmail(email);
    const existing = await read(accountKey(normalized), null);
    if (existing) {
      existing.bonusRequests ||= {};
      existing.storeCreditByMonth ||= {};
      existing.usage ||= {};
      existing.credit ||= { tier: 0, percentOff: 0, capCents: 0, usedCents: 0 };
      return existing;
    }
    return {
      email: normalized,
      premium: null,
      vault: { status: 'coming_soon', optedIn: false },
      usage: {},
      bonusRequests: {},
      storeCreditByMonth: {},
      credit: { tier: 0, percentOff: 0, capCents: 0, usedCents: 0 },
      stripeCustomerId: null,
      receipts: [],
    };
  }

  async function saveAccount(account) {
    await write(accountKey(account.email), account);
  }

  async function lifetimeSold() {
    const data = await read('lifetime-seats', { sold: 0, emails: [] });
    return data;
  }

  function premiumActive(account) {
    if (!account?.premium) return false;
    if (account.premium.plan === 'lifetime') return true;
    if (!account.premium.currentPeriodEnd) return account.premium.status === 'active';
    return account.premium.status === 'active' && Date.parse(account.premium.currentPeriodEnd) > now().getTime();
  }

  return {
    catalog: async () => catalog({
      lifetimeSold: (await lifetimeSold()).sold,
      billingReady: productStripe.configured,
      donationReady: donationStripe.configured,
      donationMinCents: donationMinCents(env.DONATION_MIN_AMOUNT),
      requestValueCents: donorFreeRequestValueCents(env.DONOR_FREE_REQUEST_VALUE),
    }),

    async entitlement(email) {
      const account = await loadAccount(email);
      const month = monthKey(now());
      const used = account.usage[month] || 0;
      const premium = premiumActive(account);
      const limit = monthlyRequestLimit(account.bonusRequests, month, premium);
      return {
        email: account.email,
        premium,
        plan: account.premium?.plan || 'free',
        vault: account.vault,
        requestsUsed: used,
        bonusRequests: account.bonusRequests?.[month] || 0,
        requestsLimit: limit,
        remaining: premium ? null : Math.max(0, limit - used),
        credit: account.credit,
        storeCreditCents: account.storeCreditByMonth?.[month] || 0,
      };
    },

    async quoteNonCompetitiveCash(email, priceCents) {
      const account = await loadAccount(email);
      const month = monthKey(now());
      const price = Math.max(0, Math.round(Number(priceCents) || 0));
      const discount = checkoutDiscount(price, account.credit);
      const storeCreditCents = Math.min(discount.chargeCents, account.storeCreditByMonth?.[month] || 0);
      return {
        priceCents: price,
        discountCents: discount.discountCents,
        storeCreditCents,
        chargeCents: discount.chargeCents - storeCreditCents,
        credit: account.credit,
      };
    },

    async consumeNonCompetitiveCash(email, { discountCents = 0, storeCreditCents = 0 } = {}) {
      const account = await loadAccount(email);
      const month = monthKey(now());
      if (discountCents > 0) account.credit = applyCreditUse(account.credit, discountCents);
      if (storeCreditCents > 0) {
        account.storeCreditByMonth ||= {};
        const available = account.storeCreditByMonth[month] || 0;
        if (storeCreditCents > available) {
          throw Object.assign(new Error('Not enough store credit remains this month.'), { status: 409 });
        }
        account.storeCreditByMonth[month] = available - storeCreditCents;
      }
      await saveAccount(account);
      return this.entitlement(email);
    },

    async assertCanCreateRequest(email) {
      const status = await this.entitlement(email);
      if (status.premium) return status;
      if (status.requestsUsed >= status.requestsLimit) {
        const error = new Error(`This account can collect signatures ${status.requestsLimit} times this month. Upgrade to Premium for unlimited requests.`);
        error.status = 402;
        throw error;
      }
      return status;
    },

    async recordRequest(email) {
      const account = await loadAccount(email);
      const month = monthKey(now());
      account.usage[month] = (account.usage[month] || 0) + 1;
      await saveAccount(account);
      return this.entitlement(email);
    },

    async startCheckout({ email, productId, successUrl, cancelUrl }) {
      const product = PRODUCTS[productId];
      if (!product) throw Object.assign(new Error('Unknown product.'), { status: 400 });
      if (product.comingSoon) throw Object.assign(new Error('The secure vault add-on is coming soon.'), { status: 409 });
      if (!productStripe.configured) throw Object.assign(new Error('Stripe Checkout is not configured.'), { status: 503 });
      const account = await loadAccount(email);
      if (product.id === 'premium_lifetime') {
        const seats = await lifetimeSold();
        if (lifetimeSeatsLeft(seats.sold) <= 0) {
          throw Object.assign(new Error('Lifetime Premium is sold out.'), { status: 409 });
        }
      }
      const priceId = env[`STRIPE_PRICE_${product.id.toUpperCase()}`];
      if (!priceId) throw Object.assign(new Error('This price is not configured.'), { status: 503 });
      const quote = checkoutDiscount(product.amountCents, account.credit);
      const params = {
        mode: product.mode,
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: account.email,
        'line_items[0][price]': priceId,
        'line_items[0][quantity]': 1,
        'metadata[email]': account.email,
        'metadata[productId]': product.id,
        'metadata[discountCents]': quote.discountCents,
      };
      if (quote.discountCents > 0) {
        const coupon = await productStripe.createCoupon({
          amount_off: quote.discountCents,
          currency: 'usd',
          duration: 'once',
          max_redemptions: 1,
          name: 'Ministry donor credit',
        });
        params['discounts[0][coupon]'] = coupon.id;
      }
      const session = await productStripe.createCheckoutSession(params);
      return { url: session.url, id: session.id, quote };
    },

    async startDonation({ email, amountCents, successUrl, cancelUrl }) {
      if (!donationStripe.configured) throw Object.assign(new Error('Donation Checkout is not configured.'), { status: 503 });
      const account = await loadAccount(email);
      const amount = Math.round(Number(amountCents) || 0);
      const minCents = donationMinCents(env.DONATION_MIN_AMOUNT);
      if (amount < minCents) {
        throw Object.assign(new Error(`Enter a donation of at least $${(minCents / 100).toFixed(2)}.`), { status: 400 });
      }
      const session = await donationStripe.createCheckoutSession({
        mode: 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        customer_email: account.email,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]': 'Donation to Voice of Jesus Ministry',
        'line_items[0][price_data][unit_amount]': amount,
        'line_items[0][quantity]': 1,
        'metadata[email]': account.email,
        'metadata[kind]': 'donation',
      });
      return { url: session.url, id: session.id };
    },

    async startPortal({ email, returnUrl }) {
      if (!productStripe.configured) throw Object.assign(new Error('Stripe is not configured.'), { status: 503 });
      const account = await loadAccount(email);
      if (!account.stripeCustomerId) throw Object.assign(new Error('No billing account was found for that email.'), { status: 404 });
      const session = await productStripe.createPortalSession({
        customer: account.stripeCustomerId,
        return_url: returnUrl,
      });
      return { url: session.url };
    },

    async handleProductEvent(event) {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const email = normalizeEmail(session.metadata?.email || session.customer_email || session.customer_details?.email);
        const productId = session.metadata?.productId;
        const product = PRODUCTS[productId];
        if (!product || product.comingSoon) return { ignored: true };
        const account = await loadAccount(email);
        account.stripeCustomerId = session.customer || account.stripeCustomerId;
        const discountCents = Number(session.metadata?.discountCents || 0);
        if (discountCents > 0) account.credit = applyCreditUse(account.credit, discountCents);
        if (product.id === 'premium_lifetime') {
          const seats = await lifetimeSold();
          if (!seats.emails.includes(email)) {
            if (lifetimeSeatsLeft(seats.sold) <= 0) return { soldOut: true };
            seats.emails.push(email);
            seats.sold = seats.emails.length;
            await write('lifetime-seats', seats);
          }
          account.premium = { plan: 'lifetime', status: 'active', currentPeriodEnd: null };
        } else {
          account.premium = {
            plan: product.id,
            status: 'active',
            currentPeriodEnd: new Date(now().getTime() + (product.interval === 'year' ? 366 : 32) * 86400000).toISOString(),
          };
        }
        await saveAccount(account);
        return { email, plan: account.premium.plan };
      }
      if (event.type === 'customer.subscription.deleted' || event.type === 'customer.subscription.updated') {
        const subscription = event.data.object;
        const email = subscription.metadata?.email;
        if (!email) return { ignored: true };
        const account = await loadAccount(email);
        if (account.premium?.plan === 'lifetime') return { email, plan: 'lifetime' };
        account.premium = {
          plan: account.premium?.plan || 'premium_monthly',
          status: subscription.status === 'active' ? 'active' : 'canceled',
          currentPeriodEnd: subscription.current_period_end
            ? new Date(subscription.current_period_end * 1000).toISOString()
            : account.premium?.currentPeriodEnd || null,
        };
        await saveAccount(account);
        return { email, status: account.premium.status };
      }
      return { ignored: true };
    },

    async handleDonationEvent(event) {
      if (event.type !== 'checkout.session.completed') return { ignored: true };
      const session = event.data.object;
      const email = normalizeEmail(session.metadata?.email || session.customer_email || session.customer_details?.email);
      const amountCents = Number(session.amount_total || 0);
      const account = await loadAccount(email);
      account.credit = mergeDonorCredit(account.credit, amountCents);
      const month = monthKey(now());
      account.bonusRequests = addMonthlyBonus(account.bonusRequests, month, amountCents);
      if (amountCents > 100) {
        account.storeCreditByMonth ||= {};
        account.storeCreditByMonth[month] = (account.storeCreditByMonth[month] || 0) + donorStoreCreditValueCents(env.DONOR_STORE_CREDIT_VALUE);
      }
      const receipt = buildDonationReceipt({
        email,
        amountCents,
        donatedAt: now().toISOString(),
        ministryEin: env.MINISTRY_EIN || '',
        requestValueCents: donorFreeRequestValueCents(env.DONOR_FREE_REQUEST_VALUE),
        storeCreditValueCents: donorStoreCreditValueCents(env.DONOR_STORE_CREDIT_VALUE),
      });
      account.receipts.push({ id: session.id, at: now().toISOString(), amountCents, deductibleCents: receipt.deductibleCents });
      await saveAccount(account);
      const mailed = await sendEmail({
        to: email,
        subject: receipt.subject,
        text: receipt.text,
        from: env.DONATION_RECEIPT_FROM || '',
        apiKey: env.RESEND_API_KEY || '',
      });
      return { email, receipt, mailed };
    },
  };
}

async function defaultSendEmail({ to, subject, text, from, apiKey }) {
  if (!apiKey || !from) return { sent: false, reason: 'Receipt email is not configured.' };
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!response.ok) return { sent: false, reason: `Email API answered ${response.status}.` };
  return { sent: true };
}
