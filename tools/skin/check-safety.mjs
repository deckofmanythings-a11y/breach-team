// Child of check.mjs: applies one skin and proves it changed nothing but text.
import { SKIN_BY_ID } from '../../js/skins/registry.js';
import { TABLES, TEXT_FIELDS } from '../../js/skins/tables.js';
import { applySkin } from '../../js/skins/apply.js';
import { simulate } from '../../js/engine/battle.js';
import { SHIPS } from '../../js/data/ships.js';
import { ENTRIES, RETREATS } from '../../js/data/entries.js';
import { TACTICS } from '../../js/data/tactics.js';
import { makeSquad } from '../../test/fixtures.mjs';

const id = process.argv[2];
const skin = SKIN_BY_ID[id].skin;
// Everything but text, at any depth (perks live inside specialties, units inside factions).
const strip = (key) => { const fields = TABLES[key].fields || TEXT_FIELDS;
  return JSON.stringify(TABLES[key].rows(), (k, v) => (typeof v === 'function' ? String(v) : fields.includes(k) && typeof v === 'string' ? undefined : v)); };
const before = Object.fromEntries(Object.keys(TABLES).map(k => [k, strip(k)]));

// Every ship x entry x tactic, mixed squads: names flow through the engine (unit names, room names), so this
// proves none of them reaches the hash.
const SPECS = ['assault', 'breacher', 'marksman', 'medic', 'tech', 'heavy', 'infiltrator'], PLANS = RETREATS.filter(r => !r.noRetreat);
const sims = () => { const out = []; let n = 0;
  for (const ship of SHIPS) for (const entry of ENTRIES) for (const tactic of TACTICS) {
    const specs = []; for (let i = 0; i < entry.maxSquad; i++) specs.push(SPECS[(n + i) % SPECS.length]);
    out.push(simulate({ seed: 1000 + n * 7919, ship: ship.id, entry: entry.id, tactic: tactic.id, retreat: PLANS[n % PLANS.length].id,
      squad: makeSquad(n, specs, 1 + (n % 10), 'milspec') }).hash);
    n++;
  }
  return out; };
const h0 = sims();
const pairs = applySkin(skin);
const h1 = sims();

let bad = false;
for (const k of Object.keys(TABLES)) if (strip(k) !== before[k]) { bad = true; console.log(`  SAFETY: non-text field changed in table ${k}`); }
const diff = h0.filter((h, i) => h !== h1[i]).length;
if (diff) { bad = true; console.log(`  SAFETY: ${diff}/${h0.length} battle hashes differ under the skin`); }
else console.log(`  safety: data rules unchanged, ${h0.length} battles hash identically`);
const src = new Map(pairs.map(([f, t]) => [f, t]));
for (const [f, t] of pairs) if (src.has(t) && src.get(t) !== t && t !== f) console.log(`  phrase chain: '${f}' -> '${t}', but '${t}' -> '${src.get(t)}'`);
process.exit(bad ? 1 : 0);
