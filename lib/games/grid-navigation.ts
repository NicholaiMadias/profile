// A single Tab stop enters the board; arrows move within its bounds.
export function gridFocusIndex(index: number, key: string, side: number, wholeBoard = false): number | null {
  const row = Math.floor(index / side), column = index % side;
  switch (key) {
    case "ArrowLeft": return row * side + Math.max(0, column - 1);
    case "ArrowRight": return row * side + Math.min(side - 1, column + 1);
    case "ArrowUp": return Math.max(0, row - 1) * side + column;
    case "ArrowDown": return Math.min(side - 1, row + 1) * side + column;
    case "Home": return wholeBoard ? 0 : row * side;
    case "End": return wholeBoard ? side * side - 1 : row * side + side - 1;
    default: return null;
  }
}
