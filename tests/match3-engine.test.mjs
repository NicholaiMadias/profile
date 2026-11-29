import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGrid, findMatches, findHintPair, resolveCascades, GEMS } from '../lib/games/match3/engine.ts';

test('opening boards stay match-free and playable even with a degenerate random source', () => {
  for (const random of [() => 0, () => 0.999999, () => NaN, Math.random]) {
    for (let round = 0; round < 20; round++) {
      const grid = createInitialGrid(random);
      assert.equal(grid.length, 7);
      assert.ok(grid.every(row => row.length === 7 && row.every(gem => GEMS.some(g => g.id === gem))));
      assert.equal(findMatches(grid).size, 0);
      const pair = findHintPair(grid);
      assert.ok(pair);
      const swapped = grid.map(row => [...row]);
      const [a, b] = pair.map(key => key.split(':').map(Number));
      [swapped[a[0]][a[1]], swapped[b[0]][b[1]]] = [swapped[b[0]][b[1]], swapped[a[0]][a[1]]];
      assert.ok(findMatches(swapped).size >= 3);
    }
  }
});

test('repeated matching refills terminate with a fresh playable board without mutating input', () => {
  const grid = Array.from({ length: 7 }, () => Array(7).fill('cyan'));
  const original = structuredClone(grid);
  const result = resolveCascades(grid, () => 0);
  assert.equal(result.refreshed, true);
  assert.ok(result.points > 0);
  assert.equal(findMatches(result.grid).size, 0);
  assert.ok(findHintPair(result.grid));
  assert.deepEqual(grid, original);
});

test('a settled board without a legal move refreshes without granting points', () => {
  const ids = GEMS.map(g => g.id);
  const grid = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => ids[(r * 2 + c) % ids.length]));
  assert.equal(findMatches(grid).size, 0);
  assert.equal(findHintPair(grid), null);
  const result = resolveCascades(grid, () => 0.5);
  assert.equal(result.points, 0);
  assert.equal(result.refreshed, true);
  assert.ok(findHintPair(result.grid));
});
