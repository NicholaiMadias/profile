import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const faq = 'https://www.cdss.ca.gov/inforesources/cdss-programs/community-care-licensing/administrator-certification/administrator-information/exams/exam-faq';
for (const prefix of ['rcfe', 'arf']) {
  const bank = JSON.parse(readFileSync(new URL(`../public/${prefix}-question-bank.json`, import.meta.url), 'utf8'));
  test(`${prefix.toUpperCase()} filing questions use the notice-based 30-day deadline`, () => {
    assert.equal(bank.length, 100);
    assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
    const ids = prefix === 'rcfe' ? ['rcfe-008', 'rcfe-033'] : ['arf-008'];
    for (const id of ids) {
      const q = bank.find(item => item.id === id);
      assert.ok(q, id);
      if (id.endsWith("-008")) {
        assert.match(q.question, /30-day.*period/i);
        assert.equal(q.correct, "Receipt of the passing notice.");
        assert.ok(q.wrong.includes("The exam date, even if notification is later."));
      } else {
        assert.match(q.question, /notif/i);
        assert.match(q.correct, /30 days after notification of passing/i);
      }
      assert.equal(new Set([q.correct, ...q.wrong]).size, 4, id);
      assert.match(q.explanation, /notif/i);
      assert.ok(q.reference.includes(faq) || q.referenceUrl === faq, id);
    }
  });
}
