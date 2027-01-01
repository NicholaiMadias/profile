/**
 * Grovehold interface.
 * Copyright 2026 Nicholai Madias. Apache License 2.0.
 */

import { memorySummary } from "./ai.js";
import { createAudio } from "./audio.js";
import {
  BUILDINGS,
  MATES,
  MATE_IDS,
  SIDE_NAME,
  acceptSuggestion,
  addSuggestion,
  countBuildings,
  createGame,
  dismissSuggestion,
  handleChat,
  issueCommand,
  labelOf,
  placeBuilding,
  playerHarvest,
  projectGoals,
  setPaused,
  step,
  tutorialSpot,
} from "./sim.js";

const TOOLS = ["wall", "tower", "ballista", "farm", "camp", "quarry", "scout"];
const QUICK = [
  ["gather_timber", "Gather timber"],
  ["gather_stone", "Gather stone"],
  ["build_wall", "Walls"],
  ["build_tower", "Towers"],
  ["build_farm", "Farms"],
  ["scout", "Scout"],
  ["repair", "Repair"],
  ["wait", "Wait"],
];
const LLM_KEY = "grovehold-llm-v1";

const TERRAIN = {
  grass: ["#1c3a2c", "#234833"],
  grove: "#2c6b3c",
  rock: "#6d7680",
  water: "#1a5564",
};

const BUILD_COLOR = {
  wall: "#8d6438",
  tower: "#e6d3b0",
  ballista: "#a3453c",
  farm: "#7eaa4a",
  camp: "#c4956a",
  quarry: "#9aa4ae",
  scout: "#e0c15e",
  hearth: "#e08a3c",
};

const shell = document.querySelector("#shell");
const canvas = document.querySelector("#map");
const stage = document.querySelector("#stage");
const ctx = canvas.getContext("2d");
const audio = createAudio();

let game = createGame({ mode: "menu", seed: 1 });
let tool = null;
let hover = null;
let tutorial = null;
let lastFrame = 0;
let accumulator = 0;
let suggestionStamp = "";
let logStamp = "";
let projectStamp = "";
let llmBusy = false;
let lastOutcome = null;
let hornedWave = 0;

const statusEl = document.querySelector("#status");
const tutorialEl = document.querySelector("#tutorial");
const menuEl = document.querySelector("#menu");
const outcomeEl = document.querySelector("#outcome");
const helpEl = document.querySelector("#help");
const settingsEl = document.querySelector("#settings");
const suggestionEl = document.querySelector("#suggestion");
const eventLog = document.querySelector("#event-log");
const chatLog = document.querySelector("#chat-log");
const projectList = document.querySelector("#project");
const projectWrap = document.querySelector("#project-wrap");

function freshSeed() {
  return Math.floor(Math.random() * 90000) + 1;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function appendChat(who, text) {
  const line = document.createElement("p");
  const name = document.createElement("strong");
  name.textContent = who;
  line.append(name, document.createTextNode(` ${text}`));
  chatLog.append(line);
  while (chatLog.children.length > 24) chatLog.firstChild.remove();
  chatLog.scrollTop = chatLog.scrollHeight;
}

function resetStamps() {
  suggestionStamp = "";
  logStamp = "";
  projectStamp = "";
  lastOutcome = null;
  hornedWave = 0;
  chatLog.replaceChildren();
}

function show(el, open) {
  el.classList.toggle("is-open", open);
}

function startMode(mode, seed) {
  game = createGame({ mode, seed });
  tool = mode === "tutorial" ? null : null;
  hover = null;
  tutorial =
    mode === "tutorial" ? { index: 0, sawPause: false, injected: false } : null;
  accumulator = 0;
  resetStamps();
  show(menuEl, false);
  show(outcomeEl, false);
  show(helpEl, false);
  show(settingsEl, false);
  audio.setMode(mode === "defense" ? "calm" : "calm");
  audio.setRunning(true);
  setStatus(
    mode === "tutorial"
      ? "Follow the card."
      : `${MATES[game.selectedMate].name} is listening.`,
  );
  renderTutorial();
  syncAll();
}

function selectedMate() {
  return (
    game.teammates.find((mate) => mate.id === game.selectedMate) ??
    game.teammates[0]
  );
}

function selectMate(id) {
  game.selectedMate = id;
  document.querySelector("#chat-label").textContent = `Tell ${MATES[id].name}`;
  document.querySelector("#chat-input").placeholder = `Ask ${MATES[id].name}…`;
  suggestionStamp = "";
  syncMates();
}

function loadLlm() {
  try {
    const raw = JSON.parse(localStorage.getItem(LLM_KEY) || "{}");
    return {
      enabled: raw.enabled === true,
      baseUrl:
        typeof raw.baseUrl === "string" && raw.baseUrl
          ? raw.baseUrl
          : "https://api.openai.com/v1",
      model:
        typeof raw.model === "string" && raw.model ? raw.model : "gpt-4o-mini",
      apiKey: typeof raw.apiKey === "string" ? raw.apiKey : "",
    };
  } catch {
    return {
      enabled: false,
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      apiKey: "",
    };
  }
}

function saveLlm(next) {
  try {
    localStorage.setItem(LLM_KEY, JSON.stringify(next));
  } catch {
    setStatus("This browser did not keep the chat settings.");
  }
}

function fillSettings() {
  const cfg = loadLlm();
  document.querySelector("#llm-enabled").checked = cfg.enabled;
  document.querySelector("#llm-base").value = cfg.baseUrl;
  document.querySelector("#llm-model").value = cfg.model;
  document.querySelector("#llm-key").value = cfg.apiKey;
}

async function askModel(mateId, text) {
  const cfg = loadLlm();
  if (!cfg.enabled || !cfg.apiKey.trim()) return null;
  const mate = MATES[mateId];
  const memory = memorySummary(game.memory[mateId]);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      `${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.7,
          max_tokens: 120,
          messages: [
            {
              role: "system",
              content: `You are ${mate.name}, ${mate.role} of Grovehold. ${mate.blurb} Reply in one or two short sentences, in character. Do not mention being a model. Session memory: ${memory}. Timber ${game.resources.timber}, stone ${game.resources.stone}, food ${game.resources.food}. Mode ${game.mode}.`,
            },
            { role: "user", content: text.slice(0, 200) },
          ],
        }),
      },
    );
    if (!response.ok) return null;
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === "string" ? content.trim().slice(0, 400) : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function cellFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  return {
    x: x * game.cols,
    y: y * game.rows,
    c: Math.floor(x * game.cols),
    r: Math.floor(y * game.rows),
  };
}

function onMap(event) {
  if (game.mode === "menu" || game.outcome) return;
  const point = cellFromEvent(event);
  const mate = game.teammates.find(
    (entry) =>
      Math.hypot(entry.c + 0.5 - point.x, entry.r + 0.5 - point.y) < 0.48,
  );
  if (mate && !tool) {
    selectMate(mate.id);
    setStatus(`${MATES[mate.id].name} selected.`);
    if (window.matchMedia("(max-width: 860px)").matches)
      shell.dataset.tab = "kin";
    return;
  }
  if (tool) {
    const result = placeBuilding(game, tool, point.c, point.r);
    if (!result.ok) {
      setStatus(result.reason);
      return;
    }
    audio.place();
    setStatus(`${labelOf(tool)} placed.`);
    if (tool !== "wall") tool = null;
    return;
  }
  const gathered = playerHarvest(game, point.c, point.r);
  if (gathered.ok) {
    audio.chop();
    setStatus(`+${gathered.amount} ${gathered.resource}.`);
    return;
  }
  if (
    point.c >= 0 &&
    point.r >= 0 &&
    point.c < game.cols &&
    point.r < game.rows
  ) {
    const terrain = game.grid[point.r][point.c].terrain;
    if (terrain === "grove" || terrain === "rock") setStatus(gathered.reason);
  }
}

function togglePause() {
  if (game.mode === "menu" || game.outcome) return;
  const paused = setPaused(game, !game.paused);
  if (paused && tutorial) tutorial.sawPause = true;
  audio.setRunning(!paused);
  syncPause();
}

function syncPause() {
  const button = document.querySelector("#pause-button");
  button.textContent = game.paused ? "Resume" : "Pause";
  button.setAttribute("aria-pressed", String(game.paused));
  button.disabled = game.mode === "menu";
}

function renderTutorial() {
  if (!tutorial) {
    tutorialEl.classList.remove("is-open");
    return;
  }
  const steps = [
    {
      title: "Welcome to Grovehold",
      body: "You share this hearth with Bram the builder, Sera the defender, and Pell the scout. They suggest work, and they remember what you accept or turn down.",
    },
    {
      title: "Gather timber",
      body: "Tap a dark grove, or tell Bram to gather timber. A wall costs 6 timber, and you start with 4.",
    },
    {
      title: "Raise a wall",
      body: "Choose Wall, then tap the grass beside the hearth.",
    },
    {
      title: "Teach Bram",
      body: "Bram has a suggestion. Accept it or press Not this. Either way, he remembers for this visit.",
    },
    {
      title: "Pause",
      body: "Press Pause in the top bar (or the P key), then resume. The grove waits.",
    },
    {
      title: "Two ways to play",
      body: "Co-op build has no enemies: finish a shared project together. Defense is five waves. Rival factions scout the thinnest lane, then adapt if you hold it.",
    },
  ];
  const step = steps[tutorial.index];
  document.querySelector("#tut-title").textContent = step.title;
  document.querySelector("#tut-body").textContent = step.body;
  document.querySelector("#tut-next").hidden = tutorial.index !== 0;
  document.querySelector("#tut-accept").hidden = tutorial.index !== 3;
  document.querySelector("#tut-dismiss").hidden = tutorial.index !== 3;
  document.querySelector("#tut-coop").hidden = tutorial.index !== 5;
  document.querySelector("#tut-defense").hidden = tutorial.index !== 5;
  tutorialEl.classList.add("is-open");
  if (tutorial.index === 3 && !tutorial.injected) {
    const spot = tutorialSpot(game);
    if (spot) {
      addSuggestion(game, { mateId: "bram", manualOnly: true, ...spot });
      selectMate("bram");
      tutorial.injected = true;
      shell.dataset.tab = "kin";
    }
  }
}

function advanceTutorial() {
  if (!tutorial) return;
  if (tutorial.index === 1 && game.resources.timber >= 6) tutorial.index = 2;
  else if (tutorial.index === 2 && countBuildings(game, "wall") >= 1)
    tutorial.index = 3;
  else if (tutorial.index === 3 && game.flags.judged) tutorial.index = 4;
  else if (tutorial.index === 4 && tutorial.sawPause && !game.paused)
    tutorial.index = 5;
  else return;
  renderTutorial();
}

function openSuggestion() {
  return (
    game.suggestions.find(
      (entry) => entry.status === "open" && entry.mateId === game.selectedMate,
    ) ??
    game.suggestions.find((entry) => entry.status === "open") ??
    null
  );
}

function syncSuggestion() {
  const open = openSuggestion();
  const second =
    open && !open.manualOnly
      ? Math.max(0, Math.ceil((90 - (game.tick - open.born)) / 10))
      : 0;
  const stamp = open
    ? `${open.id}:${open.status}:${second}:${open.say}`
    : "none";
  const badge = document.querySelector("#kin-badge");
  const openCount = game.suggestions.filter(
    (entry) => entry.status === "open",
  ).length;
  badge.textContent = openCount ? `(${openCount})` : "";
  if (stamp === suggestionStamp) return;
  suggestionStamp = stamp;
  suggestionEl.replaceChildren();
  if (!open) {
    const empty = document.createElement("p");
    empty.textContent =
      "No open suggestion. Give a command, or wait and they will offer one.";
    suggestionEl.append(empty);
    return;
  }
  const title = document.createElement("strong");
  title.textContent = `${MATES[open.mateId].name}'s idea`;
  const copy = document.createElement("p");
  copy.textContent = open.manualOnly
    ? open.say
    : `${open.say} Starts in ${second}s unless you turn it down.`;
  const row = document.createElement("div");
  row.className = "row";
  const accept = document.createElement("button");
  accept.type = "button";
  accept.textContent = "Accept";
  accept.addEventListener("click", () => {
    acceptSuggestion(game, open.id);
    audio.chime();
    suggestionStamp = "";
    appendChat(MATES[open.mateId].name, selectedSay(open.mateId));
  });
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.textContent = "Not this";
  dismiss.addEventListener("click", () => {
    dismissSuggestion(game, open.id);
    audio.chop();
    suggestionStamp = "";
    appendChat(MATES[open.mateId].name, selectedSay(open.mateId));
  });
  row.append(accept, dismiss);
  suggestionEl.append(title, copy, row);
}

function selectedSay(mateId) {
  return game.teammates.find((mate) => mate.id === mateId)?.say ?? "";
}

function syncMates() {
  const list = document.querySelector("#mates");
  if (!list.childElementCount) {
    for (const id of MATE_IDS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mate";
      button.dataset.mate = id;
      button.addEventListener("click", () => selectMate(id));
      list.append(button);
    }
  }
  for (const button of list.querySelectorAll(".mate")) {
    const id = button.dataset.mate;
    const mate = game.teammates.find((entry) => entry.id === id);
    button.classList.toggle("is-selected", id === game.selectedMate);
    button.replaceChildren();
    const title = document.createElement("span");
    title.textContent = `${MATES[id].name} · ${MATES[id].role}`;
    const memory = document.createElement("small");
    memory.textContent = memorySummary(game.memory[id]);
    const say = document.createElement("small");
    say.textContent = mate?.say ?? "";
    button.append(title, memory, say);
  }
}

function syncProject() {
  const showProject = game.mode === "coop" || game.mode === "tutorial";
  projectWrap.hidden = !showProject;
  if (!showProject) return;
  const goals = projectGoals(game);
  const stamp = goals.map((goal) => `${goal.id}:${goal.done}`).join("|");
  if (stamp === projectStamp) return;
  projectStamp = stamp;
  projectList.replaceChildren();
  for (const goal of goals) {
    const item = document.createElement("li");
    item.textContent = `${goal.done ? "Done" : "Open"} · ${goal.label}`;
    item.classList.toggle("is-done", goal.done);
    projectList.append(item);
  }
}

function syncLog() {
  const stamp = game.log.join("\n");
  if (stamp === logStamp) return;
  logStamp = stamp;
  eventLog.replaceChildren();
  for (const line of game.log) {
    const item = document.createElement("p");
    item.textContent = line;
    eventLog.append(item);
  }
  document.querySelector("#rival").textContent = game.wave.report || "";
}

function syncBuildbar() {
  for (const button of document.querySelectorAll("#buildbar button")) {
    button.classList.toggle("is-selected", button.dataset.build === tool);
    button.setAttribute("aria-pressed", String(button.dataset.build === tool));
  }
}

function syncHud() {
  document.querySelector("#resource-timber").textContent = String(
    game.resources.timber,
  );
  document.querySelector("#resource-stone").textContent = String(
    game.resources.stone,
  );
  document.querySelector("#resource-food").textContent = String(
    game.resources.food,
  );
  document.querySelector("#hearth-hp").textContent = String(
    Math.max(0, game.hearth.hp),
  );
  const wave = game.wave;
  let label = "Menu";
  if (game.mode === "tutorial") label = "Tutorial";
  if (game.mode === "coop") label = `Co-op · seed ${game.seed}`;
  if (game.mode === "defense") {
    const who =
      wave.faction === "mire"
        ? "Mire Covenant"
        : wave.faction === "ashfen"
          ? "Ashfen"
          : "Rivals";
    if (wave.phase === "build")
      label = `Wave ${wave.number} · build ${Math.ceil(wave.timer / 10)}s · seed ${game.seed}`;
    else if (wave.phase === "scout")
      label = `Wave ${wave.number} · ${who} scouting the ${SIDE_NAME[wave.lane]}`;
    else if (wave.phase === "attack")
      label = `Wave ${wave.number} · ${who} from the ${SIDE_NAME[wave.lane]}`;
    else label = `Defense · seed ${game.seed}`;
    if (wave.phase === "attack") audio.setMode("tense");
    else audio.setMode("calm");
    if (wave.phase === "scout" && hornedWave !== wave.number) {
      hornedWave = wave.number;
      audio.horn();
    }
  }
  if (game.paused) label = `Paused · ${label}`;
  document.querySelector("#wave-label").textContent = label;
  syncPause();
  syncMates();
  syncSuggestion();
  syncProject();
  syncLog();
  syncBuildbar();
  const mute = document.querySelector("#mute-button");
  mute.textContent = audio.muted ? "Sound off" : "Sound on";
  mute.setAttribute("aria-pressed", String(audio.muted));
  if (game.outcome && game.outcome !== lastOutcome) {
    lastOutcome = game.outcome;
    document.querySelector("#outcome-title").textContent =
      game.outcome === "victory" ? "Grovehold stands" : "The hearth fell";
    document.querySelector("#outcome-body").textContent =
      game.outcome === "victory"
        ? game.mode === "coop"
          ? "The shared project is finished. Your teammates kept what you liked."
          : "Five waves broke on the palisade. The rivals will remember this grove."
        : "The hearth is dark. A tighter lane, or one more tower, changes the next try.";
    show(outcomeEl, true);
    audio.setRunning(false);
    if (game.outcome === "victory" && window.NicholaiArcade) {
      window.NicholaiArcade.report({
        game: "grovehold",
        score: 1,
        durationMs: 25000,
        detail: game.mode === "coop" ? "coop" : "defense",
      });
    }
  }
}

function syncAll() {
  syncHud();
  draw();
}

function fitCanvas() {
  const bounds = stage.getBoundingClientRect();
  const aspect = game.cols / game.rows;
  let width = bounds.width;
  let height = width / aspect;
  if (height > bounds.height) {
    height = bounds.height;
    width = height * aspect;
  }
  canvas.style.width = `${Math.max(1, Math.floor(width))}px`;
  canvas.style.height = `${Math.max(1, Math.floor(height))}px`;
}

function draw() {
  fitCanvas();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const unit = canvas.width / game.cols;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let r = 0; r < game.rows; r += 1) {
    for (let c = 0; c < game.cols; c += 1) {
      const cell = game.grid[r][c];
      if (cell.terrain === "grass") {
        ctx.fillStyle = TERRAIN.grass[(c + r) % 2];
      } else {
        ctx.fillStyle = TERRAIN[cell.terrain];
      }
      ctx.fillRect(c * unit, r * unit, unit + 0.5, unit + 0.5);
      if (cell.terrain === "grove") {
        ctx.fillStyle = "#173d24";
        ctx.beginPath();
        ctx.arc(
          (c + 0.5) * unit,
          (r + 0.58) * unit,
          unit * 0.28,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.fillStyle = "#3f8f4d";
        ctx.beginPath();
        ctx.arc(
          (c + 0.5) * unit,
          (r + 0.4) * unit,
          unit * 0.22,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else if (cell.terrain === "rock") {
        ctx.fillStyle = "#aeb6bf";
        ctx.fillRect(
          (c + 0.28) * unit,
          (r + 0.32) * unit,
          unit * 0.44,
          unit * 0.36,
        );
      } else if (cell.terrain === "water") {
        ctx.fillStyle = "rgba(186, 230, 230, 0.25)";
        ctx.fillRect(
          (c + 0.15) * unit,
          (r + 0.55) * unit,
          unit * 0.7,
          unit * 0.08,
        );
      }
      if (cell.building) drawBuilding(c, r, cell.building, unit);
    }
  }
  if (
    game.mode === "defense" &&
    (game.wave.phase === "scout" || game.wave.phase === "attack") &&
    game.wave.lane
  ) {
    ctx.fillStyle =
      game.wave.faction === "mire"
        ? "rgba(150, 120, 200, 0.18)"
        : "rgba(224, 106, 69, 0.18)";
    const lane = game.wave.lane;
    if (lane === "N") ctx.fillRect(0, 0, canvas.width, unit * 2);
    if (lane === "S")
      ctx.fillRect(0, canvas.height - unit * 2, canvas.width, unit * 2);
    if (lane === "W") ctx.fillRect(0, 0, unit * 2, canvas.height);
    if (lane === "E")
      ctx.fillRect(canvas.width - unit * 2, 0, unit * 2, canvas.height);
  }
  const open = openSuggestion();
  if (open) {
    ctx.strokeStyle = "#f0d78c";
    ctx.lineWidth = Math.max(2, unit * 0.06);
    ctx.strokeRect(open.c * unit + 2, open.r * unit + 2, unit - 4, unit - 4);
  }
  if (tool && hover) {
    const legal =
      !document.hidden &&
      hover.c >= 0 &&
      hover.r >= 0 &&
      hover.c < game.cols &&
      hover.r < game.rows;
    ctx.globalAlpha = 0.55;
    drawBuilding(hover.c, hover.r, { type: tool, hp: 1, maxHp: 1 }, unit);
    ctx.globalAlpha = 1;
    if (legal && (tool === "tower" || tool === "ballista")) {
      const range = BUILDINGS[tool].range;
      ctx.strokeStyle = "rgba(240, 215, 140, 0.7)";
      ctx.beginPath();
      ctx.arc(
        (hover.c + 0.5) * unit,
        (hover.r + 0.5) * unit,
        range * unit,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }
  if (tutorial?.index === 1) {
    ctx.strokeStyle = "#f0d78c";
    ctx.lineWidth = Math.max(1, unit * 0.05);
    for (let r = 0; r < game.rows; r += 1) {
      for (let c = 0; c < game.cols; c += 1) {
        if (game.grid[r][c].terrain === "grove")
          ctx.strokeRect(c * unit + 1, r * unit + 1, unit - 2, unit - 2);
      }
    }
  }
  for (const shot of game.shots) {
    ctx.strokeStyle = "#f4e2b0";
    ctx.beginPath();
    ctx.moveTo((shot.c + 0.5) * unit, (shot.r + 0.5) * unit);
    ctx.lineTo((shot.tc + 0.5) * unit, (shot.tr + 0.5) * unit);
    ctx.stroke();
  }
  for (const enemy of game.enemies) {
    ctx.fillStyle = enemy.faction === "mire" ? "#8f78c8" : "#e06a45";
    ctx.beginPath();
    ctx.moveTo((enemy.c + 0.5) * unit, (enemy.r + 0.18) * unit);
    ctx.lineTo((enemy.c + 0.78) * unit, (enemy.r + 0.5) * unit);
    ctx.lineTo((enemy.c + 0.5) * unit, (enemy.r + 0.82) * unit);
    ctx.lineTo((enemy.c + 0.22) * unit, (enemy.r + 0.5) * unit);
    ctx.fill();
  }
  for (const mate of game.teammates) {
    ctx.fillStyle = MATES[mate.id].color;
    ctx.beginPath();
    ctx.arc(
      (mate.c + 0.5) * unit,
      (mate.r + 0.5) * unit,
      unit * 0.28,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (mate.id === game.selectedMate) {
      ctx.strokeStyle = "#fff8e8";
      ctx.lineWidth = Math.max(2, unit * 0.06);
      ctx.stroke();
    }
    ctx.fillStyle = "#1a1208";
    ctx.font = `${Math.max(10, unit * 0.28)}px Palatino, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      MATES[mate.id].name.slice(0, 1),
      (mate.c + 0.5) * unit,
      (mate.r + 0.52) * unit,
    );
  }
  for (const fx of game.fx) {
    if (!fx.text) continue;
    ctx.fillStyle = "#f4e7c3";
    ctx.font = `${Math.max(11, unit * 0.26)}px Palatino, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(fx.text, (fx.c + 0.5) * unit, (fx.r + 0.2) * unit);
  }
  if (game.paused) {
    ctx.fillStyle = "rgba(8, 16, 12, 0.45)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f4e7c3";
    ctx.font = `${Math.max(22, unit * 0.7)}px Palatino, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Paused", canvas.width / 2, canvas.height / 2);
  }
}

function drawBuilding(c, r, building, unit) {
  const x = c * unit;
  const y = r * unit;
  const color = BUILD_COLOR[building.type] ?? "#ddd";
  ctx.fillStyle = color;
  if (building.type === "wall") {
    ctx.fillRect(x + unit * 0.12, y + unit * 0.18, unit * 0.76, unit * 0.64);
  } else if (building.type === "tower" || building.type === "scout") {
    ctx.fillRect(x + unit * 0.3, y + unit * 0.38, unit * 0.4, unit * 0.4);
    ctx.beginPath();
    ctx.moveTo(x + unit * 0.22, y + unit * 0.4);
    ctx.lineTo(x + unit * 0.5, y + unit * 0.12);
    ctx.lineTo(x + unit * 0.78, y + unit * 0.4);
    ctx.fill();
  } else if (building.type === "ballista") {
    ctx.fillRect(x + unit * 0.22, y + unit * 0.4, unit * 0.56, unit * 0.18);
    ctx.fillRect(x + unit * 0.46, y + unit * 0.22, unit * 0.1, unit * 0.5);
  } else if (building.type === "farm") {
    ctx.fillStyle = "#6e9a3e";
    for (let i = 0; i < 3; i += 1)
      ctx.fillRect(
        x + unit * 0.18,
        y + unit * (0.25 + i * 0.2),
        unit * 0.64,
        unit * 0.1,
      );
  } else if (building.type === "hearth") {
    ctx.beginPath();
    ctx.arc(x + unit * 0.5, y + unit * 0.55, unit * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2d087";
    ctx.beginPath();
    ctx.arc(x + unit * 0.5, y + unit * 0.48, unit * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(x + unit * 0.22, y + unit * 0.28, unit * 0.56, unit * 0.46);
  }
  if (building.maxHp && building.hp < building.maxHp) {
    ctx.fillStyle = "#3a1d1d";
    ctx.fillRect(x + unit * 0.15, y + unit * 0.84, unit * 0.7, unit * 0.08);
    ctx.fillStyle = "#d8e38a";
    ctx.fillRect(
      x + unit * 0.15,
      y + unit * 0.84,
      unit * 0.7 * Math.max(0, building.hp / building.maxHp),
      unit * 0.08,
    );
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!lastFrame) lastFrame = now;
  const delta = Math.min(80, now - lastFrame);
  lastFrame = now;
  if (game.mode !== "menu" && !game.outcome) {
    accumulator += delta;
    let guard = 0;
    while (accumulator >= 100 && guard < 5) {
      step(game);
      accumulator -= 100;
      guard += 1;
    }
  }
  advanceTutorial();
  syncHud();
  draw();
}

function buildChrome() {
  const buildbar = document.querySelector("#buildbar");
  for (const type of TOOLS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.build = type;
    const cost = BUILDINGS[type].cost;
    const bits = [];
    if (cost.timber) bits.push(`${cost.timber} timber`);
    if (cost.stone) bits.push(`${cost.stone} stone`);
    button.textContent = `${labelOf(type)} · ${bits.join(", ")}`;
    button.addEventListener("click", () => {
      tool = tool === type ? null : type;
      setStatus(
        tool ? `${labelOf(type)} selected. Tap grass.` : "Tool cleared.",
      );
      syncBuildbar();
    });
    buildbar.append(button);
  }
  const commands = document.querySelector("#commands");
  for (const [intent, label] of QUICK) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.intent = intent;
    button.textContent = label;
    button.addEventListener("click", () => {
      if (game.mode === "menu" || game.outcome) return;
      issueCommand(game, game.selectedMate, intent, null);
      audio.blip();
      appendChat("You", label);
      appendChat(MATES[game.selectedMate].name, selectedSay(game.selectedMate));
      suggestionStamp = "";
    });
    commands.append(button);
  }
}

function bind() {
  buildChrome();
  canvas.addEventListener("pointerup", onMap);
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    hover = cellFromEvent(event);
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
  });
  document
    .querySelector("#pause-button")
    .addEventListener("click", togglePause);
  document.querySelector("#mute-button").addEventListener("click", () => {
    audio.toggle();
    audio.setRunning(!game.paused && game.mode !== "menu");
    syncHud();
  });
  document
    .querySelector("#start-tutorial")
    .addEventListener("click", () => startMode("tutorial", 7));
  document
    .querySelector("#start-coop")
    .addEventListener("click", () => startMode("coop", freshSeed()));
  document
    .querySelector("#start-defense")
    .addEventListener("click", () => startMode("defense", freshSeed()));
  document.querySelector("#tut-next").addEventListener("click", () => {
    if (tutorial?.index === 0) {
      tutorial.index = 1;
      renderTutorial();
    }
  });
  document.querySelector("#tut-accept").addEventListener("click", () => {
    const open = openSuggestion();
    if (!open) return;
    acceptSuggestion(game, open.id);
    audio.chime();
    appendChat(MATES[open.mateId].name, selectedSay(open.mateId));
    suggestionStamp = "";
  });
  document.querySelector("#tut-dismiss").addEventListener("click", () => {
    const open = openSuggestion();
    if (!open) return;
    dismissSuggestion(game, open.id);
    appendChat(MATES[open.mateId].name, selectedSay(open.mateId));
    suggestionStamp = "";
  });
  document
    .querySelector("#tut-coop")
    .addEventListener("click", () => startMode("coop", freshSeed()));
  document
    .querySelector("#tut-defense")
    .addEventListener("click", () => startMode("defense", freshSeed()));
  document
    .querySelector("#outcome-retry")
    .addEventListener("click", () => startMode(game.mode, freshSeed()));
  document.querySelector("#outcome-menu").addEventListener("click", () => {
    game = createGame({ mode: "menu", seed: 1 });
    tutorial = null;
    show(outcomeEl, false);
    show(menuEl, true);
    renderTutorial();
    audio.setRunning(false);
  });
  document
    .querySelector("#help-button")
    .addEventListener("click", () => show(helpEl, true));
  document
    .querySelector("#help-close")
    .addEventListener("click", () => show(helpEl, false));
  document.querySelector("#settings-button").addEventListener("click", () => {
    fillSettings();
    show(settingsEl, true);
  });
  document
    .querySelector("#settings-close")
    .addEventListener("click", () => show(settingsEl, false));
  document.querySelector("#settings-save").addEventListener("click", () => {
    saveLlm({
      enabled: document.querySelector("#llm-enabled").checked === true,
      baseUrl:
        document.querySelector("#llm-base").value.trim() ||
        "https://api.openai.com/v1",
      model: document.querySelector("#llm-model").value.trim() || "gpt-4o-mini",
      apiKey: document.querySelector("#llm-key").value,
    });
    setStatus(
      document.querySelector("#llm-enabled").checked
        ? "Model chat is on, stored only in this browser."
        : "Model chat is off.",
    );
    show(settingsEl, false);
  });
  document.querySelector("#settings-forget").addEventListener("click", () => {
    const cfg = loadLlm();
    cfg.apiKey = "";
    cfg.enabled = false;
    saveLlm(cfg);
    fillSettings();
    setStatus("The key is forgotten on this device. Model chat is off.");
  });
  document
    .querySelector("#chat-form")
    .addEventListener("submit", async (event) => {
      event.preventDefault();
      if (game.mode === "menu" || game.outcome || llmBusy) return;
      const input = document.querySelector("#chat-input");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      const mateId = game.selectedMate;
      appendChat("You", text);
      handleChat(game, mateId, text);
      appendChat(MATES[mateId].name, selectedSay(mateId));
      const cfg = loadLlm();
      if (!cfg.enabled) return;
      llmBusy = true;
      const reply = await askModel(mateId, text);
      llmBusy = false;
      if (reply) appendChat(MATES[mateId].name, reply);
      else
        appendChat(
          MATES[mateId].name,
          "The model endpoint did not answer from this browser, so that was my own judgment.",
        );
    });
  document.querySelector("#tabs").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tab]");
    if (!button) return;
    shell.dataset.tab = button.dataset.tab;
    for (const tab of document.querySelectorAll("#tabs button")) {
      tab.setAttribute("aria-selected", String(tab === button));
    }
  });
  window.addEventListener("keydown", (event) => {
    const typing =
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement;
    if ((event.key === "p" || event.key === "P") && !typing) {
      event.preventDefault();
      togglePause();
    } else if ((event.key === "m" || event.key === "M") && !typing) {
      audio.toggle();
      syncHud();
    } else if (!typing && event.key >= "1" && event.key <= "7") {
      tool = TOOLS[Number(event.key) - 1];
      setStatus(`${labelOf(tool)} selected.`);
    } else if (event.key === "Escape") {
      tool = null;
      show(helpEl, false);
      show(settingsEl, false);
    }
  });
  document.addEventListener("pointerdown", () => audio.start(), { once: true });
  window.addEventListener("resize", draw);
  new ResizeObserver(() => draw()).observe(stage);
}

bind();
selectMate("bram");
show(menuEl, true);
syncPause();
const muteButton = document.querySelector("#mute-button");
muteButton.textContent = audio.muted ? "Sound off" : "Sound on";
muteButton.setAttribute("aria-pressed", String(audio.muted));
requestAnimationFrame(frame);
