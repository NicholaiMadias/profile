import { EnvelopeError } from './envelope.mjs';
import { MAX_PDF_BYTES } from './limits.mjs';
import { verifyStripeSignature } from './stripe.mjs';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function bearer(request) {
  const header = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match ? match[1] : '';
}

function routeOf(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const prefix = '/api/pdf-signer';
  const rest = path === prefix ? '' : path.startsWith(`${prefix}/`) ? path.slice(prefix.length + 1) : path.replace(/^\//, '');
  return rest.split('/').filter(Boolean);
}

async function readJson(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_PDF_BYTES * 2) throw new EnvelopeError(413, 'The request is too large.');
  try {
    return await request.json();
  } catch {
    throw new EnvelopeError(400, 'Send a JSON body.');
  }
}

function pdfResponse(filename, bytes) {
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${filename.replace(/"/g, '')}"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function originOf(request, runtime) {
  return runtime.publicOrigin || new URL(request.url).origin;
}

export async function handlePdfSignerRequest(request, runtime) {
  const url = new URL(request.url);
  const parts = routeOf(url);
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { Allow: 'GET,POST,DELETE,OPTIONS', 'cache-control': 'no-store' },
    });
  }

  if (parts[0] === 'health' || (parts.length === 0 && method === 'GET')) {
    return json(200, {
      ok: true,
      ready: Boolean(runtime.ready),
      store: runtime.storeKind || null,
      retentionDays: runtime.retentionDays || null,
      reason: runtime.ready ? null : runtime.reason,
    });
  }

  try {
    if (parts[0] === 'billing' && runtime.billing) {
      if (method === 'GET' && parts[1] === 'catalog') {
        return json(200, await runtime.billing.catalog());
      }
      if (method === 'POST' && parts[1] === 'entitlement') {
        const body = await readJson(request);
        return json(200, await runtime.billing.entitlement(body.email));
      }
      if (method === 'POST' && parts[1] === 'checkout') {
        const body = await readJson(request);
        const origin = originOf(request, runtime);
        return json(200, await runtime.billing.startCheckout({
          email: body.email,
          productId: body.productId,
          successUrl: `${origin}/pdf-signer/pricing?paid=1`,
          cancelUrl: `${origin}/pdf-signer/pricing?canceled=1`,
        }));
      }
      if (method === 'POST' && parts[1] === 'portal') {
        const body = await readJson(request);
        const origin = originOf(request, runtime);
        return json(200, await runtime.billing.startPortal({
          email: body.email,
          returnUrl: `${origin}/pdf-signer/pricing`,
        }));
      }
      if (method === 'POST' && parts[1] === 'webhook') {
        const raw = await request.text();
        const event = verifyStripeSignature(raw, request.headers.get('stripe-signature'), runtime.productWebhookSecret);
        return json(200, await runtime.billing.handleProductEvent(event));
      }
    }

    if (parts[0] === 'donations' && runtime.billing) {
      if (method === 'POST' && parts[1] === 'checkout') {
        const body = await readJson(request);
        const origin = originOf(request, runtime);
        return json(200, await runtime.billing.startDonation({
          email: body.email,
          amountCents: body.amountCents,
          successUrl: `${origin}/pdf-signer/pricing?donated=1`,
          cancelUrl: `${origin}/pdf-signer/pricing?canceled=1`,
        }));
      }
      if (method === 'POST' && parts[1] === 'webhook') {
        const raw = await request.text();
        const event = verifyStripeSignature(raw, request.headers.get('stripe-signature'), runtime.donationWebhookSecret);
        return json(200, await runtime.billing.handleDonationEvent(event));
      }
    }
  } catch (error) {
    const status = error.status || 500;
    return json(status, { error: error.message || 'Billing request failed.' });
  }

  if (!runtime.ready) return json(503, { error: runtime.reason || 'The signing service is not configured.' });

  try {
    if ((method === 'POST' || method === 'GET') && parts[0] === 'cleanup') {
      const secret = runtime.cronSecret;
      const provided = bearer(request) || url.searchParams.get('secret') || '';
      if (!secret || provided !== secret) throw new EnvelopeError(401, 'Cleanup is not authorized.');
      return json(200, await runtime.service.expireDue());
    }

    if (method === 'POST' && parts[0] === 'envelopes' && parts.length === 1) {
      const body = await readJson(request);
      if (runtime.billing) {
        if (!body.senderEmail) throw new EnvelopeError(400, 'Enter your email so the free monthly limit can be applied.');
        await runtime.billing.assertCanCreateRequest(body.senderEmail);
      }
      const pdfBytes = Buffer.from(String(body.pdfBase64 || ''), 'base64');
      const created = await runtime.service.create({
        pdfBytes,
        filename: body.filename,
        signers: body.signers,
        fields: body.fields,
        senderEmail: body.senderEmail,
      });
      if (runtime.billing && body.senderEmail) await runtime.billing.recordRequest(body.senderEmail);
      return json(201, created);
    }

    const id = parts[1];
    if (parts[0] !== 'envelopes' || !/^[a-f0-9]{32}$/.test(id || '')) {
      throw new EnvelopeError(404, 'Unknown signing endpoint.');
    }

    if (method === 'GET' && parts.length === 2) {
      return json(200, await runtime.service.status(id, bearer(request)));
    }
    if (method === 'GET' && parts[2] === 'signer') {
      return json(200, await runtime.service.signerView(id, bearer(request)));
    }
    if (method === 'GET' && parts[2] === 'document') {
      const file = await runtime.service.documentForSender(id, bearer(request));
      return pdfResponse(file.filename, file.bytes);
    }
    if (method === 'POST' && parts[2] === 'sign') {
      const body = await readJson(request);
      return json(200, await runtime.service.sign(id, bearer(request), body.values));
    }
    if (method === 'GET' && parts[2] === 'completed') {
      const file = await runtime.service.completed(id, bearer(request));
      return pdfResponse(file.filename, file.bytes);
    }
    if (method === 'DELETE' && parts.length === 2) {
      return json(200, await runtime.service.remove(id, bearer(request)));
    }
    throw new EnvelopeError(405, 'That action is not supported.');
  } catch (error) {
    if (error instanceof EnvelopeError) return json(error.status, { error: error.message });
    if (error.status) return json(error.status, { error: error.message });
    console.error('pdf-signer error', error?.name || 'Error');
    return json(500, { error: 'The signing service could not complete that request.' });
  }
}
