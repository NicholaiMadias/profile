import test from 'node:test';
import assert from 'node:assert/strict';
import { gridFocusIndex } from '../lib/games/grid-navigation.ts';

test('grid movement keeps row edges and supports keyboard exits', () => {
  for (const side of [6, 7]) {
    assert.equal(gridFocusIndex(0, 'ArrowLeft', side), 0);
    assert.equal(gridFocusIndex(side - 1, 'ArrowRight', side), side - 1);
    assert.equal(gridFocusIndex(0, 'ArrowUp', side), 0);
    assert.equal(gridFocusIndex(side * side - 1, 'ArrowDown', side), side * side - 1);
    assert.equal(gridFocusIndex(0, 'ArrowDown', side), side);
    assert.equal(gridFocusIndex(side + 2, 'Home', side), side);
    assert.equal(gridFocusIndex(side + 2, 'End', side), 2 * side - 1);
    assert.equal(gridFocusIndex(side + 2, 'Home', side, true), 0);
    assert.equal(gridFocusIndex(side + 2, 'End', side, true), side * side - 1);
    assert.equal(gridFocusIndex(0, 'Tab', side), null);
    assert.equal(gridFocusIndex(0, 'Enter', side), null);
  }
});
