// Plausibility limits for arcade point awards.
// A submission outside these bounds is rejected. Points are never sold.

export const GAMES = Object.freeze({
  match3: { maxScore: 8000, minDurationMs: 5000, maxPoints: 40 },
  vault: { maxScore: 12, minDurationMs: 12000, maxPoints: 24 },
  lockdown: { maxScore: 2, minDurationMs: 15000, maxPoints: 30 },
  grovehold: { maxScore: 1, minDurationMs: 20000, maxPoints: 30 },
  'quick-click': { maxScore: 120, minDurationMs: 15000, maxPoints: 20 },
  'word-sprint': { maxScore: 80, minDurationMs: 10000, maxPoints: 20 },
  'seven-stars': { maxScore: 7, minDurationMs: 3000, maxPoints: 15 },
  'tower-defense': { maxScore: 20000, minDurationMs: 15000, maxPoints: 40 },
  'nation-builder': { maxScore: 80, minDurationMs: 20000, maxPoints: 20 },
  'bible-quiz': { maxScore: 50, minDurationMs: 8000, maxPoints: 20 },
  'cert-arena': { maxScore: 50, minDurationMs: 8000, maxPoints: 20 },
  multiverse: { maxScore: 5000, minDurationMs: 8000, maxPoints: 25 },
  'relay-patrol': { maxScore: 8000, minDurationMs: 12000, maxPoints: 25 },
  matrix: { maxScore: 11, minDurationMs: 8000, maxPoints: 30 },
  'noah-norea': { maxScore: 20000, minDurationMs: 15000, maxPoints: 20 },
});

export const MAX_AWARDS_PER_HOUR = 30;
export const MAX_AWARDS_PER_GAME_PER_HOUR = 8;

export function pointsFor(game, score) {
  const rules = GAMES[game];
  if (!rules) return 0;
  const safe = Math.max(0, Math.floor(Number(score) || 0));
  if (game === 'vault' || game === 'seven-stars') return Math.min(rules.maxPoints, safe * 2);
  if (game === 'lockdown' || game === 'grovehold' || game === 'nation-builder' || game === 'matrix' || game === 'noah-norea') {
    return safe >= 1 ? rules.maxPoints : 0;
  }
  if (game === 'relay-patrol') return Math.min(rules.maxPoints, Math.floor(safe / 50));
  if (game === 'quick-click' || game === 'word-sprint' || game === 'bible-quiz' || game === 'cert-arena') {
    return Math.min(rules.maxPoints, safe);
  }
  return Math.min(rules.maxPoints, Math.floor(safe / 40));
}

export function validateAward({ game, score, durationMs }) {
  const rules = GAMES[game];
  if (!rules) return 'Unknown game.';
  const numericScore = Number(score);
  const duration = Number(durationMs);
  if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > rules.maxScore) {
    return 'That score is outside the plausible range for this game.';
  }
  if (!Number.isFinite(duration) || duration < rules.minDurationMs || duration > 6 * 60 * 60 * 1000) {
    return 'That play time is outside the plausible range for this game.';
  }
  if (pointsFor(game, numericScore) <= 0) return 'That run did not earn points.';
  return '';
}

const BLOCKED = ['damn', 'hell', 'shit', 'fuck', 'bitch', 'asshole'];

export function filterProfanity(text) {
  let next = String(text || '');
  for (const word of BLOCKED) {
    const pattern = new RegExp(`\\b${word}\\b`, 'gi');
    next = next.replace(pattern, '*'.repeat(word.length));
  }
  return next;
}

export function containsProfanity(text) {
  return filterProfanity(text) !== String(text || '');
}
