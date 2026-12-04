// Portrait prompts for the Imperial Assault Squad skin (js/skins/imperial.js): same token ids as the base set,
// rendered into tools/art/raw-imperial/ and picked into assets/tokens-imperial/ (tools/art/pick-skin.py).
//   node tools/art/gen.mjs --skin imperial --all
// Ids the skin leaves alone (aliens, hidden easter-egg recruits) are not listed: the game falls back to the
// anime set for them.
import { LOOKS } from '../../../js/data/looks.js';

export const CKPT = 'novaAnimeXL_ilV170.safetensors';
export const RAW_DIR = 'raw-imperial';
export const OUT_DIR = 'tokens-imperial';
export const STYLE = 'masterpiece, best quality, amazing quality, anime style, anime coloring, cel shading, clean lineart, star wars, sci-fi, head and shoulders portrait, upper body, centered, facing viewer, dramatic rim lighting, detailed, simple dark grey imperial starship corridor background';
export const OBJECT_STYLE = 'masterpiece, best quality, anime style, cel shading, clean lineart, star wars, sci-fi, a single machine centered in frame, seen from the front, no humans, dramatic rim lighting, simple dark grey starship corridor background';
export const NEGATIVE = 'worst quality, low quality, lowres, bad anatomy, bad hands, text, watermark, signature, logo, frame, border, letters, realistic, photorealistic, photo, 3d, nsfw, nude, cleavage, revealing clothes, chibi, multiple people, full body, cropped head, bright background, blurry, lightsaber';

// Look 0 ('Face 1', renamed 'Helmet' by the skin) is the classic helmeted trooper; looks 1-7 show the face
// under it, so a squad stays easy to tell apart (user's choice, 2026-12-03).
const FACE_NEG = 'helmet, headwear, hat, mask, visor, faceless, skull, stormtrooper helmet';

// [helmeted look, face look]
const SPEC = {
  assault:     ['stormtrooper, white stormtrooper armor and helmet, black undersuit, E-11 blaster rifle held across the chest',
                'bare head, glossy white plastic chest armor and white shoulder armor, black undersuit, blaster rifle strap over the shoulder, determined expression'],
  breacher:    ['shock trooper, white stormtrooper armor and helmet with red markings, black undersuit, thermal detonators on the belt',
                'bare head, glossy white plastic chest armor with red shoulder markings, black undersuit, grenades strapped to the chest, soot on the cheek'],
  marksman:    ['scout trooper, white scout trooper helmet with a black visor, black padded vest, long blaster rifle over the shoulder',
                'bare head, white chest plate over a black padded vest, black gloves, long blaster rifle over the shoulder, calm expression'],
  medic:       ['imperial medic, white armor and helmet with a red medical stripe, black undersuit, medical scanner',
                'imperial field medic, grey imperial uniform with white shoulder armor, red medical stripe on the arm, medical scanner and bacta pouches, gentle expression'],
  tech:        ['imperial officer, olive grey imperial officer uniform, black officer cap, rank insignia plaque on the chest, code cylinders in the chest pocket',
                'imperial officer, olive grey imperial officer uniform, black officer cap, rank insignia plaque on the chest, code cylinders in the chest pocket, datapad, stern focused expression'],
  heavy:       ['heavy stormtrooper, bulky white stormtrooper armor and helmet with extra plates, black undersuit, large heavy blaster cannon on the shoulder',
                'bare head, bulky glossy white plastic armor with extra heavy shoulder plates, black undersuit, large heavy blaster cannon on the shoulder, confident grin, broad shoulders'],
  infiltrator: ['death trooper, sleek glossy black armor and helmet, green lights on the helmet, black blaster',
                'bare head, sleek glossy black plastic armor, black undersuit, cold expression'],
};
const SKIN = { 1: 'dark skin, very dark skin', 3: 'dark skin', 4: 'tan skin', 5: 'tan skin', 6: 'dark skin', 7: 'dark skin' };
const HAIR = ['black', 'dark brown', 'brown', 'auburn', 'blonde', 'silver', 'red', 'chestnut'];
const hashId = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export const TOKENS = [];
for (const L of LOOKS) for (const [spec, [helmet, face]] of Object.entries(SPEC)) for (const sx of ['m', 'f']) {
  const id = `soldier-${spec}-${sx}${L.id ? '-' + L.id : ''}`;
  const who = `${sx === 'm' ? '1boy, solo, young man' : '1girl, solo, young woman'}${L.prompt ? ' ' + L.prompt : ''}`;
  const hair = HAIR[hashId(id) % HAIR.length], len = sx === 'f' ? (hashId(id) % 2 ? 'long' : 'short') : 'short';
  const helmeted = L.id === 0 && spec !== 'tech';   // officers wear a cap, never a helmet
  TOKENS.push({ id, group: 'soldier',
    prompt: helmeted ? `${who}, ${helmet}, helmet covering the head, looking at viewer`
      : `${who}, ${SKIN[L.id] ? SKIN[L.id] + ', ' : ''}${len} ${hair} hair, ${face}, detailed face, looking at viewer`,
    negative: helmeted ? 'bare face, green armor' : FACE_NEG + ', green armor' });
}

const ENEMY = {
  // Outer Rim pirates (pirates): rust and leather, scavenged gear, some aliens
  pirate_deckhand:  ['weequay pirate deckhand, alien with leathery wrinkled brown skin and dark braided hair, scavenged rust-orange armor pieces, blaster carbine', ''],
  pirate_cutthroat: ['nikto pirate cutthroat, alien with scaly reptilian face, ragged rust-orange scarf, vibroblade, menacing', ''],
  pirate_gunner:    ['1boy, solo, burly space pirate, heavy patched brown leather coat, bandoliers, scatter blaster, bearded, star wars outer rim', 'helmet, mask'],
  pirate_captain:   ['1boy, solo, swaggering space pirate captain, long rust-red coat with gold trim, goggles on the forehead, cybernetic eye, blaster pistol, star wars outer rim', 'helmet, mask'],
  // Rebel supply crew (corpsec): fleet troopers in blue-grey and white
  corp_crew:        ['1boy, solo, nervous rebel alliance deck crew technician, orange-and-tan rebel flight deck jumpsuit, headset, frightened', 'helmet, mask'],
  corp_guard:       ['1boy, solo, rebel fleet trooper, bare head, short hair, light blue-grey shirt, black tactical vest, blaster pistol, star wars rebel alliance, determined', 'helmet, mask, white armor'],
  corp_riot:        ['1boy, solo, burly rebel shield trooper, bare head, buzz cut, light blue-grey shirt, black armored vest, holding a tall riot shield, star wars rebel alliance', 'helmet, mask, white armor'],
  corp_drone:       ['reprogrammed security droid robot, slim black humanoid droid with a rebel alliance marking on the shoulder, blaster, no human', ''],
  corp_chief:       ['1boy, solo, stern rebel alliance deck officer, white and tan rebel officer uniform, short grey hair, earpiece, blaster carbine', 'helmet, mask'],
  // Rebel SpecForces (military): pathfinders and commandos in camo and olive
  mil_marine:       ['1boy, solo, rebel alliance commando, bare head, goggles around the neck, olive and tan camouflage poncho, blaster rifle, stern, stubble', 'helmet, gas mask, mask, white armor'],
  mil_heavy:        ['1boy, solo, big rebel heavy weapons specialist, bare head, shaved head, bulky olive armor vest, large repeating blaster cannon on the shoulder', 'helmet, mask, white armor'],
  mil_engineer:     ['1girl, solo, rebel sapper, bare head, welding goggles pushed up on the forehead, olive rebel fatigues with tool pouches, star wars rebel alliance', 'helmet, mask, white armor'],
  mil_sniper:       ['1girl, solo, rebel pathfinder sniper, olive camouflage hood pushed back, ghillie cloak, long blaster rifle with scope, steady eyes', 'helmet, mask, white armor'],
  mil_officer:      ['1boy, solo, rebel alliance commander, olive rebel officer jacket with rank badge, scar across the cheek, beard, blaster pistol', 'helmet, mask'],
};
for (const [id, [p, neg]] of Object.entries(ENEMY)) TOKENS.push({ id, group: 'enemy', prompt: p, negative: neg });
TOKENS.push({ id: 'sys_turret', object: true, prompt: 'no humans, still life, close-up of a grey imperial blaster turret on a ceiling mount, twin blaster cannon barrels pointing at the viewer, red sensor light, mechanical object, weapon focus', negative: 'mecha, robot, humanoid, legs, arms' });
TOKENS.push({ id: 'sys_drone', object: true, prompt: 'no humans, black imperial probe droid robot hovering, spherical body, red sensor eyes, small blaster, star wars', negative: 'humanoid, legs' });
