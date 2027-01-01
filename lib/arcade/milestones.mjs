// Arcade milestones are earned only from server-side play awards.
// Certificates cannot be bought, gifted, or unlocked with donor credit.

export const GAME_NAMES = Object.freeze({
  match3: 'Code Matrix',
  vault: 'Vault Case Files',
  lockdown: 'LOCKDOWN: Signal Lost',
  grovehold: 'Grovehold',
  'quick-click': 'Quick Click',
  'word-sprint': 'Word Sprint',
  'seven-stars': 'Seven Stars',
  'tower-defense': 'Nexus Defense',
  'nation-builder': 'Nation Builder',
  'bible-quiz': 'Bible quiz',
  'cert-arena': 'CompTIA quiz',
  multiverse: 'Multiverse Arcade',
  'relay-patrol': 'Relay Patrol',
  matrix: 'Matrix of Conscience',
  'noah-norea': 'Noah & Norea',
});

export const MILESTONES = Object.freeze([
  { id: 'match3-classic', game: 'match3', achievement: 'Score 1,200+', test: (stats) => stats.maxScore >= 1200 },
  { id: 'match3-high', game: 'match3', achievement: 'Score 2,000+', test: (stats) => stats.maxScore >= 2000 },
  { id: 'vault-half', game: 'vault', achievement: 'Solved 6 cases', test: (stats) => stats.maxScore >= 6 },
  { id: 'vault-all', game: 'vault', achievement: 'Solved all 12 cases', test: (stats) => stats.maxScore >= 12 },
  { id: 'lockdown-level1', game: 'lockdown', achievement: 'Escaped the shelter', test: (stats) => stats.maxScore >= 1 },
  { id: 'lockdown-both', game: 'lockdown', achievement: 'Completed both levels', test: (stats) => stats.maxScore >= 2 },
  { id: 'grovehold-victory', game: 'grovehold', achievement: 'Grovehold stood', test: (stats) => stats.runs >= 1 },
  { id: 'grovehold-coop', game: 'grovehold', achievement: 'Finished the co-op project', test: (stats) => stats.details.has('coop') },
  { id: 'grovehold-defense', game: 'grovehold', achievement: 'Held five defense waves', test: (stats) => stats.details.has('defense') },
  { id: 'quick-click-15', game: 'quick-click', achievement: 'Caught 15 stars', test: (stats) => stats.maxScore >= 15 },
  { id: 'quick-click-30', game: 'quick-click', achievement: 'Caught 30 stars', test: (stats) => stats.maxScore >= 30 },
  { id: 'word-sprint-10', game: 'word-sprint', achievement: 'Typed 10 words', test: (stats) => stats.maxScore >= 10 },
  { id: 'word-sprint-20', game: 'word-sprint', achievement: 'Typed 20 words', test: (stats) => stats.maxScore >= 20 },
  { id: 'seven-stars-3', game: 'seven-stars', achievement: 'Collected 3 stars', test: (stats) => stats.runs >= 3 || stats.maxScore >= 3 },
  { id: 'seven-stars-all', game: 'seven-stars', achievement: 'Completed all levels', test: (stats) => stats.runs >= 7 || stats.maxScore >= 7 },
  { id: 'tower-stage1', game: 'tower-defense', achievement: 'Cleared stage 1', test: (stats) => stats.maxScore >= 100 },
  { id: 'tower-all', game: 'tower-defense', achievement: 'Completed all levels', test: (stats) => stats.maxScore >= 300 },
  { id: 'nation-year', game: 'nation-builder', achievement: 'Finished the first year', test: (stats) => stats.maxScore >= 4 || stats.maxProgress >= 4 },
  { id: 'nation-won', game: 'nation-builder', achievement: 'Won a scenario', test: (stats) => stats.details.has('won') },
  { id: 'bible-7', game: 'bible-quiz', achievement: 'Score 7 of 10', test: (stats) => stats.maxScore >= 7 },
  { id: 'bible-10', game: 'bible-quiz', achievement: 'Perfect 10 of 10', test: (stats) => stats.maxScore >= 10 },
  { id: 'cert-7', game: 'cert-arena', achievement: 'Score 7 of 10', test: (stats) => stats.maxScore >= 7 },
  { id: 'cert-10', game: 'cert-arena', achievement: 'Perfect 10 of 10', test: (stats) => stats.maxScore >= 10 },
  { id: 'multiverse-3', game: 'multiverse', achievement: 'Cleared 3 levels', test: (stats) => stats.maxProgress >= 3 },
  { id: 'multiverse-all', game: 'multiverse', achievement: 'Completed all levels', test: (stats) => stats.maxProgress >= 6 },
  { id: 'multiverse-score', game: 'multiverse', achievement: 'Score 1,000+', test: (stats) => stats.maxScore >= 1000 },
  { id: 'relay-wave3', game: 'relay-patrol', achievement: 'Cleared 3 waves', test: (stats) => stats.maxProgress >= 3 || stats.details.has('cleared') },
  { id: 'relay-score', game: 'relay-patrol', achievement: 'Score 1,000+', test: (stats) => stats.maxScore >= 1000 },
  { id: 'relay-holdout', game: 'relay-patrol', achievement: 'Cleared Holdout waves', test: (stats) => stats.details.has('holdout') },
  { id: 'matrix-3', game: 'matrix', achievement: 'Cleared 3 sectors', test: (stats) => stats.maxProgress >= 3 },
  { id: 'matrix-all', game: 'matrix', achievement: 'Completed all levels', test: (stats) => stats.maxProgress >= 10 },
  { id: 'matrix-afterlight', game: 'matrix', achievement: 'Cleared Afterlight', test: (stats) => stats.details.has('afterlight') },
  { id: 'noah-victory', game: 'noah-norea', achievement: 'Sanctified the realm', test: (stats) => stats.details.has('won') || stats.runs >= 1 },
]);

export function gameStats(player, game) {
  const awards = (player?.awards || []).filter((award) => award.game === game);
  const details = new Set(awards.map((award) => String(award.detail || '')).filter(Boolean));
  return {
    runs: awards.length,
    maxScore: awards.reduce((max, award) => Math.max(max, Number(award.score) || 0), 0),
    maxProgress: awards.reduce((max, award) => Math.max(max, Number(award.progress) || 0), 0),
    details,
  };
}

export function evaluateMilestones(player) {
  return MILESTONES.filter((milestone) => milestone.test(gameStats(player, milestone.game))).map((milestone) => ({
    id: milestone.id,
    game: milestone.game,
    gameName: GAME_NAMES[milestone.game] || milestone.game,
    achievement: milestone.achievement,
  }));
}

export function milestoneById(id) {
  return MILESTONES.find((milestone) => milestone.id === id) || null;
}

export function publicMilestoneCatalog() {
  return MILESTONES.map((milestone) => ({
    id: milestone.id,
    game: milestone.game,
    gameName: GAME_NAMES[milestone.game] || milestone.game,
    achievement: milestone.achievement,
  }));
}
