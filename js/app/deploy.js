// Pre-mission: target ship, entry, squad, tactic, retreat plan. Then launch.
import * as G from './state.js?v=3';
import { el, esc, avatar, toast } from './ui.js';
import { levelBadge } from './badges.js';
import { SHIPS, SHIP_BY_ID } from '../data/ships.js';
import { ENTRIES, RETREATS, ENTRY_BY_ID } from '../data/entries.js';
import { TACTICS, TACTIC_BY_ID } from '../data/tactics.js';
import { FACTION_BY_ID } from '../data/factions.js';
import { SPECIALTY_BY_ID } from '../data/specialties.js';
import { simulate } from '../engine/battle.js';
import * as api from './api.js?v=2';
import { playMission } from './mission.js?v=10';
import { holdCreds } from './creds-view.js';
import { mothershipInput, entryMaxSquad } from '../data/mothership-rooms.js';
import { SUICIDE_SQUAD, isSuicideSquad } from '../data/suicide-squad.js';
import { intelPanel } from './intel-view.js?v=4';
import { presetBar } from './squad-presets.js?v=3';
import { formationGrid, fitSlots, slotMap, sortByCell, planSlots, freeCell } from './formation-grid.js?v=2';
import { cellRow, cellCol } from '../data/formation.js';
import { DEPLOY_TUTORIAL } from '../data/tutorials.js';
import { startTour, tourSeen, tourActive } from './tutorial.js';

const LAST = 'bt_last_deploy';
let pick = null;
// 72-hour Contract mode: the ship (and map) are fixed by the contract period; set from the Ladder tab.
let contractMode = null;
let tourOffered = false;   // the first-visit tour starts once per page load, not on every re-render
export const setContract = (c) => { contractMode = c; };

function loadPick() {
  if (pick) return pick;
  try { pick = JSON.parse(localStorage.getItem(LAST)); } catch { pick = null; }
  pick = { ship: 'hauler', entry: 'shuttle', tactic: 'balanced', retreat: 'teleport_recall', squad: [], slots: [], ...(pick || {}) };
  return pick;
}

export function renderDeploy(panel) {
  const p = loadPick();
  const S = G.state();
  // Suicide Squad stays hidden until the roster has a Soldier who could join one.
  const ssUnlocked = G.state().soldiers.some(s => s.level >= SUICIDE_SQUAD.unlockLevel);
  if (!ssUnlocked && isSuicideSquad(p.retreat)) p.retreat = 'teleport_recall';
  const retreats = RETREATS.filter(r => ssUnlocked || !r.noRetreat);
  const msEntry = mothershipInput(S)?.entry;
  const maxOf = (e) => entryMaxSquad(e, msEntry);   // Hangar L3 adds a seat
  const suicide = isSuicideSquad(p.retreat);
  // What the Mothership rooms do for each entry (Teleporter Array, Pod Bay, Infiltration Suite).
  const entryPerks = (e) => {
    const m = msEntry || {}, t = [];
    if (e.id === 'teleport' && m.teleportFailPct) t.push(m.teleportFailPct <= -100 ? 'no misfires' : `${-m.teleportFailPct}% fewer misfires`);
    if (e.id === 'breach_pod') { if (m.podClose) t.push('can land next to the Bridge'); if (m.podShock) t.push('impact stuns the next rooms'); }
    if (e.id === 'vent_crawl') { if (m.ventClose) t.push('comes out closer to the Bridge'); if (m.ventAmbush) t.push('shots from hiding always crit'); }
    return t.length ? `<div class="small good" style="margin-top:4px">Mothership: ${t.join(' · ')}</div>` : '';
  };
  const shipTier = SHIP_BY_ID[contractMode ? contractMode.ship : p.ship]?.tier ?? 1;
  const tooEasy = shipTier < SUICIDE_SQUAD.minTier;
  const eligible = (s) => !suicide || s.level >= SUICIDE_SQUAD.minLevel;
  const ready = S.soldiers.filter(G.canDeploy);
  // Formation (engine v9): p.slots[i] is p.squad[i]'s cell on the 5x5 grid. Soldiers who stay keep
  // their cell; anyone new (or a pick saved before the grid) fills in single file down the centre.
  const prevCells = slotMap(p.squad, p.slots);
  p.squad = p.squad.filter(id => ready.some(s => s.uid === id && eligible(s)));
  const entry = ENTRY_BY_ID[p.entry];
  if (p.squad.length > maxOf(entry)) p.squad = p.squad.slice(0, maxOf(entry));
  if (!p.squad.length) p.squad = ready.filter(eligible).sort((a, b) => b.level - a.level).slice(0, maxOf(entry)).map(s => s.uid);
  p.slots = fitSlots(p.squad, prevCells);
  sortByCell(p);   // front row first, so the uid list (and the summary) reads front to back

  const optCards = (list, key, body) => `<div class="opt">${list.map(o => `<div class="card click ${p[key] === o.id ? 'sel' : ''}${o.noRetreat ? ' suicide' : ''}" data-k="${key}" data-v="${o.id}"><h4>${o.noRetreat ? '☠ ' : ''}${o.name}</h4>${body(o)}</div>`).join('')}</div>`;
  const retreatBody = (r) => `<div class="small dim">${esc(r.desc)}</div>` + (r.noRetreat ? `
    <div class="small" style="margin-top:4px">Level <b>${SUICIDE_SQUAD.minLevel}+</b> Soldiers only · ${'★'.repeat(SUICIDE_SQUAD.minTier)} ships and up</div>
    <div class="small" style="margin-top:2px">Pays <b style="color:var(--accent)">${SUICIDE_SQUAD.rewardPct}%</b> of the normal reward, and survivors earn <b>+${SUICIDE_SQUAD.xpBonusPct}%</b> XP. The crew knows you can't leave: full alarm from the start, a bigger crew and more reinforcements.</div>` : '');
  // At-a-glance summary of every choice, pinned under the top bar while the page scrolls (0.24.1).
  // Tap a part to jump to that section.
  const ship = SHIP_BY_ID[contractMode ? contractMode.ship : p.ship];
  const tac = TACTIC_BY_ID[p.tactic], ret = RETREATS.find(r => r.id === p.retreat);
  const sumSquad = p.squad.map(id => G.soldierById(id)).filter(Boolean);   // already front to back
  const chip = (i, label, body, cls = '') => `<button type="button" class="ds-chip ${cls}" data-jump="${i}"><span class="ds-l">${label}</span><span class="ds-v">${body}</span></button>`;
  const summary = `<div class="deploy-sum">
    ${chip(0, contractMode ? 'Contract' : 'Ship', ship ? `<span class="ds-star">${'★'.repeat(ship.tier)}</span> ${esc(contractMode ? contractMode.shipName : ship.name)} <span class="dim">· ${ship.reward}</span>` : '?', suicide && tooEasy ? 'bad' : '')}
    ${chip(1, 'Entry', `${esc(entry.name)} <span class="dim">· ${maxOf(entry)} max</span>`)}
    ${chip(2, `Squad ${p.squad.length}/${maxOf(entry)}`, sumSquad.length ? `<span class="ds-sq">${sumSquad.map(s => avatar(s, 22)).join('')}</span>` : '<span class="bad">none</span>', p.squad.length && p.squad.length < Math.min(3, maxOf(entry)) ? 'warn' : '')}
    ${chip(3, 'Tactic', `${esc(tac?.name || '?')} <span class="dim">· ${suicide ? 'no retreat' : `out at ${tac?.retreatAt}%`}</span>`)}
    ${chip(4, 'Retreat', suicide ? '<span class="bad">☠ Suicide Squad</span>' : esc(ret?.name || '?'), suicide ? 'bad' : '')}
  </div>`;
  const wrap = el(`<div>
    <div class="spread"><h2>Deploy</h2><button type="button" class="ghost" id="tutbtn" title="A step-by-step tour of this page">❔ Tutorial</button></div>
    ${summary}
    ${contractMode ? `<div class="section banner info" data-tour="ship"><h3 style="margin:0">1 · 72-Hour Contract: ${esc(contractMode.shipName)}</h3><div class="small">Same ship and map for every commander for 72 hours. Your best score goes on the Ladder. <a href="#" id="nocontract">Cancel contract</a></div></div>` : `<div class="section"><h3>1 · Target ship</h3><div data-tour="ship">${optCards(SHIPS, 'ship', s => `
      <div class="small">${'★'.repeat(s.tier)}${'☆'.repeat(3 - s.tier)} · ${FACTION_BY_ID[s.faction].name}</div>
      <div class="small dim">${esc(s.desc)}</div><div class="small" style="margin-top:4px">Reward <b style="color:var(--accent)">${s.reward}</b> BUCs</div>`)}</div></div>`}
    <div class="section" data-tour="entry"><h3>2 · Entry</h3>${optCards(ENTRIES, 'entry', e => `<div class="small">Squad of up to <b>${maxOf(e)}${maxOf(e) > e.maxSquad ? ' <span class="small good" title="Mothership upgrade">(+Mothership)</span>' : ''}</b></div><div class="small dim">${esc(e.desc)}</div>${entryPerks(e)}`)}</div>
    <div class="section"><h3>3 · Squad <span class="dim small" id="count"></span></h3><div class="grid" id="squad"></div>
      <div id="march" style="margin-top:8px"></div></div>
    <div class="section" data-tour="tactic"><h3>4 · Tactic</h3>${optCards(TACTICS, 'tactic', t => `<div class="small dim">${esc(t.desc)}</div><div class="small" style="margin-top:4px">${suicide ? 'Suicide Squad: never retreats' : `Retreats at ${t.retreatAt}% casualties`}</div>`)}</div>
    <div class="section" data-tour="retreat"><h3>5 · Retreat plan</h3>${optCards(retreats, 'retreat', retreatBody)}
      <div class="small dim" style="margin-top:6px">${suicide ? `<span class="bad"><b>No retreat.</b> The squad fights until it takes the bridge or nobody is left standing, with a 3-minute hard limit. If it fails, every Soldier deployed dies and their gear is lost.</span>` : `The retreat happens automatically if casualties pass your tactic's limit, or when the 90-second mission clock runs out. The clock pauses while anyone is on the bridge, and a squad that's winning when time runs out can dig in for more time: the higher its Grit, the better its chances.`}</div></div>
    <div class="launchbar"><span class="small" id="warn"></span><span class="dim small">Permadeath is on: any Soldier who goes Down can die, on any ship.</span><button class="primary" id="go">Launch boarding action</button></div>
  </div>`);

  const secs = wrap.querySelectorAll(':scope > .section');
  for (const b of wrap.querySelectorAll('[data-jump]')) b.onclick = () => secs[+b.dataset.jump]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const tb = document.getElementById('topbar');   // the summary pins just below the (sticky) top bar
  if (tb) document.documentElement.style.setProperty('--topbar-h', (getComputedStyle(tb).position === 'sticky' ? tb.offsetHeight : 0) + 'px');
  const ip = contractMode ? null : intelPanel(S, p.ship, suicide);   // Intel Room scouting
  if (ip) wrap.querySelector('.section').append(ip);
  for (const c of wrap.querySelectorAll('.card[data-k]')) c.onclick = () => { p[c.dataset.k] = c.dataset.v; persist(); renderDeploy(panel.replaceChildren() || panel); };

  const sq = wrap.querySelector('#squad');
  const redraw = () => { const y = window.scrollY; persist(); renderDeploy(panel.replaceChildren() || panel); window.scrollTo(0, y); };
  sq.before(presetBar(p, { ready: (uid) => ready.some(s => s.uid === uid && eligible(s)), maxOf, persist, rerender: () => renderDeploy(panel.replaceChildren() || panel) }));
  if (!ready.length) sq.append(el('<div class="dim">Nobody is fit to deploy. Wait for injuries to heal, pay to heal them in the Barracks, or hire a Rookie.</div>'));
  for (const s of ready) {
    const on = p.squad.includes(s.uid);
    if (!eligible(s)) { sq.append(el(`<div class="card off" title="Suicide Squads take Level ${SUICIDE_SQUAD.minLevel}+ only"><div class="soldier-head">${avatar(s, 36)}${levelBadge(s.level, (s.colors || [])[1], 'sm')}<div><div class="name">${esc(s.name)}</div>
      <div class="small dim">Level ${SUICIDE_SQUAD.minLevel}+ only</div></div></div></div>`)); continue; }
    const cell = on ? p.slots[p.squad.indexOf(s.uid)] : -1;
    const c = el(`<div class="card click ${on ? 'sel' : ''}">${on ? `<span class="tag march-no" title="Formation: row ${cellRow(cell) + 1} (1 = front), column ${cellCol(cell) + 1}">Row ${cellRow(cell) + 1}</span>` : ''}<div class="soldier-head">${avatar(s, 36)}${levelBadge(s.level, (s.colors || [])[1], 'sm')}<div><div class="name">${esc(s.name)}</div>
      <div class="small dim">${SPECIALTY_BY_ID[s.specialty].name}${G.condition(s) === 'wounded' ? ' · <span class="warn">wounded</span>' : ''}</div></div></div></div>`);
    c.onclick = () => {
      const i = p.squad.indexOf(s.uid);
      if (on) { p.squad.splice(i, 1); p.slots.splice(i, 1); }   // frees their cell
      else if (p.squad.length < maxOf(entry)) { p.squad.push(s.uid); p.slots.push(freeCell(p.slots)); }
      else { toast(`${entry.name} carries at most ${maxOf(entry)}.`); return; }
      redraw();
    };
    sq.append(c);
  }
  // Formation grid (engine v9): rows set the marching order, columns the spread in rooms.
  const march = wrap.querySelector('#march');
  if (p.squad.length) march.append(formationGrid(p, redraw)); else march.remove();
  const unavailable = S.soldiers.length - ready.length;
  wrap.querySelector('#count').textContent = `${p.squad.length}/${maxOf(entry)} selected${unavailable ? ` · ${unavailable} recovering or missing` : ''}`;

  const small = Math.min(3, maxOf(entry));
  if (p.squad.length && p.squad.length < small) wrap.querySelector('#warn').innerHTML = `<span class="warn">⚠ Only ${p.squad.length} Soldier${p.squad.length > 1 ? 's' : ''}: a squad this small is in serious danger.</span>`;
  if (suicide && tooEasy) wrap.querySelector('#warn').innerHTML = `<span class="warn">⚠ A Suicide Squad needs a ${'★'.repeat(SUICIDE_SQUAD.minTier)} ship or better. Pick a tougher target or another retreat plan.</span>`;
  else if (suicide && p.squad.length) wrap.querySelector('#warn').innerHTML = `<span class="bad">☠ No retreat: if this fails, all ${p.squad.length} die and their gear is lost.</span>`;
  const go = wrap.querySelector('#go');
  go.disabled = !p.squad.length || (suicide && tooEasy);
  go.onclick = () => launch(panel);
  const nc = wrap.querySelector('#nocontract'); if (nc) nc.onclick = (e) => { e.preventDefault(); contractMode = null; renderDeploy(panel.replaceChildren() || panel); };
  if (contractMode) go.textContent = 'Launch contract run';
  if (suicide) { go.textContent = contractMode ? 'Launch contract run (no retreat)' : 'Launch Suicide Squad'; go.classList.add('danger'); }
  panel.append(wrap);

  // Guided tour (js/data/tutorials.js): the ❔ button any time, and once by itself for a brand-new commander.
  const tour = () => startTour('deploy', DEPLOY_TUTORIAL, {
    summary: () => q('.deploy-sum'), ship: () => q('[data-tour="ship"]'), intel: () => q('.intel'), entry: () => q('[data-tour="entry"]'),
    presets: () => q('.presets'), squad: () => q('#squad'), formation: () => q('.formation'), tactic: () => q('[data-tour="tactic"]'),
    retreat: () => q('[data-tour="retreat"]'), launch: () => q('.launchbar'),
  }, { contract: !!contractMode, alive: () => !!q('#tutbtn') });
  wrap.querySelector('#tutbtn').onclick = tour;
  if (!tourOffered && !tourActive() && !tourSeen('deploy') && !S.missions) { tourOffered = true; setTimeout(tour, 300); }
}

const q = (sel) => document.querySelector(`#panel ${sel}`);

function persist() { localStorage.setItem(LAST, JSON.stringify(pick)); }

async function launch(panel) {
  const p = pick;
  if (isSuicideSquad(p.retreat) && !confirm(`Send ${p.squad.length} Soldier${p.squad.length > 1 ? 's' : ''} as a Suicide Squad?

There is no retreat. If the mission fails, every one of them dies and their gear is lost.`)) return;
  const go = document.getElementById('go'); if (go) { go.disabled = true; go.textContent = 'Launching…'; }
  let r;
  try { r = await api.call('deploy', { plan: { ship: p.ship, contract: !!contractMode, entry: p.entry, tactic: p.tactic, retreat: p.retreat, squad: p.squad, slots: planSlots(p.squad, p.slots) } }); contractMode = null; }
  catch (e) { toast(e.message); if (go) { go.disabled = false; go.textContent = 'Launch boarding action'; } return; }
  // The server fought the mission and saved the result. Hide the BUCs until playback ends,
  // then re-simulate from the server's input and check we got the same mission.
  const dz = r.report.defense;   // a Mothership defense fought straight after: hide its result too
  holdCreds(r.report.creds + (dz?.creds || 0));
  G.holdBucs(r.report.bucs + (dz ? dz.bucs - dz.stolen : 0));
  G.setFrom(r);
  const battle = simulate(r.report.input);
  if (battle.hash !== r.report.hash) toast('Warning: this replay doesn\'t match the server result. Please report it.');
  playMission(panel, battle, r.report, r.report.colors || {});
}
