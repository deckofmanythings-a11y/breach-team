// Every skin the player can pick. 'breach' is the base game (no skin module). Add a new skin here and in
// tools/skin (see the breach-team-reskin skill). Unity reads this list through bridge.js too.
import imperial from './imperial.js';

export const DEFAULT_SKIN = 'imperial';   // new players and unknown ids; ?skin=breach (or the Skin picker) for the original
export const SKINS = [
  { id: 'breach', name: 'Breach Team', blurb: 'The original: a mercenary boarding crew for hire.', skin: null },
  { id: imperial.id, name: imperial.name, blurb: imperial.blurb, skin: imperial },
];
export const SKIN_BY_ID = Object.fromEntries(SKINS.map(s => [s.id, s]));
