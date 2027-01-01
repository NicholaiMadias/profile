import assert from 'node:assert/strict';
import test from 'node:test';
import { generateEncryptionKey, parseEncryptionKey } from '../lib/pdf-signer/crypto.mjs';
import { createMemoryRecords } from '../lib/pdf-signer/record-store.mjs';
import { createArcadeService } from '../lib/arcade/service.mjs';
import { evaluateMilestones } from '../lib/arcade/milestones.mjs';
import { isCertificateCode } from '../lib/arcade/certificates.mjs';
import { handleArcadeRequest } from '../lib/arcade/handler.mjs';
import { itemById } from '../lib/arcade/catalog.mjs';

function harness() {
  const records = createMemoryRecords();
  const key = parseEncryptionKey(generateEncryptionKey());
  const service = createArcadeService({
    records,
    encryptionKey: key,
    env: {},
    now: () => new Date('2027-01-15T12:00:00.000Z'),
  });
  return { records, service };
}

test('milestone evaluation uses server play records only', () => {
  const none = evaluateMilestones({ awards: [] });
  assert.equal(none.length, 0);
  const tower = evaluateMilestones({
    awards: [{ game: 'tower-defense', score: 300, detail: '', progress: 0 }],
  });
  assert.deepEqual(tower.map((item) => item.id).sort(), ['tower-all', 'tower-stage1']);
  const lockdown = evaluateMilestones({
    awards: [
      { game: 'lockdown', score: 1 },
      { game: 'lockdown', score: 2 },
    ],
  });
  assert.equal(lockdown.some((item) => item.achievement === 'Completed both levels'), true);
  const forgedLocal = evaluateMilestones({
    awards: [],
    certificates: [{ code: 'ARC-FFFFFFFFFFFFFFFFFFFF', achievement: 'Completed all levels' }],
  });
  assert.equal(forgedLocal.length, 0);
});

test('earned milestones issue a lookup code and reject forged codes', async () => {
  const { service } = harness();
  const session = await service.startSession('pilot@example.com');
  await service.setDisplayName(session.token, 'Relay Ace');
  const award = await service.awardPoints(session.token, {
    game: 'lockdown',
    score: 2,
    durationMs: 20000,
    eventId: 'lockdown-2',
  });
  assert.equal(award.certificates.length >= 1, true);
  const issued = award.certificates.find((item) => item.achievement === 'Completed both levels');
  assert.equal(Boolean(issued), true);
  assert.equal(isCertificateCode(issued.code), true);
  assert.equal(issued.displayName, 'Relay Ace');
  const looked = await service.lookupCertificate(issued.code);
  assert.equal(looked.gameName, 'LOCKDOWN: Signal Lost');
  assert.equal(looked.achievement, 'Completed both levels');
  await assert.rejects(() => service.lookupCertificate('ARC-FFFFFFFFFFFFFFFFFFFF'), /not valid/);
  await assert.rejects(() => service.lookupCertificate('forged-from-localstorage'), /not valid/);
  const listed = await service.listCertificates(session.token);
  assert.equal(listed.certificates.some((item) => item.code === issued.code), true);
});

test('certificates cannot be bought and handler lookup rejects unknown codes', async () => {
  assert.equal(itemById('certificate'), null);
  const { service } = harness();
  const runtime = { ready: true, service, webhookSecret: '', publicOrigin: 'https://nicholai.online' };
  const catalog = await handleArcadeRequest(new Request('https://nicholai.online/api/arcade/catalog'), runtime);
  const body = await catalog.json();
  assert.equal(body.rules.certificatesCanBeBought, false);
  assert.equal(body.rules.certificatesFromPlayOnly, true);
  const session = await service.startSession('buyer@example.com');
  await assert.rejects(
    () => service.startCashCheckout(session.token, {
      itemId: 'certificate',
      successUrl: 'https://example.com/ok',
      cancelUrl: 'https://example.com/no',
    }),
    /Unknown store item/,
  );
  const forged = await handleArcadeRequest(
    new Request('https://nicholai.online/api/arcade/certificates/ARC-00000000000000000000'),
    runtime,
  );
  assert.equal(forged.status, 404);
  const junk = await handleArcadeRequest(
    new Request('https://nicholai.online/api/arcade/certificates/not-a-real-code'),
    runtime,
  );
  assert.equal(junk.status, 404);
});
