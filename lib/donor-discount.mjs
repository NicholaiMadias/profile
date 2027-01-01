// Voice of Jesus Ministry donor discount, shared by PDF Signer billing and the arcade store.
// One place for donor verification, the discount amount, and expiry.
// Amounts are integer cents. Behavior matches the original PDF Signer pricing rules.

export const FREE_REQUESTS_PER_MONTH = 3;

export const EMPTY_CREDIT = Object.freeze({ tier: 0, percentOff: 0, capCents: 0, usedCents: 0 });

export function monthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

// Discount amount: tiers earned by a single donation.
export function donationBenefit(amountCents) {
  const amount = Math.round(Number(amountCents) || 0);
  if (amount >= 15000) return { tier: 75, percentOff: 75, capCents: 7500, goodsValueCents: 7500 };
  if (amount >= 10000) return { tier: 50, percentOff: 50, capCents: 5000, goodsValueCents: 5000 };
  return { tier: 0, percentOff: 0, capCents: 0, goodsValueCents: 0 };
}

export function donationEarnsFreeRequest(amountCents) {
  return Math.round(Number(amountCents) || 0) > 100;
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

// Verification: a donor is verified when a completed donation is recorded on the account.
// Donations are recorded only by the signed donation webhook, which stores a receipt.
export function isVerifiedDonor(account) {
  if (!account) return false;
  if (Array.isArray(account.receipts) && account.receipts.length > 0) return true;
  if ((account.credit?.tier || 0) > 0) return true;
  if (Object.values(account.bonusRequests || {}).some((n) => Number(n) > 0)) return true;
  if (Object.values(account.storeCreditByMonth || {}).some((n) => Number(n) > 0)) return true;
  return false;
}

// Expiry: the percentage discount does not expire; it is used up against its cap.
// Extra free requests and arcade store credit last only for the UTC month of the donation.
export const PERCENT_DISCOUNT_EXPIRES = false;

export function monthlyBonusRequests(account, now = new Date()) {
  return Math.max(0, Number(account?.bonusRequests?.[monthKey(now)]) || 0);
}

export function monthlyStoreCredit(account, now = new Date()) {
  return Math.max(0, Number(account?.storeCreditByMonth?.[monthKey(now)]) || 0);
}

function lapsedInEarlierMonth(byMonth, now) {
  const month = monthKey(now);
  return Object.entries(byMonth || {}).some(([key, value]) => key < month && Number(value) > 0);
}

export function storeCreditExpired(account, now = new Date()) {
  if (monthlyStoreCredit(account, now) > 0) return false;
  return lapsedInEarlierMonth(account?.storeCreditByMonth, now);
}

export function bonusRequestsExpired(account, now = new Date()) {
  if (monthlyBonusRequests(account, now) > 0) return false;
  return lapsedInEarlierMonth(account?.bonusRequests, now);
}

// Arcade store cash quote: percentage discount first, then this month's store credit.
export function quoteNonCompetitiveCash(account, priceCents, now = new Date()) {
  const price = Math.max(0, Math.round(Number(priceCents) || 0));
  const discount = checkoutDiscount(price, account?.credit);
  const storeCreditCents = Math.min(discount.chargeCents, monthlyStoreCredit(account, now));
  return {
    priceCents: price,
    discountCents: discount.discountCents,
    storeCreditCents,
    chargeCents: discount.chargeCents - storeCreditCents,
    credit: account?.credit,
  };
}

// The donor's discount state as both PDF Signer billing and the arcade store see it.
export function donorDiscountStatus(account, { now = new Date(), priceCents = 0 } = {}) {
  const credit = account?.credit || { ...EMPTY_CREDIT };
  const price = Math.max(0, Math.round(Number(priceCents) || 0));
  const pdfSigner = checkoutDiscount(price, credit);
  const arcade = quoteNonCompetitiveCash(account, price, now);
  return {
    verified: isVerifiedDonor(account),
    month: monthKey(now),
    tier: credit.tier || 0,
    percentOff: credit.percentOff || 0,
    capCents: credit.capCents || 0,
    usedCents: credit.usedCents || 0,
    remainingCapCents: remainingCredit(credit),
    percentDiscountExpires: PERCENT_DISCOUNT_EXPIRES,
    bonusRequests: monthlyBonusRequests(account, now),
    bonusRequestsExpired: bonusRequestsExpired(account, now),
    storeCreditCents: monthlyStoreCredit(account, now),
    storeCreditExpired: storeCreditExpired(account, now),
    priceCents: price,
    pdfSignerDiscountCents: pdfSigner.discountCents,
    pdfSignerChargeCents: pdfSigner.chargeCents,
    arcadeDiscountCents: arcade.discountCents,
    arcadeStoreCreditCents: arcade.storeCreditCents,
    arcadeChargeCents: arcade.chargeCents,
  };
}
