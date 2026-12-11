const PROVIDERS = {
  openai: {
    label: "OpenAI",
    host: "api.openai.com",
    model: "gpt-4o-mini",
  },
  gemini: {
    label: "Gemini",
    host: "generativelanguage.googleapis.com",
    model: "gemini-2.0-flash",
  },
  xai: {
    label: "xAI Grok",
    host: "api.x.ai",
    model: "grok-3",
  },
};

export const CONSENT_STORAGE_KEY = "nicholai-field-kit-consent-v1";

export function listProviders() {
  return Object.entries(PROVIDERS).map(([id, provider]) => ({ id, ...provider }));
}

export function emptyConsent() {
  return Object.fromEntries(Object.keys(PROVIDERS).map((id) => [id, false]));
}

export function readConsent(storage) {
  const consent = emptyConsent();
  if (!storage || typeof storage.getItem !== "function") return consent;
  try {
    const parsed = JSON.parse(storage.getItem(CONSENT_STORAGE_KEY) || "null");
    if (!parsed || typeof parsed !== "object") return consent;
    for (const id of Object.keys(consent)) consent[id] = parsed[id] === true;
  } catch {
    return emptyConsent();
  }
  return consent;
}

export function writeConsent(storage, providerId, allowed) {
  if (!Object.hasOwn(PROVIDERS, providerId)) throw new Error("Choose OpenAI, Gemini, or xAI.");
  const consent = readConsent(storage);
  consent[providerId] = allowed === true;
  storage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  return consent;
}

export function fieldPrompt(text) {
  if (typeof text !== "string" || !text.trim()) throw new Error("Add text before sending.");
  const body = text.trim();
  if (body.length > 8000) throw new Error("Send at most 8,000 characters.");
  return `Explain or summarize the following text. Do not ask for secrets.\n\n${body}`;
}

export function providerRequest(providerId, key, model, prompt) {
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error("Choose OpenAI, Gemini, or xAI.");
  if (typeof key !== "string" || key.trim().length < 8) throw new Error("Enter your own API key.");
  if (typeof prompt !== "string" || !prompt.trim()) throw new Error("Add text before sending.");
  if (prompt.length > 9000) throw new Error("Send at most 8,000 characters.");
  const chosenModel = (model || provider.model).trim();
  if (!/^[A-Za-z0-9._:-]{1,80}$/.test(chosenModel)) throw new Error("Use a plain model name.");

  if (providerId === "gemini") {
    return {
      host: provider.host,
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent`,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key.trim() },
      body: { contents: [{ parts: [{ text: prompt }] }] },
    };
  }

  const url = providerId === "xai"
    ? "https://api.x.ai/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";
  return {
    host: provider.host,
    url,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key.trim()}` },
    body: { model: chosenModel, messages: [{ role: "user", content: prompt }], temperature: 0.2 },
  };
}

export function readModelText(providerId, payload) {
  if (providerId === "gemini") {
    const parts = payload?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts) ? parts.map((part) => part?.text || "").join("") : "";
    if (!text) throw new Error("The provider returned no text.");
    return text;
  }
  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("The provider returned no text.");
  return text;
}
