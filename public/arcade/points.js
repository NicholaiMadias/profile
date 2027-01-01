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

  function announce(certificates) {
    if (!certificates || !certificates.length) return;
    window.dispatchEvent(new CustomEvent("arcade-certificates", { detail: certificates }));
    const first = certificates[0];
    const note = document.createElement("p");
    note.setAttribute("role", "status");
    note.textContent = "Certificate earned: " + first.achievement + ". Open My certificates on the arcade store.";
    note.style.cssText = "position:fixed;bottom:1rem;left:1rem;right:1rem;z-index:40;padding:0.75rem 1rem;background:#182635;color:#edf5fa;border:1px solid #48e0ad;border-radius:0.75rem;";
    document.body.appendChild(note);
    window.setTimeout(function () { note.remove(); }, 8000);
  }

  async function report(payload) {
    const auth = session();
    if (!auth || !auth.token) return { skipped: true, reason: "Sign in on the arcade store to save points." };
    const durationMs = Number(payload.durationMs) > 0 ? Number(payload.durationMs) : Date.now() - started;
    const body = {
      game: payload.game,
      score: payload.score,
      durationMs: durationMs,
      eventId: payload.eventId || (payload.game + ":" + Date.now()),
    };
    if (payload.detail) body.detail = payload.detail;
    if (payload.progress != null) body.progress = payload.progress;
    const response = await fetch("/api/arcade/points", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + auth.token,
      },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(function () { return {}; });
    if (response.status === 409) return { ok: true, duplicate: true };
    if (!response.ok) return { ok: false, error: result.error || "Points were not saved." };
    announce(result.certificates);
    return result;
  }

  window.NicholaiArcade = { report: report, sessionKey: SESSION_KEY };
})();
