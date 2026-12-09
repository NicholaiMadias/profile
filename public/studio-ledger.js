"use strict";

// This ledger is a device-local simulation. All amounts are integer points.
(() => {
  const form = document.querySelector("#ledger-form");
  const type = form.elements.type;
  const message = document.querySelector("#ledger-status");
  const balances = document.querySelector("#ledger-balances");
  const rows = document.querySelector("#ledger-events");
  const exportButton = document.querySelector("#ledger-export");
  let db;

  function toggleFields() {
    const sale = type.value === "sale";
    const reversal = type.value === "reverse";
    document.querySelector("#ledger-cost-label").hidden = !sale;
    form.elements.cost.required = sale;
    document.querySelector("#ledger-original-label").hidden = !reversal;
    form.elements.original.required = reversal;
    form.elements.amount.disabled = reversal;
    form.elements.amount.required = !reversal;
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function complete(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error || new Error("Transaction aborted"));
    });
  }

  async function allEvents() {
    const transaction = db.transaction("events", "readonly");
    return requestResult(transaction.objectStore("events").getAll());
  }

  function cell(row, value) {
    const td = document.createElement("td");
    td.textContent = String(value);
    row.append(td);
  }

  async function render() {
    const events = await allEvents();
    const teams = new Map();
    balances.replaceChildren();
    rows.replaceChildren();
    for (const event of events) {
      const totals = teams.get(event.team) || { earned: 0, game: 0 };
      totals[event.asset] += event.teamPoints;
      teams.set(event.team, totals);
    }
    for (const [team, totals] of teams) {
      const row = balances.insertRow();
      [team, totals.earned.toLocaleString(), totals.game.toLocaleString()].forEach((value) => cell(row, value));
    }
    for (const event of events.slice().reverse()) {
      const row = rows.insertRow();
      [new Date(event.createdAt).toLocaleString(), event.id, event.type, event.team, event.reference,
        event.teamPoints.toLocaleString(), event.platformPoints.toLocaleString(), event.originalId || "—"].forEach((value) => cell(row, value));
    }
    exportButton.disabled = events.length === 0;
  }

  async function record(data) {
    const transaction = db.transaction("events", "readwrite");
    const finished = complete(transaction);
    const store = transaction.objectStore("events");
    const key = JSON.stringify([data.team, data.type, data.reference]);
    const existing = await requestResult(store.index("idempotency").get(key));
    if (existing) {
      await finished;
      throw new Error("This team, event type and reference have already been recorded.");
    }

    let original;
    if (data.type === "reverse") {
      original = await requestResult(store.get(data.original));
      if (!original || original.type === "reverse" || original.team !== data.team) {
        await finished;
        throw new Error("Enter an original event ID belonging to this team.");
      }
      const prior = await requestResult(store.index("originalId").get(original.id));
      if (prior) {
        await finished;
        throw new Error("This event has already been reversed.");
      }
    }

    let teamPoints = 0;
    let platformPoints = 0;
    const amount = Number(data.amount);
    const cost = Number(data.cost || 0);
    if (data.type !== "reverse" && (!Number.isSafeInteger(amount) || amount < 1 || amount > 1e12)) {
      await finished;
      throw new Error("Enter a whole number of points between 1 and 1 trillion.");
    }
    if (data.type === "sale") {
      if (!Number.isSafeInteger(cost) || cost < 0 || cost > amount) {
        await finished;
        throw new Error("Eligible costs must be whole points no greater than the sale amount.");
      }
      const profit = amount - cost;
      teamPoints = Math.floor(profit / 2);
      platformPoints = profit - teamPoints;
    } else if (data.type === "bonus" || data.type === "game") {
      teamPoints = amount;
    } else if (data.type === "cost") {
      teamPoints = -amount;
    } else {
      teamPoints = -original.teamPoints;
      platformPoints = -original.platformPoints;
    }

    const event = {
      id: crypto.randomUUID(), idempotencyKey: key, createdAt: new Date().toISOString(),
      type: data.type, team: data.team, reference: data.reference, notes: data.notes,
      status: data.type === "reverse" ? "reversed" : "settled",
      asset: original ? original.asset : data.type === "game" ? "game" : "earned",
      amount: original ? original.amount : amount, eligibleCosts: data.type === "sale" ? cost : 0,
      teamPoints, platformPoints, ruleVersion: "simulation-1",
      ...(original ? { originalId: original.id } : {}),
    };
    store.add(event);
    await finished;
    return event;
  }

  type.addEventListener("change", toggleFields);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    for (const field of ["team", "reference", "notes", "original"]) data[field] = (data[field] || "").trim();
    if (!data.team || !data.reference) {
      message.textContent = "Enter a team ID and reference ID.";
      return;
    }
    form.querySelector("button").disabled = true;
    try {
      const saved = await record(data);
      await render();
      message.textContent = `Recorded ${saved.id}. Use this event ID if it needs to be reversed.`;
    } catch (error) {
      message.textContent = error.message || "The event could not be saved.";
    } finally {
      form.querySelector("button").disabled = false;
    }
  });

  exportButton.addEventListener("click", async () => {
    try {
      const events = await allEvents();
      const url = URL.createObjectURL(new Blob([JSON.stringify({ format: "studio-league-ledger-v1", events }, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "studio-league-ledger.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      message.textContent = "The ledger could not be exported.";
    }
  });

  toggleFields();
  exportButton.disabled = true;
  form.querySelector("button").disabled = true;
  const open = indexedDB.open("studio-league-ledger", 1);
  open.onupgradeneeded = () => {
    const store = open.result.createObjectStore("events", { keyPath: "id" });
    store.createIndex("idempotency", "idempotencyKey", { unique: true });
    store.createIndex("originalId", "originalId", { unique: true });
  };
  open.onsuccess = async () => {
    db = open.result;
    db.onversionchange = () => db.close();
    try {
      await render();
      form.querySelector("button").disabled = false;
    } catch {
      message.textContent = "The ledger could not be loaded.";
    }
  };
  open.onerror = () => { message.textContent = "This browser could not open the ledger."; };
})();
