// Portrait / token art style. Anime (assets/tokens-anime/) only since 0.23.2: the Painted switch is gone, and
// assets/tokens/ is kept only as the fallback for a token with no anime picture.
export const ART_STYLES = [{ id: 'painted', name: 'Painted' }, { id: 'anime', name: 'Anime' }];
const KEY = 'bt.artStyle';
let style = 'anime';
const listeners = new Set();
export const artStyle = () => style;
export function setArtStyle(s) {
  style = s === 'anime' ? 'anime' : 'painted';
  try { localStorage.setItem(KEY, style); } catch { /* storage unavailable */ }
  for (const fn of listeners) fn(style);
}
export const onArtStyle = (fn) => listeners.add(fn);
const ANIME_V = 1;   // bump when re-picking anime art (cache bust)
export const animeSrc = (id) => new URL(`../../assets/tokens-anime/${id}.jpg?v=${ANIME_V}`, import.meta.url).href;
