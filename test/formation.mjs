// Squad formation (engine v9, js/data/formation.js). Run: node test/formation.mjs [N=120]
import { simulate } from '../js/engine/battle.js';
import { makeSquad } from './fixtures.mjs';
import * as F from '../js/data/formation.js';
import * as R from '../js/game/rules.js';
import * as Q from '../js/game/quartermaster.js';
import { SHIPS } from '../js/data/ships.js';
import { ENTRIES, RETREATS } from '../js/data/entries.js';
import { TACTICS } from '../js/data/tactics.js';
import { ENGINE_VERSION, engineCompatible } from '../js/data/version.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.error('FAIL', msg); } };
const N = +(process.argv[2] || 120);
const VERBOSE = process.argv.includes('-v');

// ---------- Data ----------
ok(JSON.stringify(F.defaultSlots(4)) === '[2,7,12,17]', 'default: single file down the centre column');
ok(JSON.stringify(F.defaultSlots(7)) === '[2,7,12,17,22,21,23]', 'default: Soldiers past the 5th fill the rear flanks');
for (let n = 1; n <= 12; n++) ok(F.validSlots(F.defaultSlots(n), n), `default formation for ${n} is valid`);
ok(F.validSlots([0, 24, 12], 3) && !F.validSlots([0, 0, 1], 3) && !F.validSlots([0, 25], 2) && !F.validSlots([0, 1], 3) && !F.validSlots([0, 1.5], 2) && !F.validSlots('01', 2) && !F.validSlots(null, 0),
  'validSlots: integers 0..24, all different, one per Soldier');
ok(JSON.stringify(F.normalizeSlots([3, 3], 2)) === '[2,7]' && JSON.stringify(F.normalizeSlots([4, 20], 2)) === '[4,20]', 'normalizeSlots falls back to the default');
ok(F.cellRow(13) === 2 && F.cellCol(13) === 3 && F.cellOf(2, 3) === 13, 'cells are row * 5 + col');
ok(ENGINE_VERSION >= 9 && engineCompatible(8) && engineCompatible(9), 'engine v9, v8 still replayable');

// ---------- Old missions replay exactly ----------
// Hashes recorded on the v8 engine before the formation code went in (same inputs as test/determinism.mjs, engineVersion 8).
{
  const GOLDEN = { 0: 'a88e9dd9', 7: '1cacc439', 23: '3ae99c89', 41: 'b707d9fe', 58: 'fde44a0b', 77: '6b9b5381', 101: 'e5060621', 133: '0fe0ee4d', 160: '2c12ebb4', 179: '65454256' };
  const SPECS = ['assault', 'breacher', 'marksman', 'medic', 'tech', 'heavy', 'infiltrator'], PLANS = RETREATS.filter(r => !r.noRetreat);
  let n = 0, bad = 0;
  for (const ship of SHIPS) for (const entry of ENTRIES) for (const tactic of TACTICS) {
    if (GOLDEN[n]) {
      const specs = []; for (let i = 0; i < entry.maxSquad; i++) specs.push(SPECS[(n + i) % SPECS.length]);
      const inp = { engineVersion: 8, seed: 1000 + n * 7919, ship: ship.id, entry: entry.id, tactic: tactic.id, retreat: PLANS[n % PLANS.length].id, squad: makeSquad(n, specs, 1 + (n % 10), 'milspec') };
      if (simulate(inp).hash !== GOLDEN[n]) bad++;
      // A slot on a v8 input is ignored.
      if (simulate({ ...inp, squad: inp.squad.map((s, i) => ({ ...s, slot: 24 - i })) }).hash !== GOLDEN[n]) bad++;
    }
    n++;
  }
  ok(bad === 0, `v8 missions replay bit-identically (${bad} changed)`);
}

// ---------- Event replay: who stands where ----------
// Returns { shared (two units on one tile at the end of a tick), swaps [[t, a, b]], firstIn [unit first into each new room], lat {unit: [sum, n]} }.
function replay(b, anchorId) {
  const W = b.map.w, pos = new Map(), side = new Map(), seen = new Set(), firstIn = [], swaps = [], lat = {};
  const ticks = new Map();
  for (const e of b.events) { if (!ticks.has(e[0])) ticks.set(e[0], []); ticks.get(e[0]).push(e); }
  let shared = 0, dir = null;
  for (const [t, evs] of [...ticks].sort((a, c) => a[0] - c[0])) {
    const moved = new Map();
    for (const e of evs) {
      if (e[1] === 'spawn') { pos.set(e[2], [e[5], e[6]]); side.set(e[2], e[3]); if (e[3] === 'S') seen.add(b.map.roomAt[e[6] * W + e[5]]); }
      else if (e[1] === 'move') {
        const old = pos.get(e[2]);
        if (old && !moved.has(e[2])) moved.set(e[2], old);
        if (e[2] === anchorId && old) dir = [Math.sign(e[3] - old[0]), Math.sign(e[4] - old[1])];
        pos.set(e[2], [e[3], e[4]]);
        const r = b.map.roomAt[e[4] * W + e[3]];
        if (side.get(e[2]) === 'S' && r >= 0 && !seen.has(r)) { seen.add(r); firstIn.push(e[2]); }
      } else if (['down', 'dead', 'extract', 'surrender', 'fled', 'captured', 'freed'].includes(e[1])) pos.delete(e[2]);
      // ('revive' carries no position: a revived Soldier is tracked again from its next move.)
    }
    for (const [a, oa] of moved) for (const [c, oc] of moved) if (a < c) {
      const pa = pos.get(a), pc = pos.get(c);
      if (pa && pc && pa[0] === oc[0] && pa[1] === oc[1] && pc[0] === oa[0] && pc[1] === oa[1]) swaps.push([t, a, c]);
    }
    const at = new Set();
    for (const p of pos.values()) { const k = p[1] * W + p[0]; if (at.has(k)) shared++; at.add(k); }
    // How far to the right of the anchor's line of travel each squadmate in its room stands.
    if (anchorId !== undefined && dir && (dir[0] === 0) !== (dir[1] === 0) && pos.has(anchorId)) {
      const a = pos.get(anchorId), ra = b.map.roomAt[a[1] * W + a[0]];
      if (ra >= 0) for (const s of b.soldiers) {
        const p = pos.get(s.unit);
        if (!p || s.unit === anchorId || b.map.roomAt[p[1] * W + p[0]] !== ra) continue;
        (lat[s.unit] ||= [0, 0]); lat[s.unit][0] += (p[0] - a[0]) * -dir[1] + (p[1] - a[1]) * dir[0]; lat[s.unit][1]++;
      }
    }
  }
  return { shared, swaps, firstIn, lat };
}
const withSlots = (sq, slots) => sq.map((s, i) => ({ ...s, slot: slots[i] }));
const base = { engineVersion: 9, ship: 'raider', entry: 'shuttle', tactic: 'balanced', retreat: 'shuttle' };
const SIX = ['heavy', 'assault', 'marksman', 'medic', 'tech', 'breacher'];

// ---------- v9 missions run, replay, and never put two units on one tile ----------
{
  const SHAPES = [null, [2, 6, 8, 10, 14, 17], [0, 1, 2, 3, 4, 7], [22, 17, 12, 7, 2, 0], [0, 4, 20, 24, 12, 2]];
  let shared = 0, runs = 0, replays = 0;
  for (const ship of SHIPS) for (const entry of ENTRIES) for (let k = 0; k < SHAPES.length; k++) {
    const sq = makeSquad(k + runs, SIX.slice(0, entry.maxSquad), 5, 'milspec');
    const inp = { ...base, ship: ship.id, entry: entry.id, tactic: TACTICS[runs % TACTICS.length].id, seed: 4000 + runs * 7919, squad: SHAPES[k] ? withSlots(sq, SHAPES[k]) : sq };
    const b = simulate(inp);
    shared += replay(b).shared; runs++;
    if (simulate(JSON.parse(JSON.stringify(inp))).hash === b.hash) replays++;
  }
  ok(shared === 0, `no two units ever share a tile (${shared} in ${runs} missions)`);
  ok(replays === runs, 'v9 missions replay');
  const sq = makeSquad(3, SIX, 5, 'milspec');
  const plain = simulate({ ...base, seed: 5, squad: sq }).hash;
  ok(plain === simulate({ ...base, seed: 5, squad: withSlots(sq, F.defaultSlots(6)) }).hash, 'no slots = single file down the centre');
  ok(plain === simulate({ ...base, seed: 5, squad: withSlots(sq, [1, 1, 2, 3, 4, 5]) }).hash, 'a bad formation = single file down the centre');
  let differ = 0;
  for (let i = 0; i < 10; i++) if (simulate({ ...base, seed: 50 + i, squad: sq }).hash !== simulate({ ...base, seed: 50 + i, squad: withSlots(sq, [0, 1, 2, 3, 4, 7]) }).hash) differ++;
  ok(differ >= 8, `the formation changes the fight (${differ}/10)`);
  const dfd = { engineVersion: 9, mode: 'defend', seed: 3, threat: 'pirate_raid', rooms: {}, squad: sq };
  ok(simulate(dfd).hash === simulate({ ...dfd, engineVersion: 8, squad: withSlots(sq, [0, 1, 2, 3, 4, 7]) }).hash, 'defense battles ignore the formation (v9 = v8)');
}

// ---------- Rows: the front row leads; a rear Breacher / Tech is called up to locked doors ----------
{
  let first8 = 0, first9 = 0, rooms8 = 0, rooms9 = 0, breach8 = 0, breach9 = 0, swapThenBreach = 0, succ8 = 0, succ9 = 0, time8 = 0, time9 = 0;
  for (let i = 0; i < N; i++) {
    const sq = makeSquad(i, SIX, 5, 'milspec');   // Breacher last in the file
    const a = simulate({ ...base, engineVersion: 8, seed: 100 + i * 7919, squad: sq }), b = simulate({ ...base, seed: 100 + i * 7919, squad: sq });
    const ra = replay(a), rb = replay(b);
    rooms8 += ra.firstIn.length; first8 += ra.firstIn.filter(id => id === a.soldiers[0].unit).length;
    rooms9 += rb.firstIn.length; first9 += rb.firstIn.filter(id => id === b.soldiers[0].unit).length;
    const br = b.soldiers[5].unit;
    breach8 += a.events.filter(e => e[1] === 'work' && e[3] === 'door' && e[5] === 'breach').length;
    for (const e of b.events) if (e[1] === 'work' && e[3] === 'door' && e[5] === 'breach' && e[2] === br) {
      breach9++;
      if (rb.swaps.some(s => (s[1] === br || s[2] === br) && s[0] <= e[0] && s[0] >= e[0] - 40)) swapThenBreach++;
    }
    if (a.result === 'success') succ8++; if (b.result === 'success') succ9++;
    if (a.retreatReason === 'time') time8++; if (b.retreatReason === 'time') time9++;
  }
  if (VERBOSE) console.log({ first8, rooms8, first9, rooms9, breach8, breach9, swapThenBreach, succ8, succ9, time8, time9 });
  ok(first9 * 100 >= rooms9 * 65 && first9 * rooms8 > first8 * rooms9, `the point Soldier is first into most rooms (${first9}/${rooms9}; v8 ${first8}/${rooms8})`);
  ok(breach9 > breach8 && breach9 >= N / 5, `a Breacher at the rear comes up to blow locked doors (${breach9} doors; v8 ${breach8})`);
  ok(swapThenBreach >= 1, `...trading places with squadmates on the way (${swapThenBreach} times)`);
  // Formation waits are all bounded: missions must not start running out the clock.
  ok(succ9 * 100 >= succ8 * 100 - N * 10 && time9 * 100 <= time8 * 100 + N * 10, `no stalls: success ${succ9} vs ${succ8} (v8), out of time ${time9} vs ${time8} of ${N}`);

  // No Breacher: a Tech with a hack ready is called up instead.
  let hacks = 0;
  for (let i = 0; i < N; i++) {
    const b = simulate({ ...base, seed: 100 + i * 7919, squad: makeSquad(i, ['heavy', 'assault', 'marksman', 'medic', 'tech'], 5, 'milspec') });
    hacks += b.events.filter(e => e[1] === 'work' && e[3] === 'door' && e[5] === 'hack' && e[2] === b.soldiers[4].unit).length;
  }
  ok(hacks >= 1, `with no Breacher a Tech at the rear hacks locked doors (${hacks})`);
}

// ---------- Columns: left is left, right is right ----------
{
  const L = [0, 0], Rt = [0, 0];
  for (let i = 0; i < N; i++) {
    const sq = withSlots(makeSquad(i, ['heavy', 'assault', 'marksman'], 5, 'milspec'), [2, 5, 9]);   // point in the centre, one wing each side
    const b = simulate({ ...base, entry: 'teleport', seed: 100 + i * 7919, squad: sq });
    const r = replay(b, b.soldiers[0].unit), l = r.lat[b.soldiers[1].unit], rt = r.lat[b.soldiers[2].unit];
    if (l) { L[0] += l[0]; L[1] += l[1]; } if (rt) { Rt[0] += rt[0]; Rt[1] += rt[1]; }
  }
  const lm = L[0] / L[1], rm = Rt[0] / Rt[1];
  if (VERBOSE) console.log({ lm, rm, nL: L[1], nR: Rt[1] });
  ok(lm < -0.1 && rm > 0.1, `the left wing keeps left of the point and the right wing right (${lm.toFixed(2)} / ${rm.toFixed(2)} tiles on average)`);
}

// ---------- Doorways: same row, the one with the most HP goes first ----------
{
  // Two Soldiers side by side in the front row. The first in the list starts a step nearer the Bridge
  // (and so leads more often); what's tested is that being the tougher one wins the second more doorways.
  const second = [0, 0], rooms = [0, 0];
  for (let i = 0; i < N; i++) for (const k of [0, 1]) {
    const sq = withSlots(makeSquad(i, ['assault', 'assault'], 5, 'milspec'), [1, 3]);
    sq[k] = { ...sq[k], stats: { ...sq[k].stats, hp: sq[k].stats.hp + 40 } };   // k = who is tougher
    const b = simulate({ ...base, entry: 'teleport', seed: 100 + i * 7919, squad: sq });
    const first = replay(b).firstIn;
    rooms[k] += first.length; second[k] += first.filter(id => id === b.soldiers[1].unit).length;
  }
  if (VERBOSE) console.log({ second, rooms });
  ok(second[1] * rooms[0] * 2 > second[0] * rooms[1] * 3, `side by side, the tougher Soldier takes more doorways (second in the list: ${second[1]}/${rooms[1]} when tougher, ${second[0]}/${rooms[0]} when not)`);
}

// ---------- Plans and saved squads ----------
{
  const g = R.newGame(1700000000000);
  const ids = g.soldiers.map(s => s.uid), plan = { ship: 'hauler', entry: 'shuttle', tactic: 'balanced', retreat: 'shuttle' };
  const slotsOf = (p) => { const t = structuredClone(g); return R.runMission(t, { ...plan, ...p }).input.squad.map(s => s.slot); };
  const n = ids.length, shape = [4, 0, 12, 20, 24, 7].slice(0, n);
  ok(JSON.stringify(slotsOf({ squad: ids, slots: shape })) === JSON.stringify(shape), 'plan.slots reach the engine input');
  ok(JSON.stringify(slotsOf({ squad: ids })) === JSON.stringify(F.defaultSlots(n)), 'no plan.slots = default formation');
  ok(JSON.stringify(slotsOf({ squad: ids, slots: shape.map(() => 3) })) === JSON.stringify(F.defaultSlots(n)), 'bad plan.slots = default formation');
  ok(JSON.stringify(slotsOf({ squad: [ids[0], ids[0], ...ids.slice(1)], slots: [shape[0], 23, ...shape.slice(1)] })) === JSON.stringify(shape), 'a doubled Soldier drops its extra cell');

  Q.saveSquads(g, [{ name: 'Wedge', entry: 'shuttle', squad: ids, slots: shape }, { name: 'Bad', entry: 'shuttle', squad: ids, slots: [1, 1] }, { name: 'Old', entry: 'shuttle', squad: ids }]);
  ok(JSON.stringify(g.squads[0].slots) === JSON.stringify(shape) && !('slots' in g.squads[1]) && !('slots' in g.squads[2]), 'saved squads keep a valid formation and drop a bad one');
  Q.saveSquads(g, [{ name: 'Ghost', entry: 'shuttle', squad: [ids[0], 'nobody', ...ids.slice(1)], slots: [shape[0], 23, ...shape.slice(1)] }]);
  ok(JSON.stringify(g.squads[0].slots) === JSON.stringify(shape), 'a Soldier who is gone drops out of the saved formation');
  g.soldiers = g.soldiers.filter(s => s.uid !== ids[1]);
  const v = Q.presetView(g, g.squads[0]);
  ok(v.squad.length === n - 1 && JSON.stringify(v.slots) === JSON.stringify(shape.filter((_, i) => i !== 1)), 'presetView: the Soldiers who remain keep their cells');
  ok(!('slots' in Q.presetView(g, { id: 'x', name: 'Old', entry: 'shuttle', squad: ids })), 'presetView: no formation stays no formation');
}

// ---------- v10: strict row order at room entries, doorway clearing ----------
{
  // v9 missions (played live from 0.25.0) replay exactly: hashes recorded on the v9 engine.
  const SH9 = ['hauler','raider','corvette','hive_ship','crystal_spire','void_hulk','gravity_vessel'], EN9 = ['shuttle','teleport','breach_pod','vent_crawl'];
  const SP9 = ['assault','breacher','medic','tech','heavy','marksman','infiltrator'], SHAPE9 = [[2,7,12,17,22,21],[2,6,8,10,14,22],[1,3,7,11,13,17]];
  const GOLD9 = { 0: 'e0764177', 6: '9d169796', 22: '92fb6f85', 57: '17203bc6', 90: '1d0150cb', 119: '843eb8c8' };
  let bad9 = 0;
  for (const [ns, h] of Object.entries(GOLD9)) {
    const n = +ns, k = [6, 4, 4, 3][n % 4];
    const sq = makeSquad(n, Array.from({ length: k }, (_, i) => SP9[(n + i) % 7]), 2 + n % 9, 'milspec').map((s, i) => ({ ...s, slot: SHAPE9[n % 3][i] }));
    if (simulate({ engineVersion: 9, seed: 99 + n * 977, ship: SH9[n % 7], entry: EN9[n % 4], tactic: ['balanced','blitz','steady','stealthy','sharpshooting'][n % 5], retreat: 'teleport_recall', squad: sq }).hash !== h) bad9++;
  }
  ok(!bad9, `v9 missions replay unchanged (${bad9} of ${Object.keys(GOLD9).length} differ)`);

  // Who goes into each new room first: count pairs from different rows entering out of order, v9 vs v10.
  const outOfOrder = (V) => {
    const SHAPES = [[2,7,12,17,22,21],[2,6,8,10,14,22],[1,3,7,11,13,17],[2,7,6,8,12,17]];
    let pairs = 0, inv = 0;
    for (let n = 0; n < Math.min(N, 80); n++) {
      const shape = SHAPES[n % 4];
      const squad = makeSquad(n, Array.from({ length: 6 }, (_, i) => SP9[(n + i) % 7]), 3 + n % 8, 'milspec').map((s, i) => ({ ...s, slot: shape[i] }));
      const b = simulate({ engineVersion: V, seed: 7000 + n * 131, ship: ['hauler','raider','corvette','gravity_vessel','void_hulk'][n % 5], entry: 'shuttle', tactic: ['balanced','blitz','steady','stealthy'][n % 4], retreat: 'teleport_recall', squad });
      const M = b.map, row = {}, room = {}, seen = {}, firstIn = {};
      for (const e of b.events) {
        if (e[1] === 'spawn' && e[3] === 'S' && e[2] < 6) { row[e[2]] = F.cellRow(shape[e[2]]); room[e[2]] = M.roomAt[e[6] * M.w + e[5]]; seen[e[2]] = new Set([room[e[2]]]); }
        if (e[1] !== 'move' || !(e[2] in row)) continue;
        const r = M.roomAt[e[4] * M.w + e[3]];
        if (r < 0 || r === room[e[2]]) continue;
        room[e[2]] = r;
        if (seen[e[2]].has(r)) continue;
        seen[e[2]].add(r); (firstIn[r] ||= []).push(e[2]);
      }
      for (const list of Object.values(firstIn)) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        if (row[list[i]] === row[list[j]]) continue; pairs++; if (row[list[i]] > row[list[j]]) inv++;
      }
    }
    return inv / pairs;
  };
  const o9 = outOfOrder(9), o10 = outOfOrder(10);
  if (VERBOSE) console.log(`room entries out of row order: v9 ${(100 * o9).toFixed(1)}%, v10 ${(100 * o10).toFixed(1)}%`);
  ok(o10 < o9 * 0.7 && o10 < 0.035, `v10 enters rooms in row order (out of order: v9 ${(100 * o9).toFixed(1)}%, v10 ${(100 * o10).toFixed(1)}%)`);
}

console.log(fails ? `formation: ${fails} FAILED` : 'formation: all passed');
process.exit(fails ? 1 : 0);
