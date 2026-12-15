/**
 * Grovehold teammate and rival heuristics.
 * Copyright 2026 Nicholai Madias. Apache License 2.0.
 */

export const COLS = 16;
export const ROWS = 12;
export const HEARTH = { c: 7, r: 5 };
export const LANES = ["N", "E", "S", "W"];
export const MATE_IDS = ["bram", "sera", "pell"];

export const SIDE_NAME = {
  N: "north",
  E: "east",
  S: "south",
  W: "west",
};

export const BUILDINGS = {
  wall: { cost: { timber: 6 }, hp: 110, blocks: true, label: "Wall" },
  tower: {
    cost: { timber: 12, stone: 8 },
    hp: 80,
    range: 3.25,
    damage: 11,
    cooldown: 8,
    label: "Watchtower",
  },
  ballista: {
    cost: { timber: 8, stone: 16 },
    hp: 70,
    range: 4.8,
    damage: 20,
    cooldown: 16,
    label: "Ballista",
  },
  farm: { cost: { timber: 8 }, hp: 50, label: "Farm" },
  camp: { cost: { timber: 12 }, hp: 60, label: "Lumber camp" },
  quarry: { cost: { timber: 6, stone: 6 }, hp: 60, label: "Quarry" },
  scout: { cost: { timber: 8, stone: 4 }, hp: 55, label: "Scout post" },
};

export const MATES = {
  bram: {
    id: "bram",
    name: "Bram",
    role: "Builder",
    blurb: "Practical, and proud of a straight palisade.",
    builds: ["wall", "farm", "camp", "quarry", "tower"],
    color: "#e6c07b",
  },
  sera: {
    id: "sera",
    name: "Sera",
    role: "Defender",
    blurb: "Cautious. She measures every gap.",
    builds: ["tower", "ballista", "wall"],
    color: "#7ec8c3",
  },
  pell: {
    id: "pell",
    name: "Pell",
    role: "Scout",
    blurb: "Restless and wry. The tree line talks to Pell.",
    builds: ["scout", "wall", "tower"],
    color: "#d39ad6",
  },
};

const LINES = {
  bram: {
    gather_timber: "Timber, then. I'll take the near grove.",
    gather_stone: "Stone for the footings. I'm on it.",
    build_wall: "A straight run of palisade. Good.",
    build_tower: "A tower, if you want the height. I'll set it.",
    build_ballista: "A ballista needs stone and a clear lane.",
    build_farm: "Food first. I'll break that ground.",
    build_camp: "A camp by the trees. We'll cut faster.",
    build_quarry: "I'll open a quarry on that rock.",
    build_scout: "A post for Pell's eyes. Fine.",
    repair: "I'll mend what they chewed.",
    scout: "I build more than I wander, but I'll look.",
    wait: "I'll wait. The line can rest.",
    confused: "Say timber, stone, walls, a farm, or a camp.",
    accepted: "That's the one. I'll raise it.",
    dismissed: "Not that. I'll remember.",
    poor: "We're short. I can't raise it yet.",
    none: "Nowhere left that fits.",
  },
  sera: {
    gather_timber: "Timber keeps the towers standing. I'll bring some.",
    gather_stone: "Stone. The next tower will want it.",
    build_wall: "Close that gap. I'll set the wall.",
    build_tower: "A watchtower on that approach. Yes.",
    build_ballista: "A ballista for the long lane.",
    build_farm: "I'll leave the fields to Bram, but I'll do it.",
    build_camp: "A camp, if it feeds the defense.",
    build_quarry: "Stone coming. Then we build higher.",
    build_scout: "A post is a kind of watch. I'll raise it.",
    repair: "Hold still. I'll shore this up.",
    scout: "I'll walk the edge and count their lanes.",
    wait: "I'll hold here.",
    confused: "Walls, towers, repair, or scout. Say which.",
    accepted: "Agreed. I'll cover that spot.",
    dismissed: "Understood. Fewer of those.",
    poor: "Not enough stores for that defense.",
    none: "No honest place for it.",
  },
  pell: {
    gather_timber: "A scout can still carry timber. On my way.",
    gather_stone: "Rocks, then. I'll pry a few loose.",
    build_wall: "A wall where the path bends. Clever enough.",
    build_tower: "Height is a kind of seeing. I'll take it.",
    build_ballista: "Loud, but it watches far.",
    build_farm: "Fields are quiet. I'll mark one out.",
    build_camp: "The groves already know me. A camp helps.",
    build_quarry: "I'll nick stone from the outcrop.",
    build_scout: "A post on the tree line. My kind of work.",
    repair: "Cracked timber tells stories. I'll patch it.",
    scout: "I'll go look. Someone is weighing a lane.",
    wait: "Still as a stump. For a moment.",
    confused: "Try scout, timber, a wall, or a lookout.",
    accepted: "Ha. I had a feeling you'd want that.",
    dismissed: "Struck. I won't offer that again there.",
    poor: "My pockets are empty, and so is the store.",
    none: "The map won't take it.",
  },
};

const INTENT_RULES = [
  { intent: "build_scout", re: /scout post|lookout|outpost/ },
  { intent: "build_ballista", re: /ballista|artillery/ },
  { intent: "build_camp", re: /lumber camp|sawpit|\bcamp\b/ },
  { intent: "build_quarry", re: /quarry|\bmine\b/ },
  { intent: "build_tower", re: /watchtower|\btower\b|\bturret\b/ },
  { intent: "build_wall", re: /\bwalls?\b|palisade|barricade|\bfence\b/ },
  { intent: "build_farm", re: /\bfarms?\b|\bcrops?\b|\bwheat\b|\bfields?\b/ },
  { intent: "repair", re: /\brepair\b|\bfix\b|\bmend\b|\bpatch\b/ },
  { intent: "scout", re: /\bscout\b|\brecon\b|\bpatrol\b|look around/ },
  {
    intent: "gather_timber",
    re: /timber|\bwood\b|lumber|\bgrove\b|\bchop\b|\blogs?\b/,
  },
  { intent: "gather_stone", re: /\bstone\b|\brocks?\b/ },
  { intent: "build_wall", re: /hold the/ },
  { intent: "wait", re: /\bwait\b|\bstop\b|\bidle\b|hold still/ },
  { intent: "build_farm", re: /\bfood\b/ },
];

export function blankMemory() {
  return {
    typeWeight: {
      wall: 0,
      tower: 0,
      ballista: 0,
      farm: 0,
      camp: 0,
      quarry: 0,
      scout: 0,
    },
    sideWeight: { N: 0, E: 0, S: 0, W: 0 },
    rejectedTiles: [],
    notes: [],
    changes: 0,
  };
}

export function blankRivalMemory() {
  return {
    bias: { N: 0, E: 0, S: 0, W: 0 },
    lastLane: null,
    note: "",
  };
}

export function speak(mateId, key) {
  return LINES[mateId]?.[key] ?? LINES.bram.confused;
}

export function labelOf(type) {
  return BUILDINGS[type]?.label ?? type;
}

export function laneOf(c, r, cols = COLS, rows = ROWS) {
  const distances = [
    ["N", r],
    ["S", rows - 1 - r],
    ["W", c],
    ["E", cols - 1 - c],
  ];
  distances.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  return distances[0][0];
}

export function parseIntent(text) {
  const source = String(text ?? "").toLowerCase();
  let working = source;
  let intent = null;
  const scoutPost = working.match(/scout post|lookout|outpost/);
  if (scoutPost) {
    intent = "build_scout";
    working = working.replace(/scout post|lookout|outpost/g, " ");
  }
  let earliest = scoutPost ? scoutPost.index : Infinity;
  if (!intent) earliest = Infinity;
  for (const rule of INTENT_RULES) {
    if (rule.intent === "build_scout") continue;
    const match = working.match(rule.re);
    if (!match) continue;
    const index = match.index ?? 0;
    if (index < earliest) {
      earliest = index;
      intent = rule.intent;
    }
  }
  let side = null;
  if (/\bnorth|\bnorthern/.test(source)) side = "N";
  else if (/\beast|\beastern/.test(source)) side = "E";
  else if (/\bsouth|\bsouthern/.test(source)) side = "S";
  else if (/\bwest|\bwestern/.test(source)) side = "W";
  return { intent, side };
}

export function applyFeedback(memory, event) {
  const type = event.type;
  if (memory.typeWeight[type] == null) memory.typeWeight[type] = 0;
  memory.typeWeight[type] += event.accepted ? 2 : -3;
  if (event.side && memory.sideWeight[event.side] != null) {
    memory.sideWeight[event.side] += event.accepted ? 2 : -2;
  }
  if (!event.accepted && type != null && event.c != null && event.r != null) {
    const key = `${type}:${event.c}:${event.r}`;
    if (!memory.rejectedTiles.includes(key)) memory.rejectedTiles.push(key);
  }
  memory.changes += 1;
  const where = event.side ? ` on the ${SIDE_NAME[event.side]}` : "";
  const note = event.accepted
    ? `You liked ${labelOf(type).toLowerCase()}${where}.`
    : `You turned down ${labelOf(type).toLowerCase()}${where}.`;
  memory.notes.unshift(note);
  memory.notes = memory.notes.slice(0, 5);
  return note;
}

export function memorySummary(memory) {
  const likes = Object.entries(memory.typeWeight)
    .filter(([, weight]) => weight >= 2)
    .map(([type]) => labelOf(type).toLowerCase());
  const avoids = Object.entries(memory.typeWeight)
    .filter(([, weight]) => weight <= -3)
    .map(([type]) => labelOf(type).toLowerCase());
  const favored = Object.entries(memory.sideWeight).sort(
    (a, b) => b[1] - a[1],
  )[0];
  const parts = [];
  if (likes.length) parts.push(`Likes ${likes.join(", ")}`);
  if (avoids.length) parts.push(`Avoids ${avoids.join(", ")}`);
  if (favored && favored[1] >= 2)
    parts.push(`Favors the ${SIDE_NAME[favored[0]]}`);
  if (!parts.length) parts.push("Still learning what you want");
  if (memory.changes > 0) parts.push(`${memory.changes} this session`);
  return parts.join(" · ");
}

function inBounds(c, r, cols, rows) {
  return c >= 0 && r >= 0 && c < cols && r < rows;
}

function laneSamples(lane, cols, rows) {
  const samples = [];
  if (lane === "N" || lane === "S") {
    const r = lane === "N" ? 0 : rows - 1;
    for (let c = 1; c < cols; c += 3) samples.push([c, r]);
  } else {
    const c = lane === "W" ? 0 : cols - 1;
    for (let r = 1; r < rows; r += 3) samples.push([c, r]);
  }
  return samples;
}

function inLaneBand(c, r, lane, depth, cols, rows) {
  if (lane === "N") return r < depth;
  if (lane === "S") return r >= rows - depth;
  if (lane === "W") return c < depth;
  return c >= cols - depth;
}

export function measureLanes(state) {
  const cols = state.cols;
  const rows = state.rows;
  return LANES.map((lane) => {
    let defense = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!inLaneBand(c, r, lane, 3, cols, rows)) continue;
        const building = state.grid[r][c].building;
        if (building?.type === "wall") defense += building.hp / 10;
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const building = state.grid[r][c].building;
        if (!building) continue;
        const spec = BUILDINGS[building.type];
        if (!spec?.range) continue;
        const bonus = building.type === "ballista" ? 28 : 18;
        const covers = laneSamples(lane, cols, rows).some(([sc, sr]) => {
          return Math.hypot(sc - c, sr - r) <= spec.range;
        });
        if (covers) defense += bonus;
      }
    }
    return { id: lane, defense: Math.round(defense) };
  });
}

export function chooseLane(faction, lanes, lastLane) {
  const ranked = [...lanes].sort(
    (a, b) => a.defense - b.defense || a.id.localeCompare(b.id),
  );
  if (faction === "mire" && lastLane) {
    const best = ranked[0];
    const alternate = ranked.find((lane) => lane.id !== lastLane);
    if (
      best &&
      alternate &&
      best.id === lastLane &&
      best.defense + 35 >= alternate.defense
    ) {
      return { lane: alternate.id, defense: alternate.defense, ranked };
    }
  }
  return { lane: ranked[0].id, defense: ranked[0].defense, ranked };
}

export function planAttack(faction, lanes, memory) {
  const adjusted = lanes.map((lane) => ({
    id: lane.id,
    defense: lane.defense + (memory.bias[lane.id] || 0),
    raw: lane.defense,
  }));
  return chooseLane(faction, adjusted, memory.lastLane);
}

export function learnFromWave(memory, lane, hearthDamage) {
  const bias = { ...memory.bias };
  let note = "open";
  if (hearthDamage <= 6) {
    bias[lane] = (bias[lane] || 0) + 22;
    note = "costly";
  } else {
    bias[lane] = (bias[lane] || 0) - 14;
    note = "open";
  }
  return { bias, lastLane: lane, note };
}

export function scoutReport(faction, lane, learnedNote) {
  const where = SIDE_NAME[lane];
  if (faction === "ashfen") {
    if (learnedNote === "costly") {
      return `Ashfen remembers a costly lane and scouts the ${where}.`;
    }
    return `Ashfen scouts the ${where}. That approach looks cheapest.`;
  }
  if (learnedNote === "costly") {
    return `The Mire Covenant slips toward the ${where}, away from the lane that held.`;
  }
  return `The Mire Covenant tests the ${where}, looking for a flank.`;
}

function countType(state, type) {
  let count = 0;
  for (const row of state.grid) {
    for (const cell of row) {
      if (cell.building?.type === type) count += 1;
    }
  }
  return count;
}

function nearTerrain(state, c, r, terrain, reach) {
  for (let rr = r - reach; rr <= r + reach; rr += 1) {
    for (let cc = c - reach; cc <= c + reach; cc += 1) {
      if (!inBounds(cc, rr, state.cols, state.rows)) continue;
      if (state.grid[rr][cc].terrain === terrain) return true;
    }
  }
  return false;
}

function nearBuilding(state, c, r, type, reach) {
  for (let rr = r - reach; rr <= r + reach; rr += 1) {
    for (let cc = c - reach; cc <= c + reach; cc += 1) {
      if (cc === c && rr === r) continue;
      if (!inBounds(cc, rr, state.cols, state.rows)) continue;
      if (state.grid[rr][cc].building?.type === type) return true;
    }
  }
  return false;
}

export function cellBuildable(state, c, r) {
  if (!inBounds(c, r, state.cols, state.rows)) return false;
  const cell = state.grid[r][c];
  if (cell.terrain !== "grass") return false;
  if (cell.building) return false;
  return true;
}

function baseUtility(state, type, c, r, lanes) {
  const dist = Math.max(
    Math.abs(c - state.hearth.c),
    Math.abs(r - state.hearth.r),
  );
  const lane = laneOf(c, r, state.cols, state.rows);
  const defense = lanes.find((entry) => entry.id === lane)?.defense ?? 0;
  if (type === "wall") {
    if (dist < 2 || dist > 4) return 4;
    let score = 26 + Math.max(0, 24 - defense) * 0.35;
    if (nearBuilding(state, c, r, "wall", 1)) score += 12;
    if (state.mode === "coop" && countType(state, "wall") < 8) score += 14;
    if (state.mode === "coop" && countType(state, "wall") >= 8) score -= 40;
    if (state.mode === "defense") score += 6;
    return score;
  }
  if (type === "tower") {
    let score = 14 + Math.max(0, 30 - defense) * 0.45;
    if (state.mode === "defense") score += 10;
    if (
      state.mode === "coop" &&
      countType(state, "tower") + countType(state, "ballista") < 2
    )
      score += 20;
    if (nearBuilding(state, c, r, "tower", 2)) score -= 16;
    if (countType(state, "tower") >= 4) score -= 12;
    if (dist < 2 || dist > 5) score -= 8;
    return score;
  }
  if (type === "ballista") {
    let score = 8 + Math.max(0, 26 - defense) * 0.3;
    if (state.resources.stone < 16) score -= 10;
    if (countType(state, "ballista") >= 2) score -= 14;
    if (state.mode === "coop") score -= 6;
    return score;
  }
  if (type === "farm") {
    const farms = countType(state, "farm");
    let score = 30 - farms * 8;
    if (farms >= 2 && state.resources.food > 40) score -= 14;
    if (state.mode === "defense") score -= 16;
    if (state.mode === "coop" && farms < 2) score += 24;
    if (dist > 5) score -= 6;
    return score;
  }
  if (type === "camp") {
    let score = nearTerrain(state, c, r, "grove", 2) ? 34 : 8;
    if (countType(state, "camp") >= 2) score -= 18;
    if (countType(state, "camp") < 1 && state.resources.timber < 30)
      score += 18;
    if (state.mode === "coop" && countType(state, "camp") < 1) score += 16;
    if (state.resources.timber >= 80) score -= 10;
    return score;
  }
  if (type === "quarry") {
    let score = nearTerrain(state, c, r, "rock", 2) ? 32 : 6;
    if (countType(state, "quarry") >= 2) score -= 16;
    if (state.mode === "coop" && countType(state, "quarry") < 1) score += 16;
    return score;
  }
  if (type === "scout") {
    let score = 12 + Math.max(0, 20 - defense) * 0.4;
    if (dist < 3) score -= 8;
    if (countType(state, "scout") >= 2) score -= 14;
    if (state.mode === "coop" && countType(state, "scout") < 1) score += 18;
    return score;
  }
  return 0;
}

export function propose(state, mateId, options = {}) {
  const mate = MATES[mateId];
  const memory = state.memory[mateId];
  const types = options.forceType ? [options.forceType] : mate.builds;
  const lanes = options.lanes ?? measureLanes(state);
  let best = null;
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      if (!cellBuildable(state, c, r)) continue;
      for (const type of types) {
        const tileKey = `${type}:${c}:${r}`;
        if (!options.ignoreRejects && memory.rejectedTiles.includes(tileKey))
          continue;
        const lane = laneOf(c, r, state.cols, state.rows);
        if (options.side && options.strictSide && lane !== options.side)
          continue;
        let score = baseUtility(state, type, c, r, lanes);
        const cost = BUILDINGS[type].cost;
        const timberShort = (cost.timber ?? 0) - state.resources.timber;
        const stoneShort = (cost.stone ?? 0) - state.resources.stone;
        if (!options.forceType && (timberShort > 10 || stoneShort > 8))
          score -= 40;
        if (!options.ignoreMemory) {
          score += (memory.typeWeight[type] || 0) * 5;
          score += (memory.sideWeight[lane] || 0) * 3;
        }
        if (options.side && lane === options.side) score += 8;
        if (!best || score > best.score) {
          best = { type, c, r, score, lane };
        }
      }
    }
  }
  const floor = options.forceType ? -40 : 8;
  if (!best || best.score < floor) return null;
  best.say = suggestionSay(mateId, best, memory);
  return best;
}

function suggestionSay(mateId, spot, memory) {
  const where = SIDE_NAME[spot.lane];
  const name = labelOf(spot.type).toLowerCase();
  const liked = (memory.typeWeight[spot.type] || 0) >= 2;
  if (liked) {
    return `You liked the ${name} before. Another on the ${where}?`;
  }
  if (mateId === "pell") {
    return `The ${where} is quieter than it should be. A ${name} there would help.`;
  }
  if (mateId === "sera") {
    return `The ${where} is thin. I want a ${name} there.`;
  }
  return `I'd put a ${name} on the ${where}. It keeps the build honest.`;
}

export function projectGoals(state) {
  const count = (type) => countType(state, type);
  return [
    { id: "farms", label: "Two farms", done: count("farm") >= 2 },
    { id: "camp", label: "A lumber camp", done: count("camp") >= 1 },
    { id: "quarry", label: "A quarry", done: count("quarry") >= 1 },
    { id: "walls", label: "Eight walls", done: count("wall") >= 8 },
    {
      id: "towers",
      label: "Two towers",
      done: count("tower") + count("ballista") >= 2,
    },
    { id: "scout", label: "A scout post", done: count("scout") >= 1 },
    {
      id: "stores",
      label: "24 food and 20 timber in store",
      done: state.resources.food >= 24 && state.resources.timber >= 20,
    },
  ];
}

export function projectComplete(state) {
  return projectGoals(state).every((goal) => goal.done);
}
