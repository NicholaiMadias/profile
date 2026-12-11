export const foundingBeta = Object.freeze({
  seats: 7,
  monthlyPriceCents: 100,
  currency: "usd",
  interval: "month",
  quotaPercent: 50,
});

/**
 * @param {number} premiumWeeklyCredits The Nexus plan allowance, not provider credits.
 * @returns {number} Whole beta credits; round down so the limit never exceeds half.
 */
export function foundingWeeklyCredits(premiumWeeklyCredits) {
  if (!Number.isSafeInteger(premiumWeeklyCredits) || premiumWeeklyCredits < 2) {
    throw new RangeError("Configure at least 2 whole Premium credits per week.");
  }
  return Math.floor(premiumWeeklyCredits / 2);
}
