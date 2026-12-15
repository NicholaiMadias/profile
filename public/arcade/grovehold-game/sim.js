/**
 * Grovehold simulation: economy, building, teammates, and waves.
 * Copyright 2026 Nicholai Madias. Apache License 2.0.
 */

import {
  BUILDINGS,
  COLS,
  HEARTH,
  MATE_IDS,
  MATES,
  ROWS,
  SIDE_NAME,
  applyFeedback,
  blankMemory,
  blankRivalMemory,
  cellBuildable,
  labelOf,
  laneOf,
  learnFromWave,
  measureLanes,
  parseIntent,
  planAttack,
  projectComplete,
  propose,
  scoutReport,
  speak,
} from "./ai.js";

export {
  BUILDINGS,
  MATE_IDS,
  MATES,
  SIDE_NAME,
  labelOf,
  measureLanes,
  memorySummary,
  parseIntent,
  projectGoals,
} from "./ai.js";

const GROVES = [
  [1, 1],
  [3, 2],
  [5, 1],
  [10, 1],
  [13, 2],
  [14, 4],
  [1, 7],
  [4, 10],
  [11, 10],
  [14, 9],
  [8, 11],
  [2, 4],
];

const ROCKS = [
  [12, 2],
  [2, 8],
  [14, 7],
  [9, 10],
  [4, 3],
  [11, 4],
];

const POND = [
  [1, 10],
  [2, 10],
  [1, 11],
  [2, 11],
];

const STARTS = {
  menu: { timber: 26, stone: 14, food: 16 },
  tutorial: { timber: 4, stone: 8, food: 12 },
  coop: { timber: 26, stone: 14, food: 16 },
  defense: { timber: 30, stone: 16, food: 18 },
};

const ENEMIES = {
  raider: { hp: 26, speed: 0.075, damage: 8, cooldown: 12 },
  brute: { hp: 78, speed: 0.048, damage: 16, cooldown: 14 },
  skirmisher: { hp: 16, speed: 0.1, damage: 5, cooldown: 10 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeGrid(rng) {
  const grid = [];
  for (let r = 0; r < ROWS; r += 1) {
    const row = [];
    for (let c = 0; c < COLS; c += 1) {
      row.push({ terrain: "grass", stock: 0, stockMax: 0, building: null });
    }
    grid.push(row);
  }
  for (const [c, r] of POND) {
    grid[r][c].terrain = "water";
  }
  let groves = 0;
  for (const [c, r] of shuffle(GROVES, rng)) {
    if (groves >= 6) break;
    if (grid[r][c].terrain !== "grass") continue;
    grid[r][c].terrain = "grove";
    grid[r][c].stock = 40;
    grid[r][c].stockMax = 40;
    groves += 1;
  }
  let rocks = 0;
  for (const [c, r] of shuffle(ROCKS, rng)) {
    if (rocks >= 4) break;
    if (grid[r][c].terrain !== "grass") continue;
    grid[r][c].terrain = "rock";
    grid[r][c].stock = 32;
    grid[r][c].stockMax = 32;
    rocks += 1;
  }
  const hearthCell = grid[HEARTH.r][HEARTH.c];
  hearthCell.terrain = "grass";
  hearthCell.building = { type: "hearth", hp: 150, maxHp: 150, cooldown: 0 };
  return grid;
}

function pushLog(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 16);
}

export function createGame({ mode = "menu", seed = 1 } = {}) {
  const rng = mulberry32(seed);
  const grid = makeGrid(rng);
  const resources = { ...STARTS[mode] };
  return {
    mode,
    seed,
    tick: 0,
    paused: false,
    cols: COLS,
    rows: ROWS,
    grid,
    hearth: { c: HEARTH.c, r: HEARTH.r, hp: 150, maxHp: 150 },
    resources,
    teammates: MATE_IDS.map((id, index) => ({
      id,
      c: HEARTH.c + [-1, 1, 0][index],
      r: HEARTH.r + [1, 1, -1][index],
      task: null,
      cooldown: 0,
      say: openingLine(id),
    })),
    memory: {
      bram: blankMemory(),
      sera: blankMemory(),
      pell: blankMemory(),
    },
    suggestions: [],
    enemies: [],
    shots: [],
    fx: [],
    log: ["The hearth is lit."],
    flags: { gathered: false, judged: false },
    playerCd: 0,
    seq: 1,
    autonomy: mode === "coop" || mode === "defense",
    thinkCursor: 0,
    nextThink: 40,
    outcome: null,
    wave: {
      phase: mode === "defense" ? "build" : "peace",
      timer: mode === "defense" ? 260 : 0,
      number: 1,
      cleared: 0,
      lane: null,
      faction: null,
      damageTaken: 0,
      queue: [],
      spawnCd: 0,
      report: "",
    },
    rival: {
      ashfen: blankRivalMemory(),
      mire: blankRivalMemory(),
    },
    selectedMate: "bram",
  };
}

function openingLine(id) {
  if (id === "bram")
    return "Tell me what to raise. I'll remember what you refuse.";
  if (id === "sera") return "Point me at a gap. Towers and walls are my work.";
  return "I'll watch the tree line. Send me if you want eyes out.";
}

function syncHearth(state) {
  const building = state.grid[state.hearth.r][state.hearth.c].building;
  state.hearth.hp = building.hp;
  state.hearth.maxHp = building.maxHp;
}

function affordError(state, type) {
  const cost = BUILDINGS[type].cost;
  if ((cost.timber ?? 0) > state.resources.timber) return "Not enough timber.";
  if ((cost.stone ?? 0) > state.resources.stone) return "Not enough stone.";
  return null;
}

export function placementError(state, type, c, r) {
  if (!BUILDINGS[type]) return "Unknown building.";
  if (!cellBuildable(state, c, r)) {
    if (c < 0 || r < 0 || c >= state.cols || r >= state.rows)
      return "Off the map.";
    const cell = state.grid[r][c];
    if (cell.terrain === "water")
      return "That water will not take a foundation.";
    if (cell.terrain === "grove" || cell.terrain === "rock")
      return "Gather that ground, don't build on it.";
    if (cell.building) return "Something already stands there.";
    return "Can't build there.";
  }
  return affordError(state, type);
}

export function placeBuilding(state, type, c, r) {
  const reason = placementError(state, type, c, r);
  if (reason) return { ok: false, reason };
  const cost = BUILDINGS[type].cost;
  state.resources.timber -= cost.timber ?? 0;
  state.resources.stone -= cost.stone ?? 0;
  const spec = BUILDINGS[type];
  state.grid[r][c].building = {
    type,
    hp: spec.hp,
    maxHp: spec.hp,
    cooldown: 0,
  };
  state.fx.push({ kind: "place", c, r, life: 8 });
  return { ok: true };
}

export function countBuildings(state, type) {
  let count = 0;
  for (const row of state.grid) {
    for (const cell of row) if (cell.building?.type === type) count += 1;
  }
  return count;
}

function nearestResource(state, mate, terrain, side) {
  let best = null;
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const cell = state.grid[r][c];
      if (cell.terrain !== terrain || cell.stock <= 0) continue;
      const lane = laneOf(c, r, state.cols, state.rows);
      let dist = Math.hypot(c - mate.c, r - mate.r);
      if (side && lane !== side) dist += 6;
      if (!best || dist < best.dist) best = { c, r, dist };
    }
  }
  return best;
}

function mostDamaged(state) {
  let best = null;
  const hearth = state.grid[state.hearth.r][state.hearth.c].building;
  if (hearth.hp < hearth.maxHp) {
    best = {
      c: state.hearth.c,
      r: state.hearth.r,
      missing: hearth.maxHp - hearth.hp,
    };
  }
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const building = state.grid[r][c].building;
      if (!building || building.hp >= building.maxHp) continue;
      const missing = building.maxHp - building.hp;
      if (!best || missing > best.missing) best = { c, r, missing };
    }
  }
  return best;
}

function edgeTarget(state, lane) {
  const spots = [];
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (laneOf(c, r) !== lane) continue;
      if (state.grid[r][c].terrain === "water") continue;
      const edge =
        (lane === "N" && r <= 1) ||
        (lane === "S" && r >= state.rows - 2) ||
        (lane === "W" && c <= 1) ||
        (lane === "E" && c >= state.cols - 2);
      if (edge) spots.push({ c, r });
    }
  }
  spots.sort(
    (a, b) => Math.hypot(a.c - 7, a.r - 5) - Math.hypot(b.c - 7, b.r - 5),
  );
  return spots[Math.floor(spots.length / 2)] ?? { c: state.hearth.c, r: 0 };
}

export function issueCommand(state, mateId, intent, side) {
  const mate = state.teammates.find((entry) => entry.id === mateId);
  if (!mate || !intent) {
    if (mate) {
      mate.say = speak(mateId, "confused");
      pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    }
    return { ok: false, reason: "no-intent" };
  }
  if (intent === "wait") {
    mate.task = null;
    mate.say = speak(mateId, "wait");
    pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    return { ok: true };
  }
  if (intent === "gather_timber" || intent === "gather_stone") {
    const terrain = intent === "gather_timber" ? "grove" : "rock";
    const spot = nearestResource(state, mate, terrain, side);
    if (!spot) {
      mate.say =
        terrain === "grove" ? "The groves are spent." : "No loose stone left.";
      pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
      return { ok: false, reason: "none" };
    }
    mate.task = {
      kind: "gather",
      resource: terrain === "grove" ? "timber" : "stone",
      c: spot.c,
      r: spot.r,
    };
    mate.say = speak(mateId, intent);
    state.flags.gathered = true;
    pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    return { ok: true };
  }
  if (intent === "repair") {
    const spot = mostDamaged(state);
    if (!spot) {
      mate.say = "Nothing is broken.";
      pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
      return { ok: false, reason: "none" };
    }
    mate.task = { kind: "repair", c: spot.c, r: spot.r };
    mate.say = speak(mateId, "repair");
    pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    return { ok: true };
  }
  if (intent === "scout") {
    const lanes = measureLanes(state);
    const lane = side ?? [...lanes].sort((a, b) => a.defense - b.defense)[0].id;
    const spot = edgeTarget(state, lane);
    mate.task = { kind: "scout", c: spot.c, r: spot.r, lane };
    mate.say = speak(mateId, "scout");
    pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    return { ok: true };
  }
  if (intent.startsWith("build_")) {
    const type = intent.slice("build_".length);
    const spot = propose(state, mateId, {
      forceType: type,
      side,
      strictSide: Boolean(side),
      ignoreMemory: true,
    });
    if (!spot) {
      mate.say = speak(mateId, "none");
      pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
      return { ok: false, reason: "none" };
    }
    mate.task = { kind: "build", type, c: spot.c, r: spot.r };
    mate.say = speak(mateId, intent);
    pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
    return { ok: true };
  }
  mate.say = speak(mateId, "confused");
  pushLog(state, `${MATES[mateId].name}: ${mate.say}`);
  return { ok: false, reason: "unknown" };
}

export function handleChat(state, mateId, text) {
  const parsed = parseIntent(text);
  const result = issueCommand(state, mateId, parsed.intent, parsed.side);
  return { ...result, ...parsed };
}

export function addSuggestion(state, suggestion) {
  const id = ++state.seq;
  state.suggestions = state.suggestions.filter(
    (entry) => entry.status !== "open" || entry.mateId !== suggestion.mateId,
  );
  state.suggestions.unshift({
    ...suggestion,
    id,
    status: "open",
    born: state.tick,
    manualOnly: suggestion.manualOnly !== false,
  });
  state.suggestions = state.suggestions.slice(0, 12);
  return id;
}

export function acceptSuggestion(state, id, options = {}) {
  const suggestion = state.suggestions.find(
    (entry) => entry.id === id && entry.status === "open",
  );
  if (!suggestion) return { ok: false };
  suggestion.status = "accepted";
  const mate = state.teammates.find((entry) => entry.id === suggestion.mateId);
  mate.task = {
    kind: "build",
    type: suggestion.type,
    c: suggestion.c,
    r: suggestion.r,
  };
  mate.say = speak(suggestion.mateId, "accepted");
  state.flags.judged = true;
  let note = "";
  if (options.learn !== false) {
    note = applyFeedback(state.memory[suggestion.mateId], {
      type: suggestion.type,
      side: suggestion.lane,
      c: suggestion.c,
      r: suggestion.r,
      accepted: true,
    });
    pushLog(state, `${MATES[suggestion.mateId].name} remembers: ${note}`);
  }
  pushLog(state, `${MATES[suggestion.mateId].name}: ${mate.say}`);
  return { ok: true, note };
}

export function dismissSuggestion(state, id) {
  const suggestion = state.suggestions.find(
    (entry) => entry.id === id && entry.status === "open",
  );
  if (!suggestion) return { ok: false };
  suggestion.status = "dismissed";
  const note = applyFeedback(state.memory[suggestion.mateId], {
    type: suggestion.type,
    side: suggestion.lane,
    c: suggestion.c,
    r: suggestion.r,
    accepted: false,
  });
  const mate = state.teammates.find((entry) => entry.id === suggestion.mateId);
  mate.say = speak(suggestion.mateId, "dismissed");
  if (
    mate.task?.c === suggestion.c &&
    mate.task?.r === suggestion.r &&
    mate.task?.type === suggestion.type
  ) {
    mate.task = null;
  }
  state.flags.judged = true;
  pushLog(state, `${MATES[suggestion.mateId].name} remembers: ${note}`);
  return { ok: true, note };
}

export function playerHarvest(state, c, r) {
  if (state.playerCd > 0) return { ok: false, reason: "Catch your breath." };
  if (c < 0 || r < 0 || c >= state.cols || r >= state.rows)
    return { ok: false, reason: "Off the map." };
  const cell = state.grid[r][c];
  if (cell.terrain !== "grove" && cell.terrain !== "rock")
    return { ok: false, reason: "Nothing to gather there." };
  if (cell.stock <= 0) return { ok: false, reason: "This patch is spent." };
  const amount = Math.min(5, cell.stock);
  cell.stock -= amount;
  const resource = cell.terrain === "grove" ? "timber" : "stone";
  state.resources[resource] += amount;
  state.playerCd = 8;
  state.flags.gathered = true;
  state.fx.push({ kind: "float", c, r, life: 12, text: `+${amount}` });
  return { ok: true, resource, amount };
}

function moveToward(entity, c, r, speed) {
  const dx = c - entity.c;
  const dy = r - entity.r;
  const dist = Math.hypot(dx, dy);
  if (dist <= speed || dist === 0) {
    entity.c = c;
    entity.r = r;
    return true;
  }
  entity.c += (dx / dist) * speed;
  entity.r += (dy / dist) * speed;
  return false;
}

function assignGather(state, mate, terrain) {
  const spot = nearestResource(state, mate, terrain, null);
  if (!spot) return false;
  const resource = terrain === "grove" ? "timber" : "stone";
  mate.task = { kind: "gather", resource, c: spot.c, r: spot.r };
  mate.say = speak(
    mate.id,
    resource === "timber" ? "gather_timber" : "gather_stone",
  );
  return true;
}

function updateTeammates(state) {
  for (const mate of state.teammates) {
    if (mate.cooldown > 0) mate.cooldown -= 1;
    if (!mate.task && state.mode !== "tutorial") {
      if (state.resources.timber < 12) assignGather(state, mate, "grove");
      else if (state.resources.stone < 8 && mate.id !== "bram")
        assignGather(state, mate, "rock");
    }
    const task = mate.task;
    if (!task) continue;
    const arrived = moveToward(mate, task.c, task.r, 0.14);
    if (!arrived) continue;
    if (task.kind === "gather") {
      const enough = task.resource === "timber" ? 28 : 20;
      if (state.resources[task.resource] >= enough) {
        mate.task = null;
        mate.say = "Stores are up.";
        continue;
      }
      const cell = state.grid[task.r][task.c];
      const terrain = task.resource === "timber" ? "grove" : "rock";
      if (cell.terrain !== terrain || cell.stock <= 0) {
        mate.task = null;
        mate.say = "That patch is spent.";
        continue;
      }
      if (mate.cooldown <= 0) {
        const amount = Math.min(4, cell.stock);
        cell.stock -= amount;
        state.resources[task.resource] += amount;
        mate.cooldown = 14;
        state.flags.gathered = true;
        state.fx.push({
          kind: "float",
          c: task.c,
          r: task.r,
          life: 10,
          text: `+${amount}`,
        });
      }
    } else if (task.kind === "build") {
      const result = placeBuilding(state, task.type, task.c, task.r);
      if (!result.ok && /already stands/.test(result.reason)) {
        const spot = propose(state, mate.id, {
          forceType: task.type,
          ignoreMemory: true,
        });
        if (spot && (spot.c !== task.c || spot.r !== task.r)) {
          mate.task = { kind: "build", type: task.type, c: spot.c, r: spot.r };
          mate.say = "That spot is taken. I'll use another.";
          continue;
        }
      }
      mate.task = null;
      if (!result.ok) {
        mate.say = result.reason;
        pushLog(state, `${MATES[mate.id].name}: ${result.reason}`);
      } else {
        mate.say = `${labelOf(task.type)} is up.`;
        pushLog(
          state,
          `${MATES[mate.id].name} finished a ${labelOf(task.type).toLowerCase()}.`,
        );
      }
    } else if (task.kind === "repair") {
      const building = state.grid[task.r][task.c].building;
      if (!building || building.hp >= building.maxHp) {
        mate.task = null;
        mate.say = "It's sound.";
        continue;
      }
      if (mate.cooldown <= 0) {
        if (state.resources.timber <= 0) {
          mate.say = speak(mate.id, "poor");
          mate.task = null;
          continue;
        }
        state.resources.timber -= 1;
        building.hp = Math.min(building.maxHp, building.hp + 12);
        if (building.type === "hearth") syncHearth(state);
        mate.cooldown = 10;
      }
    } else if (task.kind === "scout") {
      const lanes = measureLanes(state);
      const defense = lanes.find((lane) => lane.id === task.lane);
      mate.say = `${SIDE_NAME[task.lane]} reads ${defense?.defense ?? 0}. Lower means easier for them.`;
      pushLog(state, `${MATES[mate.id].name}: ${mate.say}`);
      mate.task = null;
    }
  }
}

function considerSuggestions(state) {
  if (!state.autonomy || state.outcome) return;
  if (state.mode === "defense" && state.wave.phase === "attack") return;
  for (const suggestion of state.suggestions) {
    if (suggestion.status !== "open" || suggestion.manualOnly) continue;
    if (state.tick - suggestion.born >= 90) {
      const short = affordError(state, suggestion.type);
      if (short) {
        suggestion.status = "expired";
        const mate = state.teammates.find(
          (entry) => entry.id === suggestion.mateId,
        );
        if (mate && !mate.task) {
          assignGather(state, mate, short.includes("stone") ? "rock" : "grove");
          pushLog(state, `${MATES[mate.id].name}: ${short} I'll bring more.`);
        }
      } else {
        acceptSuggestion(state, suggestion.id, { learn: false });
      }
    }
  }
  const open = state.suggestions.some((entry) => entry.status === "open");
  if (open || state.tick < state.nextThink) return;
  const mateId = MATE_IDS[state.thinkCursor % MATE_IDS.length];
  state.thinkCursor += 1;
  state.nextThink = state.tick + (state.mode === "defense" ? 70 : 45);
  if (
    state.suggestions.some(
      (entry) => entry.status === "open" && entry.mateId === mateId,
    )
  )
    return;
  const idea = propose(state, mateId);
  if (!idea) return;
  const id = ++state.seq;
  state.suggestions.unshift({
    id,
    status: "open",
    born: state.tick,
    manualOnly: false,
    mateId,
    ...idea,
  });
  const mate = state.teammates.find((entry) => entry.id === mateId);
  mate.say = idea.say;
  pushLog(state, `${MATES[mateId].name}: ${idea.say}`);
}

function produce(state) {
  if (state.tick % 15 === 0) {
    for (const row of state.grid) {
      for (const cell of row) {
        if (cell.stock < cell.stockMax) cell.stock += 1;
      }
    }
  }
  if (state.tick % 10 !== 0) return;
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const building = state.grid[r][c].building;
      if (!building) continue;
      if (building.type === "farm") state.resources.food += 1;
      if (building.type === "camp") {
        const rich = nearTerrain(state, c, r, "grove", 3);
        if (rich || state.tick % 20 === 0) state.resources.timber += 1;
      }
      if (building.type === "quarry") {
        const rich = nearTerrain(state, c, r, "rock", 3);
        if (rich || state.tick % 20 === 0) state.resources.stone += 1;
      }
    }
  }
  for (const key of ["timber", "stone", "food"]) {
    state.resources[key] = Math.min(400, state.resources[key]);
  }
}

function nearTerrain(state, c, r, terrain, reach) {
  for (let rr = r - reach; rr <= r + reach; rr += 1) {
    for (let cc = c - reach; cc <= c + reach; cc += 1) {
      if (cc < 0 || rr < 0 || cc >= state.cols || rr >= state.rows) continue;
      if (state.grid[rr][cc].terrain === terrain) return true;
    }
  }
  return false;
}

function walkable(state, c, r) {
  if (c < 0 || r < 0 || c >= state.cols || r >= state.rows) return false;
  const cell = state.grid[r][c];
  if (cell.terrain === "water") return false;
  if (cell.building?.type === "wall") return false;
  return true;
}

function astar(state, startC, startR, goalC, goalR) {
  const cols = state.cols;
  const key = (c, r) => c + r * cols;
  const open = [
    {
      c: startC,
      r: startR,
      g: 0,
      f: Math.abs(goalC - startC) + Math.abs(goalR - startR),
    },
  ];
  const came = new Map();
  const best = new Map([[key(startC, startR), 0]]);
  const closed = new Set();
  let guard = 0;
  while (open.length && guard < 500) {
    guard += 1;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    if (current.c === goalC && current.r === goalR) {
      const path = [{ c: goalC, r: goalR }];
      let cursor = key(goalC, goalR);
      while (came.has(cursor)) {
        cursor = came.get(cursor);
        path.push({ c: cursor % cols, r: Math.floor(cursor / cols) });
      }
      path.reverse();
      return path;
    }
    const currentKey = key(current.c, current.r);
    if (closed.has(currentKey)) continue;
    closed.add(currentKey);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nc = current.c + dc;
      const nr = current.r + dr;
      const goalStep = nc === goalC && nr === goalR;
      if (!goalStep && !walkable(state, nc, nr)) continue;
      if (goalStep && state.grid[goalR]?.[goalC]?.terrain === "water") continue;
      const nextKey = key(nc, nr);
      if (closed.has(nextKey)) continue;
      const g = current.g + 1;
      if (g >= (best.get(nextKey) ?? Infinity)) continue;
      best.set(nextKey, g);
      came.set(nextKey, currentKey);
      open.push({
        c: nc,
        r: nr,
        g,
        f: g + Math.abs(goalC - nc) + Math.abs(goalR - nr),
      });
    }
  }
  return null;
}

function damageBuilding(state, c, r, amount) {
  const building = state.grid[r][c].building;
  if (!building) return false;
  building.hp -= amount;
  state.fx.push({ kind: "hit", c, r, life: 6 });
  if (building.type === "hearth") {
    state.wave.damageTaken += amount;
    syncHearth(state);
  }
  if (building.hp <= 0) {
    if (building.type === "hearth") {
      building.hp = 0;
      syncHearth(state);
    } else {
      state.grid[r][c].building = null;
      pushLog(state, `A ${labelOf(building.type).toLowerCase()} fell.`);
    }
  }
  return true;
}

function updateTowers(state) {
  if (!state.enemies.length) return;
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const building = state.grid[r][c].building;
      if (!building) continue;
      const spec = BUILDINGS[building.type];
      if (!spec?.range) continue;
      if (building.cooldown > 0) {
        building.cooldown -= 1;
        continue;
      }
      let target = null;
      let bestDist = Infinity;
      for (const enemy of state.enemies) {
        const dist = Math.hypot(enemy.c - c, enemy.r - r);
        if (dist <= spec.range && dist < bestDist) {
          target = enemy;
          bestDist = dist;
        }
      }
      if (!target) continue;
      target.hp -= spec.damage;
      building.cooldown = spec.cooldown;
      state.shots.push({ c, r, tc: target.c, tr: target.r, life: 5 });
      if (target.hp <= 0) {
        state.enemies = state.enemies.filter((enemy) => enemy !== target);
        state.fx.push({
          kind: "float",
          c: target.c,
          r: target.r,
          life: 10,
          text: "down",
        });
      }
    }
  }
}

export function spawnEnemy(state, kind, c, r, faction = "ashfen") {
  const spec = ENEMIES[kind];
  state.enemies.push({
    id: ++state.seq,
    kind,
    c,
    r,
    hp: spec.hp,
    maxHp: spec.hp,
    faction,
    attackCd: 0,
  });
}

function spawnPoint(state, lane, salt) {
  const spots = [];
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const onEdge =
        (lane === "N" && r === 0) ||
        (lane === "S" && r === state.rows - 1) ||
        (lane === "W" && c === 0) ||
        (lane === "E" && c === state.cols - 1);
      if (!onEdge || !walkable(state, c, r)) continue;
      spots.push({ c, r });
    }
  }
  if (!spots.length)
    return {
      c: lane === "E" ? state.cols - 1 : 0,
      r: lane === "S" ? state.rows - 1 : 0,
    };
  return spots[salt % spots.length];
}

function composition(wave, faction) {
  if (faction === "ashfen") {
    return [
      ...Array.from({ length: 2 + wave }, () => "raider"),
      ...Array.from({ length: wave >= 3 ? wave - 2 : 0 }, () => "brute"),
    ];
  }
  return [
    ...Array.from({ length: 2 + wave }, () => "skirmisher"),
    ...Array.from({ length: Math.max(0, wave - 1) }, () => "raider"),
    ...Array.from({ length: wave >= 4 ? 1 : 0 }, () => "brute"),
  ];
}

function updateWave(state) {
  const wave = state.wave;
  if (wave.phase === "attack") {
    if (wave.spawnCd > 0) wave.spawnCd -= 1;
    if (wave.queue.length && wave.spawnCd <= 0) {
      const kind = wave.queue.shift();
      const spot = spawnPoint(state, wave.lane, state.tick + wave.queue.length);
      spawnEnemy(state, kind, spot.c, spot.r, wave.faction);
      wave.spawnCd = 8;
    }
    if (!wave.queue.length && state.enemies.length === 0) {
      const memory = learnFromWave(
        state.rival[wave.faction],
        wave.lane,
        wave.damageTaken,
      );
      state.rival[wave.faction] = memory;
      const where = SIDE_NAME[wave.lane];
      const learned =
        memory.note === "costly"
          ? `${wave.faction === "ashfen" ? "Ashfen" : "The Mire Covenant"} marks the ${where} as costly.`
          : `${wave.faction === "ashfen" ? "Ashfen" : "The Mire Covenant"} found the ${where} open and will remember.`;
      pushLog(state, learned);
      wave.cleared += 1;
      if (wave.cleared >= 5) {
        state.outcome = "victory";
        pushLog(
          state,
          "Five waves broke on Grovehold. The hearth still burns.",
        );
        return;
      }
      wave.number = wave.cleared + 1;
      wave.phase = "build";
      wave.timer = 200;
      wave.damageTaken = 0;
      wave.report = learned;
    }
    return;
  }
  if (wave.timer > 0) wave.timer -= 1;
  if (wave.timer > 0) return;
  if (wave.phase === "build") {
    const faction = wave.number % 2 === 1 ? "ashfen" : "mire";
    const lanes = measureLanes(state);
    const plan = planAttack(faction, lanes, state.rival[faction]);
    wave.faction = faction;
    wave.lane = plan.lane;
    wave.phase = "scout";
    wave.timer = 70;
    wave.damageTaken = 0;
    const learnedNote = state.rival[faction].note;
    wave.report = scoutReport(faction, plan.lane, learnedNote);
    pushLog(state, wave.report);
    return;
  }
  if (wave.phase === "scout") {
    wave.phase = "attack";
    wave.queue = composition(wave.number, wave.faction);
    wave.spawnCd = 0;
    const who = wave.faction === "ashfen" ? "Ashfen" : "The Mire Covenant";
    pushLog(state, `${who} attacks from the ${SIDE_NAME[wave.lane]}.`);
  }
}

function updateEnemies(state) {
  for (const enemy of [...state.enemies]) {
    if (enemy.hp <= 0) continue;
    if (enemy.attackCd > 0) enemy.attackCd -= 1;
    const spec = ENEMIES[enemy.kind];
    const hc = state.hearth.c;
    const hr = state.hearth.r;
    if (Math.abs(enemy.c - hc) < 0.55 && Math.abs(enemy.r - hr) < 0.55) {
      if (enemy.attackCd <= 0) {
        damageBuilding(state, hc, hr, spec.damage);
        enemy.attackCd = spec.cooldown;
      }
      continue;
    }
    const sc = Math.round(enemy.c);
    const sr = Math.round(enemy.r);
    const path = astar(state, sc, sr, hc, hr);
    if (path && path.length > 1) {
      moveToward(enemy, path[1].c, path[1].r, spec.speed);
      continue;
    }
    const neighbors = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([dc, dr]) => ({ c: sc + dc, r: sr + dr }))
      .filter(
        (cell) =>
          cell.c >= 0 &&
          cell.r >= 0 &&
          cell.c < state.cols &&
          cell.r < state.rows,
      );
    const wall = neighbors.find(
      (cell) => state.grid[cell.r][cell.c].building?.type === "wall",
    );
    if (wall && enemy.attackCd <= 0) {
      damageBuilding(state, wall.c, wall.r, spec.damage);
      enemy.attackCd = spec.cooldown;
      continue;
    }
    if (wall) continue;
    const step = neighbors
      .filter((cell) => walkable(state, cell.c, cell.r))
      .sort(
        (a, b) =>
          Math.hypot(a.c - hc, a.r - hr) - Math.hypot(b.c - hc, b.r - hr),
      )[0];
    if (step) moveToward(enemy, step.c, step.r, spec.speed);
  }
  state.enemies = state.enemies.filter((enemy) => enemy.hp > 0);
}

export function step(state) {
  if (
    state.paused ||
    state.outcome ||
    state.mode === "menu" ||
    state.mode === "tutorial"
  ) {
    if (state.mode === "tutorial" && !state.paused && !state.outcome) {
      state.tick += 1;
      if (state.playerCd > 0) state.playerCd -= 1;
      state.fx = state.fx.filter((fx) => {
        fx.life -= 1;
        return fx.life > 0;
      });
      updateTeammates(state);
    }
    return state;
  }
  state.tick += 1;
  if (state.playerCd > 0) state.playerCd -= 1;
  state.fx = state.fx.filter((fx) => {
    fx.life -= 1;
    return fx.life > 0;
  });
  state.shots = state.shots.filter((shot) => {
    shot.life -= 1;
    return shot.life > 0;
  });
  produce(state);
  updateTeammates(state);
  considerSuggestions(state);
  updateTowers(state);
  if (state.mode === "defense") updateWave(state);
  updateEnemies(state);
  syncHearth(state);
  if (state.mode === "defense" && state.hearth.hp <= 0) {
    state.hearth.hp = 0;
    state.outcome = "defeat";
    pushLog(state, "The hearth has fallen.");
  }
  if (state.mode === "coop" && projectComplete(state)) {
    state.outcome = "victory";
    pushLog(state, "The shared project stands. Grovehold is whole.");
  }
  return state;
}

export function setPaused(state, paused) {
  state.paused = paused;
  return state.paused;
}

export function tutorialSpot(state) {
  return propose(state, "bram", { forceType: "farm", ignoreMemory: true });
}
