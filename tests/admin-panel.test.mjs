import test from "node:test";
import assert from "node:assert/strict";
import { COMMANDS, PUBLIC_ROUTES, plan } from "../app/admin/panel-data.mjs";

test("routing cutoff is strictly more than 50% remaining", () => {
  assert.deepEqual(plan("team", 50).mix, [
    ["Luna Light", 50],
    ["Terra Light", 50],
  ]);
  assert.deepEqual(plan("team", 51).mix, [
    ["Luna Light", 35],
    ["Terra Light", 25],
    ["Terra", 25],
    ["Sol", 10],
    ["Astra", 5],
  ]);
  assert.deepEqual(plan("quick", 100).mix, [
    ["Luna Light", 50],
    ["Terra Light", 50],
  ]);
  assert.deepEqual(plan("replay", 100).mix, []);
  assert.deepEqual(plan("luna", 100).mix, [["Luna Light", 100]]);
});

test("status routes are fixed and the CLI uses literal local commands", () => {
  assert.deepEqual(
    PUBLIC_ROUTES.map((x) => x.path),
    ["/admin", "/nexus-browser", "/tools"],
  );
  assert.equal(
    COMMANDS.windows.check,
    "py -3 workflow_benchmark.py --replay-only",
  );
  assert.match(COMMANDS.unix.setup, /\npython3 server\.py$/);
  assert.doesNotMatch(JSON.stringify(COMMANDS), /https?:|API_KEY|TOKEN/i);
});
