import {
  editEvent, clearTemplate, simulate, advanceYear, findCompetition, findMatch, simMatch, addFriendly, addConfed, removeConfed, addNation,
  dayLabel, nextDay, yearComplete, currentEvents, drawDue, resolveEntrants, entrantsReady, refreshConfedQuals, qualWindowPassed, isConfedYear, refreshLcq, refreshMajors, spreadIntoWindows, eventWindow, refreshCups, refreshChallenger, welcomeNation, setConfedHost, confedQualPlan, completeEntry, estimateMissingHE,
} from './engine/league.js?v=20261210201338';
import { recordResult, clearResult, isLocked, makeDraw, revealDraw, moveInDraw, resetDraw, setFormat, setBracket, swapInBracket, defaultBracket } from './engine/tournament.js?v=20261210201338';
import { specSummary, checkSpec, advanceText } from './engine/formats.js?v=20261210201338';
import { manualResult, scoringFor, setScores } from './engine/sim.js?v=20261210201338';
import { refreshAllPoints, rankingTable, isFivb, matchRankChange, syncRankHistory } from './engine/rankings.js?v=20261210201338';
import { playedGames, teamView, ordinal } from './engine/records.js?v=20261210201338';
import { scheduleDay, formatTime, viewerZoneName } from './engine/time.js?v=20261210201338';
import { loadLeague, saveLeague, newLeague, exportLeague, importLeague, onSaveError } from './storage.js?v=20261210201338';
import { bindLeague, invalidateRanks, esc, flag, team, eventBadge, venueText, statusText, signed, worldRank, compLabel, oddsBar } from './ui.js?v=20261210201338';
import * as P from './pages.js?v=20261210201338';

let L = null; // loaded from IndexedDB at boot (bottom of this file)
const S = { viewYear: 2000, day: null, filter: 'all', rankConfed: '', nationConfed: '', search: '', membersView: 'cards', compTab: 'overview', release: null };
const app = document.getElementById('app');
const N = c => L.nations[c];


// ---------- looks ----------
// Classic is the original; the others restyle the whole page (see css/style.css, html[data-skin]).
const SKINS = [['classic', 'Classic'], ['arena', 'Arena'], ['beach', 'Beach'], ['almanac', 'Almanac']];
const SKIN_FONTS = {
  arena: 'family=Saira+Condensed:wght@600;700;800&family=Saira:wght@400;500;600;700',
  beach: 'family=Fraunces:opsz,wght@9..144,600;9..144,800&family=DM+Sans:wght@400;500;600;700',
  almanac: 'family=Newsreader:opsz,wght@6..72,600;6..72,800&family=Libre+Franklin:wght@400;500;600;700',
};
const currentSkin = () => document.documentElement.dataset.skin || 'classic';
function applySkin(k) {
  if (!SKINS.some(([x]) => x === k)) k = 'classic';
  document.documentElement.dataset.skin = k;
  if (SKIN_FONTS[k] && !document.getElementById(`font-${k}`)) {
    const l = document.createElement('link');
    l.id = `font-${k}`; l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?${SKIN_FONTS[k]}&display=swap`;
    document.head.appendChild(l);
  }
}
try { applySkin(localStorage.getItem('vb-skin') || 'classic'); } catch { applySkin('classic'); }

function bind() {
  bindLeague(L);
  P.bindViews(L, S);
}

// ---------- toast ----------
let toastT;
function toast(msg, kind = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.className = 'toast'), 3600);
}

function commit({ keepModal = false } = {}) {
  invalidateRanks();
  P.invalidatePreview();
  saveLeague(L);
  render();
  if (!keepModal && modalMatch && modal.open) openReport(modalMatch);
}

// ---------- router ----------
const NAV = [['home', 'Overview'], ['matches', 'Match Centre'], ['competitions', 'Competitions'], ['ranking', 'World Ranking'], ['members', 'Members'], ['confeds', 'Confederations'], ['honours', 'Honours'], ['records', 'Records'], ['office', 'Federation Office']];
let lastRoute = '';

function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  if (h !== lastRoute && !h.startsWith('c-')) S.compTab = 'overview';
  if (h.startsWith('c-') && h !== lastRoute && !lastRoute.startsWith('c-')) S.compTab = 'overview';
  if (S.forceTab && h.startsWith('c-')) { S.compTab = S.forceTab; S.forceTab = null; }
  lastRoute = h;
  if (h.startsWith('nation-')) {
    const [code, tab] = h.slice(7).split('-');
    return { page: 'members', html: () => P.nation(code, tab || 'overview') };
  }
  if (h.startsWith('c-')) return { page: 'competitions', html: () => P.comp(h.slice(2)) };
  if (h.startsWith('family-')) return { page: 'competitions', html: () => P.family(h.slice(7)) };
  if (h.startsWith('confed-')) return { page: 'confeds', html: () => P.confed(h.slice(7)) };
  if (h.startsWith('office-')) return { page: 'office', html: () => P.office(h.slice(7)) };
  const views = { home: P.home, matches: P.matches, competitions: P.competitions, ranking: P.ranking, members: P.members, confeds: P.confeds, honours: P.honours, records: P.records, office: P.office };
  const page = views[h] ? h : 'home';
  return { page, html: () => views[page]() };
}

function clock() {
  const d = nextDay(L);
  const done = yearComplete(L);
  const evs = currentEvents(L);
  const when = d != null ? dayLabel(L.year, d) + ', ' + L.year : `${L.year} complete`;
  const gsw = `<div class="gender-switch" role="group" aria-label="Men or women">${['men', 'women'].map(g => `<button class="${L.gender === g ? 'on' : ''}" data-act="gender" data-g="${g}" aria-pressed="${L.gender === g}">${g === 'men' ? 'Men' : 'Women'}</button>`).join('')}</div>`;
  return `${gsw}<div class="clock-date"><small>${done ? 'Season' : 'Next match day'}</small><b>${when}</b>${evs.length ? `<span>${evs.map(c => esc(c.short)).join(' · ')}</span>` : ''}</div>
    <div class="clock-btns">${done
      ? `<button class="btn gold" data-act="advance">Begin ${L.year + 1} ▶</button>`
      : `<button class="btn clk" data-act="sim" data-scope="day" title="Play the next match day">Day ▸</button><button class="btn clk" data-act="sim" data-scope="week" title="Play the next 7 days">Week ▸▸</button><button class="btn clk gold" data-act="sim" data-scope="year" title="Play the rest of the year">Season ⏭</button>`}</div>`;
}

function render() {
  if (drawDue(L)) saveLeague(L);
  const { page, html } = route();
  let out;
  try {
    out = html();
  } catch (e) {
    console.error(e);
    out = `<section class="card"><h2>Something went wrong</h2><pre style="white-space:pre-wrap">${esc(e.stack || e.message)}</pre></section>`;
  }
  document.getElementById('nav').innerHTML = NAV.map(([k, l]) => `<a href="#${k}" class="${k === page ? 'active' : ''}">${l}</a>`).join('')
    + `<label class="nav-skin">Look<select data-act-change="skin" aria-label="Look">${SKINS.map(([k, l]) => `<option value="${k}" ${k === currentSkin() ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  document.getElementById('clock').innerHTML = clock();
  // Keep the reader's place: refreshing after an action must not move the page.
  const y = window.scrollY;
  app.innerHTML = out;
  if (!navigating) window.scrollTo(0, y);
  navigating = false;
  // Center the selected day in the date strip without scrolling the page.
  const strip = document.getElementById('daystrip');
  const act = strip?.querySelector('.day.active');
  if (strip && act) strip.scrollLeft = act.offsetLeft - strip.offsetLeft - (strip.clientWidth - act.offsetWidth) / 2;
}
let navigating = false;

// ---------- match report / score entry ----------
const modal = document.getElementById('modal');

// Score entry: Tab moves down and up the set scores (away set 1, home set 1, away set 2…),
// then to the sets-won boxes.
function scoreTabOrder() {
  const order = [];
  const n = modal.querySelectorAll('[data-ls="away"]').length;
  for (let i = 0; i < n; i++) order.push(`[data-ls="away"][data-i="${i}"]`, `[data-ls="home"][data-i="${i}"]`);
  order.push('#r-away', '#r-home');
  return order.map(sel => modal.querySelector(sel)).filter(Boolean);
}
/** Sets won follow the set scores as you type them. */
function autoSets() {
  const get = side => [...modal.querySelectorAll(`[data-ls="${side}"]`)].map(i => i.value.trim());
  const a = get('away'), h = get('home');
  let sa = 0, sh = 0, any = false;
  a.forEach((v, i) => { if (/^\d+$/.test(v) && /^\d+$/.test(h[i]) && +v !== +h[i]) { any = true; +v > +h[i] ? sa++ : sh++; } });
  for (const [side, val] of [['away', sa], ['home', sh]]) {
    const box = document.getElementById(`r-${side}`);
    if (!box) continue;
    if (any) { box.value = val; box.classList.add('auto'); } else if (box.classList.contains('auto')) { box.value = ''; box.classList.remove('auto'); }
  }
}

modal.addEventListener('input', e => {
  const t = e.target;
  if (!modalMatch || !t.matches?.('.ls input')) return;
  if (/^r-/.test(t.id)) t.classList.remove('auto');
  if (t.dataset.ls) autoSets();
});

modal.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
  const order = scoreTabOrder();
  const i = order.indexOf(e.target);
  if (i < 0) return;
  const next = order[i + (e.shiftKey ? -1 : 1)];
  if (!next) return; // past the last box: normal Tab moves on to the buttons
  e.preventDefault();
  next.focus();
  next.select?.();
});
let modalMatch = null;

function openReport(id) {
  const f = findMatch(L, id);
  if (!f) return;
  modalMatch = id;
  modal.classList.add('report'); // reports keep one size; other dialogs fit their content
  const { comp: c, match: m } = f;
  const r = m.result;
  const aw = r && r.away > r.home;
  const side = (code, win) => `<div class="rp-side ${r ? (win ? 'win' : 'loss') : ''}">${flag(code, 96)}<a class="team-link" href="#nation-${code}">${esc(N(code).name)}</a><small>World No. ${worldRank(code)}</small></div>`;
  const meetings = playedGames(L, (cc, mm) => (mm.away === m.away && mm.home === m.home) || (mm.away === m.home && mm.home === m.away));
  const prev = meetings.filter(g => g.match !== m).slice(-5).reverse();
  let body;
  if (r) {
    const q = Math.max(r.line ? r.line.away.length : 0, 1);
    const cell = (s, i) => {
      if (!r.line) return '';
      const mine = r.line[s][i], theirs = r.line[s === 'away' ? 'home' : 'away'][i];
      return mine == null ? '' : `<span class="${mine > theirs ? 'setw' : ''}">${mine}</span>`;
    };
    const row = (code, s) => `<tr><td>${team(code, { full: false })}</td>${r.line ? Array.from({ length: q }, (_, i) => `<td>${cell(s, i)}</td>`).join('') : ''}<td class="tot">${r[s]}</td>${r.pts ? `<td>${r.pts[s]}</td>` : ''}</tr>`;
    body = `
      <div class="rp-score">${side(m.away, aw)}<div class="rp-mid"><div class="rp-big"><span class="${aw ? 'w' : ''}">${r.away}</span><i>–</i><span class="${aw ? '' : 'w'}">${r.home}</span></div><small>${statusText(r, { long: true })}</small></div>${side(m.home, !aw)}</div>
      <div class="ls-wrap"><table class="ls"><thead><tr><th></th>${r.line ? Array.from({ length: q }, (_, i) => `<th>Set ${i + 1}</th>`).join('') : ''}<th>Sets</th>${r.pts ? '<th>Pts</th>' : ''}</tr></thead><tbody>${row(m.away, 'away')}${row(m.home, 'home')}</tbody></table></div>
      ${!r.line ? '<p class="small muted">Entered as sets won, without set scores.</p>' : ''}
      <div class="facts">
        <div><small>Competition</small><b>${esc(c.name)}</b></div><div><small>Stage</small><b>${esc(m.stage)}</b></div>
        <div><small>Date</small><b>${dayLabel(c.year, m.day)}, ${c.year}</b></div><div><small>Venue</small><b>${venueText(m)}</b></div>
        ${startFact(c, m)}
        <div><small>Scoring</small><b>${(r.scoring || scoringFor(c.year)) === 'rally' ? 'Rally point, sets to 25' : 'Side-out, sets to 15 (cap 17); 5th set rally point'}</b></div>
        ${(rc => rc ? `<div><small>Ranking points</small><b>${esc(m.away)} ${signed(rc.away)} · ${esc(m.home)} ${signed(rc.home)}</b></div>` : '')(matchRankChange(L, m))}
        <div><small>Result</small><b>${r.simulated ? 'Simulated' : 'Entered by you'}</b></div>
      </div>`;
  } else {
    const rally = scoringFor(c.year) === 'rally';
    const inputs = s => Array.from({ length: 5 }, (_, i) => `<td><input inputmode="numeric" data-ls="${s}" data-i="${i}" aria-label="${s} set ${i + 1}" placeholder="${i === 4 ? '15' : rally ? '25' : '15'}"></td>`).join('');
    body = `
      <div class="rp-score">${side(m.away)}<div class="rp-mid"><div class="rp-big muted">${m.neutral ? 'v' : 'at'}</div><small>${dayLabel(c.year, m.day)}</small></div>${side(m.home)}</div>
      <div class="rp-odds"><small>Chance to win</small>${oddsBar(m, { big: true })}</div>
      <p class="small muted" style="margin-top:0">Enter each set's score (leave sets that weren't played empty), or just the sets won (3–1). ${rally ? 'Rally-point scoring: sets to 25, the fifth to 15, win by two.' : 'Side-out scoring (before 1999): sets to 15, capped at 17; the fifth set is rally point to 15.'}</p>
      <div class="ls-wrap"><table class="ls"><thead><tr><th></th>${Array.from({ length: 5 }, (_, i) => `<th>Set ${i + 1}</th>`).join('')}<th>Sets</th></tr></thead><tbody>
        <tr><td>${team(m.away, { full: false })}</td>${inputs('away')}<td><input class="wide" id="r-away" inputmode="numeric"></td></tr>
        <tr><td>${team(m.home, { full: false })}</td>${inputs('home')}<td><input class="wide" id="r-home" inputmode="numeric"></td></tr>
      </tbody></table></div>`;
  }
  // All-time record between the two (every meeting, this one included once it's played).
  const tally = meetings.reduce((t, g) => { const v = teamView(g.match, m.away); v.won ? t.a++ : t.h++; t.rfA += v.f; t.rfH += v.a; return t; }, { a: 0, h: 0, rfA: 0, rfH: 0 });
  const last5 = meetings.slice(-5).reduce((t, g) => (teamView(g.match, m.away).won ? t.a++ : t.h++, t), { a: 0, h: 0 });
  const recLine = meetings.length ? `<div class="h2h-rec"><span class="h2h-side ${tally.a > tally.h ? 'lead' : ''}">${flag(m.away, 22)}<b>${esc(N(m.away).name)}</b><em>${tally.a}</em></span><span class="h2h-mid"><small>All-time</small>${meetings.length} meeting${meetings.length === 1 ? '' : 's'}${meetings.length > 5 ? ` · last 5: ${last5.a}–${last5.h}` : ''}<small>Sets ${tally.rfA}–${tally.rfH}</small></span><span class="h2h-side right ${tally.h > tally.a ? 'lead' : ''}"><em>${tally.h}</em><b>${esc(N(m.home).name)}</b>${flag(m.home, 22)}</span></div>` : '';
  const h2h = meetings.length ? `<h3 style="margin-top:16px">Head-to-head</h3>${recLine}${prev.length ? `<h4 class="muted" style="margin:10px 0 4px">Previous meetings</h4>` : ''}`
    + (prev.length ? `<div class="prev-list">${prev.map(g => { const t = teamView(g.match, m.away); return `<a href="#" data-act="box" data-id="${g.match.id}"><span class="muted">${g.comp.year} ${esc(g.comp.short)}</span><span>${esc(m.away)} ${t.f}–${t.a} ${esc(m.home)}</span></a>`; }).join('')}</div>` : '') : '';
  const locked = isLocked(c, m);
  modal.innerHTML = `
    <div class="modal-head" style="--ec:var(--board)">${eventBadge(c)}<h2>${esc(compLabel(c))} · ${esc(m.stage)}</h2><button class="btn sm" data-act="close-modal">Close ✕</button></div>
    <div class="modal-body">${body}${h2h}</div>
    <div class="modal-foot">${r
      ? `${!locked ? `<button class="btn" data-act="clear" data-id="${m.id}">Clear &amp; re-enter</button>` : '<span class="small muted">Locked: later matches depend on this result.</span>'}<span class="spacer"></span><button class="btn primary" data-act="close-modal">Done</button>`
      : `<button class="btn primary" data-act="save-score" data-id="${m.id}">Save result</button><button class="btn" data-act="sim-match" data-id="${m.id}">Simulate it</button><span class="spacer"></span><button class="btn" data-act="close-modal">Cancel</button>`}</div>`;
  if (!modal.open) modal.showModal();
}
modal.addEventListener('close', () => {
  modalMatch = null;
});

function startFact(c, m) {
  const games = c.matches.filter(x => x.day === m.day).map(x => ({ comp: c, match: x }));
  for (const cc of L.competitions) if (cc !== c && cc.year === c.year) for (const x of cc.matches) if (x.day === m.day) games.push({ comp: cc, match: x });
  const t = scheduleDay(L, c.year, games).get(m.id);
  return t ? `<div><small>First serve</small><b>${formatTime(t.utc, t.tz)} local · ${formatTime(t.utc)} ${esc(viewerZoneName())}</b></div>` : '';
}

function readEntry() {
  const g = sel => modal.querySelector(sel)?.value ?? '';
  const line = { away: [], home: [] };
  modal.querySelectorAll('[data-ls]').forEach(i => (line[i.dataset.ls][+i.dataset.i] = i.value.trim()));
  const hasLine = [...line.away, ...line.home].some(v => v !== '');
  const { comp } = findMatch(L, modalMatch);
  return manualResult({ away: g('#r-away'), home: g('#r-home'), line: hasLine ? line : null, scoring: scoringFor(comp.year) });
}

/** Ask for a confederation championship's host before its qualifying begins. */
function openHostPicker(cfId, year) {
  modalMatch = null;
  modal.classList.remove('report');
  const cf = L.confeds.find(c => c.id === cfId);
  const q = L.competitions.find(c => c.type === 'confedqual' && c.confed === cfId && c.qualifiesFor === `${year}-CF-${cfId}`);
  const last = L.competitions.filter(c => c.type === 'confed' && c.confed === cfId && c.status === 'done').sort((a, b) => b.year - a.year)[0];
  const members = rankingTable(L, cfId).filter(n => !n.provisional);
  const plan = confedQualPlan(L, cfId, rankingTable(L, cfId).length);
  const cur = L.confedHosts?.[`${cfId}${year}`];
  const finish = code => { const i = last ? last.placements.indexOf(code) : -1; return i >= 0 ? ` · ${ordinal(i + 1)} in ${last.year}` : ''; };
  modal.innerHTML = `<div class="modal-head"><h2>Host of the ${year} ${esc(cf.champ || cf.short + ' Championship')}</h2><button class="btn sm" data-act="close-modal">Later</button></div>
    <div class="modal-body">
      <p>Choose who hosts the ${year} ${esc(cf.champ || cf.name + ' Championship')}. <b>The host qualifies automatically</b> and takes one of the ${plan.direct || 1} automatic place${(plan.direct || 1) === 1 ? '' : 's'}${plan.direct > 1 ? `; the other ${plan.direct - 1} go to the best finishers${last ? ` at the ${last.year} championship` : ' by world ranking'}` : ''}, and everyone else plays the ${q ? esc(q.name) : 'qualifiers'}.</p>
      <label class="field">Host nation<select id="host-pick">${members.map(n => `<option value="${n.code}" ${n.code === cur ? 'selected' : ''}>${esc(n.name)} · World No. ${worldRank(n.code)}${finish(n.code)}</option>`).join('')}</select></label>
      <p class="small muted" style="margin-top:10px">Qualifying ${q ? `starts ${dayLabel(q.year, q.start, { weekday: false })}` : 'is coming up'}; simulation waits until a host is chosen. You can change it until then from the confederation's page.</p>
    </div>
    <div class="modal-foot"><button class="btn primary" data-act="host-pick" data-cf="${cfId}" data-year="${year}">Confirm host</button><button class="btn" data-act="host-auto" data-cf="${cfId}" data-year="${year}">Let the federation decide</button></div>`;
  if (!modal.open) modal.showModal();
}

function openFriendly() {
  modalMatch = null;
  modal.classList.remove('report');
  const opts = sel => Object.values(L.nations).sort((a, b) => a.name.localeCompare(b.name)).map(n => `<option value="${n.code}" ${n.code === sel ? 'selected' : ''}>${esc(n.name)}</option>`).join('');
  const d = nextDay(L) || 120;
  const date = new Date(Date.UTC(L.year, 0, d)).toISOString().slice(0, 10);
  modal.innerHTML = `<div class="modal-head"><h2>Arrange an international friendly</h2><button class="btn sm" data-act="close-modal">Close ✕</button></div>
    <div class="modal-body"><div class="form-grid">
      <label class="field">Visitors<select id="fr-away">${opts(L.settings.managed[0] || 'JPN')}</select></label>
      <label class="field">Hosts<select id="fr-home">${opts('USA')}</select></label>
      <label class="field">Date<input type="date" id="fr-date" value="${date}" min="${L.year}-01-01" max="${L.year}-12-31"></label>
      <label class="check"><input type="checkbox" id="fr-neutral"> Neutral venue</label></div>
      <p class="small muted">Friendlies count toward the world ranking at importance ${L.settings.importance.friendly.group}.</p></div>
    <div class="modal-foot"><button class="btn primary" data-act="add-friendly">Arrange friendly</button><button class="btn" data-act="close-modal">Cancel</button></div>`;
  if (!modal.open) modal.showModal();
}

/** Read an image file as a 160x120 flag (WebP or PNG data URL). */
function readFlag(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 120;
      const ctx = cv.getContext('2d');
      const s = Math.max(160 / img.width, 120 / img.height);
      ctx.drawImage(img, (160 - img.width * s) / 2, (120 - img.height * s) / 2, img.width * s, img.height * s);
      URL.revokeObjectURL(url);
      let out = cv.toDataURL('image/webp', 0.85);
      if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/png');
      resolve(out);
    };
    img.onerror = () => reject(new Error('That file is not an image the browser can read.'));
    img.src = url;
  });
}

// ---------- actions ----------
const val = id => document.getElementById(id)?.value;

const actions = {
  sim(el) {
    const res = simulate(L, el.dataset.scope, el.dataset.comp || null, { askHosts: L.settings.askHosts !== false });
    S.viewYear = L.year;
    // After playing one day, keep showing that day's results; after longer sims, show what's next.
    S.day = el.dataset.scope === 'day' && res.day != null ? res.day : null;
    if (res.decision) {
      const cf = L.confeds.find(c => c.id === res.decision.cf);
      toast(`${res.played ? `${res.played} matches played. ` : ''}Choose the host of the ${res.decision.year} ${cf.short} Championship before its qualifying begins.`);
      commit({ keepModal: true });
      openHostPicker(res.decision.cf, res.decision.year);
      return;
    }
    if (res.stoppedAt) {
      const { match: m } = findMatch(L, res.stoppedAt);
      toast(`Paused for your nation: ${N(m.away).name} v ${N(m.home).name}. Enter the score or simulate it.`);
      commit({ keepModal: true });
      openReport(res.stoppedAt);
      return;
    }
    toast(res.played ? `${res.played} match${res.played === 1 ? '' : 'es'} played${res.day ? ` from ${dayLabel(L.year, res.day, { weekday: false })}` : ''}.` : 'Nothing left to play.');
    commit();
  },
  'sim-match'(el) {
    const { comp, match } = findMatch(L, el.dataset.id);
    if (match.result) return openReport(match.id);
    simMatch(L, comp, match);
    commit();
  },
  box(el) {
    openReport(el.dataset.id);
  },
  'open-host'(el) {
    openHostPicker(el.dataset.cf, +el.dataset.year);
  },
  'host-pick'(el) {
    const code = setConfedHost(L, el.dataset.cf, +el.dataset.year, val('host-pick'));
    modal.close();
    toast(`${N(code).name} will host the ${el.dataset.year} ${L.confeds.find(c => c.id === el.dataset.cf).short} Championship and qualify automatically.`);
    commit();
  },
  'host-auto'(el) {
    const code = setConfedHost(L, el.dataset.cf, +el.dataset.year, 'auto');
    modal.close();
    toast(`The federation chose ${N(code).name} to host the ${el.dataset.year} ${L.confeds.find(c => c.id === el.dataset.cf).short} Championship.`);
    commit();
  },
  'close-modal'() {
    modal.close();
  },
  gender(el) {
    switchGender(el.dataset.g);
  },
  'save-score'(el) {
    const { comp, match } = findMatch(L, el.dataset.id);
    try {
      recordResult(L, comp, match, completeEntry(L, match, readEntry()));
      toast('Result saved.');
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  clear(el) {
    const { comp, match } = findMatch(L, el.dataset.id);
    try {
      clearResult(L, comp, match);
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  advance() {
    try {
      advanceYear(L);
      S.viewYear = L.year;
      S.day = null;
      S.release = null;
      toast(`The ${L.year} season begins.`);
      location.hash = '#home';
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  day(el) {
    S.day = +el.dataset.day;
    render();
  },
  filter(el) {
    S.filter = el.dataset.f;
    render();
  },
  'rank-confed'(el) {
    S.rankConfed = el.dataset.cf;
    render();
  },
  'nation-confed'(el) {
    S.nationConfed = el.dataset.cf;
    render();
  },
  'mc-view'(el) {
    S.mcView = el.dataset.v;
    render();
  },
  'members-view'(el) {
    S.membersView = el.dataset.v;
    render();
  },
  'open-comp'(el) {
    S.forceTab = el.dataset.tab;
    if (location.hash === `#c-${el.dataset.comp}`) { S.compTab = S.forceTab; S.forceTab = null; render(); }
    else location.hash = `#c-${el.dataset.comp}`;
  },
  'comp-tab'(el) {
    S.compTab = el.dataset.tab;
    render();
  },
  'goto-draw'(el) {
    S.compTab = 'draw';
    const h = '#c-' + el.dataset.comp;
    lastRoute = h.slice(1);
    if (location.hash === h) render();
    else location.hash = h;
  },
  'make-draw'(el) {
    const c = findCompetition(L, el.dataset.comp);
    resolveEntrants(L, c);
    makeDraw(L, c);
    commit();
  },
  'draw-next'(el) {
    revealDraw(L, findCompetition(L, el.dataset.comp), 1);
    commit();
  },
  'draw-pot'(el) {
    revealDraw(L, findCompetition(L, el.dataset.comp), +el.dataset.n);
    commit();
  },
  'draw-all'(el) {
    const c = findCompetition(L, el.dataset.comp);
    revealDraw(L, c);
    toast(`Draw complete: ${c.matches.length} fixtures published.`);
    commit();
  },
  redraw(el) {
    const c = findCompetition(L, el.dataset.comp);
    try {
      resetDraw(c);
      makeDraw(L, c);
      toast('The draw starts again.');
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'save-format'(el) {
    const c = findCompetition(L, el.dataset.comp);
    if (!c) {
      // Next season's event (preview): keep the changes and apply them when the season begins.
      const pc = P.previewComp(el.dataset.comp);
      if (!pc) return;
      try {
        const f = readFormatForm(pc);
        // Try it on a copy first, so a format that can't work is refused now.
        const trial = JSON.parse(JSON.stringify(P.previewLeagueData()));
        editEvent(trial, trial.competitions.find(x => x.id === pc.id), f);
        (L.plans ||= {})[pc.id] = f;
        toast(`Saved for ${pc.year}: applied when the ${pc.year} season begins.`);
        commit();
      } catch (e) { toast(e.message, 'error'); }
      return;
    }
    try {
      const f = readFormatForm(c);
      editEvent(L, c, f);
      if (c.type === 'nationsleague' && document.getElementById('fm-finals')) {
        c.finalsHost = document.getElementById('fm-finals').value || null;
        c.finalsCity = document.getElementById('fm-finals-city').value.trim() || (c.finalsHost ? N(c.finalsHost).city : c.finalsCity);
      }
      if (entrantsReady(L, c)) {
        resolveEntrants(L, c);
        if (c.entrants.length >= 2) makeDraw(L, c);
      }
      toast(`Saved${f.saveDefault ? ', and set as the default for future editions' : ''}. The draw will be made again.`);
      S.compTab = 'draw';
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'fm-add-host'() {
    const box = document.getElementById('fm-hosts');
    const first = box?.querySelector('[data-row]');
    if (!first) return;
    const row = first.cloneNode(true);
    row.querySelector('select').value = first.querySelector('select').value; // same country by default: just add the city
    row.querySelector('input').value = '';
    const tail = row.lastElementChild;
    tail.outerHTML = '<button class="btn sm ghost" data-act="fm-del-host" title="Remove this host">✕</button>';
    box.appendChild(row);
  },
  'fm-del-host'(el) {
    el.closest('[data-row]')?.remove();
  },
  'fm-reset-default'(el) {
    clearTemplate(L, el.dataset.key);
    toast('Future editions will use the FIVB format again.');
    commit();
  },
  'friendly-form'() {
    openFriendly();
  },
  'add-friendly'() {
    try {
      const dt = val('fr-date');
      const day = dt ? Math.round((Date.parse(dt) - Date.UTC(L.year, 0, 0)) / 86400000) : null;
      const m = addFriendly(L, val('fr-away'), val('fr-home'), { neutral: document.getElementById('fr-neutral').checked, day });
      modal.close();
      S.day = m.day;
      toast(`Friendly arranged for ${dayLabel(L.year, m.day)}.`);
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'toggle-managed'(el) {
    const c = el.dataset.code;
    const m = L.settings.managed;
    L.settings.managed = m.includes(c) ? m.filter(x => x !== c) : [...m, c];
    toast(L.settings.managed.includes(c) ? `You now manage ${N(c).name}: simulations stop at its matches.` : `You no longer manage ${N(c).name}.`);
    commit();
  },
  async 'save-nation'(el) {
    const n = N(el.dataset.code);
    const num = (id, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+val(id) || lo)));
    try {
      const img = await readFlag(document.getElementById('ed-flagimg')?.files[0]);
      if (img) n.flagImg = img;
    } catch (e) {
      return toast(e.message, 'error');
    }
    n.name = val('ed-name').trim() || n.name;
    n.city = val('ed-city').trim() || n.city;
    n.confed = val('ed-confed');
    n.rating = { off: num('ed-off', 10, 99), pit: num('ed-pit', 10, 99), def: num('ed-def', 10, 99) };
    const susp = document.getElementById('ed-susp');
    if (susp && susp.checked !== !!n.suspended) { n.suspended = susp.checked; n.manualStatus = true; L.nationsLeagueCore = L.nationsLeagueCore.filter(c => !L.nations[c].suspended); }
    n.ratingF = { ...n.rating };
    n.potential = num('ed-pot', 10, 99);
    const elo = +val('ed-elo');
    if (Number.isFinite(elo)) { if (isFivb(L)) n.wrs = elo; else n.elo = elo; }
    const cols = [val('ed-c0'), val('ed-c1'), val('ed-c2')];
    n.flag = { orient: val('ed-orient'), colors: document.getElementById('ed-two').checked || val('ed-orient') === 'd' ? cols.slice(0, 2) : cols };
    refreshAllPoints(L);
    toast('Saved.');
    commit();
  },
  'reset-flag'(el) {
    delete N(el.dataset.code).flagImg;
    commit();
  },
  async 'admit-open'() {
    S.addOpen = true;
    render();
    if (!S.world) {
      try {
        S.world = await import('./world.js?v=20261210201338');
      } catch {
        toast('Could not load the list of nations.', 'error');
      }
      render();
    }
    document.getElementById('admit')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  'admit-close'() {
    S.addOpen = false;
    render();
  },
  'admit-world'() {
    const row = S.world?.WORLD.find(r => r[0] === S.worldPick);
    if (!row) return toast('Pick a nation first.', 'error');
    try {
      const [code, name, , , , tz, colors] = row;
      const ovr = Math.max(10, Math.min(99, +val('ad-ovr') || 30));
      S.addOvr = ovr;
      const n = addNation(L, { code, name, confed: val('ad-confed'), city: val('ad-city')?.trim() || row[4], overall: ovr, tz, flagStd: S.world.WORLD_FLAGS[code], colors });
      n.flag = { orient: 'h', colors: colors.slice(0, 3) };
      S.worldPick = null;
      const joined = welcomeNation(L, code);
      toast(`${name} admitted to the ${L.confeds.find(c => c.id === n.confed)?.short}.${joined.length ? ` Joins the ${joined.join(' and the ')}.` : ' This season\u2019s events have started, so it joins from next season.'}`);
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  async 'add-nation'() {
    try {
      const img = await readFlag(document.getElementById('nn-flag')?.files[0]);
      addNation(L, { code: val('nn-code'), name: val('nn-name')?.trim(), city: val('nn-city')?.trim(), confed: val('nn-confed'), overall: val('nn-ovr') });
      const code = val('nn-code').toUpperCase().trim();
      if (img) N(code).flagImg = img;
      const joined = welcomeNation(L, code);
      toast(`Member association admitted.${joined.length ? ` Joins the ${joined.join(' and the ')}.` : ' It joins events from next season.'}`);
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'add-confed'() {
    try {
      addConfed(L, { id: val('cf-id'), name: val('cf-name'), short: val('cf-short') });
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'remove-confed'(el) {
    try {
      removeConfed(L, el.dataset.id);
      commit();
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'save-settings'() {
    document.querySelectorAll('[data-cf]').forEach(i => {
      const c = L.confeds.find(x => x.id === i.dataset.cf);
      if (c && i.value.trim()) c[i.dataset.field] = i.value.trim();
    });
    document.querySelectorAll('[data-slot]').forEach(i => ((L.settings[i.dataset.slot] ||= {})[i.dataset.cfid] = Math.max(0, +i.value || 0)));
    const wc = +document.getElementById('st-wcsize')?.value, og = +document.getElementById('st-ogsize')?.value;
    if (wc) L.settings.worldCupSize = Math.max(4, Math.min(48, Math.round(wc)));
    if (og) L.settings.olympicsSize = Math.max(4, Math.min(48, Math.round(og)));
    const nlEl = document.getElementById('st-nl');
    if (nlEl) L.settings.nationsLeagueSize = Math.round(Math.max(8, Math.min(16, +nlEl.value || 12)) / 4) * 4; // pool weeks need a multiple of four
    const lcq = refreshLcq(L);
    const maj = refreshMajors(L);
    toast(`Saved.${lcq ? ` The ${L.year} Olympic Qualification Tournament was updated.` : ''}${maj ? ` The ${L.year} field and format were rebuilt.` : ''}`);
    commit();
  },
  'save-formula'() {
    const model = document.querySelector('[name=st-model]:checked')?.value;
    if (model && model !== L.settings.rankingModel) { L.settings.rankingModel = model; refreshAllPoints(L); syncRankHistory(L); }
    document.querySelectorAll('[data-fivbw]').forEach(i => (L.settings.fivbWeights[i.dataset.fivbw] = Math.max(0, Math.min(100, +i.value || 0))));
    document.querySelectorAll('[data-imp]').forEach(i => (L.settings.importance[i.dataset.imp][i.dataset.k] = Math.max(0, +i.value || 0)));
    document.querySelectorAll('[data-bonus]').forEach(i => (L.settings.bonus[i.dataset.bonus] = i.value.split(',').map(x => +x.trim()).filter(x => Number.isFinite(x) && x >= 0)));
    // Each Office tab shows only its own settings: save the ones on screen.
    const el = id => document.getElementById(id);
    const chk = (id, key) => { if (el(id)) L.settings[key] = el(id).checked; };
    chk('st-noloss', 'noLossInKnockouts');
    chk('st-coef', 'confedWeighting');
    if (document.querySelector('[data-coef]')) {
      L.settings.confedCoefManual = {};
      document.querySelectorAll('[data-coef]').forEach(i => { if (i.value !== '') L.settings.confedCoefManual[i.dataset.coef] = Math.max(0.3, Math.min(1.5, +i.value)); });
      refreshAllPoints(L);
    }
    chk('st-pause', 'pauseOnManaged');
    chk('st-dev', 'yearlyDevelopment');
    chk('st-dyn', 'dynamicRatings');
    chk('st-era', 'followEra');
    if (el('st-blend')) L.settings.historyBlend = Math.max(0, Math.min(1, +el('st-blend').value / 100));
    chk('st-askhosts', 'askHosts');
    if (el('st-formspeed')) L.settings.formSpeed = +el('st-formspeed').value || 1;
    toast('Saved. Changes apply from the next match played.');
    commit();
  },
  'save-confedqual'() {
    const ah = document.getElementById('st-askhosts');
    if (ah) L.settings.askHosts = ah.checked;
    L.settings.confedQual = L.settings.confedQual || {};
    const changed = [];
    for (const cf of L.confeds) {
      const get = k => document.querySelector(`[data-cq="${cf.id}"][data-k="${k}"]`)?.value;
      const size = Math.max(4, Math.min(32, Math.round(+get('size') || 16)));
      const direct = Math.max(0, Math.min(size, Math.round(+get('direct') || 0)));
      const rule = { size, direct, format: ['playoff', 'playoffs'].includes(get('format')) ? get('format') : 'groups' };
      const old = L.settings.confedQual[cf.id] || {};
      if (old.size !== rule.size || old.direct !== rule.direct || (old.format || 'groups') !== rule.format) changed.push(cf.id);
      L.settings.confedQual[cf.id] = rule;
    }
    // Only the confederations whose rules changed are rebuilt (this year's championship too, if it hasn't started).
    const late = !isConfedYear(L.year) && qualWindowPassed(L);
    const n = changed.length ? refreshConfedQuals(L, changed, { force: true }) : 0;
    const y = L.year;
    const sameYear = L.competitions.filter(c => c.type === 'confedqual' && c.year === y && c.qualifiesFor?.startsWith(`${y}-`)).length;
    toast(!changed.length ? 'Nothing changed.' : !n ? 'Qualifying rules saved. This year’s championships have already started, so they apply from the next ones.'
      : isConfedYear(y) ? `Qualifying rules saved. ${y} championships rebuilt${sameYear ? `, with ${sameYear} qualifying tournament${sameYear > 1 ? 's' : ''} in January–February` : ''}.`
      : late ? `Qualifying rules saved. This year’s qualifying window has passed, so the qualifiers for the ${y + 1} championships will be played in January–February ${y + 1}.`
      : `Qualifying rules saved; this year's qualifiers were rebuilt.`);
    commit();
  },
  'save-hosts'() {
    L.hostCities = L.hostCities || {};
    document.querySelectorAll('[data-host]').forEach(s => {
      const k = s.dataset.host;
      if (s.value) {
        if (L.hosts[k] !== s.value) delete L.hostCities[k]; // a new host brings its own city unless one is typed
        L.hosts[k] = s.value;
      } else delete L.hosts[k];
    });
    document.querySelectorAll('[data-hostcity]').forEach(i => {
      if (i.value.trim()) L.hostCities[i.dataset.hostcity] = i.value.trim();
      else delete L.hostCities[i.dataset.hostcity];
    });
    const maj = refreshMajors(L);
    refreshLcq(L);
    toast(maj ? `Hosts confirmed. The ${L.year} field was rebuilt around the host.` : 'Hosts confirmed.');
    commit();
  },
  'bb-mode'(el) {
    const c = findCompetition(L, el.dataset.comp);
    try {
      setBracket(L, c, el.dataset.mode === 'custom' ? defaultBracket(c) : null);
      toast(el.dataset.mode === 'custom' ? 'Custom bracket: change the pairings, then save.' : 'Back to the standard bracket.');
      commit();
    } catch (e) { toast(e.message, 'error'); }
  },
  'bb-save'(el) {
    const c = findCompetition(L, el.dataset.comp);
    const pairs = c.format.bracket ? c.format.bracket.map(p => p.slice()) : null;
    if (pairs) document.querySelectorAll('[data-bb]').forEach(s => (pairs[+s.dataset.bb][+s.dataset.side] = s.value));
    try {
      setBracket(L, c, pairs, { koGap: document.getElementById('bb-gap')?.value, koRest: document.getElementById('bb-rest')?.value });
      toast('Bracket saved.');
      commit();
    } catch (e) { toast(e.message, 'error'); }
  },
  'save-cups'() {
    const st = L.settings;
    const maps = { size: 'cupDivSizes', up: 'cupUps', down: 'cupDowns', cc: 'cupToCCs' };
    const lim = { size: [3, 10], up: [0, 4], down: [0, 4], cc: [0, 6] };
    for (const m of Object.values(maps)) st[m] = { ...(st[m] || {}) };
    document.querySelectorAll('[data-cuprule]').forEach(i => {
      if (i.value === '') return;
      const k = i.dataset.cuprule;
      st[maps[k]][i.dataset.cupcf] = Math.max(lim[k][0], Math.min(lim[k][1], Math.round(+i.value)));
    });
    const ccEl = document.getElementById('st-ccsize'), relEl = document.getElementById('st-ccrel');
    if (ccEl) st.challengerSize = Math.max(4, Math.min(16, Math.round(+ccEl.value || 8)));
    if (relEl) st.challengerRelegated = relEl.checked;
    const ccNote = refreshChallenger(L) ? ` The ${L.year} Challenger Cup was updated.` : '';
    const now = refreshCups(L);
    const short = id => L.confeds.find(c => c.id === id)?.short || id;
    toast(now.length ? `Saved.${ccNote} ${L.year} leagues rebuilt for ${now.map(short).join(', ')}${now.length < L.confeds.length ? '; the rest start next season' : ''}.` : `Saved.${ccNote} The new league rules start next season.`);
    commit();
  },
  'save-windows'() {
    const w = { ...(L.settings.windows || {}) };
    const doy = v => { const d = new Date(v + 'T00:00:00Z'); return Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1; };
    document.querySelectorAll('[data-win]').forEach(i => {
      if (!i.value) return;
      const k = i.dataset.win;
      w[k] = w[k] ? w[k].slice() : eventWindow(L, k);
      w[k][+i.dataset.end] = doy(i.value);
    });
    L.settings.windows = w;
    const moved = spreadIntoWindows(L);
    toast(moved ? `Windows saved; ${moved} event${moved > 1 ? 's' : ''} moved to new dates.` : 'Windows saved.');
    commit();
  },
  export() {
    exportLeague(L);
  },
  async 'copy-save'() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(L));
      toast('Save copied to the clipboard.');
    } catch {
      toast('Clipboard blocked. Use Download save instead.', 'error');
    }
  },
  'paste-save'() {
    try {
      loadInto(JSON.parse(val('paste-save')));
    } catch (e) {
      toast(e.message, 'error');
    }
  },
  'new-dynasty'(el) {
    if (!el.dataset.armed) {
      el.dataset.armed = '1';
      el.textContent = 'Click again to replace this federation';
      toast('This replaces your current save. Download or copy it first to keep it.');
      return;
    }
    L = newLeague(null, L.gender);
    leagues[L.gender] = L;
    S.viewYear = L.year;
    S.day = null;
    bind();
    location.hash = '#home';
    commit();
  },
};

/** Read the Format tab into an editEvent() request. */
function readFormatForm(c) {
  const v = id => document.getElementById(id);
  const n = id => Math.round(+v(id)?.value || 0);
  const kind = v('fm-kind').value;
  let spec;
  if (kind === 'knockout') spec = { kind, ko: { third: v('fm-third').checked } };
  else if (kind === 'league') spec = { kind, weeks: n('fm-weeks'), pool: n('fm-pool'), perWeek: n('fm-perweek'), every: 14, finalsTeams: n('fm-finalsteams'), finalsKind: v('fm-finalskind').value, ko: { third: v('fm-third').checked } };
  else spec = {
    kind, groups: n('fm-groups'), legs: n('fm-legs') || 1, through: v('fm-ko').checked || v('fm-r2').checked ? n('fm-through') : 0,
    round2: v('fm-r2').checked ? { groups: n('fm-r2groups'), carry: v('fm-carry').checked } : null, through2: n('fm-through2'),
    ko: v('fm-ko').checked ? { third: v('fm-third').checked, classification: v('fm-class').checked } : null,
  };
  const hosts = document.getElementById('fm-hosts') ? [...document.querySelectorAll('#fm-hosts [data-row]')].map(r => ({ code: r.querySelector('[data-fm=hcode]').value, city: r.querySelector('[data-fm=hcity]').value })).filter(h => h.code) : null;
  const dt = v('fm-start')?.value;
  return {
    spec, hosts, size: v('fm-size') ? n('fm-size') : null, finalVenue: v('fm-final') ? n('fm-final') : null,
    poolVenues: document.querySelector('[data-pv]') ? Object.fromEntries([...document.querySelectorAll('[data-pv]')].map(s => [s.dataset.pv, s.value])) : null,
    start: dt ? Math.round((Date.parse(dt) - Date.UTC(c.year, 0, 0)) / 86400000) : null, saveDefault: v('fm-default')?.checked,
  };
}
/** Live summary of the format being built. */
function formatPreview() {
  const box = document.getElementById('fm-preview');
  if (!box) return;
  const kind = document.getElementById('fm-kind').value;
  document.querySelectorAll('.fm-part').forEach(p => (p.hidden = !p.dataset.kind.split(' ').includes(kind)));
  const id = location.hash.slice(3);
  const c = findCompetition(L, decodeURIComponent(id)) || P.previewComp(decodeURIComponent(id));
  if (!c) return;
  try {
    const f = readFormatForm(c);
    const size = f.size || Math.max(c.entrants.length, c.fieldSize || 0);
    const errs = checkSpec(f.spec, size);
    box.textContent = errs.length ? errs[0] : specSummary(f.spec, size) + (f.spec.kind === 'groups' && (f.spec.ko || f.spec.round2) ? `. Through: ${advanceText(f.spec.through, f.spec.groups)}${f.spec.round2 && f.spec.ko ? `, then ${advanceText(f.spec.through2, f.spec.round2.groups)} of the second round` : ''}.` : '.');
    box.classList.toggle('bad', errs.length > 0);
  } catch {}
}

const changeActions = {
  'fm-preview'() { formatPreview(); },
  'admit-pick'(el) {
    S.worldPick = el.value || null;
    const ovr = document.getElementById('ad-ovr')?.value;
    if (ovr) S.addOvr = +ovr;
    render();
  },
  // Bracket builder: picking a place used in another slot swaps the two (no save until "Save bracket").
  'bb-pick'(el) {
    const other = [...document.querySelectorAll('[data-bb]')].find(x => x !== el && x.value === el.value);
    if (other) {
      other.value = el.dataset.prev;
      other.dataset.prev = other.value;
    }
    el.dataset.prev = el.value;
  },
  'ko-swap'(el) {
    const c = findCompetition(L, el.dataset.comp);
    try {
      swapInBracket(L, c, el.dataset.code, el.value);
      toast(`${N(el.dataset.code).name} and ${N(el.value).name} swapped places.`);
      commit();
    } catch (e) {
      toast(e.message, 'error');
      render();
    }
  },
  'move-draw'(el) {
    if (el.value === '') return;
    const c = findCompetition(L, el.dataset.comp);
    try {
      moveInDraw(L, c, el.dataset.code, +el.value);
      toast(`${N(el.dataset.code).name} moved to ${c.groups[+el.value].name}.`);
      commit();
    } catch (e) {
      toast(e.message, 'error');
      render();
    }
  },
  skin(el) {
    applySkin(el.value);
    try { localStorage.setItem('vb-skin', el.value); } catch {}
  },
  'view-year'(el) {
    S.viewYear = +el.value;
    S.day = null;
    render();
  },
  edition(el) {
    location.hash = '#c-' + el.value;
  },
  release(el) {
    S.release = +el.value;
    render();
  },
};

function loadInto(l) {
  if (!l || !l.nations || !l.competitions) throw new Error('Not a Volleyball Dynasty save.');
  L = l;
  leagues[L.gender] = L;
  saveLeague(L);
  S.viewYear = L.year;
  S.day = null;
  bind();
  toast('Save loaded.');
  location.hash = '#home';
  render();
}

document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]');
  if (link && !link.matches('[data-act]') && link.closest('[data-act="box"]')) {
    if (modal.open) modal.close();
    return;
  }
  const el = e.target.closest('[data-act]');
  if (el && !el.matches('select')) {
    const fn = actions[el.dataset.act];
    if (fn) {
      e.preventDefault();
      fn(el);
      return;
    }
  }
  const row = e.target.closest('tr[data-href]');
  if (row && !e.target.closest('a,button,input,select')) location.hash = row.dataset.href;
  if (e.target.closest('dialog a[href^="#"]')) modal.close();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.mr, .bgame')) actions.box(e.target);
  if (e.key === 'Enter' && modal.open && e.target.matches('.ls input')) {
    const btn = modal.querySelector('[data-act="save-score"]');
    if (btn) actions['save-score'](btn);
  }
});

document.addEventListener('change', e => {
  const a = e.target.dataset?.actChange;
  if (a && changeActions[a]) return changeActions[a](e.target);
  if (e.target.id === 'import-file' && e.target.files[0]) importLeague(e.target.files[0]).then(loadInto).catch(err => toast(err.message, 'error'));
});

document.addEventListener('input', e => {
  if (e.target.closest?.('#app') && document.getElementById('fm-preview') && e.target.matches('input, select')) formatPreview();
});
document.addEventListener('change', e => {
  if (document.getElementById('fm-preview') && e.target.matches?.('input[type=checkbox], select')) formatPreview();
});
let searchT;
document.addEventListener('input', e => {
  if (e.target.id !== 'member-search') return;
  S.search = e.target.value;
  clearTimeout(searchT);
  searchT = setTimeout(() => {
    const pos = e.target.selectionStart;
    render();
    const box = document.getElementById('member-search');
    if (box) {
      box.focus();
      box.setSelectionRange(pos, pos);
    }
  }, 150);
});

window.addEventListener('hashchange', () => {
  navigating = true;
  render();
  window.scrollTo(0, 0);
});
// ---------- boot ----------
onSaveError(() => toast('Could not save in this browser. Download or copy your save from the Federation Office so nothing is lost.', 'error'));
const leagues = { men: null, women: null };
function storedGender() {
  try { return localStorage.getItem('vb-dynasty-gender') === 'women' ? 'women' : 'men'; } catch { return 'men'; }
}
/** Men's and women's dynasties are two saves side by side; this switches which one you see. */
async function switchGender(g) {
  if (L && L.gender === g) return;
  if (!leagues[g]) leagues[g] = (await loadLeague(g)) || newLeague(null, g);
  L = leagues[g];
  try { localStorage.setItem('vb-dynasty-gender', g); } catch {}
  S.viewYear = L.year;
  S.day = null;
  S.release = null;
  bind();
  if (modal.open) modal.close();
  render();
}
(async () => {
  const g = storedGender();
  leagues[g] = (await loadLeague(g)) || newLeague(null, g);
  L = leagues[g];
  S.viewYear = L.year;
  bind();
  render();
})();
