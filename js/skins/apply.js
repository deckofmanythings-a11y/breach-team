// Skins: a pure re-theme of names, descriptions, portraits and colours. Rules never change: a skin can
// only replace TEXT fields (tables.js) in the live data objects, so the engine, the server and replays
// behave exactly the same under every skin. No DOM in this file: Unity runs it inside Jint too.
//
// A skin module (js/skins/<id>.js) default-exports:
//   id, name          'imperial', 'Imperial Assault Squad'
//   logo              ['IMPERIAL', 'ASSAULT SQUAD']  top-bar wordmark (second part is the accent colour)
//   tokens            assets folder with portrait tokens named like assets/tokens-anime/ ('tokens-imperial');
//                     a token the folder lacks falls back to the anime one
//   tokenIds          optional RegExp source: only token ids matching it are looked up in `tokens`
//   css               optional stylesheet loaded on top of css/style.css
//   terms             [[from, to], ...] words and phrases swapped everywhere on screen (hard-coded UI text,
//                     server-written notes): 'Soldier' -> 'Trooper'. Capitalised, lower-case and UPPER-CASE
//                     forms are added automatically.
//   keep              names never auto-swapped in sentences (e.g. 'Tech', which is also a stat name)
//   data              { <table>: { <id>: { name, desc, ... } } } per tables.js
//   asIs              { <table>: [ids] } entries deliberately left as the base game (tools/skin/check.mjs skips them)
//   helmetOnly        true: every Soldier shows their class's look-0 portrait (web tokens.js soldierTokenId, Unity
//                     Skins); face looks and special portraits are ignored and the Face picker is hidden. Display only.
//   designations      true: every Soldier's full name is SHOWN as a trooper designation ('Mara Vance' -> 'KX-48213',
//                     designation() below). Display only: saves and the server keep the real name, and the same name
//                     always gives the same designation, so switching skins flips back and forth consistently.
import { TABLES, TEXT_FIELDS } from './tables.js';

let applied = null;

/** Rename the live data in place. Returns the phrase pairs for skinText(). Call once, before anything renders. */
export function applySkin(skin) {
  if (applied) throw new Error(`Skin '${applied.id}' is already applied`);
  applied = skin;
  const pairs = [];
  const keep = new Set(skin.keep || []);
  for (const [key, overrides] of Object.entries(skin.data || {})) {
    const table = TABLES[key];
    if (!table) continue;
    const fields = table.fields || TEXT_FIELDS;
    const byId = new Map(table.rows().map(([k, e]) => [String(k), e]));   // ids may be numbers (looks)
    for (const [id, o] of Object.entries(overrides)) {
      const e = byId.get(id);
      if (!e) continue;
      for (const [f, v] of Object.entries(o)) {
        if (!fields.includes(f) || typeof e[f] !== 'string' || typeof v !== 'string') continue;
        if (f === 'name' && table.prose && v !== e[f] && !keep.has(e[f])) pairs.push([e[f], v]);
        e[f] = v;
      }
    }
  }
  for (const [from, to] of skin.terms || []) pairs.push(...caseForms(from, to));
  return pairs;
}

export const appliedSkin = () => applied;

const upFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lowFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
function caseForms(from, to) {
  const out = [[from, to], [from.toUpperCase(), to.toUpperCase()]];
  if (from.charAt(0) !== from.charAt(0).toLowerCase()) out.push([lowFirst(from), lowFirst(to)]);
  else out.push([upFirst(from), upFirst(to)]);
  return out;
}

/** Escape for a RegExp. */
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A function that swaps every phrase in a string (whole words only, longest phrase first). Each target also
 * maps to itself, so running it twice changes nothing ('Heavy' -> 'Heavy Trooper' never becomes
 * 'Heavy Trooper Trooper').
 */
export function phraseReplacer(pairs) {
  const map = new Map();
  for (const [, to] of pairs) map.set(to, to);
  for (const [from, to] of pairs) map.set(from, to);   // sources win over identities
  for (const k of [...map.keys()]) if (!k.trim()) map.delete(k);
  if (!map.size) return (s) => s;
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(rx);
  const re = new RegExp(`(?<![\\w'-])(?:${keys.join('|')})(?![\\w-])`, 'g');
  return (s) => (typeof s === 'string' && s ? s.replace(re, (m) => map.get(m) ?? m) : s);
}

/**
 * A Soldier's designation under a `designations` skin: two letters, a hyphen and a 3-5 digit number, seeded
 * from the name (FNV-1a + xorshift32), e.g. 'KX-48213'. Unity has an exact C# port (Core/SkinText.cs
 * Designation); EngineCheck compares the two.
 */
export function designation(name) {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  if (!h) h = 1;
  const next = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h; };
  const A = 65;
  let out = String.fromCharCode(A + next() % 26, A + next() % 26) + '-';
  const len = 3 + next() % 3;
  out += 1 + next() % 9;
  for (let i = 1; i < len; i++) out += next() % 10;
  return out;
}

/** Every Soldier-like object (a string name + a string specialty) anywhere inside a server response. */
export function soldierNamesIn(obj, out = new Set(), depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 12) return out;
  if (Array.isArray(obj)) { for (const v of obj) soldierNamesIn(v, out, depth + 1); return out; }
  if (typeof obj.name === 'string' && typeof obj.specialty === 'string' && obj.name.trim()) out.add(obj.name);
  for (const v of Object.values(obj)) if (v && typeof v === 'object') soldierNamesIn(v, out, depth + 1);
  return out;
}
