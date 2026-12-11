"use strict";
const byId = (id) => document.getElementById(id);
const form = byId("task-form");
const evidence = byId("evidence");
const add = byId("add");
const run = byId("run");
const copy = byId("copy");
const answer = byId("answer");
const metadata = byId("metadata");
const status = byId("run-status");
const error = byId("run-error");
let nextId = 0;
const cap = 5;

function updateExcerpts() {
  const sections = [...evidence.children];
  sections.forEach((section, index) => {
    section.querySelector("label").textContent = "Excerpt " + (index + 1);
    section.querySelector("button").setAttribute("aria-label", "Remove excerpt " + (index + 1));
  });
  add.disabled = sections.length >= cap;
}
function addExcerpt(focus = true) {
  if (evidence.children.length >= cap) return;
  const section = document.createElement("div");
  const heading = document.createElement("div");
  heading.className = "excerpt-label";
  const label = document.createElement("label");
  const field = document.createElement("textarea");
  field.id = "excerpt-" + (++nextId);
  label.htmlFor = field.id;
  field.rows = 2;
  field.maxLength = 2500;
  field.placeholder = "Paste the relevant source text.";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "quiet";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => { section.remove(); updateExcerpts(); add.focus(); });
  heading.append(label, remove);
  section.append(heading, field);
  evidence.append(section);
  updateExcerpts();
  if (focus) field.focus();
}
add.addEventListener("click", () => addExcerpt());
addExcerpt(false);

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}

async function connection() {
  const badge = byId("connection");
  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const json = await response.json();
    badge.textContent = json.key_configured ? "Server key configured" : "Server key not set";
  } catch {
    badge.textContent = "Local server unavailable";
  }
}
connection();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.hidden = true;
  answer.hidden = copy.hidden = metadata.hidden = true;
  answer.textContent = "";
  metadata.replaceChildren();
  const inputs = [...evidence.querySelectorAll("textarea")].map((node) => node.value.trim()).filter(Boolean);
  if (byId("specialist").checked && !inputs.length) {
    showError("Add at least one excerpt for the evidence specialist.");
    return;
  }
  run.disabled = true;
  status.textContent = "Waiting for the live OpenAI workflow…";
  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Agent-UI": "1" },
      body: JSON.stringify({
        category: byId("category").value, instruction: byId("instruction").value.trim(),
        evidence: inputs, specialist: byId("specialist").checked, consent: byId("consent").checked,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      status.textContent = "Run not completed.";
      showError(data.error || "The server could not complete the run.");
      return;
    }
    const rows = [
      ["Critic score", data.score + " / 10"], ["Drafts reviewed", data.attempts],
      ["Strategy", data.strategy], ["Evidence used", data.evidence_ids.join(", ") || "None"],
      ["Specialist", data.specialists?.includes("evidence") ? "Evidence review" : "Off"],
    ];
    rows.forEach(([term, value]) => {
      const dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = term;
      dd.textContent = String(value);
      metadata.append(dt, dd);
    });
    metadata.hidden = false;
    status.textContent = data.accepted ? "Draft passed the critic’s review." : "Draft withheld after two reviews.";
    if (data.accepted) {
      answer.textContent = data.answer;
      answer.hidden = copy.hidden = false;
      copy.textContent = "Copy answer";
    }
  } catch {
    status.textContent = "Run not completed.";
    showError("Could not reach the local agent server.");
  } finally {
    byId("consent").checked = false;
    run.disabled = false;
  }
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(answer.textContent);
    copy.textContent = "Copied";
  } catch {
    copy.textContent = "Select the answer to copy";
  }
});
