// Arcade store catalog. Points are earned only by play.
// Cash and donor discounts apply only when cashAllowed is true.
// No item changes scoring, leaderboards, or multiplayer power.

export const STORE_ITEMS = Object.freeze([
  {
    id: 'cosmetic-aurora',
    name: 'Aurora theme',
    kind: 'cosmetic',
    summary: 'A cosmetic arcade theme. It does not change scores.',
    pointsCost: 80,
    cashCents: 200,
    cashAllowed: true,
    competitive: false,
    flag: null,
  },
  {
    id: 'ai-assistant',
    name: 'Arcade AI assistant',
    kind: 'assistant',
    summary: 'Unlocks the arcade assistant page. Hints never change a score.',
    pointsCost: 400,
    cashCents: 500,
    cashAllowed: true,
    competitive: false,
    flag: null,
  },
  {
    id: 'extra-tools',
    name: 'Extra arcade tools',
    kind: 'tools',
    summary: 'Unlocks practice tools beside the games.',
    pointsCost: 250,
    cashCents: 300,
    cashAllowed: true,
    competitive: false,
    flag: null,
  },
  {
    id: 'beta-games',
    name: 'Beta games in development',
    kind: 'beta',
    summary: 'Early access to unfinished games. No scoring advantage.',
    pointsCost: 300,
    cashCents: 400,
    cashAllowed: true,
    competitive: false,
    flag: null,
  },
  {
    id: 'hidden-signal',
    name: 'Hidden level: Signal Chamber',
    kind: 'hidden-level',
    summary: 'A hidden level with no extra power. Unlock by points, or by early access.',
    pointsCost: 200,
    cashCents: 200,
    cashAllowed: true,
    competitive: false,
    flag: null,
  },
  {
    id: 'feature-blog',
    name: 'Arcade blogging',
    kind: 'social',
    summary: 'Write arcade notes. Ships behind a feature flag.',
    pointsCost: 150,
    cashCents: 300,
    cashAllowed: true,
    competitive: false,
    flag: 'blog',
  },
  {
    id: 'feature-chat',
    name: 'Arcade chat',
    kind: 'social',
    summary: 'Short arcade chat with report and block. Ships behind a feature flag.',
    pointsCost: 150,
    cashCents: 300,
    cashAllowed: true,
    competitive: false,
    flag: 'chat',
  },
  {
    id: 'feature-clans',
    name: 'Arcade clans',
    kind: 'social',
    summary: 'Form a named clan. Ships behind a feature flag.',
    pointsCost: 200,
    cashCents: 400,
    cashAllowed: true,
    competitive: false,
    flag: 'clans',
  },
  {
    id: 'feature-multiplayer',
    name: 'Arcade multiplayer lobby',
    kind: 'social',
    summary: 'A lobby list only. No paid matchmaking advantage. Ships behind a feature flag.',
    pointsCost: 250,
    cashCents: 0,
    cashAllowed: false,
    competitive: true,
    flag: 'multiplayer',
  },
]);

export function itemById(id) {
  return STORE_ITEMS.find((item) => item.id === id) || null;
}

export function publicCatalog(flags = {}) {
  return STORE_ITEMS.map((item) => ({
    ...item,
    flaggedOff: Boolean(item.flag) && flags[item.flag] !== true,
  }));
}
