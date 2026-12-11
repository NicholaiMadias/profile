import assert from "node:assert/strict";
import { test } from "node:test";
import { foundingBeta, foundingWeeklyCredits } from "../lib/nexus-founding-beta.mjs";

test("founding plan is seven seats at one US dollar monthly", () => {
  assert.deepEqual(foundingBeta, {
    seats: 7,
    monthlyPriceCents: 100,
    currency: "usd",
    interval: "month",
    quotaPercent: 50,
  });
  assert.ok(Object.isFrozen(foundingBeta));
});

test("beta allocation never exceeds half of Premium", () => {
  assert.equal(foundingWeeklyCredits(100), 50);
  assert.equal(foundingWeeklyCredits(101), 50);
  assert.equal(foundingWeeklyCredits(2), 1);
  assert.equal(foundingWeeklyCredits(Number.MAX_SAFE_INTEGER), 4_503_599_627_370_495);
});

test("missing or malformed Premium allowance fails closed", () => {
  for (const value of [undefined, null, NaN, Infinity, -10, 0, 1, 2.5, "100"]) {
    assert.throws(() => foundingWeeklyCredits(value), RangeError);
  }
});
