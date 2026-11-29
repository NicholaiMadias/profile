'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';

import { gridFocusIndex } from '../grid-navigation';
import { createInitialGrid, findMatches, findHintPair, resolveCascades, GEMS, GRID_SIZE, type Grid } from './engine';

const INITIAL_MOVES = 20;
const TARGET_SCORE = 1200;

export default function Match3() {
  const [grid, setGrid] = useState<Grid>([]);

  // Generate the random board only in the browser so the exported HTML and
  // first render agree during hydration.
  useEffect(() => { setGrid(createInitialGrid()); }, []);
  const result = useRef<HTMLParagraphElement>(null);
  const cells = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeCell, setActiveCell] = useState(0);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(INITIAL_MOVES);
  const [status, setStatus] = useState('Swap two neighboring tiles to match 3 or more.');
  const [hint, setHint] = useState<Set<string>>(new Set());

  useEffect(() => { if (moves === 0) result.current?.focus(); }, [moves]);

  const resetGame = useCallback(() => {
    setGrid(createInitialGrid());
    setActiveCell(0);
    setSelected(null);
    setScore(0);
    setMoves(INITIAL_MOVES);
    setHint(new Set());
    setStatus('New board ready. Match 3 or more!');
  }, []);

  const handleCellClick = (r: number, c: number) => {
    if (!grid.length || moves <= 0) return;
    setHint(new Set());

    if (!selected) {
      setSelected([r, c]);
      return;
    }

    const [sr, sc] = selected;
    if (sr === r && sc === c) {
      setSelected(null);
      return;
    }

    const isAdjacent = Math.abs(sr - r) + Math.abs(sc - c) === 1;
    if (!isAdjacent) {
      setSelected([r, c]);
      return;
    }

    const swapped = grid.map((row) => [...row]);
    const tmp = swapped[sr][sc];
    swapped[sr][sc] = swapped[r][c];
    swapped[r][c] = tmp;

    if (findMatches(swapped).size === 0) {
      setSelected(null);
      setStatus('No match there — try another adjacent pair.');
      return;
    }

    const { grid: settled, points, refreshed } = resolveCascades(swapped);
    const nextScore = score + points;
    const nextMoves = moves - 1;
    setGrid(settled);
    setSelected(null);
    setScore(nextScore);
    setMoves(nextMoves);

    if (nextMoves === 0) {
      setStatus(`Round complete! Final score: ${nextScore}.${nextScore >= TARGET_SCORE ? ' Target reached!' : ''} Start a new board to play again.`);
    } else if (nextScore >= TARGET_SCORE) {
      setStatus(`Target reached (${nextScore} pts)! Keep playing or start a new board.`);
    } else {
      setStatus(`+${points} pts!${refreshed ? ' Board refreshed to keep a legal move available.' : ''}`);
    }
  };

  const showHint = () => {
    if (!grid.length || moves <= 0) return;
    const pair = findHintPair(grid);
    if (pair) {
      setHint(new Set(pair));
      setStatus(`Swap row ${Number(pair[0][0]) + 1}, column ${Number(pair[0][2]) + 1} with row ${Number(pair[1][0]) + 1}, column ${Number(pair[1][2]) + 1}.`);
    } else {
      setGrid(createInitialGrid());
      setSelected(null);
      setHint(new Set());
      setStatus('No valid moves left — shuffled a fresh board!');
    }
  };

  return (
    <div style={{ maxWidth: '520px', margin: '0 auto', padding: '1.25rem', color: '#f1f5f9' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.75rem',
          marginBottom: '1rem',
          textAlign: 'center',
        }}
      >
        <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', padding: '0.6rem' }}>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>SCORE</div>
          <strong style={{ fontSize: '1.25rem', color: '#38bdf8' }}>{score}</strong>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', padding: '0.6rem' }}>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>MOVES</div>
          <strong style={{ fontSize: '1.25rem', color: '#facc15' }}>{moves}</strong>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', padding: '0.6rem' }}>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>TARGET</div>
          <strong style={{ fontSize: '1.25rem', color: '#34d399' }}>{TARGET_SCORE}</strong>
        </div>
      </div>

      <p id="match3-keyboard">Use arrow keys to move between tiles; Enter or Space selects. Home and End move to the row edges. Tab leaves the board.</p>
      <div
        aria-describedby="match3-keyboard"
        role="group"
        aria-busy={grid.length === 0}
        aria-label="Match-3 game board"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
          gap: '6px',
          background: '#090f1d',
          padding: '10px',
          borderRadius: '14px',
          border: '1px solid rgba(56, 189, 248, 0.35)',
        }}
      >
        {grid.map((row, r) =>
          row.map((gemId, c) => {
            const gem = GEMS.find((g) => g.id === gemId) ?? GEMS[0];
            const isSelected = selected?.[0] === r && selected?.[1] === c;
            const isHint = hint.has(`${r}:${c}`);
            return (
              <button
                key={`${r}:${c}`}
                type="button"
                ref={node => { cells.current[r * GRID_SIZE + c] = node; }}
                tabIndex={activeCell === r * GRID_SIZE + c ? 0 : -1}
                onFocus={() => setActiveCell(r * GRID_SIZE + c)}
                onKeyDown={event => {
                  if (event.altKey || event.metaKey) return;
                  const next = gridFocusIndex(r * GRID_SIZE + c, event.key, GRID_SIZE, event.ctrlKey);
                  if (next === null) return;
                  event.preventDefault();
                  cells.current[next]?.focus();
                }}
                aria-label={`${gem.name} at row ${r + 1} column ${c + 1}`}
                aria-pressed={isSelected}
                disabled={moves <= 0}
                data-hinted={isHint || undefined}
                onClick={() => handleCellClick(r, c)}
                style={{
                  aspectRatio: '1',
                  minWidth: 0,
                  padding: 0,
                  borderRadius: '10px',
                  border: isSelected
                    ? '2px solid #ffffff'
                    : isHint
                      ? '2px solid #facc15'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                  background: isSelected ? 'rgba(56, 189, 248, 0.25)' : '#131d33',
                  color: gem.color,
                  fontSize: 'clamp(0.85rem, 4vw, 1.5rem)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {gem.label}
              </button>
            );
          }),
        )}
      </div>

      <p ref={result} tabIndex={-1} role="status" aria-live="polite" style={{ margin: '0.9rem 0', color: '#cbd5e1', minHeight: '1.5rem' }}>
        {status}
      </p>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={!grid.length || moves <= 0}
          onClick={showHint}
          style={{
            padding: '0.55rem 1rem',
            borderRadius: '8px',
            border: '1px solid #38bdf8',
            background: 'rgba(56, 189, 248, 0.16)',
            color: '#e0f2fe',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Show Hint
        </button>
        <button
          type="button"
          onClick={resetGame}
          style={{
            padding: '0.55rem 1rem',
            borderRadius: '8px',
            border: '1px solid #475569',
            background: '#1e293b',
            color: '#f1f5f9',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          New Board
        </button>
      </div>
    </div>
  );
}
