import test from 'node:test';
import assert from 'node:assert/strict';
import { activateSpecial, specialForSwap } from '../lib/games/match3/engine.ts';
import { createInitialGrid, findHintPair, GEMS } from '../lib/games/match3/engine.ts';

test('beam, spire, and nova activate distinct bounded areas and retain a legal board', () => {
  const grid = createInitialGrid(() => 0.43);
  for (const [kind, expected] of [['beam', 7], ['spire', 7], ['nova', 9]]) {
    const original = grid.map(row => [...row]);
    const result = activateSpecial(grid, 3, 3, kind, () => 0.71);
    assert.equal(result.activated, expected);
    assert.ok(result.points >= expected * 30);
    assert.ok(findHintPair(result.grid));
    assert.deepEqual(grid, original, 'special activation does not mutate the input board');
  }
});

test('special activation rejects coordinates outside the board', () => {
  const grid = createInitialGrid();
  assert.throws(() => activateSpecial(grid, 7, 0, 'beam'), RangeError);
});

test('four horizontal or vertical tiles award the matching special and five award nova', () => {
  const base = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => GEMS[(r * 2 + c) % 5].id));
  for (let c = 0; c < 4; c++) base[0][c] = 'gold';
  assert.equal(specialForSwap(base, [[0, 2]]), 'beam');
  base[0][4] = 'gold';
  assert.equal(specialForSwap(base, [[0, 2]]), 'nova');
  const vertical = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => GEMS[(r * 2 + c) % 5].id));
  for (let r = 0; r < 4; r++) vertical[r][0] = 'gold';
  assert.equal(specialForSwap(vertical, [[2, 0]]), 'spire');
  assert.equal(specialForSwap(vertical, [[6, 6]]), null);
});
