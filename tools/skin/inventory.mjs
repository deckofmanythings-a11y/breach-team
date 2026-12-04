// Dump every skinnable text field (js/skins/tables.js) as a skin-shaped JSON template:
//   node tools/skin/inventory.mjs > template.json
// Each value is the base game's text, so a new skin starts by rewriting the values it wants to change.
import { TABLES, TEXT_FIELDS } from '../../js/skins/tables.js';

const out = {};
for (const [key, t] of Object.entries(TABLES)) {
  const fields = t.fields || TEXT_FIELDS;
  for (const [id, e] of t.rows()) {
    const o = {};
    for (const f of fields) if (typeof e[f] === 'string') o[f] = e[f];
    if (e.egg || e.hidden) o._hiddenEgg = true;   // hidden easter egg: never name it in player-facing text
    if (Object.keys(o).length) (out[key] ??= {})[id] = o;
  }
}
console.log(JSON.stringify(out, null, 2));
