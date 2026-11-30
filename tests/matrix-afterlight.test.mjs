import test from 'node:test';
import assert from 'node:assert/strict';
import { AFTERLIGHT_BLACKOUT_CHARGE, moveCourier, startAfterlight } from '../lib/games/matrix-of-conscience/afterlight.ts';
import {
  freshMatrixProgress, isAfterlightUnlocked, parseMatrixProgress,
  recordAfterlightVictory, recordMatrixVictory, serializeMatrixProgress,
} from '../lib/games/matrix-of-conscience/progress.ts';

const route = [
  'North', 'North', 'East', 'South', 'South', 'South', 'South', 'North',
  'North', 'East', 'East', 'North', 'North', 'South', 'South', 'East',
];
const travel = (directions, start = startAfterlight()) =>
  directions.reduce((courier, direction) => moveCourier(courier, direction).courier, start);

test('Afterlight requires all ten distinct victories and restores the saved ending', () => {
  let journal = recordMatrixVictory(freshMatrixProgress(), 10, 10);
  const legacy = parseMatrixProgress('10', 10);
  assert.equal(isAfterlightUnlocked(legacy, 10), false);
  assert.equal(recordAfterlightVictory(journal, 'rescue', 10), journal);
  for (let sector = 1; sector < 9; sector++) journal = recordMatrixVictory(journal, sector, 10);
  assert.equal(isAfterlightUnlocked(journal, 10), false);
  journal = recordMatrixVictory(journal, 9, 10);
  assert.equal(isAfterlightUnlocked(journal, 10), true);
  const cleared = recordAfterlightVictory(journal, 'rescue', 10);
  assert.equal(cleared.afterlightEnding, 'rescue');
  assert.deepEqual(cleared.completedLevels, journal.completedLevels);
  assert.deepEqual(parseMatrixProgress(serializeMatrixProgress(cleared), 10), cleared);
  assert.equal(recordAfterlightVictory(cleared, 'archive', 10).afterlightEnding, 'archive');
  assert.equal(parseMatrixProgress('{"version":2,"completedLevels":[10],"afterlightEnding":"rescue"}', 10).afterlightEnding, undefined);
});

test('all three relays can be recovered and routed to the beacon within the charge budget', () => {
  const courier = travel(route);
  assert.deepEqual(courier.relays, ['F', 'I', 'R']);
  assert.equal(courier.arrived, true);
  assert.equal(courier.charge, 2);
  assert.equal(moveCourier(courier, 'West').courier, courier);
});

test('Signal Blackout clears the shortest complete route with no charge remaining', () => {
  const courier = travel(route, startAfterlight(AFTERLIGHT_BLACKOUT_CHARGE));
  assert.deepEqual(courier.relays, ['F', 'I', 'R']);
  assert.equal(courier.arrived, true);
  assert.equal(courier.charge, 0);
});

test('invalid steps are free, and an exhausted path cannot complete the mission', () => {
  const initial = startAfterlight();
  assert.equal(moveCourier(initial, 'West').courier, initial);
  const nearGate = travel(['East', 'East', 'East']);
  assert.equal(moveCourier(nearGate, 'East').courier, nearGate);
  const exhausted = travel(Array.from({ length: 18 }, (_, i) => i % 2 ? 'West' : 'East'));
  assert.equal(exhausted.charge, 0);
  assert.equal(moveCourier(exhausted, 'North').courier, exhausted);
  const revisited = travel(['North', 'North', 'East', 'South', 'North']);
  assert.deepEqual(revisited.relays, ['F']);
});
