// Vault Crate (gear-only pack, Ver. 0.24.0): node test/vault-pack.mjs
// Checks its guarantees and that it stays the least BUC-efficient pack without being a rip-off.
import * as R from '../js/game/rules.js';
import { PACKS, PACK_BY_ID, ITEM_PRICE, GRADE_BY_ID } from '../js/data/economy.js';
import { capAtLevel } from '../js/data/crew-quarters.js';
import { makeRecruit } from '../js/game/rules.js';
import { createRng } from '../js/engine/rng.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const N = 6000;
const value = (packId) => {
  const g = R.newGame(1700000000000); g.mothership = { quarters: 9999 };
  let v = 0, minOk = true, relicOk = true;
  for (let i = 0; i < N; i++) {
    g.bucs = 1e9; g.pity = 0; g.items = []; g.soldiers = [];
    const got = R.openPack(g, packId);
    for (const it of got.items) v += ITEM_PRICE[it.rarity] || ITEM_PRICE.relic;
    for (const s of g.soldiers) v += (GRADE_BY_ID[s.grade] || GRADE_BY_ID.elite).price;
    if (packId === 'vault') {
      if (got.items.length !== 3 || got.soldiers.length) minOk = false;
      if (got.items.some(it => !['prototype', 'relic'].includes(it.rarity))) minOk = false;
      if (!got.items.some(it => it.rarity === 'relic')) relicOk = false;
    }
  }
  return { per: v / N / PACK_BY_ID[packId].price, minOk, relicOk };
};

const vault = value('vault');
ok(vault.minOk, 'vault: 3 items, no Soldier, all Prototype+');
ok(vault.relicOk, 'vault: always a Relic');
const others = PACKS.filter(p => p.id !== 'vault').map(p => ({ id: p.id, per: value(p.id).per }));
const worst = Math.min(...others.map(o => o.per));
console.log('value per BUC:', others.map(o => `${o.id} ${o.per.toFixed(2)}`).join(', '), `vault ${vault.per.toFixed(2)}`);
ok(vault.per < worst, 'vault is the least efficient pack');
ok(vault.per > worst * 0.8, 'vault is within 20% of the next-worst pack');

// Opens with a full Barracks (no Soldier inside).
const g = R.newGame(1700000000000); const rng = createRng(5);
while (g.soldiers.length < capAtLevel(0)) g.soldiers.push(makeRecruit(rng, 'assault', 1));
g.bucs = 5000;
let threw = false; try { R.openPack(g, 'vault'); } catch { threw = true; }
ok(!threw && g.bucs === 3600, 'vault opens with a full Barracks for 1,400');

console.log(bad ? `${bad} FAILED` : 'vault-pack: all passed');
process.exit(bad ? 1 : 0);
