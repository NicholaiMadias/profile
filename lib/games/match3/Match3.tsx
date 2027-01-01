'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';

import { reportArcadePoints } from '../../../components/ArcadePoints';
import { gridFocusIndex } from '../grid-navigation';
import { createInitialGrid, findMatches, findHintPair, resolveCascades, specialForSwap, activateSpecial, GEMS, GRID_SIZE, type Grid, type SpecialKind } from './engine';
import {
  BLITZ_SECONDS,
  BLITZ_TARGET,
  CLASSIC_MOVES,
  CLASSIC_TARGET,
  MISSION_MOVES,
  blitzResult,
  missionFor,
  missionResult,
} from './modes.mjs';

type Mode = 'classic' | 'blitz' | 'mission';

export default function Match3() {
  const [grid, setGrid] = useState<Grid>([]);
  const [mode, setMode] = useState<Mode>('classic');
  const [missionIndex, setMissionIndex] = useState(0);

  // Generate the random board only in the browser so the exported HTML and
  // first render agree during hydration.
  useEffect(() => { setGrid(createInitialGrid()); }, []);
  const result = useRef<HTMLParagraphElement>(null);
  const cells = useRef<Array<HTMLButtonElement | null>>([]);
  const scoreRef = useRef(0);
  const startedAt = useRef(Date.now());
  const reported = useRef(false);
  const endTime = useRef(0);
  const [activeCell, setActiveCell] = useState(0);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(CLASSIC_MOVES);
  const [collected, setCollected] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(BLITZ_SECONDS);
  const [blitzLive, setBlitzLive] = useState(false);
  const [finished, setFinished] = useState(false);
  const [status, setStatus] = useState('Swap two neighboring tiles to match 3 or more.');
  const [hint, setHint] = useState<Set<string>>(new Set());
  const [charges, setCharges] = useState<Record<SpecialKind, number>>({ beam: 0, spire: 0, nova: 0 });
  const mission = missionFor(missionIndex, GEMS);
  scoreRef.current = score;

  useEffect(() => {
    if (mode !== 'blitz' || !blitzLive || finished) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((endTime.current - performance.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) {
        setBlitzLive(false);
        setFinished(true);
        setStatus(blitzResult(scoreRef.current).message);
        if (!reported.current) {
          reported.current = true;
          reportArcadePoints('match3', scoreRef.current, Date.now() - startedAt.current);
        }
        result.current?.focus();
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [mode, blitzLive, finished]);

  useEffect(() => {
    if (finished && mode !== 'blitz') result.current?.focus();
  }, [finished, mode]);

  const resetGame = useCallback((nextMode: Mode = mode, nextMission = missionIndex) => {
    const gem = missionFor(nextMission, GEMS);
    setGrid(createInitialGrid());
    setActiveCell(0);
    setSelected(null);
    setScore(0);
    startedAt.current = Date.now();
    reported.current = false;
    setMoves(nextMode === 'mission' ? MISSION_MOVES : CLASSIC_MOVES);
    setCollected(0);
    setSecondsLeft(BLITZ_SECONDS);
    setBlitzLive(false);
    setFinished(false);
    setHint(new Set());
    setCharges({ beam: 0, spire: 0, nova: 0 });
    setStatus(nextMode === 'blitz'
      ? `Signal Blitz: ${BLITZ_SECONDS} seconds and unlimited swaps. Reach ${BLITZ_TARGET} points.`
      : nextMode === 'mission'
        ? `Tile Mission: clear ${gem.clears} ${gem.name} tiles in ${MISSION_MOVES} moves.`
        : 'New board ready. Match 3 or more!');
  }, [mode, missionIndex]);

  function chooseMode(next: Mode) {
    setMode(next);
    resetGame(next, missionIndex);
  }

  function nextMission() {
    const following = missionIndex + 1;
    setMissionIndex(following);
    setMode('mission');
    resetGame('mission', following);
  }

  function startBlitz() {
    if (mode !== 'blitz' || blitzLive || finished || !grid.length) return;
    endTime.current = performance.now() + BLITZ_SECONDS * 1000;
    setSecondsLeft(BLITZ_SECONDS);
    setBlitzLive(true);
    setStatus('Signal Blitz is running. Match tiles before the timer ends.');
  }

  const boardLocked = finished || (mode === 'blitz' ? !blitzLive : moves <= 0);

  const handleCellClick = (r: number, c: number) => {
    if (!grid.length || boardLocked) return;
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

    const earned = specialForSwap(swapped, [[sr, sc], [r, c]]);
    if (earned) setCharges(current => ({ ...current, [earned]: current[earned] + 1 }));
    const { grid: settled, points, refreshed, cleared } = resolveCascades(swapped);
    const nextScore = score + points;
    const nextMoves = mode === 'blitz' ? moves : moves - 1;
    const nextCollected = collected + (cleared[mission.id as keyof typeof cleared] ?? 0);
    setGrid(settled);
    setSelected(null);
    setScore(nextScore);

    if (mode === 'mission') {
      const outcome = missionResult({
        cleared: nextCollected,
        needed: mission.clears,
        movesLeft: nextMoves,
        name: mission.name,
      });
      setCollected(nextCollected);
      setMoves(nextMoves);
      setFinished(outcome.done);
      setStatus(outcome.done ? outcome.message : `+${points} pts. ${outcome.message}`);
      return;
    }

    if (mode === 'blitz') {
      setStatus(nextScore >= BLITZ_TARGET
        ? `+${points} pts. Target of ${BLITZ_TARGET} reached. Time is still running.`
        : `+${points} pts!${refreshed ? ' Board refreshed to keep a legal move available.' : ''}`);
      return;
    }

    setMoves(nextMoves);
    if (nextMoves === 0) {
      setFinished(true);
      setStatus(`Round complete! Final score: ${nextScore}.${nextScore >= CLASSIC_TARGET ? ' Target reached!' : ''} Start a new board to play again.`);
      if (!reported.current) {
        reported.current = true;
        reportArcadePoints('match3', nextScore, Date.now() - startedAt.current);
      }
    } else if (nextScore >= CLASSIC_TARGET) {
      setStatus(`Target reached (${nextScore} pts)! Keep playing or start a new board.`);
    } else {
      setStatus(`+${points} pts!${refreshed ? ' Board refreshed to keep a legal move available.' : ''}`);
    }
  };

  const useSpecial = (kind: SpecialKind) => {
    if (boardLocked || !selected || charges[kind] < 1) return;
    const outcome = activateSpecial(grid, selected[0], selected[1], kind);
    const nextScore = score + outcome.points;
    const nextCollected = collected + (outcome.cleared[mission.id as keyof typeof outcome.cleared] ?? 0);
    setGrid(outcome.grid);
    setScore(nextScore);
    setSelected(null);
    setHint(new Set());
    setCharges(current => ({ ...current, [kind]: current[kind] - 1 }));
    if (mode === 'mission') {
      const result = missionResult({ cleared: nextCollected, needed: mission.clears, movesLeft: moves, name: mission.name });
      setCollected(nextCollected);
      setFinished(result.done);
      setStatus(result.done ? result.message : `${kind} cleared ${outcome.activated} tiles. ${result.message}`);
    } else {
      setStatus(`${kind} cleared ${outcome.activated} tiles. +${outcome.points} points.${outcome.refreshed ? ' Board refreshed.' : ''}`);
    }
  };

  const showHint = () => {
    if (!grid.length || boardLocked) return;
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

  const thirdLabel = mode === 'blitz' ? 'TIME' : mode === 'mission' ? 'TILES' : 'TARGET';
  const thirdValue = mode === 'blitz'
    ? `${secondsLeft}s`
    : mode === 'mission'
      ? `${collected}/${mission.clears}`
      : String(CLASSIC_TARGET);
  const middleLabel = mode === 'blitz' ? 'GOAL' : 'MOVES';
  const middleValue = mode === 'blitz' ? String(BLITZ_TARGET) : String(moves);

  return (
    <div style={{ maxWidth: '520px', margin: '0 auto', padding: '1.25rem', color: '#f1f5f9' }}>
      <div role="group" aria-label="Match-3 modes" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
        {([
          ['classic', 'Classic'],
          ['blitz', 'Signal Blitz'],
          ['mission', 'Tile Mission'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => chooseMode(id)}
            style={{
              minHeight: '44px',
              padding: '0.45rem 0.8rem',
              borderRadius: '8px',
              border: mode === id ? '1px solid #38bdf8' : '1px solid #475569',
              background: mode === id ? 'rgba(56, 189, 248, 0.2)' : '#1e293b',
              color: '#f1f5f9',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p style={{ marginTop: 0, color: '#94a3b8' }}>
        {mode === 'blitz'
          ? `Unlimited swaps for ${BLITZ_SECONDS} seconds. Reach ${BLITZ_TARGET} points.`
          : mode === 'mission'
            ? `Clear ${mission.clears} ${mission.name} tiles in ${MISSION_MOVES} moves.`
            : `${CLASSIC_MOVES} moves. Reach ${CLASSIC_TARGET} points.`}
      </p>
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
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{middleLabel}</div>
          <strong style={{ fontSize: '1.25rem', color: '#facc15' }}>{middleValue}</strong>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '10px', padding: '0.6rem' }}>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{thirdLabel}</div>
          <strong style={{ fontSize: '1.25rem', color: '#34d399' }}>{thirdValue}</strong>
        </div>
      </div>

      <p>Match four in a row or column to charge a Beam or Spire; match five to charge a Nova. Select a tile, then activate a charge.</p>
      <div role="group" aria-label="Special abilities" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
        {(['beam', 'spire', 'nova'] as const).map(kind => (
          <button key={kind} type="button" style={actionStyle(false)} disabled={boardLocked || !selected || charges[kind] === 0} onClick={() => useSpecial(kind)}>
            {kind === 'beam' ? 'Beam · row' : kind === 'spire' ? 'Spire · column' : 'Nova · 3×3'} ({charges[kind]})
          </button>
        ))}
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
                disabled={boardLocked}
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
                  cursor: boardLocked ? 'default' : 'pointer',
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
        {mode === 'blitz' ? (
          <button type="button" disabled={!grid.length || blitzLive || finished} onClick={startBlitz} style={actionStyle(true)}>
            Start {BLITZ_SECONDS}s
          </button>
        ) : null}
        <button type="button" disabled={!grid.length || boardLocked} onClick={showHint} style={actionStyle(true)}>
          Show Hint
        </button>
        <button type="button" onClick={() => resetGame(mode, missionIndex)} style={actionStyle(false)}>
          New Board
        </button>
        {mode === 'mission' ? (
          <button type="button" onClick={nextMission} style={actionStyle(false)}>
            Next tile
          </button>
        ) : null}
      </div>
    </div>
  );
}

function actionStyle(primary: boolean): React.CSSProperties {
  return {
    minHeight: '44px',
    padding: '0.55rem 1rem',
    borderRadius: '8px',
    border: primary ? '1px solid #38bdf8' : '1px solid #475569',
    background: primary ? 'rgba(56, 189, 248, 0.16)' : '#1e293b',
    color: primary ? '#e0f2fe' : '#f1f5f9',
    fontWeight: 700,
    cursor: 'pointer',
  };
}
