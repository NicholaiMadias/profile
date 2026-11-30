export const AFTERLIGHT_MAP = [
  '.F#R.',
  '..#..',
  'S...G',
  '..#..',
  '.I#..',
] as const;

export const AFTERLIGHT_CHARGE = 18;
export const AFTERLIGHT_BLACKOUT_CHARGE = 16;

export const RELAYS = {
  F: { name: 'Faith', transmission: '“Keep the distress call intact. Someone out there is still waiting to be heard.”' },
  R: { name: 'Reason', transmission: '“The silence was deliberate. The old beacon erased every signal it could not classify.”' },
  I: { name: 'Instinct', transmission: '“A convoy just answered our ping. Give them a way home before the grid goes dark again.”' },
} as const;

type Relay = keyof typeof RELAYS;
export const AFTERLIGHT_ENDINGS = {
  rescue: {
    label: 'Guide the convoy home',
    story: 'The beacon sends a safe route through the grid. The convoy arrives at dawn, and all three factions meet the survivors at the dock.',
  },
  archive: {
    label: 'Broadcast the recovered voices',
    story: 'The stations hear the erased calls for the first time. Their crews answer together and establish a public archive that no single faction can silence.',
  },
} as const;
export type AfterlightEnding = keyof typeof AFTERLIGHT_ENDINGS;

export function isAfterlightEnding(value: unknown): value is AfterlightEnding {
  return value === 'rescue' || value === 'archive';
}

export const DIRECTIONS = {
  North: [-1, 0],
  West: [0, -1],
  South: [1, 0],
  East: [0, 1],
} as const;

export type Direction = keyof typeof DIRECTIONS;
export type Courier = {
  row: number;
  col: number;
  charge: number;
  relays: Relay[];
  arrived: boolean;
};

export function startAfterlight(charge = AFTERLIGHT_CHARGE): Courier {
  return { row: 2, col: 0, charge, relays: [], arrived: false };
}

function isRelay(tile: string): tile is Relay {
  return Object.hasOwn(RELAYS, tile);
}

export function moveCourier(courier: Courier, direction: Direction): { courier: Courier; message: string } {
  if (courier.arrived || courier.charge === 0) return { courier, message: '' };
  const [dr, dc] = DIRECTIONS[direction];
  const row = courier.row + dr;
  const col = courier.col + dc;
  const tile = AFTERLIGHT_MAP[row]?.[col];
  if (!tile || tile === '#') return { courier, message: 'Debris blocks that route. No charge spent.' };
  if (tile === 'G' && courier.relays.length < Object.keys(RELAYS).length) {
    return { courier, message: 'The beacon needs all three relay signals. No charge spent.' };
  }
  const relay = isRelay(tile) && !courier.relays.includes(tile) ? tile : null;
  const charge = courier.charge - 1;
  const arrived = tile === 'G';
  const relays = relay ? [...courier.relays, relay] : courier.relays;
  const position = `Row ${row + 1}, column ${col + 1}. ${charge} charge left.`;
  const message = arrived ? 'Beacon reached. Choose a broadcast.'
    : charge === 0 ? `${position} Undo a move or try a new route.`
    : relay ? `${RELAYS[relay].name} relay recovered. ${position}`
    : position;
  return { courier: { row, col, charge, relays, arrived }, message };
}
