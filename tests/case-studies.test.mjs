import assert from "node:assert/strict";
import test from "node:test";
import { caseStudies } from "../lib/case-studies.ts";
import { certifications } from "../lib/certifications.ts";

test("case studies stay grounded and link to a real page or repository", () => {
  const slugs = caseStudies.map((study) => study.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const study of caseStudies) {
    assert.ok(study.problem.length > 0, study.slug);
    assert.ok(study.approach.length > 0, study.slug);
    assert.ok(study.outcome.length > 0, study.slug);
    assert.ok(study.links.length > 0, study.slug);
    for (const link of study.links) {
      assert.match(link.href, /^(https:\/\/|\/)/, link.href);
      assert.ok(link.label.trim(), link.href);
    }
    const outcome = study.outcome.join(" ");
    assert.equal(/\d+%/.test(outcome), false, `${study.slug} invents a percentage`);
  }
});

test("certifications are a configurable list of named credentials", () => {
  assert.ok(Array.isArray(certifications));
  for (const item of certifications) {
    assert.ok(item.name.trim());
    assert.ok(item.issuer.trim());
  }
});
