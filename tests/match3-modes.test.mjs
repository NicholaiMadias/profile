import assert from "node:assert/strict";
import test from "node:test";
import { GEMS, resolveCascades } from "../lib/games/match3/engine.ts";
import { blitzResult, missionFor, missionResult, BLITZ_TARGET, MISSION_CLEARS } from "../lib/games/match3/modes.mjs";

test("tile missions rotate through the existing Code Matrix tile names", () => {
  const names = GEMS.map((gem) => gem.name);
  assert.deepEqual(names, ["Signal", "Star", "Heart", "Grace", "Core"]);
  assert.equal(missionFor(0, GEMS).name, "Signal");
  assert.equal(missionFor(1, GEMS).id, "gold");
  assert.equal(missionFor(5, GEMS).name, "Signal");
  assert.equal(missionFor(0, GEMS).clears, MISSION_CLEARS);
});

test("signal blitz reports the score against the fixed target", () => {
  assert.equal(blitzResult(BLITZ_TARGET).won, true);
  assert.match(blitzResult(100).message, /100 points/);
  assert.equal(blitzResult(100).won, false);
});

test("a mission ends when the named tile count is met or the moves run out", () => {
  const win = missionResult({ cleared: 12, needed: 12, movesLeft: 4, name: "Signal" });
  assert.equal(win.won, true);
  const loss = missionResult({ cleared: 3, needed: 12, movesLeft: 0, name: "Star" });
  assert.equal(loss.won, false);
  assert.match(loss.message, /3 of 12 Star/);
  assert.equal(missionResult({ cleared: 1, needed: 12, movesLeft: 5, name: "Core" }).done, false);
});

test("cascade clearing counts the tiles that left the board", () => {
  const grid = Array.from({ length: 7 }, () => Array(7).fill("cyan"));
  const result = resolveCascades(grid, () => 0);
  assert.ok((result.cleared.cyan ?? 0) >= 3);
});
