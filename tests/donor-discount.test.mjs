import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEncryptionKey, parseEncryptionKey } from '../lib/pdf-signer/crypto.mjs';
import { createBillingService } from '../lib/pdf-signer/billing.mjs';
import { createMemoryRecords } from '../lib/pdf-signer/record-store.mjs';
import { createArcadeService } from '../lib/arcade/service.mjs';
import * as pricing from '../lib/pdf-signer/pricing.mjs';
import * as shared from '../lib/donor-discount.mjs';
import {
  checkoutDiscount as originalCheckoutDiscount,
} from '../lib/donor-discount.mjs';

function harness() {
  const records = createMemoryRecords();
  const key = parseEncryptionKey(generateEncryptionKey());
  const nowRef = { current: new Date('2027-01-15T12:00:00.000Z') };
  const billing = createBillingService({
    records,
    encryptionKey: key,
    env: { DONATION_MIN_AMOUNT: '1.01', DONOR_FREE_REQUEST_VALUE: '1', DONOR_STORE_CREDIT_VALUE: '1' },
    now: () => nowRef.current,
    sendEmail: async () => ({ sent: true }),
  });
  const arcade = createArcadeService({
    records,
    encryptionKey: key,
    billing,
    env: {},
    now: () => nowRef.current,
  });
  return { billing, arcade, nowRef };
}

async function donate(billing, email, amountCents, id) {
  await billing.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id, amount_total: amountCents, metadata: { email } } },
  });
}

test('pricing re-exports the shared donor discount rules', () => {
  for (const name of [
    'FREE_REQUESTS_PER_MONTH',
    'monthKey',
    'donationBenefit',
    'donationEarnsFreeRequest',
    'mergeDonorCredit',
    'addMonthlyBonus',
    'monthlyRequestLimit',
    'remainingCredit',
    'checkoutDiscount',
    'applyCreditUse',
  ]) {
    assert.equal(pricing[name], shared[name], name);
  }
  assert.equal(originalCheckoutDiscount(500, shared.mergeDonorCredit(null, 10000)).discountCents, 250);
});

test('PDF Signer billing and the arcade store return the same donor discount for the same donor', async () => {
  const { billing, arcade, nowRef } = harness();
  const price = 500;

  // Unverified donor: no recorded donation.
  const stranger = await arcade.startSession('stranger@example.com');
  const unverifiedBilling = await billing.donorDiscount('stranger@example.com', price);
  const unverifiedArcade = await arcade.donorDiscount(stranger.token, price);
  assert.deepEqual(unverifiedArcade, unverifiedBilling);
  assert.equal(unverifiedBilling.verified, false);
  assert.equal(unverifiedBilling.percentOff, 0);
  assert.equal(unverifiedBilling.pdfSignerDiscountCents, 0);
  assert.equal(unverifiedBilling.pdfSignerChargeCents, 500);
  assert.equal(unverifiedBilling.arcadeChargeCents, 500);
  assert.equal(unverifiedBilling.storeCreditExpired, false);

  // Verified donor: $100 donation, 50% off up to $50, plus $1 store credit and one extra request this month.
  await donate(billing, 'Donor@Example.com', 10000, 'cs_verified');
  const donor = await arcade.startSession('donor@example.com');
  const verifiedBilling = await billing.donorDiscount('donor@example.com', price);
  const verifiedArcade = await arcade.donorDiscount(donor.token, price);
  assert.deepEqual(verifiedArcade, verifiedBilling);
  assert.equal(verifiedBilling.verified, true);
  assert.equal(verifiedBilling.percentOff, 50);
  assert.equal(verifiedBilling.capCents, 5000);
  assert.equal(verifiedBilling.remainingCapCents, 5000);
  assert.equal(verifiedBilling.pdfSignerDiscountCents, 250);
  assert.equal(verifiedBilling.pdfSignerChargeCents, 250);
  assert.equal(verifiedBilling.storeCreditCents, 100);
  assert.equal(verifiedBilling.arcadeDiscountCents, 250);
  assert.equal(verifiedBilling.arcadeStoreCreditCents, 100);
  assert.equal(verifiedBilling.arcadeChargeCents, 150);
  assert.equal(verifiedBilling.bonusRequests, 1);
  assert.equal(verifiedBilling.storeCreditExpired, false);

  // The arcade quote used at checkout matches the shared result.
  const quote = await billing.quoteNonCompetitiveCash('donor@example.com', 200);
  const sharedQuote = await arcade.donorDiscount(donor.token, 200);
  assert.equal(quote.discountCents, sharedQuote.arcadeDiscountCents);
  assert.equal(quote.storeCreditCents, sharedQuote.arcadeStoreCreditCents);
  assert.equal(quote.chargeCents, sharedQuote.arcadeChargeCents);
  assert.equal(quote.discountCents, 100);
  assert.equal(quote.storeCreditCents, 100);
  assert.equal(quote.chargeCents, 0);

  // A $150 donor gets 75% off, and both paths agree.
  await donate(billing, 'big@example.com', 15000, 'cs_big');
  const big = await arcade.startSession('big@example.com');
  const bigBilling = await billing.donorDiscount('big@example.com', 5000);
  assert.deepEqual(await arcade.donorDiscount(big.token, 5000), bigBilling);
  assert.equal(bigBilling.percentOff, 75);
  assert.equal(bigBilling.pdfSignerDiscountCents, 3750);

  // Expired discount: next UTC month the monthly store credit and extra request lapse.
  // The percentage discount itself does not expire.
  nowRef.current = new Date('2027-02-01T00:00:00.000Z');
  const expiredBilling = await billing.donorDiscount('donor@example.com', price);
  // Arcade sessions last 14 days, so sign in again in February.
  const donorFebruary = await arcade.startSession('donor@example.com');
  const expiredArcade = await arcade.donorDiscount(donorFebruary.token, price);
  assert.deepEqual(expiredArcade, expiredBilling);
  assert.equal(expiredBilling.verified, true);
  assert.equal(expiredBilling.month, '2027-02');
  assert.equal(expiredBilling.storeCreditCents, 0);
  assert.equal(expiredBilling.storeCreditExpired, true);
  assert.equal(expiredBilling.bonusRequests, 0);
  assert.equal(expiredBilling.bonusRequestsExpired, true);
  assert.equal(expiredBilling.percentOff, 50);
  assert.equal(expiredBilling.percentDiscountExpires, false);
  assert.equal(expiredBilling.pdfSignerDiscountCents, 250);
  assert.equal(expiredBilling.arcadeStoreCreditCents, 0);
  assert.equal(expiredBilling.arcadeChargeCents, 250);

  const nextMonthQuote = await billing.quoteNonCompetitiveCash('donor@example.com', 200);
  assert.equal(nextMonthQuote.storeCreditCents, 0);
  assert.equal(nextMonthQuote.chargeCents, 100);
});

test('a used-up percentage discount stays the same on both paths', async () => {
  const { billing, arcade } = harness();
  await donate(billing, 'used@example.com', 10000, 'cs_used');
  await billing.handleProductEvent({
    type: 'checkout.session.completed',
    data: { object: { metadata: { email: 'used@example.com', productId: 'premium_lifetime', discountCents: '5000' }, customer: 'cus_used' } },
  });
  const session = await arcade.startSession('used@example.com');
  const fromBilling = await billing.donorDiscount('used@example.com', 500);
  assert.deepEqual(await arcade.donorDiscount(session.token, 500), fromBilling);
  assert.equal(fromBilling.remainingCapCents, 0);
  assert.equal(fromBilling.pdfSignerDiscountCents, 0);
  assert.equal(fromBilling.pdfSignerChargeCents, 500);
});
