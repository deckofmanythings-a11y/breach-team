// Guided tour: dims the page, spotlights one element per step and explains it in a card with Back / Next /
// Skip. Steps come from js/data/tutorials.js; `targets[id]` returns that step's element (re-queried on every
// layout change, because pages like Deploy re-render on each click). The spotlighted element stays usable,
// so the player can try each choice while the tour is open. Finishing or skipping marks the tour seen.
import { TUTORIAL_VERSION } from '../data/tutorials.js';
import { esc } from './ui.js';

const seenKey = (name) => `bt.tut.${name}`;
export const tourSeen = (name) => { try { return +localStorage.getItem(seenKey(name)) >= TUTORIAL_VERSION; } catch { return true; } };
const markSeen = (name) => { try { localStorage.setItem(seenKey(name), String(TUTORIAL_VERSION)); } catch { /* storage unavailable */ } };

let active = null;
export const tourActive = () => !!active;

/** startTour('deploy', DEPLOY_TUTORIAL, { ship: () => el, ... }, { contract, alive: () => stillOnThePage }) */
export function startTour(name, steps, targets, opts = {}) {
  active?.close(false);
  const visible = (e) => e && e.isConnected && e.getClientRects().length > 0;
  const list = steps.filter(s => !s.optional || visible(targets[s.id]?.()));
  let i = 0, raf = 0;

  const shade = document.createElement('div'); shade.className = 'tour-shade';
  const hole = document.createElement('div'); hole.className = 'tour-hole';
  const card = document.createElement('div'); card.className = 'tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
  document.body.append(shade, hole, card);

  const target = () => { const f = targets[list[i].id]; const e = f && f(); return visible(e) ? e : null; };
  function place() {
    raf = 0;
    if (opts.alive && !opts.alive()) return close(false);   // the player left the page: end the tour quietly
    const e = target();
    const pad = 8, vw = innerWidth, vh = innerHeight;
    if (!e) {   // a centred card with no spotlight (welcome, or a target that isn't on this page)
      hole.style.display = 'none'; shade.classList.add('full');
      card.style.left = `${Math.max(12, (vw - card.offsetWidth) / 2)}px`; card.style.top = `${Math.max(12, (vh - card.offsetHeight) / 2)}px`;
      return;
    }
    shade.classList.remove('full'); hole.style.display = 'block';
    const r = e.getBoundingClientRect();
    const top = Math.max(4, r.top - pad), bottom = Math.min(vh - 4, r.bottom + pad);
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${top}px`, width: `${r.width + pad * 2}px`, height: `${Math.max(0, bottom - top)}px` });
    // The card goes below the spotlight if it fits, else above, else pinned to the bottom of the screen.
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let y = bottom + 12;
    if (y + ch > vh - 8) y = top - ch - 12;
    if (y < 8) y = vh - ch - 12;
    card.style.left = `${Math.min(Math.max(12, r.left), vw - cw - 12)}px`; card.style.top = `${y}px`;
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(place); };

  function show() {
    const s = list[i], last = i === list.length - 1;
    const text = opts.contract && s.contract ? s.contract : s.text;
    card.innerHTML = `<div class="tour-step">${i + 1} / ${list.length}</div><h3>${esc(s.title)}</h3><p>${esc(text)}</p>
      <div class="tour-btns"><button type="button" class="ghost" data-t="skip">${last ? 'Close' : 'Skip tour'}</button>
      <span style="flex:1"></span>${i ? '<button type="button" data-t="back">Back</button>' : ''}<button type="button" class="primary" data-t="next">${last ? 'Done' : 'Next'}</button></div>`;
    card.querySelector('[data-t="next"]').focus({ preventScroll: true });
    const e = target();
    if (e) {
      const r = e.getBoundingClientRect(), tb = document.getElementById('topbar')?.offsetHeight || 0;
      const sum = document.querySelector('.deploy-sum'); const pin = sum && sum !== e ? sum.offsetHeight : 0;
      // Scroll so the spotlight sits under the sticky bars with room for the card.
      if (r.top < tb + pin + 8 || r.bottom > innerHeight - 160) scrollTo({ top: scrollY + r.top - tb - pin - 24, behavior: 'smooth' });
    }
    place();
  }

  function close(done) {
    if (!active) return;
    active = null;
    cancelAnimationFrame(raf);
    removeEventListener('scroll', schedule, true); removeEventListener('resize', schedule); removeEventListener('keydown', key, true);
    mo.disconnect();
    shade.remove(); hole.remove(); card.remove();
    if (done !== false) markSeen(name);
  }
  function key(ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); close(true); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); next(); }
    else if (ev.key === 'ArrowLeft' && i) { ev.preventDefault(); i--; show(); }
  }
  const next = () => { if (i < list.length - 1) { i++; show(); } else close(true); };
  card.onclick = (ev) => {
    const t = ev.target.closest('[data-t]')?.dataset.t;
    if (t === 'next') next(); else if (t === 'back' && i) { i--; show(); } else if (t === 'skip') close(true);
  };
  shade.onclick = () => { /* clicks on the dimmed page do nothing; the spotlight stays clickable */ };

  addEventListener('scroll', schedule, true); addEventListener('resize', schedule); addEventListener('keydown', key, true);
  const mo = new MutationObserver(schedule);   // the page re-rendered under the tour: follow the new element
  mo.observe(document.getElementById('panel') || document.body, { childList: true, subtree: true });
  active = { close };
  show();
}

export const closeTour = () => active?.close(false);
