export const CLASSIC_MOVES = 20;
export const CLASSIC_TARGET = 1200;
export const BLITZ_SECONDS = 45;
export const BLITZ_TARGET = 800;
export const MISSION_MOVES = 18;
export const MISSION_CLEARS = 12;

export function missionFor(index, gems) {
  if (!Array.isArray(gems) || gems.length === 0) throw new Error("Mission needs the existing tile list.");
  const gem = gems[((index % gems.length) + gems.length) % gems.length];
  return { id: gem.id, name: gem.name, clears: MISSION_CLEARS, moves: MISSION_MOVES };
}

export function blitzResult(score) {
  const won = score >= BLITZ_TARGET;
  return {
    won,
    message: won
      ? `Signal Blitz complete. ${score} points. Target of ${BLITZ_TARGET} reached.`
      : `Signal Blitz complete. ${score} points. Target was ${BLITZ_TARGET}.`,
  };
}

export function missionResult({ cleared, needed, movesLeft, name }) {
  if (cleared >= needed) {
    return { done: true, won: true, message: `Mission complete. Cleared ${cleared} ${name} tiles.` };
  }
  if (movesLeft <= 0) {
    return { done: true, won: false, message: `Mission ended. Cleared ${cleared} of ${needed} ${name} tiles.` };
  }
  return { done: false, won: false, message: `${cleared} of ${needed} ${name} tiles.` };
}
