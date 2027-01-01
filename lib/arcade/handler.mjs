import { verifyStripeSignature } from '../pdf-signer/stripe.mjs';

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
  const prefix = '/api/arcade';
  const rest = path === prefix ? '' : path.startsWith(`${prefix}/`) ? path.slice(prefix.length + 1) : path.replace(/^\//, '');
  return rest.split('/').filter(Boolean);
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw Object.assign(new Error('Send a JSON body.'), { status: 400 });
  }
}

function originOf(request, runtime) {
  if (runtime.publicOrigin) return runtime.publicOrigin.replace(/\/$/, '');
  return new URL(request.url).origin;
}

export async function handleArcadeRequest(request, runtime) {
  if (!runtime?.ready) return json(503, { error: runtime?.reason || 'Arcade API is not configured.' });
  const url = new URL(request.url);
  const route = routeOf(url);
  const service = runtime.service;
  try {
    if (request.method === 'GET' && (route.length === 0 || route[0] === 'health')) {
      return json(200, { ok: true, flags: service.flags() });
    }
    if (request.method === 'GET' && route[0] === 'catalog') {
      return json(200, service.catalog());
    }
    if (request.method === 'POST' && route[0] === 'session') {
      const body = await readJson(request);
      return json(200, await service.startSession(body.email));
    }
    if (request.method === 'GET' && route[0] === 'me') {
      return json(200, await service.me(bearer(request)));
    }
    if (request.method === 'POST' && route[0] === 'profile') {
      const body = await readJson(request);
      return json(200, await service.setDisplayName(bearer(request), body.displayName));
    }
    if (request.method === 'POST' && route[0] === 'points') {
      return json(200, await service.awardPoints(bearer(request), await readJson(request)));
    }
    if (request.method === 'GET' && route[0] === 'certificates' && route[1]) {
      return json(200, await service.lookupCertificate(route[1]));
    }
    if (request.method === 'GET' && route[0] === 'certificates') {
      return json(200, await service.listCertificates(bearer(request)));
    }
    if (request.method === 'POST' && route[0] === 'unlock') {
      const body = await readJson(request);
      if (body.pay === 'cash' || body.pay === 'credit') {
        return json(200, await service.unlockWithCredit(bearer(request), body.itemId));
      }
      return json(200, await service.unlockWithPoints(bearer(request), body.itemId));
    }
    if (request.method === 'POST' && route[0] === 'checkout') {
      const body = await readJson(request);
      const origin = originOf(request, runtime);
      return json(200, await service.startCashCheckout(bearer(request), {
        itemId: body.itemId,
        successUrl: `${origin}/arcade/store?unlocked=1`,
        cancelUrl: `${origin}/arcade/store`,
      }));
    }
    if (request.method === 'POST' && route[0] === 'billing' && route[1] === 'webhook') {
      const raw = Buffer.from(await request.arrayBuffer()).toString('utf8');
      const event = verifyStripeSignature(raw, request.headers.get('stripe-signature'), runtime.webhookSecret);
      return json(200, await service.handleCashEvent(event));
    }
    if (request.method === 'GET' && route[0] === 'chat') return json(200, await service.listChat(bearer(request)));
    if (request.method === 'POST' && route[0] === 'chat') {
      const body = await readJson(request);
      return json(200, await service.postChat(bearer(request), body.text));
    }
    if (request.method === 'GET' && route[0] === 'blog') return json(200, await service.listBlog(bearer(request)));
    if (request.method === 'POST' && route[0] === 'blog') {
      return json(200, await service.postBlog(bearer(request), await readJson(request)));
    }
    if (request.method === 'GET' && route[0] === 'clans') return json(200, await service.listClans(bearer(request)));
    if (request.method === 'POST' && route[0] === 'clans') {
      const body = await readJson(request);
      return json(200, await service.createClan(bearer(request), body.name));
    }
    if (request.method === 'POST' && route[0] === 'lobby') return json(200, await service.joinLobby(bearer(request)));
    if (request.method === 'POST' && route[0] === 'report') {
      return json(200, await service.reportContent(bearer(request), await readJson(request)));
    }
    if (request.method === 'POST' && route[0] === 'block') {
      const body = await readJson(request);
      return json(200, await service.blockPlayer(bearer(request), body.email));
    }
    if (request.method === 'POST' && route[0] === 'admin' && route[1] === 'remove') {
      return json(200, await service.adminRemove(bearer(request), await readJson(request)));
    }
    return json(404, { error: 'Unknown arcade route.' });
  } catch (error) {
    const status = Number(error.status) || 500;
    return json(status, { error: error.message || 'Arcade request failed.' });
  }
}
