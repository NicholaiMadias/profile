import test from 'node:test';
import assert from 'node:assert/strict';
import { generateEncryptionKey, parseEncryptionKey } from '../lib/pdf-signer/crypto.mjs';
import { createBillingService } from '../lib/pdf-signer/billing.mjs';
import { createMemoryRecords } from '../lib/pdf-signer/record-store.mjs';
import {
  addMonthlyBonus,
  buildDonationReceipt,
  checkoutDiscount,
  donationBenefit,
  donationGoodsValue,
  donationMinCents,
  mergeDonorCredit,
  monthlyRequestLimit,
} from '../lib/pdf-signer/pricing.mjs';
import { handlePdfSignerRequest } from '../lib/pdf-signer/handler.mjs';
import { signStripePayload } from '../lib/pdf-signer/stripe.mjs';
import { createRuntime } from '../lib/pdf-signer/runtime.mjs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function billing(nowRef = { current: new Date('2027-01-15T12:00:00.000Z') }, env = {}) {
  const sent = [];
  const service = createBillingService({
    records: createMemoryRecords(),
    encryptionKey: parseEncryptionKey(generateEncryptionKey()),
    env: { DONOR_FREE_REQUEST_VALUE: '1', DONATION_MIN_AMOUNT: '1.01', ...env },
    now: () => nowRef.current,
    sendEmail: async (message) => {
      sent.push(message);
      return { sent: true };
    },
    stripeFactory: () => ({ configured: false }),
  });
  return { service, sent, nowRef };
}

test('donor discount tiers and caps', () => {
  assert.deepEqual(donationBenefit(9999), { tier: 0, percentOff: 0, capCents: 0, goodsValueCents: 0 });
  assert.equal(donationBenefit(10000).percentOff, 50);
  assert.equal(donationBenefit(10000).capCents, 5000);
  assert.equal(donationBenefit(15000).percentOff, 75);
  assert.equal(donationBenefit(15000).capCents, 7500);
  const credit = mergeDonorCredit(null, 10000);
  assert.equal(checkoutDiscount(500, credit).discountCents, 250);
  assert.equal(checkoutDiscount(5000, credit).discountCents, 2500);
  const almostUsed = { ...credit, usedCents: 4900 };
  assert.equal(checkoutDiscount(500, almostUsed).discountCents, 100);
  const upgraded = mergeDonorCredit(credit, 15000);
  assert.equal(upgraded.percentOff, 75);
  assert.equal(upgraded.capCents, 7500);
});

test('minimum donation defaults to $1.01 and is configurable', () => {
  assert.equal(donationMinCents(undefined), 101);
  assert.equal(donationMinCents('2.50'), 250);
  assert.equal(donationMinCents('0.50'), 101);
});

test('receipt math includes percent discount and extra request value', () => {
  const small = buildDonationReceipt({
    email: 'donor@example.com',
    amountCents: 101,
    donatedAt: '2027-01-15T12:00:00.000Z',
    requestValueCents: 100,
  });
  assert.equal(small.goodsValueCents, 200);
  assert.equal(small.deductibleCents, 0);
  assert.match(small.text, /Voice of Jesus Ministry/);
  assert.match(small.text, /501\(c\)\(3\)/);
  assert.match(small.text, /Date: 2027-01-15/);
  assert.match(small.text, /Donation amount: \$1.01/);
  assert.match(small.text, /Tax-deductible amount: \$0.00/);
  assert.match(small.text, /Arcade store unlock credit/);
  assert.match(small.text, /excess of your contribution over the value of goods or services/);
  assert.match(small.text, /does not claim that the full donation is tax-deductible/);

  const hundred = buildDonationReceipt({
    email: 'donor@example.com',
    amountCents: 10000,
    donatedAt: '2027-01-15T12:00:00.000Z',
    requestValueCents: 100,
  });
  assert.equal(hundred.goodsValueCents, 5200);
  assert.equal(hundred.deductibleCents, 4800);
  assert.match(hundred.text, /\$50.00/);
  assert.match(hundred.text, /\$1.00/);

  const larger = buildDonationReceipt({
    email: 'donor@example.com',
    amountCents: 15000,
    donatedAt: '2027-01-15T12:00:00.000Z',
    requestValueCents: 150,
  });
  assert.equal(donationGoodsValue(15000, 150, 100).goodsValueCents, 7750);
  assert.equal(larger.deductibleCents, 7250);
});

test('donation free requests stack in the donation month and reset next month', async () => {
  const ctx = billing();
  await ctx.service.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_1', amount_total: 500, metadata: { email: 'donor@example.com' } } },
  });
  await ctx.service.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_2', amount_total: 101, metadata: { email: 'donor@example.com' } } },
  });
  let status = await ctx.service.entitlement('donor@example.com');
  assert.equal(status.bonusRequests, 2);
  assert.equal(status.requestsLimit, 5);
  assert.equal(monthlyRequestLimit({ '2027-01': 2 }, '2027-01'), 5);
  assert.equal(addMonthlyBonus({}, '2027-01', 100)['2027-01'], undefined);

  for (let i = 0; i < 5; i += 1) await ctx.service.recordRequest('donor@example.com');
  await assert.rejects(() => ctx.service.assertCanCreateRequest('donor@example.com'), /5 times this month/);

  ctx.nowRef.current = new Date('2027-02-01T00:00:00.000Z');
  status = await ctx.service.entitlement('donor@example.com');
  assert.equal(status.bonusRequests, 0);
  assert.equal(status.requestsLimit, 3);
  assert.equal(status.requestsUsed, 0);
  await ctx.service.assertCanCreateRequest('donor@example.com');
});

test('donation webhook stores credit, emails a receipt, and ignores other events', async () => {
  const ctx = billing();
  const ignored = await ctx.service.handleDonationEvent({ type: 'ping', data: { object: {} } });
  assert.equal(ignored.ignored, true);
  const result = await ctx.service.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_donate', amount_total: 10000, metadata: { email: 'Donor@Example.com' } } },
  });
  assert.equal(result.email, 'donor@example.com');
  assert.equal(result.receipt.deductibleCents, 4800);
  assert.equal(ctx.sent.length, 1);
  assert.match(ctx.sent[0].text, /Voice of Jesus Ministry/);
  const status = await ctx.service.entitlement('donor@example.com');
  assert.equal(status.credit.percentOff, 50);
  assert.equal(status.bonusRequests, 1);
});

test('product webhook grants premium and consumes donor credit', async () => {
  const ctx = billing();
  await ctx.service.handleDonationEvent({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_donate', amount_total: 10000, metadata: { email: 'buyer@example.com' } } },
  });
  const granted = await ctx.service.handleProductEvent({
    type: 'checkout.session.completed',
    data: { object: { metadata: { email: 'buyer@example.com', productId: 'premium_monthly', discountCents: '250' }, customer: 'cus_1' } },
  });
  assert.equal(granted.plan, 'premium_monthly');
  const status = await ctx.service.entitlement('buyer@example.com');
  assert.equal(status.premium, true);
  assert.equal(status.credit.usedCents, 250);
  await ctx.service.assertCanCreateRequest('buyer@example.com');
});

test('signed Stripe webhooks are accepted and bad signatures are rejected', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pdf-signer-bill-'));
  const runtime = createRuntime({
    PDF_SIGNER_ALLOW_FS: '1',
    PDF_SIGNER_DATA_DIR: dir,
    PDF_SIGNER_ENCRYPTION_KEY: generateEncryptionKey(),
    DONATION_STRIPE_WEBHOOK_SECRET: 'whsec_donation_test',
    STRIPE_WEBHOOK_SECRET: 'whsec_product_test',
  });
  const payload = JSON.stringify({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_live', amount_total: 15000, metadata: { email: 'hook@example.com' } } },
  });
  const good = await handlePdfSignerRequest(new Request('http://local/api/pdf-signer/donations/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': signStripePayload(payload, 'whsec_donation_test') },
    body: payload,
  }), runtime);
  assert.equal(good.status, 200);
  const body = await good.json();
  assert.equal(body.receipt.goodsValueCents, 7700);
  const bad = await handlePdfSignerRequest(new Request('http://local/api/pdf-signer/donations/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': signStripePayload(payload, 'wrong') },
    body: payload,
  }), runtime);
  assert.equal(bad.status, 400);
});

test('free monthly limit is enforced by the envelope API', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pdf-signer-limit-'));
  const runtime = createRuntime({
    PDF_SIGNER_ALLOW_FS: '1',
    PDF_SIGNER_DATA_DIR: dir,
    PDF_SIGNER_ENCRYPTION_KEY: generateEncryptionKey(),
  });
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.addPage([300, 300]);
  const pdfBase64 = Buffer.from(await pdf.save()).toString('base64');
  const make = () => handlePdfSignerRequest(new Request('http://local/api/pdf-signer/envelopes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      filename: 'a.pdf',
      pdfBase64,
      senderEmail: 'free@example.com',
      signers: [{ id: 's1', email: 's@example.com' }],
      fields: [{ id: 'f1', type: 'signature', page: 0, left: 10, bottom: 10, width: 30, signerId: 's1' }],
    }),
  }), runtime);
  assert.equal((await make()).status, 201);
  assert.equal((await make()).status, 201);
  assert.equal((await make()).status, 201);
  const fourth = await make();
  assert.equal(fourth.status, 402);
});
