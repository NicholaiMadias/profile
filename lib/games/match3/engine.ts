export const GRID_SIZE = 7;
export const GEMS = [
  { id: 'cyan', label: '◆', color: '#38bdf8', name: 'Signal' },
  { id: 'gold', label: '★', color: '#facc15', name: 'Star' },
  { id: 'rose', label: '♥', color: '#fb7185', name: 'Heart' },
  { id: 'emerald', label: '✦', color: '#34d399', name: 'Grace' },
  { id: 'violet', label: '⬡', color: '#c084fc', name: 'Core' },
] as const;
export type GemId = (typeof GEMS)[number]['id'];
export type Grid = GemId[][];

function pick<T>(items: readonly T[], random: () => number): T {
  const value = random();
  const index = Number.isFinite(value) ? Math.max(0, Math.min(items.length - 1, Math.floor(value * items.length))) : 0;
  return items[index];
}

export function findMatches(grid: Grid): Set<string> {
  const matched = new Set<string>();
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const gem = grid[r][c];
      if (c < GRID_SIZE - 2 && gem === grid[r][c + 1] && gem === grid[r][c + 2]) {
        for (let offset = 0; offset < 3; offset++) matched.add(`${r}:${c + offset}`);
      }
      if (r < GRID_SIZE - 2 && gem === grid[r + 1][c] && gem === grid[r + 2][c]) {
        for (let offset = 0; offset < 3; offset++) matched.add(`${r + offset}:${c}`);
      }
    }
  }
  return matched;
}

/** Award one ability for the longest straight match created by a swap. */
export function specialForSwap(grid: Grid, cells: [number, number][]): SpecialKind | null {
  let best = 0;
  let kind: SpecialKind | null = null;
  for (const [r, c] of cells) {
    for (const [dr, dc, effect] of [[0, 1, 'beam'], [1, 0, 'spire']] as const) {
      let count = 1;
      for (const direction of [-1, 1]) {
        let y = r + dr * direction, x = c + dc * direction;
        while (y >= 0 && y < GRID_SIZE && x >= 0 && x < GRID_SIZE && grid[y][x] === grid[r][c]) {
          count++; y += dr * direction; x += dc * direction;
        }
      }
      if (count >= 4 && count > best) { best = count; kind = count >= 5 ? 'nova' : effect; }
    }
  }
  return kind;
}

export function findHintPair(grid: Grid): [string, string] | null {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= GRID_SIZE || nc >= GRID_SIZE || grid[r][c] === grid[nr][nc]) continue;
        const copy = grid.map(row => [...row]);
        [copy[r][c], copy[nr][nc]] = [copy[nr][nc], copy[r][c]];
        const matches = findMatches(copy);
        if (matches.has(`${r}:${c}`) || matches.has(`${nr}:${nc}`)) return [`${r}:${c}`, `${nr}:${nc}`];
      }
    }
  }
  return null;
}

export function createInitialGrid(random = Math.random): Grid {
  const ids = GEMS.map(gem => gem.id);
  for (let attempt = 0; attempt < 20; attempt++) {
    const grid: Grid = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      grid[r] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        const candidates = ids.filter(gem =>
          !(c >= 2 && grid[r][c - 1] === gem && grid[r][c - 2] === gem)
          && !(r >= 2 && grid[r - 1][c] === gem && grid[r - 2][c] === gem));
        grid[r][c] = pick(candidates, random);
      }
    }
    if (findHintPair(grid)) return grid;
  }
  // Match-free fallback with a guaranteed swap at (0,1) ↔ (1,1).
  const fallback = Array.from({ length: GRID_SIZE }, (_, r) =>
    Array.from({ length: GRID_SIZE }, (_, c) => ids[(r * 2 + c) % ids.length]));
  fallback[0][0] = fallback[0][2] = fallback[1][1] = ids[0];
  return fallback;
}

export function resolveCascades(startGrid: Grid, random = Math.random): { grid: Grid; points: number; refreshed: boolean; cleared: Partial<Record<GemId, number>> } {
  const current = startGrid.map(row => [...row]);
  const cleared: Partial<Record<GemId, number>> = {};
  let points = 0;
  for (let combo = 1; combo <= 20; combo++) {
    const matches = findMatches(current);
    if (!matches.size) {
      const refreshed = !findHintPair(current);
      return { grid: refreshed ? createInitialGrid(random) : current, points, refreshed, cleared };
    }
    for (const key of matches) {
      const [r, c] = key.split(":").map(Number);
      const id = current[r][c];
      cleared[id] = (cleared[id] ?? 0) + 1;
    }
    points += matches.size * 30 * combo;
    for (let c = 0; c < GRID_SIZE; c++) {
      const column: GemId[] = [];
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        if (!matches.has(`${r}:${c}`)) column.push(current[r][c]);
      }
      while (column.length < GRID_SIZE) column.push(pick(GEMS, random).id);
      for (let r = GRID_SIZE - 1, index = 0; r >= 0; r--, index++) current[r][c] = column[index];
    }
  }
  // Pathological repeated refills must not monopolize the browser's main thread.
  return { grid: createInitialGrid(random), points, refreshed: true, cleared };
}


export type SpecialKind = 'beam' | 'spire' | 'nova';
export type SpecialResult = ReturnType<typeof resolveCascades> & { activated: number };

/**
 * Activate a special created by matching 4/5 tiles. The center is row/column
 * zero based. Beam clears the row, Spire clears the column, Nova clears a 3x3.
 * The original board is never mutated.
 */
export function activateSpecial(
  startGrid: Grid,
  row: number,
  col: number,
  kind: SpecialKind,
  random = Math.random,
): SpecialResult {
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
    throw new RangeError('Special piece coordinates must be on the board.');
  }
  const grid = startGrid.map(line => [...line]);
  const cleared = new Set<string>();
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const hit = kind === 'beam' ? r === row
        : kind === 'spire' ? c === col
          : Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1;
      if (hit) cleared.add(`${r}:${c}`);
    }
  }
  const counts: Partial<Record<GemId, number>> = {};
  for (const key of cleared) {
    const [r, c] = key.split(':').map(Number);
    const id = grid[r][c];
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    const survivors: GemId[] = [];
    for (let r = GRID_SIZE - 1; r >= 0; r--) if (!cleared.has(`${r}:${c}`)) survivors.push(grid[r][c]);
    while (survivors.length < GRID_SIZE) {
      const ids: GemId[] = ['cyan', 'gold', 'rose', 'emerald', 'violet'];
      const value = random();
      const index = Number.isFinite(value) ? Math.max(0, Math.min(4, Math.floor(value * 5))) : 0;
      survivors.push(ids[index]);
    }
    for (let r = GRID_SIZE - 1, i = 0; r >= 0; r--, i++) grid[r][c] = survivors[i];
  }
  const cascaded = resolveCascades(grid, random);
  for (const [id, amount] of Object.entries(cascaded.cleared)) counts[id as GemId] = (counts[id as GemId] ?? 0) + (amount ?? 0);
  return { ...cascaded, points: cleared.size * 30 + cascaded.points, cleared: counts, activated: cleared.size };
}
