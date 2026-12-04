// Skin check: `node tools/skin/check.mjs [skinId ...]` (default: every skin in js/skins/registry.js).
//  1. Coverage: lists every table entry / text field the skin leaves at base text (a pure reskin should
//     cover all of them, apart from hidden easter eggs it chooses to keep).
//  2. Safety: only text fields change; every non-text field of every data table is byte-identical
//     after applySkin, and a battle simulated under the skin hashes exactly like the base game.
//  3. Phrase sanity: no swap target is itself another swap's source (that would chain-rename).
// Exit code 1 on a safety failure. Coverage gaps are warnings.
import { SKINS } from '../../js/skins/registry.js';
import { TABLES, TEXT_FIELDS } from '../../js/skins/tables.js';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const want = process.argv.slice(2);
const skins = SKINS.filter(s => s.skin && (!want.length || want.includes(s.id)));
let bad = false;

for (const { id, skin } of skins) {
  console.log(`== ${id} (${skin.name})`);
  const missing = [];
  for (const [key, t] of Object.entries(TABLES)) {
    const fields = t.fields || TEXT_FIELDS;
    for (const [rid, e] of t.rows()) {
      if (e.egg || e.hidden || skin.asIs?.[key]?.includes(rid)) continue;
      for (const f of fields) {
        if (f === 'icon' || typeof e[f] !== 'string') continue;
        if (skin.data?.[key]?.[rid]?.[f] === undefined) missing.push(`${key}.${rid}.${f}`);
      }
    }
    for (const rid of Object.keys(skin.data?.[key] || {})) if (!t.rows().some(([x]) => String(x) === rid)) console.log(`  unknown id ${key}.${rid}`);
  }
  for (const key of Object.keys(skin.data || {})) if (!TABLES[key]) console.log(`  unknown table ${key}`);
  console.log(missing.length ? `  ${missing.length} text fields left at base text:\n    ${missing.join('\n    ')}` : '  coverage: every text field covered');

  // Safety runs in a fresh process per skin (applySkin mutates module state).
  try {
    const r = execFileSync(process.execPath, [fileURLToPath(new URL('./check-safety.mjs', import.meta.url)), id], { encoding: 'utf8' });
    process.stdout.write(r);
  } catch (e) { bad = true; process.stdout.write(e.stdout || ''); process.stderr.write(e.stderr || String(e)); }
}
process.exit(bad ? 1 : 0);
