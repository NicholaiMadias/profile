import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const bank = JSON.parse(readFileSync(new URL("../public/rcfe-question-bank.json", import.meta.url), "utf8"));

test("RCFE practice includes independently sourced numbers and deadlines", () => {
  const sourced = bank.filter(q => typeof q.referenceUrl === "string");
  assert.ok(sourced.length >= 20);
  for (const q of sourced) {
    const url = new URL(q.referenceUrl);
    assert.equal(url.protocol, "https:");
    assert.ok(["www.cdss.ca.gov", "govt.westlaw.com"].includes(url.hostname));
    assert.equal(new Set([q.correct, ...q.wrong]).size, 4, q.id);
    assert.ok(q.explanation.length > 30, q.id);
  }
  const bySection = (section, answer) => sourced.some(q => q.reference.includes(section) && q.correct.includes(answer));
  assert.ok(bySection("87555(b)(26)", "one week"));
  assert.ok(bySection("87211(a)(1)", "seven days"));
  assert.ok(bySection("87506(e)", "three years"));
});
