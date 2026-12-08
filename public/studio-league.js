"use strict";

const policies = [
  { id: "open-only", name: "Open-weight only", shares: { "Open-weight": 100 } },
  { id: "reserve", name: "Credit reserve", shares: { "Open-weight": 99, "Luna Light": 1 } },
  { id: "open-first", name: "Open-weight first", shares: { "Open-weight": 96, "Luna Light": 3, "Terra Light": 1 } },
  { id: "specialists", name: "Specialist mix", shares: { "Open-weight": 90, "Luna Light": 5, "Luna Medium": 1, "Terra Light": 1, "Terra Medium": 1, "Sol Light": 1, "Sol Medium": 1 } },
  { id: "even-split", name: "Even split", shares: { "Open-weight": 50, "Luna Light": 50 } },
  { id: "review-heavy", name: "More review", shares: { "Open-weight": 50, "Luna Light": 30, "Astra": 5, "Sol": 5, "Terra Medium": 5, "Terra Light": 5 } },
  { id: "review-extra", name: "More Terra Light", shares: { "Open-weight": 50, "Luna Light": 25, "Astra": 5, "Sol": 5, "Terra Medium": 5, "Terra Light": 10 } },
  { id: "terra-only", name: "Terra baseline", shares: { "Terra": 100 } },
  { id: "sol-only", name: "Sol baseline", shares: { "Sol": 100 } },
];

const storageKey = "studio-league.trials.v1";
const form = document.querySelector("#trial");
const results = document.querySelector("#results");
const status = document.querySelector("#status");
const exportButton = document.querySelector("#export");
let trials = [];

try {
  trials = JSON.parse(localStorage.getItem(storageKey) || "[]");
} catch {
  status.textContent = "Saved trials could not be loaded in this browser.";
}

function addElement(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

for (const policy of policies) {
  const card = addElement(document.querySelector("#mixes"), "article", "");
  card.className = "card";
  addElement(card, "strong", policy.name);
  addElement(card, "p", Object.entries(policy.shares).map(([model, share]) => `${share}% ${model}`).join(" · "));
  const option = addElement(form.elements.policy, "option", policy.name);
  option.value = policy.id;
}

function renderResults() {
  results.replaceChildren();
  for (const policy of policies) {
    const records = trials.filter((trial) => trial.policy === policy.id);
    const count = records.length;
    const passes = records.filter((trial) => trial.passed === "yes").length;
    const spend = records.reduce((total, trial) => total + trial.cost, 0);
    const requests = records.reduce((total, trial) => total + trial.requests, 0);
    const times = records.map((trial) => trial.seconds).sort((left, right) => left - right);
    const row = addElement(results, "tr", "");
    const values = [
      policy.name, count, count ? `${(100 * passes / count).toFixed(1)}%` : "—",
      passes ? `$${(spend / passes).toFixed(4)}` : "—",
      count ? (requests / count).toFixed(1) : "—",
      count ? `${times[Math.ceil(count * .95) - 1]} s` : "—",
    ];
    for (const value of values) addElement(row, "td", value);
  }
  exportButton.disabled = trials.length === 0;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const trial = Object.fromEntries(new FormData(form));
  trial.brief = trial.brief.trim();
  if (!trial.brief) {
    status.textContent = "Enter a brief ID.";
    return;
  }
  for (const field of ["cost", "requests", "seconds"]) trial[field] = Number(trial[field]);
  trials.push(trial);
  try {
    localStorage.setItem(storageKey, JSON.stringify(trials));
    status.textContent = "Trial saved.";
  } catch {
    status.textContent = "The trial is available for export until you close this page.";
  }
  renderResults();
});

function csvCell(value) {
  const text = String(value);
  const safeText = /^[=+@\-\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}

exportButton.addEventListener("click", () => {
  const fields = ["policy", "brief", "passed", "cost", "requests", "seconds"];
  const rows = trials.map((trial) => fields.map((field) => csvCell(trial[field])).join(","));
  const url = URL.createObjectURL(new Blob([[fields.join(","), ...rows].join("\r\n")], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "studio-league-trials.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

renderResults();
