// Every data table a skin can rename. A skin overrides TEXT fields only (TEXT_FIELDS, and only where the
// base value is already a string), so no number, id, flag or tag the engine reads can ever change:
// a skin is presentation, never rules. Each table lists [id, entry] pairs of the LIVE data objects,
// so applying a skin mutates the same objects every screen already imports.
//
// Adding a data table to the game? Add it here too, then run `node tools/skin/check.mjs` so every
// skin reports the new entries it has not covered yet.
import { SPECIALTIES, ABILITIES } from '../data/specialties.js';
import { FACTIONS, SYSTEM_UNITS } from '../data/factions.js';
import { ITEMS, AFFIXES, RARITIES, WEAPON_TYPES } from '../data/gear.js';
import { ROOMS, OBJECTIVES, ALL_SHIPS } from '../data/ships.js';
import { ENTRIES, RETREATS } from '../data/entries.js';
import { TACTICS } from '../data/tactics.js';
import { MS_ROOMS } from '../data/mothership-rooms.js';
import { GRADES, PACKS } from '../data/economy.js';
import { THREATS, DEFEND_OBJECTIVE } from '../data/threats.js';
import { INJURIES, CONDITIONS } from '../data/injuries.js';
import { COMMENDATIONS } from '../data/commendations.js';
import { HAZARDS } from '../data/hazards.js';
import { STAT_INFO } from '../data/stats.js';
import { SUICIDE_SQUAD } from '../data/suicide-squad.js';
import { QUARTERMASTER } from '../data/quartermaster.js';
import { CREW_QUARTERS } from '../data/crew-quarters.js';
import { LOOKS } from '../data/looks.js';

// Text a skin may replace. `icon` is display-only (an emoji) only where a table says so: specialties.icon
// is an icon id the UI looks up, so it is NOT in that table's list.
export const TEXT_FIELDS = ['name', 'desc', 'flavor', 'short'];
const WITH_ICON = [...TEXT_FIELDS, 'icon'];

const list = (arr) => arr.map(e => [e.id, e]);
const dict = (obj) => Object.entries(obj);

// key -> () => [[id, entry], ...]. `prose: true` tables also feed the phrase pass (their renamed names are
// swapped inside any sentence on screen, including text the server stored in the save, like ship names in the
// Mission Log). Item, affix, rarity and injury names are NOT prose: words like "Lucky", "Blade" or "Grazed"
// appear in ordinary sentences.
export const TABLES = {
  specialties:   { prose: true,  rows: () => list(SPECIALTIES) },
  perks:         { prose: false, rows: () => SPECIALTIES.flatMap(s => s.perks.flat()).map(p => [p.id, p]) },
  abilities:     { prose: true,  rows: () => dict(ABILITIES) },
  factions:      { prose: true,  rows: () => list(FACTIONS) },
  units:         { prose: true,  rows: () => [...FACTIONS.flatMap(f => f.units), ...SYSTEM_UNITS].map(u => [u.id, u]) },
  weaponTypes:   { prose: false, rows: () => dict(WEAPON_TYPES) },
  items:         { prose: false, rows: () => list(ITEMS) },
  affixes:       { prose: false, rows: () => list(AFFIXES) },
  rarities:      { prose: false, rows: () => list(RARITIES) },
  shipRooms:     { prose: true,  rows: () => dict(ROOMS) },
  objectives:    { prose: true,  rows: () => [...dict(OBJECTIVES), ['defend', DEFEND_OBJECTIVE]] },
  ships:         { prose: true,  rows: () => list(ALL_SHIPS) },
  entries:       { prose: true,  rows: () => list(ENTRIES) },
  retreats:      { prose: true,  rows: () => list(RETREATS) },
  tactics:       { prose: false, rows: () => list(TACTICS) },
  mothershipRooms: { prose: true, fields: WITH_ICON, rows: () => list(MS_ROOMS) },
  grades:        { prose: false, rows: () => list(GRADES) },
  packs:         { prose: true,  rows: () => list(PACKS) },
  threats:       { prose: true,  rows: () => list(THREATS) },
  injuries:      { prose: false, rows: () => list(INJURIES) },
  conditions:    { prose: false, rows: () => list(CONDITIONS) },
  commendations: { prose: false, rows: () => list(COMMENDATIONS) },
  hazards:       { prose: true,  rows: () => dict(HAZARDS) },
  stats:         { prose: false, rows: () => dict(STAT_INFO) },
  looks:         { prose: false, rows: () => list(LOOKS) },
  misc:          { prose: false, fields: WITH_ICON, rows: () => [['suicide_squad', SUICIDE_SQUAD], ['quartermaster', QUARTERMASTER], ['crew_quarters', CREW_QUARTERS]] },
};
