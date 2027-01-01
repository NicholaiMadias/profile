// PDF Signer prices, donor discounts, and receipt math.
// Amounts are integer cents. Never claim a donation is fully tax-deductible.

export const FREE_REQUESTS_PER_MONTH = 3;
export const LIFETIME_SEAT_LIMIT = 100;
export const DONATION_PROMO =
  'Donate $100+ and get 50% off up to $50 of savings, or $150+ for 75% off up to $75. Your deductible amount is your donation minus the discount\'s value, and your receipt shows it.';
export const DONOR_REQUEST_PROMO =
  'Every donation over $1 also adds one extra free hosted signature request in the month it was made. Extra requests stack.';

export const PRODUCTS = Object.freeze({
  premium_monthly: { id: 'premium_monthly', name: 'Premium monthly', amountCents: 500, interval: 'month', mode: 'subscription' },
  premium_yearly: { id: 'premium_yearly', name: 'Premium yearly', amountCents: 2500, interval: 'year', mode: 'subscription' },
  premium_lifetime: { id: 'premium_lifetime', name: 'Premium lifetime', amountCents: 5000, interval: null, mode: 'payment' },
  vault_monthly: { id: 'vault_monthly', name: 'Secure vault add-on', amountCents: 1000, interval: 'month', mode: 'subscription', comingSoon: true },
});

export function dollarsToCents(value, fallbackCents) {
  if (value === undefined || value === null || value === '') return fallbackCents;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return fallbackCents;
  return Math.round(amount * 100);
}

export function donationMinCents(value = process.env.DONATION_MIN_AMOUNT) {
  return Math.max(101, dollarsToCents(value, 101));
}

export function donorFreeRequestValueCents(value = process.env.DONOR_FREE_REQUEST_VALUE) {
  return dollarsToCents(value, 100);
}

export function donorStoreCreditValueCents(value = process.env.DONOR_STORE_CREDIT_VALUE) {
  return dollarsToCents(value, 100);
}

export function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    throw Object.assign(new Error('Enter a valid email address.'), { status: 400 });
  }
  return email;
}

export function monthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function donationBenefit(amountCents) {
  const amount = Math.round(Number(amountCents) || 0);
  if (amount >= 15000) return { tier: 75, percentOff: 75, capCents: 7500, goodsValueCents: 7500 };
  if (amount >= 10000) return { tier: 50, percentOff: 50, capCents: 5000, goodsValueCents: 5000 };
  return { tier: 0, percentOff: 0, capCents: 0, goodsValueCents: 0 };
}

export function donationEarnsFreeRequest(amountCents) {
  return Math.round(Number(amountCents) || 0) > 100;
}

export function donationGoodsValue(
  amountCents,
  requestValueCents = donorFreeRequestValueCents(),
  storeCreditValueCents = donorStoreCreditValueCents(),
) {
  const percent = donationBenefit(amountCents);
  const earnsPerk = donationEarnsFreeRequest(amountCents);
  const extraRequestCents = earnsPerk ? requestValueCents : 0;
  const storeCreditCents = earnsPerk ? storeCreditValueCents : 0;
  return {
    ...percent,
    extraRequestCents,
    extraRequests: extraRequestCents ? 1 : 0,
    storeCreditCents,
    goodsValueCents: percent.goodsValueCents + extraRequestCents + storeCreditCents,
  };
}

export function mergeDonorCredit(existing, donationCents) {
  const next = donationBenefit(donationCents);
  const current = existing || { percentOff: 0, capCents: 0, usedCents: 0, tier: 0 };
  if (next.tier === 0) return { ...current };
  if (next.tier < current.tier) return { ...current };
  if (next.tier === current.tier) {
    return { ...current, capCents: Math.max(current.capCents, next.capCents) };
  }
  return {
    tier: next.tier,
    percentOff: next.percentOff,
    capCents: next.capCents,
    usedCents: current.usedCents || 0,
  };
}

export function addMonthlyBonus(bonusByMonth, month, amountCents) {
  const next = { ...(bonusByMonth || {}) };
  if (donationEarnsFreeRequest(amountCents)) next[month] = (next[month] || 0) + 1;
  return next;
}

export function monthlyRequestLimit(bonusByMonth, month, premium = false) {
  if (premium) return null;
  return FREE_REQUESTS_PER_MONTH + Math.max(0, Number(bonusByMonth?.[month]) || 0);
}

export function remainingCredit(credit) {
  if (!credit) return 0;
  return Math.max(0, (credit.capCents || 0) - (credit.usedCents || 0));
}

export function checkoutDiscount(priceCents, credit) {
  const price = Math.max(0, Math.round(priceCents));
  const remaining = remainingCredit(credit);
  if (!credit?.percentOff || remaining <= 0 || price <= 0) {
    return { discountCents: 0, chargeCents: price, remainingAfterCents: remaining };
  }
  const raw = Math.floor(price * credit.percentOff / 100);
  const discountCents = Math.min(raw, remaining, price);
  return {
    discountCents,
    chargeCents: price - discountCents,
    remainingAfterCents: remaining - discountCents,
  };
}

export function applyCreditUse(credit, discountCents) {
  const used = Math.max(0, Math.round(discountCents) || 0);
  return {
    ...credit,
    usedCents: Math.min(credit.capCents || 0, (credit.usedCents || 0) + used),
  };
}

export function lifetimeSeatsLeft(sold) {
  return Math.max(0, LIFETIME_SEAT_LIMIT - Math.max(0, Number(sold) || 0));
}

export function formatUsd(cents) {
  return `$${(Math.max(0, cents) / 100).toFixed(2)}`;
}

export function buildDonationReceipt({
  email,
  amountCents,
  donatedAt,
  ministryEin = '',
  requestValueCents = donorFreeRequestValueCents(),
  storeCreditValueCents = donorStoreCreditValueCents(),
}) {
  const benefit = donationGoodsValue(amountCents, requestValueCents, storeCreditValueCents);
  const goods = benefit.goodsValueCents;
  const deductible = Math.max(0, amountCents - goods);
  const date = new Date(donatedAt).toISOString().slice(0, 10);
  const einLine = ministryEin ? `EIN ${ministryEin}` : 'a registered 501(c)(3) organization';
  const subject = `Voice of Jesus Ministry donation receipt — ${formatUsd(amountCents)}`;
  const benefitLines = [];
  if (benefit.percentOff) {
    benefitLines.push(`PDF Signer discount: ${benefit.percentOff}% off, capped at ${formatUsd(benefit.capCents)} in total savings, valued at ${formatUsd(benefit.capCents)}.`);
  }
  if (benefit.extraRequests) {
    benefitLines.push(`Extra free hosted signature request this month: 1, valued at ${formatUsd(benefit.extraRequestCents)}.`);
  }
  if (benefit.storeCreditCents) {
    benefitLines.push(`Arcade store unlock credit this month: ${formatUsd(benefit.storeCreditCents)}, for non-competitive unlocks only.`);
  }
  if (!benefitLines.length) benefitLines.push('This donation did not earn a discount, extra request, or store credit.');
  const text = [
    'Voice of Jesus Ministry',
    'Registered 501(c)(3) nonprofit',
    einLine,
    '',
    `Donor email: ${email}`,
    `Date: ${date}`,
    `Donation amount: ${formatUsd(amountCents)}`,
    `Good-faith estimate of goods or services value: ${formatUsd(goods)}`,
    `Tax-deductible amount: ${formatUsd(deductible)}`,
    '',
    'The deductible amount is limited to the excess of your contribution over the value of goods or services provided.',
    ...benefitLines,
    'Please keep this receipt for your records. This message does not claim that the full donation is tax-deductible.',
  ].join('\n');
  return {
    subject,
    text,
    amountCents,
    goodsValueCents: goods,
    deductibleCents: deductible,
    extraRequests: benefit.extraRequests,
    percentOff: benefit.percentOff,
    date,
    ministry: 'Voice of Jesus Ministry',
    status501c3: true,
  };
}

export function catalog({
  lifetimeSold = 0,
  billingReady = false,
  donationReady = false,
  donationMinCents: minCents = donationMinCents(),
  requestValueCents = donorFreeRequestValueCents(),
} = {}) {
  return {
    freeRequestsPerMonth: FREE_REQUESTS_PER_MONTH,
    lifetimeSeatLimit: LIFETIME_SEAT_LIMIT,
    lifetimeSeatsLeft: lifetimeSeatsLeft(lifetimeSold),
    billingReady,
    donationReady,
    vaultComingSoon: true,
    donationMinCents: minCents,
    donorFreeRequestValueCents: requestValueCents,
    promo: `${DONATION_PROMO} ${DONOR_REQUEST_PROMO}`,
    products: Object.values(PRODUCTS).map((product) => ({
      ...product,
      price: formatUsd(product.amountCents),
    })),
  };
}
