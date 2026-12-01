// Marching formation (engine v9+): each deployed Soldier stands on one cell of a 5x5 grid.
// A cell is a number 0..24 = row * 5 + col. Row 0 is the FRONT (point), row 4 the rear;
// col 0 is the left flank, col 4 the right. Every Soldier's cell must be different.
//
// Plans and saved squads carry `slots` parallel to `squad` (slots[i] is squad[i]'s cell). Missing
// or bad slots fall back to defaultSlots(): single file down the centre column, in list order,
// so a squad saved before the grid existed marches the way it always did.
export const FORMATION_SIZE = 5;
export const FORMATION_CELLS = FORMATION_SIZE * FORMATION_SIZE;
export const CENTRE_COL = 2;

export const cellRow = (c) => Math.floor(c / FORMATION_SIZE);
export const cellCol = (c) => c % FORMATION_SIZE;
export const cellOf = (row, col) => row * FORMATION_SIZE + col;

/** Single file down the centre column; Soldiers past the 5th fill the rear rows' flanks (1, 3, 0, 4). */
export function defaultSlots(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i < FORMATION_SIZE) { out.push(cellOf(i, CENTRE_COL)); continue; }
    const k = i - FORMATION_SIZE, cols = [1, 3, 0, 4];
    out.push(cellOf(FORMATION_SIZE - 1 - Math.floor(k / cols.length), cols[k % cols.length]));
  }
  return out;
}

/** slots if it's a valid formation for n Soldiers (integers 0..24, all different), else null. */
export function validSlots(slots, n) {
  if (!Array.isArray(slots) || slots.length !== n) return null;
  const seen = new Set();
  for (const c of slots) {
    if (!Number.isInteger(c) || c < 0 || c >= FORMATION_CELLS || seen.has(c)) return null;
    seen.add(c);
  }
  return slots.slice();
}

/** The formation to use: the given slots when valid, else the default single file. */
export const normalizeSlots = (slots, n) => validSlots(slots, n) || defaultSlots(n);
