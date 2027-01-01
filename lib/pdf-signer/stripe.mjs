import { createHmac, timingSafeEqual } from 'node:crypto';

const STRIPE_API = 'https://api.stripe.com/v1';

export function stripeConfigured(secret) {
  return Boolean(secret && String(secret).trim());
}

async function stripeForm(secret, path, params) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    body.set(key, String(value));
  }
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data?.error?.message || `Stripe answered ${response.status}.`);
    error.status = 502;
    throw error;
  }
  return data;
}

export function createStripeClient(secret) {
  return {
    configured: stripeConfigured(secret),
    createCheckoutSession(params) {
      return stripeForm(secret, '/checkout/sessions', params);
    },
    createCoupon(params) {
      return stripeForm(secret, '/coupons', params);
    },
    createPortalSession(params) {
      return stripeForm(secret, '/billing_portal/sessions', params);
    },
  };
}

export function verifyStripeSignature(rawBody, header, secret, now = Date.now()) {
  if (!secret) throw Object.assign(new Error('Webhook secret is not configured.'), { status: 503 });
  const parts = Object.fromEntries(String(header || '').split(',').map((piece) => {
    const [key, ...rest] = piece.split('=');
    return [key.trim(), rest.join('=')];
  }));
  const timestamp = Number(parts.t);
  const expected = parts.v1;
  if (!timestamp || !expected) throw Object.assign(new Error('Stripe signature is missing.'), { status: 400 });
  if (Math.abs(now / 1000 - timestamp) > 300) throw Object.assign(new Error('Stripe signature is too old.'), { status: 400 });
  const signed = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
  const a = Buffer.from(signed, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw Object.assign(new Error('Stripe signature is not valid.'), { status: 400 });
  }
  return JSON.parse(rawBody);
}

export function signStripePayload(rawBody, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
  return `t=${timestamp},v1=${v1}`;
}
