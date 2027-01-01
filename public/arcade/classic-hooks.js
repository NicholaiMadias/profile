(function () {
  const started = Date.now();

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

  function report(payload) {
    if (!window.NicholaiArcade) return;
    window.NicholaiArcade.report(payload);
  }

  loadPoints(function () {
    if (document.getElementById("hud-level")) {
      const original = window.completeLevel;
      if (typeof original === "function") {
        window.completeLevel = function () {
          original();
          const levelText = document.getElementById("hud-level");
          const scoreText = document.getElementById("hud-score");
          const level = Number(String(levelText && levelText.textContent || "1").split("/")[0]) || 1;
          const score = Number(scoreText && scoreText.textContent) || 0;
          report({
            game: "multiverse",
            score: Math.max(score, 1),
            durationMs: Math.max(8000, Date.now() - started),
            progress: level,
            eventId: "multiverse:level:" + level,
          });
        };
      }
    }

    const endScore = document.getElementById("endScore");
    if (endScore) {
      const observer = new MutationObserver(function () {
        const title = document.getElementById("endTitle");
        if (!title || title.textContent !== "REALM SANCTIFIED!") return;
        const score = Math.max(1, Number(endScore.textContent) || 1);
        report({
          game: "noah-norea",
          score: score,
          durationMs: Math.max(15000, Date.now() - started),
          detail: "won",
          eventId: "noah-norea:won",
        });
      });
      observer.observe(document.getElementById("gameOverModal") || document.body, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    }
  });
})();
