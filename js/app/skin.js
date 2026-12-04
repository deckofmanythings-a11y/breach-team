// Applies the player's chosen skin (js/skins) before anything renders: main.js imports this FIRST, so
// every other module sees the renamed data. Text the data can't reach (hard-coded UI words, notes the
// server wrote into the save) is swapped on screen by a MutationObserver running skinText() over new
// text nodes and a few attributes (anything inside [data-noskin] is left alone). Switching skin reloads the page.
import { SKINS, SKIN_BY_ID, DEFAULT_SKIN } from '../skins/registry.js';
import { applySkin, phraseReplacer } from '../skins/apply.js';

const KEY = 'bt.skin';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const skinId = SKIN_BY_ID[read()] ? read() : DEFAULT_SKIN;
export const skin = SKIN_BY_ID[skinId].skin;
export { SKINS };

/** The two-part wordmark ['BREACH', 'TEAM']: second part is drawn in the accent colour. */
export const LOGO = skin?.logo || ['BREACH', 'TEAM'];

export const skinText = skin ? phraseReplacer(applySkin(skin)) : (s) => s;

/** Asset URL for a token in the skin's portrait folder (null for the base game). */
const tokenRe = skin?.tokenIds ? new RegExp(skin.tokenIds) : null;
export const skinTokenSrc = (id) => (skin?.tokens && (!tokenRe || tokenRe.test(id)) ? new URL(`../../assets/${skin.tokens}/${id}.jpg?v=${skin.tokensV || 1}`, import.meta.url).href : null);

export function setSkin(id) {
  try { localStorage.setItem(KEY, SKIN_BY_ID[id] ? id : DEFAULT_SKIN); } catch { /* storage unavailable */ }
  location.reload();
}

const ATTRS = ['title', 'placeholder', 'data-tip', 'aria-label', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE']);
function fixText(n) {
  const p = n.parentNode;
  if (!p || SKIP.has(p.nodeName) || p.isContentEditable || p.closest?.('[data-noskin]')) return;
  const v = n.nodeValue, t = skinText(v);
  if (t !== v) n.nodeValue = t;
}
function fixAttrs(e) {
  if (e.closest('[data-noskin]')) return;
  for (const a of ATTRS) { const v = e.getAttribute(a); if (v) { const t = skinText(v); if (t !== v) e.setAttribute(a, t); } }
}
function fixTree(root) {
  if (root.nodeType === 3) return fixText(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName) || root.closest('[data-noskin]')) return;
  fixAttrs(root);
  for (const e of root.querySelectorAll('[title],[placeholder],[data-tip],[aria-label],[alt]')) fixAttrs(e);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) fixText(n);
}

if (skin) {
  document.documentElement.dataset.skin = skinId;
  if (skin.css) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = new URL(`../../${skin.css}`, import.meta.url).href;
    document.head.appendChild(l);
  }
  const logo = document.querySelector('#topbar .logo');
  if (logo && skin.logo) { logo.textContent = skin.logo[0] + ' '; const s = document.createElement('span'); s.textContent = skin.logo[1]; logo.appendChild(s); }
  document.title = skin.name;
  fixTree(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixAttrs(m.target);
      else for (const n of m.addedNodes) fixTree(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
