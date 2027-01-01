(function () {
  const SESSION_KEY = "nicholai.arcade.session";

  function boot() {
  const status = document.getElementById("store-status");
  const catalog = document.getElementById("store-catalog");
  const social = document.getElementById("store-social");
  const certificateList = document.getElementById("store-certificate-list");
  const displayNameInput = document.getElementById("store-display-name");
  const certificateHelp = document.getElementById("store-certificate-help");
  const signinForm = document.getElementById("store-signin");
  const profileForm = document.getElementById("store-profile");
  if (!status || !catalog || !social || !signinForm || !profileForm) return;
  if (signinForm.dataset.bound === "1") {
    refresh();
    return;
  }
  signinForm.dataset.bound = "1";
  profileForm.dataset.bound = "1";

  function session() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); }
    catch { return null; }
  }

  function setStatus(text) {
    status.textContent = text;
  }

  async function api(path, options) {
    const auth = session();
    const headers = { "content-type": "application/json" };
    if (auth && auth.token) headers.authorization = "Bearer " + auth.token;
    const response = await fetch("/api/arcade" + path, { ...options, headers });
    const body = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(body.error || "Arcade request failed.");
    return body;
  }

  function money(cents) {
    return "$" + (cents / 100).toFixed(2);
  }

  async function refresh() {
    const auth = session();
    const data = await api("/catalog");
    catalog.replaceChildren();
    if (!auth) {
      setStatus("Sign in with the email you use for donor credit. Points stay on the server.");
      renderCertificates(null);
    } else {
      const me = await api("/me");
      const credit = me.credit && me.credit.percentOff
        ? me.credit.percentOff + "% donor discount, " + money(Math.max(0, (me.credit.capCents || 0) - (me.credit.usedCents || 0))) + " left"
        : "no donor discount yet";
      setStatus(me.email + " · " + me.points + " points · " + money(me.storeCreditCents || 0) + " store credit this month · " + credit);
      window.__arcadeMe = me;
      if (displayNameInput && me.displayName) displayNameInput.value = me.displayName;
      renderCertificates(me.certificates || []);
    }
    data.items.forEach(function (item) {
      const card = document.createElement("article");
      card.className = "store-card";
      const title = document.createElement("h2");
      title.textContent = item.name;
      const copy = document.createElement("p");
      copy.textContent = item.summary;
      const meta = document.createElement("p");
      const unlocked = window.__arcadeMe && window.__arcadeMe.unlocks.includes(item.id);
      meta.textContent = unlocked
        ? "Unlocked"
        : item.pointsCost + " points" + (item.cashAllowed ? " or " + money(item.cashCents) : " · points only");
      card.append(title, copy, meta);
      if (item.flaggedOff) {
        const flag = document.createElement("p");
        flag.textContent = "Flagged off in this release.";
        card.append(flag);
      } else if (!unlocked && auth) {
        const pointsBtn = document.createElement("button");
        pointsBtn.type = "button";
        pointsBtn.textContent = "Unlock with points";
        pointsBtn.addEventListener("click", function () {
          api("/unlock", { method: "POST", body: JSON.stringify({ itemId: item.id, pay: "points" }) })
            .then(refresh)
            .catch(function (error) { setStatus(error.message); });
        });
        card.append(pointsBtn);
        if (item.cashAllowed) {
          const cashBtn = document.createElement("button");
          cashBtn.type = "button";
          cashBtn.textContent = "Unlock with cash or donor credit";
          cashBtn.addEventListener("click", function () {
            api("/checkout", { method: "POST", body: JSON.stringify({ itemId: item.id }) })
              .then(function (result) {
                if (result.url) location.href = result.url;
                else return refresh();
              })
              .catch(function (error) { setStatus(error.message); });
          });
          card.append(cashBtn);
        }
      }
      if (unlocked && item.id === "hidden-signal") {
        const link = document.createElement("a");
        link.href = "/arcade/hidden-signal";
        link.textContent = "Open Signal Chamber";
        card.append(link);
      }
      if (unlocked && item.id === "ai-assistant") {
        const link = document.createElement("a");
        link.href = "/arcade/assistant";
        link.textContent = "Open assistant";
        card.append(link);
      }
      if (unlocked && item.id === "extra-tools") {
        const link = document.createElement("a");
        link.href = "/arcade/tools";
        link.textContent = "Open extra tools";
        card.append(link);
      }
      if (unlocked && item.id === "beta-games") {
        const link = document.createElement("a");
        link.href = "/arcade/beta";
        link.textContent = "Open beta games";
        card.append(link);
      }
      catalog.append(card);
    });
    renderSocial(data.flags);
  }

  function renderCertificates(certificates) {
    if (!certificateList) return;
    certificateList.replaceChildren();
    if (certificateHelp) {
      certificateHelp.replaceChildren();
      if (!certificates) {
        certificateHelp.append("Sign in to see certificates earned by play. ");
      } else {
        certificateHelp.append("These certificates come from server-side play records. ");
      }
      const lookup = document.createElement("a");
      lookup.href = "/arcade/certificates";
      lookup.textContent = "Look up a verification code";
      certificateHelp.append(lookup, ".");
    }
    if (!certificates) {
      const note = document.createElement("p");
      note.textContent = "Sign in to load certificates stored on the server.";
      certificateList.append(note);
      return;
    }
    if (!certificates.length) {
      const note = document.createElement("p");
      note.textContent = "No certificates yet. Play a game after signing in to earn one.";
      certificateList.append(note);
      return;
    }
    certificates.forEach(function (certificate) {
      const card = document.createElement("article");
      card.className = "store-card";
      const title = document.createElement("h3");
      title.textContent = certificate.achievement;
      const copy = document.createElement("p");
      copy.textContent = certificate.gameName + " · " + certificate.displayName + " · " + certificate.code;
      const link = document.createElement("a");
      link.href = "/arcade/certificates/" + encodeURIComponent(certificate.code);
      link.textContent = "Open certificate";
      card.append(title, copy, link);
      certificateList.append(card);
    });
  }

  function renderSocial(flags) {
    social.replaceChildren();
    const note = document.createElement("p");
    note.textContent = "Chat, blogging, clans, and multiplayer stay off until their flags are set. When on, chat and posts can be reported or blocked, and an admin can remove them.";
    social.append(note);
    if (!flags) return;
    ["chat", "blog", "clans", "multiplayer"].forEach(function (name) {
      const line = document.createElement("p");
      line.textContent = name + ": " + (flags[name] ? "on" : "flagged off");
      social.append(line);
    });
  }

  profileForm.addEventListener("submit", function (event) {
    event.preventDefault();
    api("/profile", { method: "POST", body: JSON.stringify({ displayName: displayNameInput.value }) })
      .then(refresh)
      .catch(function (error) { setStatus(error.message); });
  });

  signinForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const email = document.getElementById("store-email").value;
    api("/session", { method: "POST", body: JSON.stringify({ email: email }) })
      .then(function (result) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(result));
        return refresh();
      })
      .catch(function (error) { setStatus(error.message); });
  });

  refresh().catch(function (error) { setStatus(error.message); });
  }

  window.initArcadeStore = boot;
  boot();
})();
