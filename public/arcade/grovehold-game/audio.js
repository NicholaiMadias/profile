/**
 * Original Grovehold music and effects, synthesized in the browser.
 * Copyright 2026 Nicholai Madias. Apache License 2.0.
 */

const STORAGE_KEY = "grovehold-audio-v1";

const CALM = [262, 330, 392, 440, 392, 330, 294, 262, 220, 262, 294, 330];
const TENSE = [220, 262, 294, 330, 294, 262, 220, 196, 220, 247, 262, 294];

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "muted";
  } catch {
    return false;
  }
}

function writeMuted(muted) {
  try {
    localStorage.setItem(STORAGE_KEY, muted ? "muted" : "on");
  } catch {
    /* private mode */
  }
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = readMuted();
  let timer = null;
  let stepIndex = 0;
  let running = false;
  let mode = "calm";

  function context() {
    if (muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, gain) {
    const audio = context();
    if (!audio || !master) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, now);
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function schedule() {
    if (!running || muted) return;
    const pattern = mode === "tense" ? TENSE : CALM;
    const note = pattern[stepIndex % pattern.length];
    tone(note, 0.42, "sine", mode === "tense" ? 0.06 : 0.045);
    tone(note / 2, 0.48, "triangle", 0.02);
    stepIndex += 1;
  }

  function ensureTimer() {
    if (timer != null) return;
    timer = window.setInterval(schedule, 480);
  }

  return {
    get muted() {
      return muted;
    },
    start() {
      ensureTimer();
      if (!muted) context();
    },
    setRunning(value) {
      running = value && !muted;
      if (running) this.start();
    },
    setMode(next) {
      mode = next === "tense" ? "tense" : "calm";
    },
    toggle() {
      muted = !muted;
      writeMuted(muted);
      if (muted && master) master.gain.value = 0;
      if (!muted && master) master.gain.value = 0.2;
      if (!muted) {
        context();
        running = true;
      }
      return muted;
    },
    place() {
      tone(523, 0.08, "square", 0.04);
      tone(784, 0.12, "square", 0.03);
    },
    chop() {
      tone(310, 0.09, "triangle", 0.05);
      tone(180, 0.14, "sine", 0.04);
    },
    hit() {
      tone(140, 0.07, "square", 0.04);
    },
    horn() {
      tone(196, 0.18, "sawtooth", 0.03);
      tone(247, 0.22, "triangle", 0.03);
    },
    chime() {
      tone(660, 0.1, "sine", 0.04);
      tone(880, 0.16, "sine", 0.03);
    },
    blip() {
      tone(494, 0.06, "sine", 0.035);
    },
  };
}
