(function () {
  const SESSION_KEY = "nicholai.arcade.session";
  const started = Date.now();

  function session() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  async function report(payload) {
    const auth = session();
    if (!auth || !auth.token) return { skipped: true, reason: "Sign in on the arcade store to save points." };
    const durationMs = Number(payload.durationMs) > 0 ? Number(payload.durationMs) : Date.now() - started;
    const response = await fetch("/api/arcade/points", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + auth.token,
      },
      body: JSON.stringify({
        game: payload.game,
        score: payload.score,
        durationMs: durationMs,
        eventId: payload.eventId || (payload.game + ":" + Date.now()),
      }),
    });
    const body = await response.json().catch(function () { return {}; });
    if (!response.ok) return { ok: false, error: body.error || "Points were not saved." };
    return body;
  }

  window.NicholaiArcade = { report: report, sessionKey: SESSION_KEY };
})();
