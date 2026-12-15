import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  applyFeedback,
  blankMemory,
  blankRivalMemory,
  chooseLane,
  learnFromWave,
  measureLanes,
  memorySummary,
  parseIntent,
  planAttack,
  projectGoals,
  propose,
} from "../public/arcade/grovehold-game/ai.js";
import {
  countBuildings,
  createGame,
  dismissSuggestion,
  issueCommand,
  placeBuilding,
  placementError,
  spawnEnemy,
  step,
} from "../public/arcade/grovehold-game/sim.js";

test("chat phrases map to teammate intents and a side of the map", () => {
  assert.deepEqual(parseIntent("Please gather timber"), {
    intent: "gather_timber",
    side: null,
  });
  assert.deepEqual(parseIntent("build a scout post"), {
    intent: "build_scout",
    side: null,
  });
  assert.deepEqual(parseIntent("go scout the west"), {
    intent: "scout",
    side: "W",
  });
  assert.deepEqual(parseIntent("hold the north"), {
    intent: "build_wall",
    side: "N",
  });
  assert.deepEqual(parseIntent("repair the palisade"), {
    intent: "repair",
    side: null,
  });
  assert.equal(parseIntent("hello there").intent, null);
});

test("accepted and rejected suggestions change what a teammate offers", () => {
  const state = createGame({ mode: "defense", seed: 3 });
  state.resources.timber = 400;
  state.resources.stone = 400;
  const first = propose(state, "bram");
  assert.ok(first);
  const note = applyFeedback(state.memory.bram, {
    type: first.type,
    c: first.c,
    r: first.r,
    side: first.lane,
    accepted: false,
  });
  assert.match(note, /turned down/);
  const second = propose(state, "bram");
  assert.ok(second);
  assert.notEqual(
    `${first.type}:${first.c}:${first.r}`,
    `${second.type}:${second.c}:${second.r}`,
  );
  state.memory.sera.typeWeight.tower = -12;
  state.memory.sera.typeWeight.ballista = -12;
  const safer = propose(state, "sera");
  assert.equal(safer?.type, "wall");
  assert.match(memorySummary(state.memory.sera), /Avoids/);
  const liked = blankMemory();
  applyFeedback(liked, { type: "farm", side: "E", c: 1, r: 1, accepted: true });
  applyFeedback(liked, { type: "farm", side: "E", c: 2, r: 1, accepted: true });
  assert.match(memorySummary(liked), /Likes farm/);
  assert.match(memorySummary(liked), /east/);
});

test("rival factions take the thin lane and remember a lane that held", () => {
  const lanes = [
    { id: "N", defense: 10 },
    { id: "E", defense: 20 },
    { id: "S", defense: 30 },
    { id: "W", defense: 40 },
  ];
  assert.equal(chooseLane("ashfen", lanes, null).lane, "N");
  assert.equal(chooseLane("mire", lanes, "N").lane, "E");
  assert.equal(
    chooseLane(
      "mire",
      [
        { id: "N", defense: 5 },
        { id: "E", defense: 80 },
        { id: "S", defense: 70 },
        { id: "W", defense: 90 },
      ],
      "N",
    ).lane,
    "N",
  );
  let memory = blankRivalMemory();
  assert.equal(planAttack("ashfen", lanes, memory).lane, "N");
  memory = learnFromWave(memory, "N", 0);
  assert.equal(memory.note, "costly");
  assert.equal(planAttack("ashfen", lanes, memory).lane, "E");
});

test("placing a watchtower makes that approach more expensive to scout", () => {
  const state = createGame({ mode: "defense", seed: 2 });
  const before = measureLanes(state).find((lane) => lane.id === "N").defense;
  state.resources.timber = 80;
  state.resources.stone = 40;
  const placed = placeBuilding(state, "tower", 8, 1);
  assert.equal(placed.ok, true);
  const after = measureLanes(state).find((lane) => lane.id === "N").defense;
  assert.ok(after > before);
  state.resources.timber = 400;
  state.resources.stone = 400;
  for (const [c, r] of [
    [4, 1],
    [8, 1],
    [12, 1],
    [3, 0],
    [6, 0],
    [9, 0],
    [12, 0],
  ]) {
    placeBuilding(state, "tower", c, r);
    placeBuilding(state, "wall", c, Math.min(2, r + 1));
  }
  state.wave.timer = 1;
  step(state);
  assert.equal(state.wave.phase, "scout");
  assert.notEqual(state.wave.lane, "N");
});

test("walls cost timber, water refuses foundations, and a sealed hearth is attacked at the wall", () => {
  const state = createGame({ mode: "coop", seed: 1 });
  const timber = state.resources.timber;
  assert.equal(placeBuilding(state, "wall", 10, 6).ok, true);
  assert.equal(state.resources.timber, timber - 6);
  assert.match(placementError(state, "wall", 1, 10), /water/i);
  state.resources.timber = 80;
  for (const [c, r] of [
    [state.hearth.c - 1, state.hearth.r],
    [state.hearth.c + 1, state.hearth.r],
    [state.hearth.c, state.hearth.r - 1],
    [state.hearth.c, state.hearth.r + 1],
  ]) {
    assert.equal(placeBuilding(state, "wall", c, r).ok, true);
  }
  const wallHp = state.grid[state.hearth.r - 1][state.hearth.c].building.hp;
  spawnEnemy(state, "raider", state.hearth.c, state.hearth.r - 3);
  for (let i = 0; i < 80; i += 1) step(state);
  assert.ok(
    state.grid[state.hearth.r - 1][state.hearth.c].building.hp < wallHp,
  );
  assert.equal(state.hearth.hp, state.hearth.maxHp);
  const raid = createGame({ mode: "coop", seed: 1 });
  spawnEnemy(raid, "raider", raid.hearth.c, raid.hearth.r);
  step(raid);
  assert.ok(raid.hearth.hp < raid.hearth.maxHp);
});

test("a gather command brings timber back to the stores", () => {
  const state = createGame({ mode: "coop", seed: 4 });
  const before = state.resources.timber;
  const result = issueCommand(state, "bram", "gather_timber", null);
  assert.equal(result.ok, true);
  for (let i = 0; i < 250 && state.resources.timber === before; i += 1)
    step(state);
  assert.ok(state.resources.timber > before);
});

test("co-op victory is the shared project, and a dismissal is remembered", () => {
  const state = createGame({ mode: "coop", seed: 5 });
  state.resources.timber = 400;
  state.resources.stone = 400;
  const idea = propose(state, "sera");
  state.suggestions.unshift({
    ...idea,
    id: 99,
    status: "open",
    born: 0,
    manualOnly: true,
    mateId: "sera",
  });
  assert.equal(dismissSuggestion(state, 99).ok, true);
  assert.match(state.memory.sera.notes[0], /turned down/);
  const need = [
    "farm",
    "farm",
    "camp",
    "quarry",
    "scout",
    "tower",
    "tower",
    ...Array.from({ length: 8 }, () => "wall"),
  ];
  let placed = 0;
  for (let r = 0; r < state.rows && placed < need.length; r += 1) {
    for (let c = 0; c < state.cols && placed < need.length; c += 1) {
      if (placeBuilding(state, need[placed], c, r).ok) placed += 1;
    }
  }
  assert.equal(placed, need.length);
  state.resources.timber = 20;
  state.resources.food = 24;
  assert.equal(
    projectGoals(state).every((goal) => goal.done),
    true,
  );
  step(state);
  assert.equal(state.outcome, "victory");
  assert.equal(countBuildings(state, "farm"), 2);
});

test("the static game uses clean absolute URLs and original synthesized audio only", async () => {
  const html = await readFile(
    new URL("../public/arcade/grovehold-game/index.html", import.meta.url),
    "utf8",
  );
  const source = await readFile(
    new URL("../public/arcade/grovehold-game/audio.js", import.meta.url),
    "utf8",
  );
  assert.match(html, /src="\/arcade\/grovehold-game\/main\.js"/);
  assert.match(html, /href="\/arcade\/grovehold-game\/grovehold\.css"/);
  assert.doesNotMatch(html, /index\.html/);
  assert.doesNotMatch(`${html}\n${source}`, /\.mp3|amazing-grace|nintendo/i);
  assert.match(source, /Oscillator/);
});
