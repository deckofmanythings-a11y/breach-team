// Deploy screen: the squad's marching formation as a 5x5 grid (engine v9+, see data/formation.js).
// The pick keeps `squad` (uids) and `slots` (cells) parallel, sorted front to back (by cell), so the
// plain uid list still reads as a sensible marching order anywhere slots are ignored.
import * as G from './state.js?v=3';
import { el, esc, avatar } from './ui.js';
import { SPECIALTY_BY_ID } from '../data/specialties.js';
import { FORMATION_CELLS, cellRow, cellCol, defaultSlots, validSlots } from '../data/formation.js';
import { skinName } from './skin.js?v=2';

// The order empty cells are handed out in: centre column front to back, then the rear flanks.
const FILL = defaultSlots(FORMATION_CELLS);
const okCell = (c) => Number.isInteger(c) && c >= 0 && c < FORMATION_CELLS;

/**
 * Cells for `squad`: each Soldier keeps their cell from `prev` (Map uid -> cell) while it's valid and
 * not already taken; anyone else gets the first free cell in FILL order (so a squad with no
 * formation lines up single file down the centre in list order, exactly like defaultSlots).
 */
export function fitSlots(squad, prev = new Map()) {
  const used = new Set();
  const out = squad.map(u => { const c = prev.get(u); if (okCell(c) && !used.has(c)) { used.add(c); return c; } return null; });
  return out.map(c => { if (c !== null) return c; const f = FILL.find(x => !used.has(x)); used.add(f); return f; });
}
/** Map uid -> cell from parallel squad/slots arrays (ignores slots of the wrong length). */
export const slotMap = (squad = [], slots) => new Map(Array.isArray(slots) && slots.length === squad.length ? squad.map((u, i) => [u, slots[i]]) : []);
/** Sorts o.squad and o.slots together, front row first, then left to right. */
export function sortByCell(o) {
  const z = o.squad.map((u, i) => [u, o.slots[i]]).sort((a, b) => a[1] - b[1]);
  o.squad = z.map(x => x[0]); o.slots = z.map(x => x[1]);
  return o;
}
/** squad's formation for the server: the slots if valid, else single file. */
export const planSlots = (squad, slots) => validSlots(slots, squad.length) || defaultSlots(squad.length);
/** The first free cell for one more Soldier. */
export const freeCell = (slots) => FILL.find(c => !slots.includes(c));

// Callsign, else first name; a designations skin shows the designation (a first name alone is never swapped on screen).
const shortName = (s) => { if (s.callsign) return s.callsign; const d = skinName(s.name); return d !== s.name ? d : String(s.name || '').split(/\s+/)[0] || '?'; };
let selCell = null;   // tap-to-move: the cell picked first (survives the Deploy re-render)

/**
 * The grid card. p: the Deploy pick (squad + slots, kept parallel). redraw(): persist + re-render Deploy.
 */
export function formationGrid(p, redraw) {
  if (selCell !== null && !p.slots.includes(selCell)) selCell = null;
  const box = el(`<div class="card formation">
    <div class="spread"><b>Formation</b><button class="small" id="toughFirst" title="Single file down the centre: highest HP + Armour up front, Medics at the back">Toughest first</button></div>
    <div class="small dim fm-hint">Rows march front to back: nobody passes a Soldier in a row ahead, and corridors go single file. Columns spread out in rooms. A Breacher (or Tech) steps up to open locked doors.</div>
    <div class="fm-lab">▲ Front</div><div class="fm-grid" role="grid" aria-label="Marching formation, front row at the top"></div><div class="fm-lab rear">Rear</div>
    <div class="small dim fm-tip">Drag a Soldier to another square (onto someone to swap), or tap one then tap a square.</div></div>`);
  const grid = box.querySelector('.fm-grid');
  const at = new Map(p.slots.map((c, i) => [c, p.squad[i]]));
  for (let c = 0; c < FORMATION_CELLS; c++) {
    const s = at.has(c) ? G.soldierById(at.get(c)) : null;
    const cell = el(`<div class="fm-cell${s ? ' occ' : ''}${c === selCell ? ' sel' : ''}${cellRow(c) === 0 ? ' front' : ''}" data-cell="${c}" tabindex="0" role="gridcell"
      aria-label="Row ${cellRow(c) + 1}, column ${cellCol(c) + 1}${s ? `: ${esc(s.name)}` : ', empty'}">${s ? `${avatar(s, 30)}<span class="fm-n">${esc(shortName(s))}</span><span class="fm-c">${esc(SPECIALTY_BY_ID[s.specialty]?.name || '')}</span>
      ${c === selCell ? '<button type="button" class="fm-x" title="Take out of the squad" aria-label="Remove from squad">✕</button>' : ''}` : ''}</div>`);
    if (s) cell.title = `${s.name} · ${SPECIALTY_BY_ID[s.specialty]?.name || ''}`;
    grid.append(cell);
  }

  const move = (a, b) => {   // the Soldier on cell a goes to cell b; whoever stood on b takes a
    selCell = null;
    if (a === b) return redraw();
    const i = p.slots.indexOf(a), j = p.slots.indexOf(b);
    if (i < 0) return redraw();
    p.slots[i] = b; if (j >= 0) p.slots[j] = a;
    sortByCell(p); redraw();
  };
  const tap = (c) => {
    const occ = p.slots.includes(c);
    if (selCell === null) { if (occ) { selCell = c; redraw(); } return; }
    if (selCell === c) { selCell = null; return redraw(); }
    move(selCell, c);
  };

  // Pointer drag (mouse, pen and touch). A press that never moves is a tap.
  let drag = null;
  const cellAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('.fm-cell'); return t && grid.contains(t) ? t : null; };
  const end = () => {
    if (!drag) return;
    drag.ghost?.remove(); drag.src.classList.remove('fm-src');
    for (const t of grid.querySelectorAll('.fm-hover')) t.classList.remove('fm-hover');
    document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', onCancel);
    drag = null;
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.ghost = el(`<div class="fm-ghost">${drag.src.querySelector('.avatar')?.outerHTML || ''}</div>`);
      document.body.append(drag.ghost); drag.src.classList.add('fm-src');
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${e.clientX - 20}px, ${e.clientY - 20}px)`;
    const t = cellAt(e.clientX, e.clientY);
    for (const h of grid.querySelectorAll('.fm-hover')) if (h !== t) h.classList.remove('fm-hover');
    t?.classList.add('fm-hover');
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const from = +drag.src.dataset.cell, dragged = !!drag.ghost, t = dragged && cellAt(e.clientX, e.clientY);
    end();
    if (!dragged) tap(from);
    else if (t) move(from, +t.dataset.cell);
  };
  const onCancel = () => end();
  grid.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.fm-cell');
    if (!c || e.target.closest('.fm-x') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (!c.classList.contains('occ')) return;   // empty squares are handled by click (tap-to-move target)
    end();
    drag = { id: e.pointerId, src: c, x: e.clientX, y: e.clientY, ghost: null };
    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', onUp); document.addEventListener('pointercancel', onCancel);
  });
  grid.addEventListener('click', (e) => {
    const x = e.target.closest('.fm-x');
    if (x) {
      const i = p.slots.indexOf(selCell);
      if (i >= 0) { p.squad.splice(i, 1); p.slots.splice(i, 1); }
      selCell = null; return redraw();
    }
    const c = e.target.closest('.fm-cell');
    if (c && !c.classList.contains('occ')) tap(+c.dataset.cell);
  });
  grid.addEventListener('keydown', (e) => {
    const c = e.target.closest('.fm-cell');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(+c.dataset.cell); }
  });

  box.querySelector('#toughFirst').onclick = () => {
    const score = (id) => { const s = G.soldierById(id), st = G.effectiveStats(s); return (s.specialty === 'medic' ? -1000 : 0) + st.hp + st.arm * 2; };
    p.squad = p.squad.slice().sort((a, b) => score(b) - score(a));
    p.slots = defaultSlots(p.squad.length);
    selCell = null; redraw();
  };
  return box;
}
