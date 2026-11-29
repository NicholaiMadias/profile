import test from 'node:test';
import assert from 'node:assert/strict';
import {
  freshMatrixProgress,
  parseMatrixProgress,
  recordMatrixVictory,
  serializeMatrixProgress,
} from '../lib/games/matrix-of-conscience/progress.ts';

test('new, corrupt, and out-of-range legacy checkpoints start fresh', () => {
  for (const saved of [null, '{oops', '999', '{"version":1,"unlockedLevel":999}']) {
    assert.deepEqual(parseMatrixProgress(saved, 10), freshMatrixProgress());
  }
});

test('legacy checkpoints resume selections but do not falsely claim victories', () => {
  assert.deepEqual(parseMatrixProgress('5', 10), { version: 2, checkpointLevel: 5, completedLevels: [] });
  assert.deepEqual(parseMatrixProgress('{"version":1,"unlockedLevel":10}', 10), {
    version: 2, checkpointLevel: 10, completedLevels: [],
  });
});

test('clearing late sectors out of order records only the wins and recommends an open target', () => {
  const late = recordMatrixVictory(freshMatrixProgress(), 10, 10);
  assert.deepEqual(late.completedLevels, [10]);
  assert.equal(late.checkpointLevel, 1);
  const early = recordMatrixVictory(late, 1, 10);
  assert.deepEqual(early.completedLevels, [1, 10]);
  assert.equal(early.checkpointLevel, 2);
  assert.equal(recordMatrixVictory(early, 10, 10), early);
  assert.equal(recordMatrixVictory(early, 11, 10), early);
});

test('a full campaign keeps the last cleared sector replayable', () => {
  const almostDone = {
    version: 2, completedLevels: [1, 3, 4, 5, 6, 7, 8, 9, 10], checkpointLevel: 2,
  };
  const complete = recordMatrixVictory(almostDone, 2, 10);
  assert.deepEqual(complete.completedLevels, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(complete.checkpointLevel, 2);
  assert.deepEqual(parseMatrixProgress(serializeMatrixProgress(complete), 10), complete);
  assert.deepEqual(parseMatrixProgress(serializeMatrixProgress(freshMatrixProgress()), 10), freshMatrixProgress());
});

test('version 2 discards duplicate and invalid completions', () => {
  assert.deepEqual(parseMatrixProgress('{"version":2,"checkpointLevel":500,"completedLevels":[8,2,2,0,11,"4",null]}', 10), {
    version: 2, checkpointLevel: 1, completedLevels: [2, 8],
  });
});
