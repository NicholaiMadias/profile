(function () {
  const SAVE_KEY = "nation-builder-save-v1";
  const started = Date.now();
  let lastTurn = 0;
  let won = false;

  function loadPoints(done) {
    if (window.NicholaiArcade) {
      done();
      return;
    }
    const script = document.createElement("script");
    script.src = "/arcade/points.js";
    script.addEventListener("load", done, { once: true });
    document.head.appendChild(script);
  }

  function readState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.state ? parsed.state : parsed;
    } catch {
      return null;
    }
  }

  function reportProgress() {
    const state = readState();
    if (!state || !window.NicholaiArcade) return;
    const turn = Math.max(0, Math.min(80, Math.floor(Number(state.turn) || 0)));
    const status = state.outcome && state.outcome.status ? String(state.outcome.status) : "ongoing";
    const durationMs = Math.max(20000, Date.now() - started);
    if (turn >= 4 && turn !== lastTurn) {
      lastTurn = turn;
      window.NicholaiArcade.report({
        game: "nation-builder",
        score: turn,
        durationMs: durationMs,
        progress: turn,
        detail: status,
        eventId: "nation-builder:turn:" + turn,
      });
    }
    if (status === "won" && !won) {
      won = true;
      window.NicholaiArcade.report({
        game: "nation-builder",
        score: Math.max(turn, 4),
        durationMs: durationMs,
        progress: turn,
        detail: "won",
        eventId: "nation-builder:won",
      });
    }
  }

  loadPoints(function () {
    reportProgress();
    window.setInterval(reportProgress, 2000);
  });
})();
