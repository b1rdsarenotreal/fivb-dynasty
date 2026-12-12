// Dynasty state: nations, the yearly calendar (dated games at host venues),
// qualification, day-by-day simulation and the year rollover.
import { NATIONS, NATION_STYLE, DEFAULT_CONFEDS, DEFAULT_SETTINGS, DEFAULT_HOSTS, DEFAULT_HOST_CITIES, EVENT_DAYS, EVENT_WINDOWS } from './data.js?v=20261211220512';
import { normal, pick, shuffle, hashStr, rand } from './rng.js?v=20261211220512';
import { isFivb, initialPoints, rankingTable, snapshotRankings, refreshAllPoints, seedNation, START_BASE, computeCoefficients, fitSeed, refreshPoints, PROVISIONAL_GAMES, applyInactivity, ensureWrs, syncRankHistory } from './rankings.js?v=20261211220512';
import { makeCompetition, startCompetition, recordResult, makeDraw, RELEASE_GROUPS, poolWeekOffsets, playoffPlan, isStaged, canEdit, resetDraw, planWeekHosts, groupStandings, eventVenues } from './tournament.js?v=20261211220512';
import { specToFormat, checkSpec, formatToSpec } from './formats.js?v=20261211220512';
import { confedStages, genericStages } from './editions.js?v=20261211220512';
import { COPY_UNTIL, worldChamp, olympics, continental, challengerCup, nextOlympics, worldCupStages, grandChampionsStages, vnlCities } from './editions.js?v=20261211220512';
import { simulateGame } from './sim.js?v=20261211220512';
import { NATION_META, curveAt, existsIn, startYear, START_ORDER, suspendedIn, FORMER_CONFEDS, OLD_NC, CONFEDS } from './nations.js?v=20261211220512';
import { WORLD } from '../world.js?v=20261211220512';
import { isWorldChampYear, isOlympicYear as isOG, isConfedYear as isCY, isVolleyWorldCupYear, isGrandChampionsYear, isChallengerYear, annualLeague, eraSettings, realHost, majorName, genderWord, confedYearBefore, START_YEAR, HISTORY_END } from './era.js?v=20261211220512';

export const SAVE_VERSION = 1;
export const GAME = 'fivb-dynasty';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const deepCopy = o => JSON.parse(JSON.stringify(o));

export const isOlympicYear = isOG;
export const isWorldCupYear = isWorldChampYear; // the World Cup (type 'worldcup')
export const isConfedYear = isCY;

// ---------- dates ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function dayDate(year, day) {
  const d = new Date(Date.UTC(year, 0, day));
  return { wd: WEEKDAYS[d.getUTCDay()], mon: MONTHS[d.getUTCMonth()], dom: d.getUTCDate() };
}
export function dayLabel(year, day, { weekday = true } = {}) {
  const d = dayDate(year, day);
  return `${weekday ? d.wd + ', ' : ''}${d.mon} ${d.dom}`;
}

// ---------- creation ----------
const WORLD_BY_CODE = Object.fromEntries(WORLD.map(w => [w[0], w]));

/** Where a nation's flag colors, home city and time zone come from. */
function styleFor(code, name) {
  const meta = NATION_META[code] || {};
  const st = NATION_STYLE[code];
  const w = WORLD_BY_CODE[code];
  let orient = 'h', colors = ['#555b66', '#ffffff', '#555b66'], city = name, tz = meta.tz || null;
  if (st) { [orient, ...colors] = st.slice(0, 4); city = st[4]; }
  else if (w) { colors = w[6]; city = w[4]; tz ||= w[5]; }
  if (meta.flag) { orient = meta.flag[0]; colors = meta.flag.slice(1); }
  if (meta.city) city = meta.city;
  return { flag: { orient, colors: colors.filter(Boolean) }, city, tz };
}

/** A nation's real-history strength in a season (null for nations not in the history). */
export function historyRating(league, code, year = league.year) {
  const meta = NATION_META[code];
  if (!meta) return null;
  return curveAt(meta.curve[league.gender || 'men'], year);
}

function makeNation(league, { code, name, confed, ovr, style }) {
  const v = () => normal(league) * 3;
  const rating = {
    off: clamp(Math.round(ovr + v()), 10, 99),
    pit: clamp(Math.round(ovr + v()), 10, 99),
    def: clamp(Math.round(ovr + v()), 10, 99),
  };
  const st = style ? { flag: { orient: style[0], colors: [style[1], style[2], style[3]].filter(Boolean) }, city: style[4], tz: null } : styleFor(code, name);
  const n = {
    code,
    name,
    confed,
    flag: st.flag,
    city: st.city,
    rating,
    ratingStart: { ...rating },
    potential: ovr,
    elo: START_BASE, // match points: the base plus everything won and lost since
    seed: { pts: initialPoints(ovr) - START_BASE, year: league.year ?? DEFAULT_SETTINGS.startYear }, // starting edge
    bonuses: [],
    points: initialPoints(ovr),
  };
  if (st.tz) n.tz = st.tz;
  return n;
}

export function createLeague(seed = Date.now() % 2147483647, gender = 'men') {
  const y = START_YEAR;
  const league = {
    version: SAVE_VERSION,
    game: GAME,
    gender,
    name: `FIVB · ${genderWord(gender)} national teams`,
    rngState: seed | 0,
    year: y,
    settings: deepCopy(DEFAULT_SETTINGS),
    confeds: deepCopy(DEFAULT_CONFEDS),
    hosts: {},
    hostCities: {},
    nations: {},
    competitions: [],
    nationsLeagueCore: [],
    nlDivs: {},
    rankHistory: [],
    log: [],
    qualificationNotes: {},
  };
  for (const meta of Object.values(NATION_META)) {
    if (!existsIn(meta, y, gender)) continue;
    const ovr = Math.round(curveAt(meta.curve[gender], y));
    const n = (league.nations[meta.code] = makeNation(league, { code: meta.code, name: meta.name, confed: meta.confed, ovr }));
    n.suspended = suspendedIn(meta, y);
  }
  applyEra(league);
  startingOrder(league);
  computeCoefficients(league);
  for (const n of Object.values(league.nations)) { fitSeed(league, n); refreshPoints(league, n); }
  snapshotRankings(league, `${y} start`);
  generateYear(league);
  return league;
}

/**
 * Put the starting ranking points in the real order of the year the dynasty starts.
 * The points the curves give are kept as a set and handed out again: the teams with a
 * known place take the value for that place, the rest keep their own order around them.
 */
export function startingOrder(league) {
  const anchors = START_ORDER[league.year]?.[league.gender || 'men'];
  if (!anchors) return;
  const ns = Object.values(league.nations);
  const pts = ns.map(n => n.seed.pts).sort((a, b) => b - a);
  const free = ns.filter(n => !anchors[n.code]).sort((a, b) => b.seed.pts - a.seed.pts);
  const order = [];
  for (let pos = 1; pos <= ns.length; pos++) {
    const code = Object.keys(anchors).find(c => anchors[c] === pos && league.nations[c]);
    order.push(code ? league.nations[code] : free.shift());
  }
  let prev = Infinity;
  order.forEach((n, i) => {
    if (!n) return;
    const v = Math.min(pts[i], prev - 8); // keep the order strict after confederation weighting
    n.seed.pts = v;
    n.points = START_BASE + v;
    prev = v;
  });
}

/** Codes still able to play: a dissolved team is replaced by its successor, suspended teams drop out. */
export function liveCodes(league, codes) {
  const out = [];
  for (let c of codes) {
    let n = league.nations[c];
    for (let k = 0; n?.defunct && k < 4; k++) {
      const heir = Object.values(league.nations).find(x => x.successorOf === c);
      if (!heir) { n = null; break; }
      c = heir.code;
      n = heir;
    }
    if (n && !n.defunct && !n.suspended && !out.includes(c)) out.push(c);
  }
  return out;
}

/** The real field sizes and qualifying routes for this season (while following the era). */
export function applyEra(league) {
  Object.assign(league.settings, deepCopy(eraSettings(league.gender || 'men', Math.max(league.year, 2000))));
}

/** The format for a new edition: your saved default for this kind of event, if any, else the FIVB one. */
export function templateFormat(league, key, n, fallback) {
  const spec = league.settings.formats?.[key];
  if (spec && n >= 2 && !checkSpec(spec, n).length) return specToFormat(spec, n);
  return fallback;
}
/** Key a saved default format is stored under. */
export function templateKey(comp) {
  return comp.type === 'confed' || comp.type === 'confedqual' ? `${comp.type}:${comp.confed}` : comp.type;
}

/** Seasonal changes of the real world: teams dissolving, new teams, suspensions. */
export function applyHistory(league) {
  const y = league.year;
  const done = [];
  for (const meta of Object.values(NATION_META)) {
    const n = league.nations[meta.code];
    // A team that dissolves hands its ranking points to its successor.
    if (n && !n.defunct && meta.to != null && y > meta.to) {
      n.defunct = y - 1;
      const heir = meta.into && NATION_META[meta.into];
      if (heir && !league.nations[heir.code] && existsIn(heir, y, league.gender)) {
        const h = (league.nations[heir.code] = makeNation(league, { code: heir.code, name: heir.name, confed: heir.confed, ovr: Math.round(curveAt(heir.curve[league.gender], y)) }));
        h.elo = n.elo;
        h.wrs = ensureWrs(n);
        h.seed = { ...n.seed };
        h.bonuses = n.bonuses.map(b => ({ ...b }));
        h.successorOf = n.code;
        refreshPoints(league, h);
        done.push(`${n.name} became ${h.name}`);
      } else if (heir && league.nations[heir.code]) {
        const h = league.nations[heir.code];
        if (n.points > h.points) { h.elo = n.elo; h.wrs = ensureWrs(n); h.seed = { ...n.seed }; h.bonuses = n.bonuses.map(b => ({ ...b })); refreshPoints(league, h); }
        done.push(`${n.name} merged into ${h.name}`);
      } else done.push(`${n.name} dissolved`);
      league.nationsLeagueCore = league.nationsLeagueCore.map(c => (c === n.code && heir && league.nations[heir.code] ? heir.code : c));
    }
    // A new team joins on its starting strength.
    if (!n && existsIn(meta, y, league.gender) && startYear(meta, league.gender) === y) {
      const nn = (league.nations[meta.code] = makeNation(league, { code: meta.code, name: meta.name, confed: meta.confed, ovr: Math.round(curveAt(meta.curve[league.gender], y)) }));
      nn.admitted = y;
      fitSeed(league, nn);
      refreshPoints(league, nn);
      done.push(meta.joinText || (meta.start?.[league.gender] ? `${nn.name} fielded a ${league.gender === 'women' ? "women's" : "men's"} national team for the first time` : `${nn.name} joined the FIVB`));
    }
    const m = league.nations[meta.code];
    if (m && !m.defunct && !m.manualStatus) {
      const was = !!m.suspended;
      m.suspended = suspendedIn(meta, y);
      if (was !== m.suspended) done.push(m.suspended ? `${m.name} suspended from FIVB competition` : `${m.name} reinstated`);
    }
  }
  for (const text of done) league.log.unshift({ year: y, day: 1, kind: 'move', text });
  league.nationsLeagueCore = league.nationsLeagueCore.filter(c => league.nations[c] && !league.nations[c].defunct && !league.nations[c].suspended);
  return done;
}

export function overall(n) {
  return Math.round(0.35 * n.rating.off + 0.45 * n.rating.pit + 0.2 * n.rating.def);
}
export function overallStart(n) {
  const r = n.ratingStart || n.rating;
  return Math.round(0.35 * r.off + 0.45 * r.pit + 0.2 * r.def);
}

export function nationsInConfed(league, confedId) {
  return Object.values(league.nations).filter(n => n.confed === confedId);
}

/** A confederation by id, including ones that have since merged (for history). */
export function confedInfo(league, id) {
  return league.confeds.find(c => c.id === id) || (league.formerConfeds || []).find(c => c.id === id) || FORMER_CONFEDS.find(c => c.id === id) || null;
}

/**
 * NORCECA and the CSV become the Pan American Volleyball Confederation (id 'NC'), at the
 * start of a season: South American nations move over, the two continental Nations
 * Leagues merge league by league, and per-confederation settings are combined. Past
 * events keep their names; the CSV stays on record as a former confederation.
 */
export function mergeAmericas(league) {
  const sa = league.confeds.find(c => c.id === 'SA');
  if (!sa) return false;
  const nc = league.confeds.find(c => c.id === 'NC');
  league.formerConfeds = [...(league.formerConfeds || []), { ...sa, mergedInto: 'NC', mergedIn: league.year }];
  league.confeds = league.confeds.filter(c => c.id !== 'SA');
  if (nc) Object.assign(nc, { name: CONFEDS.find(c => c.id === 'NC').name, short: 'PAVC', champ: 'Pan American Championship', champShort: 'Pan American Championship', formerShort: nc.short || OLD_NC.short });
  for (const n of Object.values(league.nations)) if (n.confed === 'SA') { n.confed = 'NC'; n.formerConfed = 'SA'; }
  const s = league.settings;
  const sum = ['worldCupSlots', 'olympicSlots', 'lcqWorldCup', 'lcqOlympic'];
  for (const k of sum) if (s[k] && s[k].SA != null) { s[k].NC = (+s[k].NC || 0) + (+s[k].SA || 0); delete s[k].SA; }
  for (const k of ['cupDivSizes', 'cupUps', 'cupDowns', 'cupToCCs', 'confedCoefManual', 'confedQual']) if (s[k]) delete s[k].SA;
  if (s.confedQual) s.confedQual.NC = { size: 12, direct: 12, format: 'groups' };
  if (league.cups?.SA || league.cups?.NC) {
    const a = league.cups.NC?.divs || [], b = league.cups.SA?.divs || [];
    const divs = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [...(a[i] || []), ...(b[i] || [])]);
    league.cups.NC = { divs, moves: {} };
    delete league.cups.SA;
  }
  for (const k of Object.keys(league.confedHosts || {})) if (k.startsWith('SA')) delete league.confedHosts[k];
  league.coef = null;
  league.log.unshift({ year: league.year, day: 0, kind: 'move', text: 'NORCECA and the CSV merged into the Pan American Volleyball Confederation' });
  return true;
}

export function confedShort(league, id) {
  return confedInfo(league, id)?.short || id;
}

export function hostFor(league, key) {
  if (league.hosts[key] && league.nations[league.hosts[key]]) return league.hosts[key];
  const real = realHost(league.gender, key);
  if (real && league.nations[real[0]] && !league.nations[real[0]].defunct) {
    league.hosts[key] = real[0];
    league.hostCities[key] ||= real[1];
    return real[0];
  }
  const pool = rankingTable(league).slice(0, 24).map(n => n.code);
  const prefix = key.slice(0, 2);
  const prev = Object.entries(league.hosts)
    .filter(([k]) => k.startsWith(prefix))
    .sort((a, b) => b[0].localeCompare(a[0]))[0];
  const prevConfed = prev ? league.nations[prev[1]]?.confed : null;
  const options = pool.filter(c => league.nations[c].confed !== prevConfed);
  league.hosts[key] = pick(league, options.length ? options : pool);
  return league.hosts[key];
}

export function hostCity(league, key, code) {
  return league.hostCities?.[key] || league.nations[code]?.city || code;
}

/** Groups of about four, then a knockout of about half the field (a power of two). */
export function majorFormat(n) {
  if (n <= 6) return { groups: 1, koSize: n >= 4 ? 4 : 2, thirdPlace: n >= 4 };
  const groups = Math.max(2, Math.min(16, Math.round(n / 4)));
  const half = n / 2;
  let ko = 2;
  while (ko * 2 <= 32 && Math.abs(ko * 2 - half) <= Math.abs(ko - half)) ko *= 2;
  return { groups, koSize: Math.max(4, Math.min(ko, n)), thirdPlace: true };
}

/** The real format of a World Cup / Olympics: Olympics 1992-2020 two pools of six. */
export function majorFormatFor(key, n) {
  const y = +key.slice(2);
  if (key.startsWith('OG') && y <= 2020 && n === 12) return { groups: 2, koSize: 8, thirdPlace: true };
  return majorFormat(n);
}

/** Keys (WC2026, OG2028…) of the World Cups and Olympics from `from` for `years` years. */
export function majorKeys(from, years = 16) {
  const out = [];
  for (let y = from; y <= from + years; y++) {
    if (isWorldCupYear(y)) out.push(`WC${y}`);
    if (isOlympicYear(y)) out.push(`OG${y}`);
  }
  return out;
}

/** The competition for a World Cup / Olympics key, once it's on the calendar. */
export function majorComp(league, key) {
  return league.competitions.find(c => c.id === `${key.slice(2)}-${key.slice(0, 2)}`) || null;
}

/** Can a World Cup / Olympics still change host or size? (Not once it has started.) */
export function majorOpen(league, key) {
  const c = majorComp(league, key);
  return !c || (c.status === 'scheduled' && !c.matches.length);
}

/** Apply changed hosts or tournament sizes to a World Cup / Olympics that hasn't started: new field and format. */
export function refreshMajors(league) {
  let n = 0;
  for (const key of majorKeys(league.year, 1)) {
    const c = majorComp(league, key);
    if (!c || !majorOpen(league, key)) continue;
    const host = hostFor(league, key);
    const city = hostCity(league, key, host);
    const entrants = qualifyFor(league, key, host);
    if (host === c.host && city === c.city && entrants.length === c.entrants.length && entrants.every(e => c.entrants.includes(e))) continue;
    c.host = host;
    c.city = city;
    c.entrants = entrants;
    const keep = c.format.custom ? c.format : null;
    c.format = keep || { ...c.format, ...majorFormatFor(key, c.entrants.length) };
    delete c.format.bracket;
    c.draw = null; c.groups = []; c.matches = []; c.koRounds = []; c.koStart = null; c.seq = 0;
    n++;
  }
  return n;
}

function confedFormat(n) {
  const groups = Math.max(1, Math.floor(n / 4));
  return { groups, koSize: groups >= 3 ? 8 : 4, thirdPlace: true, classification: true };
}

export function majorKey(y) {
  if (isWorldCupYear(y)) return `WC${y}`;
  if (isOlympicYear(y)) return `OG${y}`;
  return null;
}

const QUAL_DAYS = { ccqual: 100, confedqual: 30, lcq: 340, confedqualSameYear: 30 }; // Olympic qualification in December
const QUAL_LEAD = 12; // a same-year qualifier must start at least this many days before its championship
const WINDOW_LENGTH = { confedcup: 7, ccqual: 5, confedqualSameYear: 6, confed: 9, confedqual: 6 }; // rough days an event lasts

/** The window (first and last day) for a kind of confederation event. */
export function eventWindow(league, kind) {
  const w = league.settings.windows?.[kind] || EVENT_WINDOWS[kind];
  return [Math.min(w[0], w[1]), Math.max(w[0], w[1])];
}

/**
 * Opening days for side-by-side confederation events: each confederation picks
 * its own dates inside the window, in an order that changes from year to year.
 */
export function windowStarts(league, y, kind, ids) {
  const [a, b] = eventWindow(league, kind);
  const order = ids.slice().sort((x, z) => hashStr(`${y}-${kind}-${x}`) - hashStr(`${y}-${kind}-${z}`));
  const span = Math.max(0, b - a - (WINDOW_LENGTH[kind] || 5));
  const out = {};
  order.forEach((id, i) => (out[id] = order.length === 1 ? a : a + Math.round((i * span) / (order.length - 1))));
  return out;
}

function qualFormat(n, places) {
  // Groups of about four; a final when one place is at stake among 8+.
  if (n <= 3) return { groups: 1, koSize: 0, thirdPlace: false };
  if (places === 1 && n >= 8) return { groups: 2, koSize: 2, thirdPlace: false };
  const groups = Math.max(1, Math.round(n / 4));
  return { groups, koSize: 0, thirdPlace: false };
}

/** A format object for a staged (real) event. */
export function stagedFormat(stages, n) {
  const s0 = stages[0];
  const koSt = stages.find(x => x.type === 'ko');
  let ko = 0;
  if (koSt) {
    const prev = stages[stages.indexOf(koSt) - 1];
    const per = prev?.pools || 1;
    ko = koSt.from.reduce((a, f) => a + (f.fill || (f.top ? f.top * per : f.pos ? per : f.best ? f.best.n : f.winners ? per : f.host ? 0 : 0)), 0);
    if (koSt.from.some(f => f.fill)) ko = Math.max(...koSt.from.map(f => f.fill || 0));
    ko = 2 ** Math.ceil(Math.log2(Math.max(2, Math.min(ko || 4, n))));
  }
  return { groups: s0.type === 'weeks' ? 1 : s0.pools || 1, pools: s0.type === 'weeks', koSize: ko, thirdPlace: true, stages: JSON.parse(JSON.stringify(stages)) };
}

const ACTIVE = (league, c) => league.nations[c] && !league.nations[c].defunct && !league.nations[c].suspended;

/**
 * Who plays in each division of the yearly league this season. Membership carries over
 * from last season (with the moves made at the end of it); new or bigger divisions are
 * filled from the world ranking, smaller ones drop their lowest finishers.
 */
function annualMembers(league, al, table) {
  const prev = league.nlDivs || {};
  const used = new Set();
  if (al.divisions.length === 1 && league.settings.nationsLeagueSize) al.divisions[0].size = Math.max(4, +league.settings.nationsLeagueSize);
  const out = {};
  const lastPlace = {};
  const y = league.year;
  for (const c of league.competitions.filter(x => x.year === y - 1 && (x.type === 'nationsleague' || x.type === 'nlgroup'))) c.placements.forEach((code, i) => (lastPlace[code] = (c.division || 1) * 100 + i));
  // Teams promoted into a division (the Challenger Cup winner) earned their place: a smaller
  // division drops its lowest finishers, never the newcomers.
  for (const [d, list] of Object.entries(prev)) for (const code of list) if (lastPlace[code] == null || Math.floor(lastPlace[code] / 100) > +d) lastPlace[code] = +d * 100 - 1;
  for (const d of al.divisions) {
    let m = liveCodes(league, prev[d.div] || []).filter(c => !used.has(c));
    if (m.length > d.size) {
      m.sort((a, b) => (lastPlace[a] ?? 999) - (lastPlace[b] ?? 999) || league.nations[b].points - league.nations[a].points);
      m = m.slice(0, d.size);
    }
    for (const c of table) { if (m.length >= d.size) break; if (!m.includes(c) && !used.has(c) && !al.divisions.some(x => x.div < d.div && (out[x.div] || []).includes(c))) m.push(c); }
    m.forEach(c => used.add(c));
    out[d.div] = m;
  }
  // Lower divisions can't hold teams that moved up.
  return out;
}

function buildAnnual(league, al, y, table) {
  const divs = annualMembers(league, al, table);
  league.nlDivs = divs;
  league.nationsLeagueCore = divs[1].slice();
  if (al.rule === 'challenger' && al.core && (!league.vnlCore || !league.vnlCore.length)) league.vnlCore = divs[1].slice().sort((a, b) => league.nations[b].points - league.nations[a].points).slice(0, al.core);
  if (al.rule !== 'challenger' || !al.core) league.vnlCore = [];
  const comps = [];
  for (const d of al.divisions) {
    const members = divs[d.div];
    if (members.length < 3) continue;
    const vnlFormat = templateFormat(league, 'nationsleague', members.length, stagedFormat(d.stages, members.length));
    const id = d.div === 1 ? `${y}-NL` : `${y}-NL${d.div}`;
    const finalsHost = d.finalsHost && members.includes(d.finalsHost) ? d.finalsHost : !d.finalsHost ? pick(league, members.slice().sort((a, b) => league.nations[b].points - league.nations[a].points).slice(0, Math.min(4, members.length))) : null;
    const c = makeCompetition({
      id, type: d.div === 1 ? 'nationsleague' : 'nlgroup', name: `${y} ${al.name}${al.divisions.length > 1 ? ` · Group ${d.div}` : ''}`, short: d.div === 1 ? al.short : `${al.short} G${d.div}`, year: y,
      start: al.start, entrants: members, format: d.div === 1 ? vnlFormat : stagedFormat(d.stages, members.length),
    });
    if (d.bubble) { c.host = d.bubble[0]; c.city = d.bubble[1]; }
    c.division = d.div;
    c.finalsHost = finalsHost;
    c.finalsCity = d.finalsCity && (finalsHost === d.finalsHost || !finalsHost) ? d.finalsCity : finalsHost ? league.nations[finalsHost].city : d.finalsCity;
    if (!finalsHost && d.finalsHost && league.nations[d.finalsHost]) c.finalsVenueCode = d.finalsHost;
    planWeekHosts(league, c);
    comps.push(c);
  }
  return comps;
}

/** The VNL's preliminary round is over (every pool match played). */
export function vnlPrelimDone(league, nl) {
  if (nl.status === 'done') return true;
  const pre = nl.matches.filter(m => !m.ko && (nl.groups[m.group]?.stage ?? 0) === 0);
  return pre.length > 0 && pre.every(m => m.result);
}

/** The VNL team going down: last in the preliminary round table. */
export function vnlRelegated(league, nl) {
  if (!nl || !vnlPrelimDone(league, nl)) return null;
  const gi = nl.groups.findIndex(g => (g.stage ?? 0) === 0);
  if (gi < 0) return nl.placements?.[nl.placements.length - 1] || null;
  const rows = nl.groups.filter(g => (g.stage ?? 0) === 0).length > 1
    ? nl.groups.map((g, i) => i).filter(i => (nl.groups[i].stage ?? 0) === 0).flatMap(i => groupStandings(league, nl, i))
    : groupStandings(league, nl, gi);
  return nl.status === 'done' ? nl.placements[nl.placements.length - 1] : rows[rows.length - 1]?.code || null;
}

/** First day after the VNL's preliminary round (the Challenger Cup is played then). */
function vnlPrelimEnd(league, y, nl = findCompetition(league, `${y}-NL`)) {
  const ws = nl?.format?.stages?.find(s => s.type === 'weeks');
  if (!nl || !ws) return null;
  return nl.start + ((ws.weeks || 3) - 1) * (ws.every || 7) + (ws.perWeek || (ws.pool || 4) - 1);
}

/** This season's Challenger Cup (its field is set once the continental League As finish). */
function buildChallenger(league, y, nl = findCompetition(league, `${y}-NL`)) {
  const s = league.settings;
  const cc = s.challengerCup !== false ? challengerCup(league.gender || 'men', y) : null;
  if (!cc) return null;
  const hostOk = cc.host && ACTIVE(league, cc.host); // hosting doesn't earn a place: the field is set on merit
  const size = Math.max(2, s.challengerSize || cc.size);
  // With the VNL's relegated team in the field, it's played just after the VNL's preliminary round.
  const after = s.challengerRelegated !== false ? vnlPrelimEnd(league, y, nl) : null;
  const start = after ? Math.max(cc.start, after + 2) : cc.start;
  const c = makeCompetition({
    id: `${y}-CC`, type: 'challenger', name: `${y} FIVB Volleyball Challenger Cup`, short: 'Challenger Cup', year: y,
    host: hostOk ? cc.host : null, city: hostOk ? cc.city : null, start, entrants: [], direct: [], lazy: 'cc',
    format: templateFormat(league, 'challenger', size, size === 8 ? cc.format : stagedFormat(genericStages(size), size)),
  });
  c.fieldSize = size;
  c.realCity = cc.city;
  return c;
}

/** Apply changed Challenger Cup settings (size, date) to this season's cup if it hasn't started. */
export function refreshChallenger(league) {
  const y = league.year;
  const old = findCompetition(league, `${y}-CC`);
  if (!old || old.status !== 'scheduled' || old.matches.length || old.entrantsResolved) return false;
  const fresh = buildChallenger(league, y);
  if (!fresh) return false;
  if (fresh.fieldSize === old.fieldSize && fresh.start === old.start) return false;
  Object.assign(old, { fieldSize: fresh.fieldSize, start: fresh.start, format: fresh.format, entrants: [], draw: null });
  return true;
}

/** Older saves: switch on the continental Nations Leagues and the Challenger Cup, this
 *  season too if their spring window hasn't opened yet (otherwise from next season). */
function adoptPyramid(league) {
  const y = league.year;
  if (!league.competitions.some(c => c.year === y && c.type === 'nationsleague')) return;
  const day = nextDay(league) ?? 0;
  if (day >= eventWindow(league, 'confedcup')[0]) return;
  if (!league.competitions.some(c => c.type === 'confedcup' && c.year === y)) league.competitions.push(...buildCups(league, y, league.nationsLeagueCore));
  if (!findCompetition(league, `${y}-CC`)) { const c = buildChallenger(league, y); if (c) league.competitions.push(c); }
}

/** One qualifying tournament per confederation for the next World Cup (pool winners qualify). */
function buildWcq(league, y, spec, key) {
  const out = [];
  const starts = windowStarts(league, y, 'wcq', league.confeds.map(c => c.id));
  for (const cf of league.confeds) {
    const slots = spec.slots[cf.id] || 0;
    if (!slots) continue;
    const members = rankingTable(league, cf.id).map(n => n.code);
    if (members.length <= slots + 2) continue; // everyone (or nearly) goes: no qualifier, ranking decides
    const size = Math.min(members.length, slots * 4);
    const groups = Math.max(1, Math.min(slots, Math.floor(size / 3)));
    const q = makeCompetition({
      id: `${y}-WCQ-${cf.id}`, type: 'wcq', name: `${y} ${cf.short} World Cup Qualification`, short: `${cf.short} WC Qualifiers`, year: y,
      confed: cf.id, start: starts[cf.id], entrants: [], lazy: 'wcq', places: slots, qualifiesFor: key,
      format: { groups, koSize: 0, thirdPlace: false, groupHosts: true },
    });
    q.fieldSize = size;
    out.push(q);
  }
  return out;
}

/** Continental Olympic qualifiers (one place each), early in the Olympic year. */
function buildCoqt(league, y, key) {
  const out = [];
  const sizes = { EU: 8, AS: 8, NC: 8, SA: 4, AF: 6 };
  for (const cf of league.confeds) {
    const members = rankingTable(league, cf.id).length;
    const size = Math.min(sizes[cf.id] || 6, members);
    if (size < 2) continue;
    const format = size >= 8 ? stagedFormat([{ type: 'pools', pools: 2, legs: 1, venue: 'host' }, { type: 'ko', from: [{ top: 2 }], third: false }], size) : { groups: 1, koSize: 0, thirdPlace: false };
    const q = makeCompetition({
      id: `${y}-COQT-${cf.id}`, type: 'coqt', name: `${y} ${cf.short} Olympic Qualification Tournament`, short: `${cf.short} Olympic Qualifier`, year: y,
      confed: cf.id, start: EVENT_DAYS.coqt + (cf.id === 'EU' ? 0 : 2), entrants: [], lazy: 'coqt', places: 1, qualifiesFor: key, format,
    });
    q.fieldSize = size;
    out.push(q);
  }
  return out;
}

export function generateYear(league) {
  const y = league.year;
  const s = league.settings;
  const g = league.gender || 'men';
  const comps = [];
  // Formats and sizes are yours to change (Federation Office / Format tab); the FIVB defaults are set when a dynasty starts.
  const table = rankingTable(league).map(n => n.code);
  for (const n of Object.values(league.nations)) n.ratingStart = { ...n.rating };
  computeCoefficients(league);
  refreshAllPoints(league);

  // The yearly league (World League / Grand Prix, then the VNL), with its lower groups in 2014-2017.
  const al = annualLeague(g, y);
  if (al) comps.push(...buildAnnual(league, al, y, table));

  // Continental Nations Leagues (League A, B, C…) for every nation outside the VNL; the top
  // of each League A go to the Challenger Cup, whose winner joins next year's VNL.
  if (s.cups) comps.push(...buildCups(league, y, league.nationsLeagueCore));
  const ccComp = al ? buildChallenger(league, y, comps.find(c => c.id === `${y}-NL`)) : null;
  if (ccComp) comps.push(ccComp);

  // Continental championships.
  if (isConfedYear(y)) {
    const target = majorKey(y + 1);
    if (target) hostFor(league, target);
    const starts = windowStarts(league, y, 'confed', league.confeds.map(cf => cf.id));
    for (const cf of league.confeds) comps.push(...buildConfedChampionship(league, cf, y, table, target, 0, starts[cf.id]));
  }
  // Qualifiers for next year's championships (where the field is smaller than the confederation).
  if (isConfedYear(y + 1)) {
    for (const cf of league.confeds) {
      const q = buildConfedQual(league, cf, y, table);
      if (q) comps.push(q);
    }
  }

  // World Cup and Olympics.
  for (const isWC of [true, false]) {
    if (isWC ? !isWorldCupYear(y) : !isOlympicYear(y)) continue;
    const key = isWC ? `WC${y}` : `OG${y}`;
    const spec = majorSpec(league, key);
    const host = hostFor(league, key);
    const entrants = qualifyFor(league, key, host);
    const base = spec?.stages && entrants.length === spec.size ? stagedFormat(spec.stages, entrants.length) : majorFormatFor(key, entrants.length);
    const mc = makeCompetition({
      id: `${y}-${isWC ? 'WC' : 'OG'}`, type: isWC ? 'worldcup' : 'olympics', name: majorName(isWC ? 'worldcup' : 'olympics', g, y),
      short: isWC ? 'World Cup' : 'Olympics', year: y, host, city: hostCity(league, key, host), start: isWC ? EVENT_DAYS.worldcup : EVENT_DAYS.olympics,
      entrants, format: templateFormat(league, isWC ? 'worldcup' : 'olympics', entrants.length, base),
    });
    if (league.coHosts?.[key]?.length) mc.coHosts = league.coHosts[key].map(h => ({ ...h }));
    comps.push(mc);
  }

  // FIVB World Cup (Japan, the autumn before an Olympics) and World Grand Champions Cup (Japan, the year after).
  if (isVolleyWorldCupYear(y) && league.nations.JPN) {
    const og = olympics(nextOlympics(y + 1));
    const places = og?.feeder?.from === 'vwc' && og.feeder.year === y ? og.feeder.places : 0;
    comps.push(makeCompetition({
      id: `${y}-VWC`, type: 'vwc', name: majorName('vwc', g, y), short: 'World Cup', year: y, host: 'JPN', city: league.nations.JPN.city,
      start: EVENT_DAYS.vwc, entrants: [], lazy: 'vwc', places, qualifiesFor: places ? `OG${nextOlympics(y + 1)}` : null,
      format: stagedFormat(worldCupStages(), 12),
    }));
  }
  if (isGrandChampionsYear(y) && league.nations.JPN) {
    comps.push(makeCompetition({
      id: `${y}-GCC`, type: 'gcc', name: majorName('gcc', g, y), short: 'Grand Champions Cup', year: y, host: 'JPN', city: league.nations.JPN.city,
      start: EVENT_DAYS.gcc, entrants: [], lazy: 'gcc', format: stagedFormat(grandChampionsStages(), 6),
    }));
  }

  // World Cup qualifying, the year before.
  if (isWorldCupYear(y + 1)) {
    const spec = majorSpec(league, `WC${y + 1}`);
    if (spec?.route === 'wcq') { hostFor(league, `WC${y + 1}`); comps.push(...buildWcq(league, y, spec, `WC${y + 1}`)); }
  }
  // Olympic qualifying held this season (continental qualifiers; the world qualification tournament).
  for (const oy of [y, y + 1, y + 2]) {
    if (!isOlympicYear(oy)) continue;
    const og = olympics(oy);
    const key = `OG${oy}`;
    if (og.confed?.from === 'coqt' && og.confed.year === y) { hostFor(league, key); comps.push(...buildCoqt(league, y, key)); }
    // The Olympic Qualification Tournament: in December of the year before the Games.
    if ((og.wqt ? og.wqt.year : oy - 1) === y) {
      hostFor(league, key);
      const lcq = buildLcq(league, y, key);
      if (lcq) { if (og.wqt) lcq.start = og.wqt.day; comps.push(lcq); }
    }
  }
  league.competitions.push(...comps);
  // Changes you made from last season's preview (hosts, pool cities, format).
  for (const c of comps) {
    const plan = league.plans?.[c.id];
    if (!plan) continue;
    try { editEvent(league, c, plan); } catch (e) { league.log.unshift({ year: y, day: 0, kind: 'note', text: `${c.name}: your planned changes couldn't be applied (${e.message})` }); }
    delete league.plans[c.id];
  }
  return comps;
}

/** The real (or, after COPY_UNTIL, your) rules for a World Cup / Olympics. */
export function majorSpec(league, key) {
  const y = +key.slice(2);
  const s = league.settings;
  if (key.startsWith('WC')) {
    const spec = worldChamp(league.gender, y);
    if (!spec) return null;
    const size = league.majorSize?.[key] || s.worldCupSize || spec.size;
    return { ...spec, size, slots: s.worldCupSlots || spec.slots, stages: size === spec.size ? spec.stages : null };
  }
  const spec = olympics(y);
  if (!spec) return null;
  const size = league.majorSize?.[key] || s.olympicsSize || 12;
  const wqt = s.olympicWqt?.places != null && spec.wqt ? { ...spec.wqt, places: +s.olympicWqt.places, pools: +s.olympicWqt.pools || spec.wqt.pools, poolSize: +s.olympicWqt.poolSize || spec.wqt.poolSize } : spec.wqt;
  return { ...spec, size, ranking: s.olympicRanking != null ? +s.olympicRanking : spec.ranking, wqt: wqt?.places ? wqt : null, stages: size === 12 ? spec.stages : null };
}

/** A continental championship's format: your saved default, else the usual one for its size. */
function confedChampFormat(league, cfId, size, spec) {
  const base = spec?.stages && size === spec.size ? stagedFormat(spec.stages, size) : size >= 4 ? stagedFormat(confedStages(cfId, size), size) : confedFormat(size);
  return templateFormat(league, `confed:${cfId}`, size, base);
}

/** A confederation's qualifying rules (championship size, automatic places, format). */
export function confedQualRules(league, cfId) {
  const s = league.settings;
  const r = s.confedQual?.[cfId] || {};
  const size = Math.max(4, Math.min(32, +r.size || s.confedMaxEntrants));
  return { size, direct: Math.max(0, Math.min(size, r.direct != null ? +r.direct : s.confedDirect)), format: ['playoff', 'playoffs'].includes(r.format) ? r.format : 'groups' };
}

/** How next year's championship field is made for a confederation of n members. */
export function confedQualPlan(league, cfId, members) {
  const { size, direct, format } = confedQualRules(league, cfId);
  if (members <= size) return { size: members, direct: members, places: 0, pool: 0, format, groups: 0 };
  const d = Math.min(direct, size);
  const places = size - d;
  const pool = members - d;
  if (!places) return { size, direct: d, places: 0, pool, format, groups: 0 };
  const groups = Math.max(1, Math.round(pool / 4));
  const ko = 2 * places;
  if (format === 'playoffs') {
    const pp = playoffPlan(places, groups);
    return { size, direct: d, places, pool, groups, format: 'playoffs', koSize: 0, rows: pp.rows, groupPlaces: pp.direct, playoffPlaces: pp.left, playoffSize: pp.size };
  }
  const playoff = format === 'playoff' && [2, 4, 8, 16].includes(ko) && ko <= pool;
  return { size, direct: d, places, pool, groups, format: playoff ? 'playoff' : 'groups', koSize: playoff ? ko : 0 };
}

/**
 * A confederation championship (odd years). Its field comes from last year's
 * qualifiers; when there were none (the first edition, or rules changed since),
 * a same-year qualifying round is played in the spring if the rules need one.
 */
export function buildConfedChampionship(league, cf, y, table = rankingTable(league).map(n => n.code), target = majorKey(y + 1), fromDay = 0, champStart = null, spec = continental(league.gender, cf.id, y), { ignorePrior = false } = {}) {
  champStart ??= windowStarts(league, y, 'confed', league.confeds.map(c => c.id))[cf.id];
  const members = table.filter(c => league.nations[c].confed === cf.id);
  if (members.length < 4 || (['EU', 'AS', 'NC', 'SA', 'AF'].includes(cf.id) && !spec)) return [];
  const out = [];
  const prior = ignorePrior ? null : league.competitions.find(c => c.id === `${y - 1}-CQ-${cf.id}` && c.status === 'done');
  const rules = confedQualRules(league, cf.id);
  let entrants;
  let lazy = null;
  let size;
  if (prior) {
    size = prior.direct.length + prior.qualified.length;
    entrants = liveCodes(league, [...prior.direct, ...prior.qualified]).filter(c => league.nations[c]?.confed === cf.id);
    for (const c of members) { if (entrants.length >= size) break; if (!entrants.includes(c)) entrants.push(c); }
  } else if (spec && rules.direct >= Math.min(rules.size, members.length)) {
    // Open championships: the set number of teams (as many as the confederation has).
    size = Math.min(confedQualRules(league, cf.id).size || spec.size, members.length);
    entrants = members.slice(0, size);
  } else {
    const plan = confedQualPlan(league, cf.id, members.length);
    size = Math.min(plan.size, members.length);
    const start = Math.max(windowStarts(league, y, 'confedqualSameYear', league.confeds.map(c => c.id))[cf.id], fromDay);
    const lead = QUAL_LEAD + (plan.format === 'playoffs' ? 15 : 0); // playoffs come two weeks after the groups
    const q = plan.places && start <= champStart - lead ? buildConfedQual(league, cf, y, table, { sameYear: true, start }) : null;
    if (q) {
      out.push(q);
      entrants = q.direct.slice();
      lazy = 'cf';
    } else entrants = members.slice(0, Math.min(size, members.length));
  }
  // The host you picked; otherwise the real host of that edition (it qualifies automatically);
  // otherwise one of the leading entrants (or, with no automatic places, named once the
  // qualifiers have set the field).
  const chosen = confedHost(league, cf.id, y);
  const realHost = spec?.host && members.includes(spec.host) && (!chosen || chosen === spec.host) ? spec.host : null;
  if (realHost && !lazy && !entrants.includes(realHost)) entrants = [realHost, ...entrants].slice(0, Math.max(size, 1));
  if (realHost) { league.confedHosts ||= {}; league.confedHosts[`${cf.id}${y}`] ||= realHost; }
  if (chosen && !prior && !lazy && members.includes(chosen) && !entrants.includes(chosen)) entrants = [chosen, ...entrants].slice(0, Math.max(size, 1));
  const host = realHost && (entrants.includes(realHost) || lazy) ? realHost : chosen && entrants.includes(chosen) ? chosen : entrants.length ? pick(league, entrants.slice(0, Math.min(8, entrants.length))) : null;
  const city = host && host === spec?.host && spec.city ? spec.city : host ? league.nations[host].city : spec?.city || null;
  const champ = makeCompetition({
    id: `${y}-CF-${cf.id}`, type: 'confed', name: `${y} ${genderWord(league.gender)} ${cf.champ || cf.short + ' Championship'}`, short: cf.champShort || `${cf.short} Championship`, year: y,
    confed: cf.id, host, city, start: champStart, entrants, format: confedChampFormat(league, cf.id, size, spec), qualifiesFor: target,
    lazy, direct: lazy ? entrants.slice() : null,
  });
  champ.fieldSize = size;
  out.push(champ);
  return out;
}

// ---------- confederation championship hosts ----------
/** The host you chose for a confederation's championship in a given year (or null). */
export function confedHost(league, cfId, year) {
  const h = league.confedHosts?.[`${cfId}${year}`];
  return h && h !== 'auto' && league.nations[h]?.confed === cfId ? h : null;
}

/**
 * Championship hosts still to be chosen: one for every confederation whose qualifying
 * for a coming championship hasn't started. Each comes with the day it is needed by.
 */
export function hostDecisions(league) {
  const out = [];
  for (const q of league.competitions) {
    if (q.type !== 'confedqual' || q.year !== league.year || q.status !== 'scheduled' || q.matches.some(m => m.result)) continue;
    const year = +q.qualifiesFor.split('-')[0];
    if (league.confedHosts?.[`${q.confed}${year}`]) continue;
    out.push({ cf: q.confed, year, qual: q.id, champ: q.qualifiesFor, by: q.start });
  }
  return out.sort((a, b) => a.by - b.by);
}

/**
 * Name a confederation championship's host ('auto' lets the federation pick). The host
 * takes one of the automatic places, so this year's qualifying for it is rebuilt if it
 * hasn't started; a championship already on the calendar takes the new host if it hasn't started.
 */
export function setConfedHost(league, cfId, year, code) {
  league.confedHosts ||= {};
  const real = continental(league.gender, cfId, year)?.host;
  if (code === 'auto' && real && league.nations[real]?.confed === cfId && !league.nations[real].defunct) code = real; // the federation keeps the real host
  if (code === 'auto') {
    const last = league.competitions.filter(c => c.type === 'confed' && c.confed === cfId && c.status === 'done').sort((a, b) => b.year - a.year)[0];
    const members = rankingTable(league, cfId).map(n => n.code).filter(c => !league.nations[c].provisional);
    const top = (last ? last.placements.filter(c => members.includes(c)) : members).slice(0, 4);
    code = pick(league, top.length ? top : members);
  }
  league.confedHosts[`${cfId}${year}`] = code;
  const q = league.competitions.find(c => c.type === 'confedqual' && c.confed === cfId && c.qualifiesFor === `${year}-CF-${cfId}`);
  if (q && q.status === 'scheduled' && !q.matches.some(m => m.result)) {
    const cf = league.confeds.find(c => c.id === cfId);
    const fresh = buildConfedQual(league, cf, q.year, undefined, { sameYear: q.year === year, start: q.start });
    // Rebuilt in place, so anything holding the event keeps the same object.
    if (fresh) { for (const k of Object.keys(q)) delete q[k]; Object.assign(q, fresh); }
    else league.competitions.splice(league.competitions.indexOf(q), 1);
    const ch = findCompetition(league, `${year}-CF-${cfId}`);
    if (ch && ch.lazy === 'cf' && ch.status === 'scheduled') { ch.direct = fresh ? fresh.direct.slice() : ch.direct; ch.entrants = ch.direct.slice(); ch.entrantsResolved = false; }
  }
  const ch = findCompetition(league, `${year}-CF-${cfId}`);
  if (ch && ch.status === 'scheduled' && !ch.matches.length) {
    ch.host = code;
    ch.city = league.nations[code].city;
    if (!ch.lazy && !ch.entrants.includes(code)) ch.entrants = [code, ...ch.entrants].slice(0, ch.entrants.length);
  }
  return code;
}

/** Build one confederation's championship qualifiers (or null if everyone goes straight in). */
export function buildConfedQual(league, cf, y, table = rankingTable(league).map(n => n.code), { sameYear = false, start = null } = {}) {
  start ??= windowStarts(league, y, 'confedqual', league.confeds.map(c => c.id))[cf.id];
  const members = table.filter(c => league.nations[c].confed === cf.id);
  const plan = confedQualPlan(league, cf.id, members.length);
  if (!plan.places) return null;
  // Automatic places go to the best finishers at the last championship; ranking fills any gap
  // (the first edition, or nations that have since left the confederation).
  const target = sameYear ? y : y + 1;
  const last = league.competitions.filter(c => c.type === 'confed' && c.confed === cf.id && c.status === 'done' && c.year < target).sort((a, b) => b.year - a.year)[0];
  const direct = [];
  const directBy = {};
  // The host takes the first automatic place: the one you picked, else the real host of that edition.
  const realHost = continental(league.gender, cf.id, target)?.host;
  const chosen = confedHost(league, cf.id, target) || (realHost && members.includes(realHost) ? realHost : null);
  if (chosen && members.includes(chosen)) { direct.push(chosen); directBy[chosen] = { by: 'host' }; }
  const autoPlaces = Math.max(plan.direct, direct.length);
  if (last) for (const code of last.placements) {
    if (direct.length >= autoPlaces) break;
    if (members.includes(code) && !direct.includes(code)) { direct.push(code); directBy[code] = { by: 'finish', place: last.placements.indexOf(code) + 1, year: last.year }; }
  }
  for (const code of members) {
    if (direct.length >= autoPlaces) break;
    if (!direct.includes(code)) { direct.push(code); directBy[code] = { by: 'rank' }; }
  }
  const pool = members.filter(c => !direct.includes(c));
  const places = Math.max(0, plan.size - direct.length);
  if (!places) return null;
  const groupsOnly = plan.format === 'groups' || plan.format === 'playoffs'; // each group at its top-ranked nation's home
  const host = groupsOnly ? null : pick(league, pool.slice(0, Math.min(4, pool.length)));
  return makeCompetition({
    id: `${y}-CQ-${cf.id}`, type: 'confedqual', name: `${y} ${cf.champ || cf.short + ' Championship'} Qualifiers`, short: `${cf.short} Qualifiers`,
    year: y, confed: cf.id, host, city: host ? league.nations[host].city : null, start, entrants: pool, direct,
    format: { groups: plan.groups, koSize: plan.koSize, thirdPlace: false, groupHosts: groupsOnly, ...(plan.format === 'playoffs' ? { playoffs: true } : {}) },
    places, qualifiesFor: `${sameYear ? y : y + 1}-CF-${cf.id}`,
    directBy, directFrom: last?.id || null,
  });
}

/**
 * Apply changed qualifying rules to everything not yet under way: next year's
 * qualifiers in even years; in odd years, championships (and their same-year
 * qualifiers) whose field wasn't settled by last year's qualifying.
 * Returns the number of confederations rebuilt.
 */
export function refreshConfedQuals(league, only = null, { force = false } = {}) {
  const y = league.year;
  const table = rankingTable(league).map(n => n.code);
  const untouched = c => !c || (c.status === 'scheduled' && !c.matches.some(m => m.result));
  const remove = c => { if (c) league.competitions.splice(league.competitions.indexOf(c), 1); };
  const late = !isConfedYear(y) && qualWindowPassed(league); // decided before anything is removed
  const today = nextDay(league);
  let n = 0;
  for (const cf of league.confeds) {
    if (only && !only.includes(cf.id)) continue;
    const qid = `${y}-CQ-${cf.id}`;
    const q = league.competitions.find(c => c.id === qid);
    if (!isConfedYear(y)) {
      if (!untouched(q)) continue;
      remove(q);
      n++;
      // Past this year's qualifying window: next season's championship holds its qualifiers
      // in January instead (so nothing is squeezed in from today's date).
      if (late) continue;
      const win = windowStarts(league, y, 'confedqual', league.confeds.map(c => c.id))[cf.id];
      const nq = buildConfedQual(league, cf, y, table, { start: Math.max(win, today ?? win) });
      if (nq) league.competitions.push(nq);
      continue;
    }
    const champ = league.competitions.find(c => c.id === `${y}-CF-${cf.id}`);
    // Qualifiers played last season (held the year before the championship) count the same.
    const prior = findCompetition(league, `${y - 1}-CQ-${cf.id}`);
    if (champ && untouched(champ) && !q && prior?.status === 'done') {
      const rules = confedQualRules(league, cf.id);
      const members = table.filter(c => league.nations[c].confed === cf.id);
      const size = Math.min(rules.size, members.length);
      const host = champ.host && members.includes(champ.host) ? [champ.host] : [];
      const ent = [...host, ...earnedOrder(league, cf.id, y).filter(c => !host.includes(c))];
      for (const c of members) { if (ent.length >= size) break; if (!ent.includes(c)) ent.push(c); }
      champ.lazy = null; champ.entrants = ent.slice(0, size); champ.fieldSize = size;
      champ.format = confedChampFormat(league, cf.id, size, continental(league.gender, cf.id, y));
      resetDraw(champ);
      n++;
      continue;
    }
    if (champ && untouched(champ) && q && !untouched(q)) {
      // This year's qualifiers are already played: the championship takes the new size, its
      // field topped up (or cut) from the qualifiers' order of finish and the world ranking.
      const rules = confedQualRules(league, cf.id);
      const members = table.filter(c => league.nations[c].confed === cf.id);
      const size = Math.min(rules.size, members.length);
      const order = q.status === 'done' ? earnedOrder(league, cf.id, y) : liveCodes(league, [...(q.direct || []), ...q.entrants]);
      const host = champ.host && members.includes(champ.host) ? [champ.host] : [];
      const ent = [...host, ...order.filter(c => !host.includes(c))];
      for (const c of members) { if (ent.length >= size) break; if (!ent.includes(c)) ent.push(c); }
      if (q.status !== 'done') { q.places = Math.max(0, size - (q.direct || []).length); champ.fieldSize = size; champ.direct = (q.direct || []).slice(); champ.entrantsResolved = false; champ.entrants = champ.direct.slice(); }
      else { champ.lazy = null; champ.entrants = ent.slice(0, size); champ.fieldSize = size; }
      champ.format = confedChampFormat(league, cf.id, size, continental(league.gender, cf.id, y));
      resetDraw(champ);
      n++;
      continue;
    }
    // A missing championship (lost to an earlier bug) is rebuilt too.
    if (champ && (!untouched(champ) || !untouched(q))) continue;
    if (!force && champ && league.competitions.some(c => c.id === `${y - 1}-CQ-${cf.id}` && c.status === 'done')) continue; // field already earned
    const target = champ ? champ.qualifiesFor : majorKey(y + 1);
    // Build first, then swap in, so a failure can never leave the confederation without its championship.
    const built = buildConfedChampionship(league, cf, y, table, target, nextDay(league) ?? 0, champ?.start ?? null, undefined, { ignorePrior: force });
    if (!built.length) continue;
    remove(q);
    remove(champ);
    league.competitions.push(...built);
    n++;
  }
  deferLateQualifiers(league);
  return n;
}

/**
 * A championship's field in the order it was earned: the seeded nations, then the
 * qualifiers, then the rest of the qualifying event's finishers (this season's or last's).
 */
export function earnedOrder(league, cfId, y) {
  const q = [`${y}-CQ-${cfId}`, `${y - 1}-CQ-${cfId}`].map(id => findCompetition(league, id)).find(c => c && c.status === 'done' && c.qualifiesFor === `${y}-CF-${cfId}`);
  if (!q) return [];
  return liveCodes(league, [...(q.direct || []), ...(q.qualified || []), ...(q.placements || [])]);
}

/** This season's window for next year's championship qualifiers has gone by. */
export function qualWindowPassed(league) {
  const [, b] = eventWindow(league, 'confedqual');
  const d = nextDay(league);
  return d == null ? yearComplete(league) : d > b - (WINDOW_LENGTH.confedqual || 6);
}

/** Older saves: unplayed qualifiers that were squeezed in after their window move to January
 *  of the championship year (next season builds them). */
export function deferLateQualifiers(league) {
  const y = league.year;
  if (isConfedYear(y) || !qualWindowPassed(league)) return;
  const [, b] = eventWindow(league, 'confedqual');
  let n = 0;
  for (const q of league.competitions.filter(c => c.year === y && c.type === 'confedqual' && c.qualifiesFor === `${y + 1}-CF-${c.confed}` && c.status !== 'done' && !c.matches.some(m => m.result) && c.start > b)) {
    league.competitions.splice(league.competitions.indexOf(q), 1);
    n++;
  }
  return n;
}

/** Move this year's unplayed confederation events onto their own dates inside each window. */
/** A continental Nations League's start: its own day anywhere in the window (leagues may overlap). */
function cupStart(league, y, cf, i) {
  const [wa, wb] = eventWindow(league, 'confedcup');
  const span = Math.max(0, wb - wa - (WINDOW_LENGTH.confedcup || 7));
  let h = hashStr(`${y}-cup-${cf}-${i}`);
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  return wa + (span ? h % (span + 1) : 0);
}

export function spreadIntoWindows(league) {
  const y = league.year;
  const today = nextDay(league) ?? 0;
  const ids = league.confeds.map(c => c.id);
  const free = c => c && c.status === 'scheduled' && !c.matches.length;
  let cupsMoved = 0;
  for (const c of league.competitions.filter(x => x.year === y && x.type === 'confedcup' && free(x))) {
    const d = cupStart(league, y, c.confed, c.division);
    if (d > today && c.start !== d) { c.start = d; cupsMoved++; }
  }
  const kinds = [['ccqual', c => c.type === 'ccqual'], ['confed', c => c.type === 'confed'],
    ['confedqualSameYear', c => c.type === 'confedqual' && c.qualifiesFor === `${y}-CF-${c.confed}`],
    ['confedqual', c => c.type === 'confedqual' && c.qualifiesFor === `${y + 1}-CF-${c.confed}`]];
  let moved = 0;
  for (const [kind, test] of kinds) {
    const starts = windowStarts(league, y, kind, ids);
    for (const c of league.competitions.filter(x => x.year === y && test(x) && free(x))) {
      const d = starts[c.confed];
      if (d == null || d <= today) continue;
      if (kind === 'confedqualSameYear') {
        const ch = league.competitions.find(x => x.id === c.qualifiesFor);
        if (ch && d > ch.start - QUAL_LEAD) continue;
      }
      if (kind === 'confed') {
        const q = league.competitions.find(x => x.qualifiesFor === c.id && x.type === 'confedqual' && x.year === y);
        if (q && q.status !== 'done' && q.start > d - QUAL_LEAD) continue;
      }
      if (c.start !== d) { c.start = d; moved++; }
    }
  }
  return moved + cupsMoved;
}

/** How many teams each confederation sends to the Olympic qualification tournament. */
export function lcqEntries(league, key) {
  const src = league.settings.lcqOlympic || {};
  const out = {};
  for (const cf of league.confeds) out[cf.id] = Math.max(0, +(src[cf.id] ?? 2) || 0);
  return out;
}

/** Field size and format of an Olympic qualification tournament. */
export function lcqPlan(league, key) {
  const places = lcqPlaces(league, key);
  const og = majorSpec(league, key);
  const per = lcqEntries(league, key);
  if (og?.wqt) {
    const pools = og.wqt.pools || places;
    const poolSize = og.wqt.poolSize || 4;
    return { places, per, size: pools * poolSize, format: { groups: pools, koSize: 0, thirdPlace: false, groupHosts: true } };
  }
  // Three pools of seven (a round robin in each): the top two of every pool qualify, then
  // the best third-placed teams for any places left (the best one, with seven places).
  if (places >= 3) return { places, per, size: 21, pools: 3, poolSize: 7, format: { groups: 3, koSize: 0, thirdPlace: false, groupHosts: true } };
  const size = Math.max(places + 1, 4, places * 4, 8);
  const format = size <= 5 ? { groups: 1, koSize: 0, thirdPlace: false } : size <= 12 ? { groups: 2, koSize: 4, thirdPlace: places >= 3 } : { groups: 4, koSize: 8, thirdPlace: places >= 3 };
  return { places, per, size, format };
}

function buildLcq(league, y, target) {
  const plan = lcqPlan(league, target);
  if (!plan.places) return null;
  const lcq = makeCompetition({
    id: `${y}-LCQ`, type: 'lcq', name: `${y} Olympic Qualification Tournament${+target.slice(2) !== y ? ` · ${target.slice(2) === '2021' ? 'Tokyo 2020' : target.slice(2)}` : ''}`,
    short: 'Olympic Qualification', year: y, start: QUAL_DAYS.lcq, entrants: [], lazy: 'lcq', places: plan.places, qualifiesFor: target,
    format: templateFormat(league, 'lcq', plan.size, plan.format),
  });
  lcq.fieldSize = plan.size;
  return lcq;
}

/** Changed Olympic qualifying settings only apply after the real history ends. */
export function refreshLcq(league) {
  if (league.year <= COPY_UNTIL) return false;
  return false;
}

/** Olympic places decided by the qualification tournament. */
export function lcqPlaces(league, key) {
  if (key.startsWith('WC')) return 0;
  const og = majorSpec(league, key);
  if (!og) return 0;
  if (og.wqt?.places) return og.wqt.places;
  // Every place not taken by the host(s), the continental champions or the ranking.
  const slots = Object.values(majorSlots(league, key)).reduce((a, b) => a + (+b || 0), 0);
  const hosts = 1 + (league.coHosts?.[key] || []).length;
  return Math.max(0, og.size - hosts - slots - (+og.ranking || 0));
}

/** The event whose top finishers go to an Olympics (World Cup, later the World Cup), if any. */
export function olympicFeeder(league, key) {
  const og = majorSpec(league, key);
  const f = og?.feeder;
  if (!key.startsWith('OG') || !f?.from || !f.places) return null;
  const id = f.from === 'vwc' ? `${f.year}-VWC` : `${f.year}-WC`;
  return { id, places: f.places, comp: league.competitions.find(c => c.id === id) || null, label: f.from === 'vwc' ? 'World Cup' : 'World Cup' };
}

/** Continental places at a World Cup / Olympics (by confederation). */
export function majorSlots(league, key) {
  const spec = majorSpec(league, key);
  if (!spec) return {};
  if (key.startsWith('WC')) return spec.slots || {};
  return Object.fromEntries(league.confeds.map(cf => [cf.id, +(league.settings.olympicSlots?.[cf.id] ?? (spec.confed ? 1 : 0)) || 0]));
}

/** Host, holders and continental places for a World Cup / Olympics, by the real routes. */
export function confedQualifiers(league, key, host, { decidedOnly = false } = {}) {
  const isWC = key.startsWith('WC');
  const spec = majorSpec(league, key);
  const year = +key.slice(2);
  const qualified = [];
  const notes = {};
  const ok = c => league.nations[c] && !league.nations[c].suspended && !league.nations[c].defunct && !qualified.includes(c);
  if (host) { qualified.push(host); notes[host] = 'Host'; }
  for (const h of league.coHosts?.[key] || []) if (h.code && ok(h.code)) { qualified.push(h.code); notes[h.code] = 'Co-host'; }
  if (isWC && spec?.defending !== false && league.settings.worldCupDefending !== false) {
    const last = league.competitions.filter(c => c.type === 'worldcup' && c.status === 'done' && c.year < year).sort((a, b) => b.year - a.year)[0];
    const champ = last && liveCodes(league, [last.placements[0]])[0];
    if (champ && ok(champ)) { qualified.push(champ); notes[champ] = `${last.year} world champion`; }
  }
  const feeder = olympicFeeder(league, key);
  if (feeder?.comp?.status === 'done') {
    let taken = 0;
    for (const code of liveCodes(league, feeder.comp.placements)) {
      if (taken >= feeder.places) break;
      if (!ok(code)) continue;
      qualified.push(code);
      notes[code] = `${feeder.comp.year} ${feeder.label} #${feeder.comp.placements.indexOf(code) + 1}`;
      taken++;
    }
  }
  const slots = majorSlots(league, key);
  const cy = confedYearBefore(year);
  for (const cf of league.confeds) {
    const n = slots[cf.id] || 0;
    if (!n) continue;
    let taken = 0;
    // Real routes: continental qualifiers (World Cup), continental Olympic qualifiers.
    const q = league.competitions.find(c => (c.type === 'wcq' || c.type === 'coqt') && c.confed === cf.id && c.qualifiesFor === key && c.status === 'done');
    if (q) for (const code of liveCodes(league, q.qualified || [])) {
      if (taken >= n) break;
      if (!ok(code)) continue;
      qualified.push(code); notes[code] = q.type === 'wcq' ? `${cf.short} qualifier` : `${cf.short} Olympic qualifier`; taken++;
    }
    if (taken >= n) continue;
    const viaQual = (key.startsWith('WC') && spec?.route === 'wcq') || (!key.startsWith('WC') && spec?.confed?.from === 'coqt');
    if (decidedOnly && viaQual) continue;
    const champ = league.competitions.find(c => c.type === 'confed' && c.confed === cf.id && c.year === cy && c.status === 'done');
    if (decidedOnly && !champ) continue;
    const order = champ ? liveCodes(league, champ.placements) : rankingTable(league, cf.id).map(x => x.code);
    for (const code of order) {
      if (taken >= n) break;
      if (!ok(code) || league.nations[code].confed !== cf.id) continue;
      qualified.push(code);
      notes[code] = champ ? `${confedShort(league, cf.id)} #${champ.placements.indexOf(code) + 1}` : `${confedShort(league, cf.id)} ranking`;
      taken++;
    }
  }
  return { qualified, notes };
}

/**
 * The World Ranking order saved at the end of season `y` (null if there isn't one), mapped to
 * teams that can still play: a dissolved team's place goes to its successor, suspended teams
 * drop out, and members that joined since follow in today's order.
 */
export function yearEndOrder(league, y) {
  const h = (league.rankHistory || []).find(x => x.label === `${y} end`);
  if (!h) return null;
  const pts = isFivb(league) ? h.wrs || h.points : h.classic || h.points;
  const order = liveCodes(league, Object.keys(pts).sort((a, b) => pts[b] - pts[a]));
  for (const n of rankingTable(league)) if (!order.includes(n.code)) order.push(n.code);
  return order.filter(c => league.nations[c] && !league.nations[c].defunct && !league.nations[c].suspended);
}

/** Build the field for a World Cup / Olympics. */
export function qualifyFor(league, key, host) {
  const spec = majorSpec(league, key);
  const size = spec?.size || (key.startsWith('WC') ? league.settings.worldCupSize : league.settings.olympicsSize);
  const { qualified, notes } = confedQualifiers(league, key, host);
  const lcq = league.competitions.find(c => c.type === 'lcq' && c.qualifiesFor === key && c.status === 'done');
  if (lcq) for (const code of liveCodes(league, lcq.qualified)) {
    if (qualified.length >= size || qualified.includes(code)) continue;
    qualified.push(code);
    notes[code] = 'Olympic Qualification Tournament';
  }
  // World Cup ranking places: the year-end World Ranking of the season before (fixed, like the
  // FIVB's cut-off date), so later results or rebuilds of the field never change who gets in.
  const yearEnd = key.startsWith('WC') ? yearEndOrder(league, +key.slice(2) - 1) : null;
  for (const code of yearEnd || rankingTable(league).map(n => n.code)) {
    if (qualified.length >= size) break;
    if (!qualified.includes(code)) {
      qualified.push(code);
      notes[code] = yearEnd ? `World ranking (end of ${+key.slice(2) - 1})` : 'World ranking';
    }
  }
  league.qualificationNotes[key] = notes;
  return qualified.slice(0, size);
}

/** Entrants decided just before the draw: Challenger Cup and Last-Chance Qualifier. */
export function resolveEntrants(league, comp) {
  if (!comp.lazy || comp.entrantsResolved) return;
  const y = comp.year;
  const active = c => league.nations[c] && !league.nations[c].suspended && !league.nations[c].defunct;
  if (comp.lazy === 'cc') {
    // The top of each continental League A (the best-ranked first if there are too many),
    // then the world ranking; without the leagues, the best of each confederation. The host
    // only stages it: it plays if it earns a place like anyone else.
    const vnl = new Set(league.nlDivs?.[1] || league.nationsLeagueCore || []);
    const size = comp.fieldSize || league.settings.challengerSize;
    const pts = c => league.nations[c].points;
    const ent = [];
    // The VNL's last-placed team plays for its place back.
    const down = league.settings.challengerRelegated !== false ? vnlRelegated(league, findCompetition(league, `${y}-NL`)) : null;
    if (down && active(down) && !ent.includes(down)) ent.push(down);
    comp.relegatedEntrant = down || null;
    const out = rankingTable(league).map(n => n.code).filter(c => !vnl.has(c));
    const cups = league.competitions.filter(c => c.type === 'confedcup' && c.year === y && c.division === 0 && c.status === 'done');
    if (cups.length) {
      const q = cups.flatMap(c => c.qualified || []).filter(c => active(c) && !vnl.has(c) && !ent.includes(c)).sort((a, b) => pts(b) - pts(a));
      for (const c of q) if (ent.length < size) ent.push(c);
    } else for (const cf of league.confeds) { const c = out.find(x => league.nations[x].confed === cf.id && !ent.includes(x)); if (c && ent.length < size) ent.push(c); }
    for (const c of out) { if (ent.length >= size) break; if (!ent.includes(c)) ent.push(c); }
    comp.entrants = ent.slice(0, size);
    if (!comp.host) {
      comp.host = pick(league, comp.entrants.slice(0, 4));
      comp.city = league.nations[comp.host].city;
    }
  } else if (comp.lazy === 'wcq' || comp.lazy === 'coqt') {
    // The confederation's best teams not already through (host, holder, World Cup places).
    const key = comp.qualifiesFor;
    const { qualified } = confedQualifiers(league, key, league.hosts[key] || null, { decidedOnly: true });
    const size = comp.fieldSize || 8;
    comp.entrants = rankingTable(league, comp.confed).map(n => n.code).filter(c => !qualified.includes(c)).slice(0, size);
    if (comp.lazy === 'coqt' || comp.format.groups <= 1) {
      comp.host = comp.entrants[0] || null;
      comp.city = comp.host ? league.nations[comp.host].city : null;
    }
    if (comp.format.groups > 1 && comp.entrants.length < comp.format.groups * 2) comp.format.groups = Math.max(1, Math.floor(comp.entrants.length / 2));
  } else if (comp.lazy === 'cf') {
    const q = league.competitions.find(c => c.id === `${y}-CQ-${comp.confed}` && c.status === 'done');
    const ent = liveCodes(league, [...comp.direct, ...(q ? q.qualified : [])]);
    const size = comp.fieldSize || ent.length;
    for (const n of rankingTable(league, comp.confed)) {
      if (ent.length >= size) break;
      if (!ent.includes(n.code)) ent.push(n.code);
    }
    comp.entrants = ent.slice(0, size);
    if (!comp.host && comp.entrants.length) {
      comp.host = pick(league, comp.entrants.slice(0, Math.min(8, comp.entrants.length)));
      comp.city = league.nations[comp.host].city;
    }
  } else if (comp.lazy === 'vwc' || comp.lazy === 'gcc') {
    // Host Japan, this year's continental champions (Africa's too for the World Cup), then
    // runners-up and the world ranking.
    const size = comp.lazy === 'vwc' ? 12 : 6;
    const ent = comp.host && league.nations[comp.host] ? [comp.host] : [];
    const champs = league.confeds.map(cf => league.competitions.find(c => c.type === 'confed' && c.confed === cf.id && c.year === y && c.status === 'done')).filter(Boolean);
    const ok = c => league.nations[c] && !league.nations[c].suspended && !league.nations[c].defunct && !ent.includes(c);
    for (const ch of champs) { if (comp.lazy === 'gcc' && ch.confed === 'AF') continue; const c = ch.placements.find(ok); if (c) ent.push(c); }
    if (comp.lazy === 'vwc') for (const ch of champs) { if (ch.confed === 'AF') continue; const c = ch.placements.find(ok); if (c && ent.length < size - 2) ent.push(c); }
    for (const n of rankingTable(league)) { if (ent.length >= size) break; if (ok(n.code)) ent.push(n.code); }
    comp.entrants = ent.slice(0, size);
  } else if (comp.lazy === 'lcq') {
    // The best-ranked teams not already qualified.
    const key = comp.qualifiesFor;
    const { qualified } = confedQualifiers(league, key, league.hosts[key] || null, { decidedOnly: true });
    const size = comp.fieldSize || 12;
    const pool = rankingTable(league).map(n => n.code).filter(c => !qualified.includes(c));
    const ent = pool.slice(0, size); // no places kept for any confederation
    comp.entrants = ent;
    comp.host = ent[0];
    comp.city = league.nations[ent[0]].city;
  }
  comp.entrantsResolved = true;
}

// ---------- lookups ----------
export function yearCompetitions(league, year = league.year, { friendlies = false } = {}) {
  return league.competitions.filter(c => c.year === year && (friendlies || c.type !== 'friendly')).sort((a, b) => a.start - b.start);
}
export function findCompetition(league, id) {
  return league.competitions.find(c => c.id === id);
}
export function findMatch(league, matchId) {
  for (const c of league.competitions) {
    if (!matchId.startsWith(c.id + '-')) continue;
    const m = c.matches.find(x => x.id === matchId);
    if (m) return { comp: c, match: m };
  }
  return null;
}
export function* allGames(league, year = null) {
  for (const c of league.competitions) {
    if (year != null && c.year !== year) continue;
    for (const m of c.matches) yield { comp: c, match: m };
  }
}
export function ensureStarted(league, comp) {
  if (comp.status === 'scheduled') {
    resolveEntrants(league, comp);
    startCompetition(league, comp);
  }
}

/** Bring older saves up to date with new settings. */
export function migrateLeague(league) {
  const fill = (dst, src) => {
    for (const [k, v] of Object.entries(src)) {
      if (dst[k] === undefined) dst[k] = deepCopy(v);
      else if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') fill(dst[k], v);
    }
  };
  const defaults = deepCopy(DEFAULT_SETTINGS);
  delete defaults.olympicSlots;
  delete defaults.worldCupSlots;
  fill(league.settings, defaults);
  league.gender ||= 'men';
  if (league.nations) { refreshAllPoints(league); syncRankHistory(league); } // older saves move to the FIVB World Ranking
  if (league.nations) {
    // Olympic qualification tournaments not yet drawn move to three pools of seven.
    for (const q of league.competitions.filter(c => c.type === 'lcq' && c.status === 'scheduled' && !c.entrantsResolved && !c.matches.length && !league.settings.formats?.lcq)) {
      const plan = lcqPlan(league, q.qualifiesFor);
      if (plan.places && q.fieldSize !== plan.size) { q.fieldSize = plan.size; q.places = plan.places; q.format = plan.format; }
    }
    // Hosts you picked that a qualifier, not yet started, left out (an earlier bug let the
    // edition's real host take the automatic place instead): rebuild that qualifier.
    for (const q of league.competitions.filter(c => c.type === 'confedqual' && c.status === 'scheduled' && !c.matches.some(m => m.result))) {
      const year = +String(q.qualifiesFor || '').split('-')[0];
      const pickedHost = confedHost(league, q.confed, year);
      if (pickedHost && !(q.direct || []).includes(pickedHost)) setConfedHost(league, q.confed, year, pickedHost);
    }
  }
  if (!league.settings.addMacau && league.nations) {
    // Macau joins saves made before it was added.
    league.settings.addMacau = 1;
    const meta = NATION_META.MAC;
    if (meta && !league.nations.MAC) {
      const n = (league.nations.MAC = makeNation(league, { code: 'MAC', name: meta.name, confed: meta.confed, ovr: Math.round(curveAt(meta.curve[league.gender], league.year)) }));
      n.seed.year = league.year;
      fitSeed(league, n);
      refreshPoints(league, n);
    }
  }
  if (!league.settings.wcName && league.nations) {
    // The World Championship is called the World Cup.
    league.settings.wcName = 1;
    const fix = t => (typeof t === 'string' ? t.replace(/World Championships/g, 'World Cups').replace(/World Championship/g, 'World Cup').replace(/\bWCh\b/g, 'WC') : t);
    for (const c of league.competitions || []) { c.name = fix(c.name); c.short = fix(c.short); }
    for (const h of league.rankHistory || []) h.label = fix(h.label);
    for (const e of league.log || []) e.text = fix(e.text);
    for (const k of Object.keys(league.qualificationNotes || {})) for (const [code, v] of Object.entries(league.qualificationNotes[k])) league.qualificationNotes[k][code] = fix(v);
  }
  if (!league.settings.cycle4 && league.nations) {
    // The four-year cycle: Olympics, World Cup two years later, continental
    // championships in the odd years. Older saves take the new qualifying from now on.
    const s = league.settings;
    s.cycle4 = 1;
    s.olympicRanking = 0;
    s.olympicWqt = { places: 0, pools: 0, poolSize: 4 };
    s.olympicFeeder = { from: null, places: 0 };
    s.olympicSlots = Object.fromEntries(league.confeds.map(c => [c.id, 1]));
    s.worldCupSlots = Object.fromEntries(league.confeds.map(c => [c.id, { EU: 10, AS: 5, NC: 6, AF: 3 }[c.id] ?? 2]));
    s.worldCupSize = 32;
  }
  if (league.nations && league.competitions) { refreshChallenger(league); deferLateQualifiers(league); } // played after the VNL's preliminary round
  if (!league.settings.pyramid && league.nations) {
    league.settings.pyramid = 1;
    league.settings.cups = true;
    league.settings.challengerCup = true;
    league.vnlCore = [];
    adoptPyramid(league);
  }
  return league;
}
export function isManagedMatch(league, m) {
  const set = league.settings.managed;
  return set.includes(m.away) || set.includes(m.home);
}

/** Phase line for the home page. */
export function currentEvents(league) {
  const d = nextDay(league);
  if (d == null) return [];
  return yearCompetitions(league).filter(c => c.status !== 'done' && (c.status === 'active' ? c.matches.some(m => !m.result && m.day === d) : c.start === d));
}

// ---------- simulation ----------
/** The next day with a game to play this year (or the next event's start). */
export function nextDay(league, compId = null) {
  let best = null;
  for (const c of yearCompetitions(league, league.year, { friendlies: true })) {
    if (compId && c.id !== compId) continue;
    if (c.status === 'done') continue;
    let d = null;
    if (c.status === 'scheduled') d = c.start;
    else for (const m of c.matches) if (!m.result && (d == null || m.day < d)) d = m.day;
    if (d != null && (best == null || d < best)) best = d;
  }
  return best;
}

/** Whether an event's field can be settled now (earlier events it depends on are finished). */
export function entrantsReady(league, comp) {
  if (!comp.lazy || comp.entrantsResolved) return true;
  if (comp.lazy === 'cc' && league.settings.challengerRelegated !== false) {
    const nl = findCompetition(league, `${comp.year}-NL`);
    if (nl && !vnlPrelimDone(league, nl)) return false;
  }
  return !yearCompetitions(league, comp.year).some(c => c !== comp && c.start < comp.start && c.status !== 'done' && (['lcq', 'vwc', 'gcc', 'coqt', 'wcq'].includes(comp.lazy) ? ['confed', 'vwc', 'coqt', 'worldcup'].includes(c.type) : comp.lazy === 'cf' ? c.type === 'confedqual' && c.confed === comp.confed : c.type === 'ccqual' || c.type === 'confedcup'));
}

/**
 * Prepare the draw for the next event(s) on the calendar so it can be run
 * (or edited) before the opening day. Returns true if anything changed.
 */
export function drawDue(league) {
  const sched = yearCompetitions(league).filter(c => c.status === 'scheduled');
  if (!sched.length) return false;
  const first = Math.min(...sched.map(c => c.start));
  const pending = yearCompetitions(league).filter(c => c.status === 'active' && c.matches.some(m => !m.result && m.day < first));
  let changed = false;
  for (const c of sched) {
    if (c.start !== first || c.draw) continue;
    if (c.lazy && pending.length) continue; // still waiting on earlier results
    resolveEntrants(league, c);
    if (c.entrants.length < 2) continue;
    makeDraw(league, c);
    changed = true;
  }
  return changed;
}

/** Hand-entered score: nothing to estimate in volleyball. */
export function completeEntry(league, match, result) {
  delete result.typed;
  return result;
}
export function estimateMissingHE() {
  return 0;
}

export function simMatch(league, comp, match) {
  const A = league.nations[match.away];
  const H = league.nations[match.home];
  const res = simulateGame(league, A.rating, H.rating, { neutral: match.neutral, year: comp.year });
  recordResult(league, comp, match, res);
  return res;
}

/** Play every game on one day. Managed nations' games are left for the user. */
export function simDay(league, day, compId = null) {
  const pause = league.settings.pauseOnManaged && league.settings.managed.length > 0;
  let played = 0;
  const pending = [];
  for (const c of yearCompetitions(league, league.year, { friendlies: true })) {
    if (compId && c.id !== compId) continue;
    if (c.status === 'scheduled' && c.start <= day) {
      resolveEntrants(league, c);
      startCompetition(league, c);
    }
    if (c.status !== 'active') continue;
    for (const m of c.matches.slice()) {
      if (m.result || m.day !== day) continue;
      if (pause && isManagedMatch(league, m)) {
        pending.push(m.id);
        continue;
      }
      simMatch(league, c, m);
      played++;
    }
  }
  return { played, pending };
}

/** scope: 'day' | 'week' | 'comp' | 'year'. Returns {played, stoppedAt, day}. */
export function simulate(league, scope, compId = null, { askHosts = false } = {}) {
  let played = 0;
  const first = nextDay(league, compId);
  if (first == null) return { played: 0 };
  for (let guard = 0; guard < 2000; guard++) {
    const d = nextDay(league, compId);
    if (d == null) break;
    if (scope === 'week' && d > first + 6) break;
    // Stop for a championship host to be chosen before its qualifying begins.
    // (Without asking, e.g. in tests, the federation picks.)
    for (const x of hostDecisions(league).filter(x => x.by <= d)) {
      if (askHosts && (!compId || compId === x.qual)) return { played, decision: x, day: d };
      setConfedHost(league, x.cf, x.year, 'auto');
    }
    const r = simDay(league, d, compId);
    played += r.played;
    if (r.pending.length) return { played, stoppedAt: r.pending[0], day: d };
    if (scope === 'day') break;
  }
  return { played, day: first };
}

export function yearComplete(league) {
  return yearCompetitions(league).every(c => c.status === 'done');
}

/** Close the year: promotion/relegation, development, next calendar. */
// ---------- Confederation Cups ----------
const DIV_LETTERS = 'ABCDEFGHIJ';
export const CUP_GROUPS_FROM = 8; // divisions this big play two groups and a knockout
export const divLetter = i => DIV_LETTERS[i] || String(i + 1);

/** A confederation's Confederation Cup rules: its own settings, else the defaults. */
export function cupRules(league, cfId) {
  const s = league.settings;
  const get = (map, def, lo, hi, fallback) => {
    const v = +(s[map]?.[cfId] ?? s[def]);
    return Math.max(lo, Math.min(hi, Number.isFinite(v) ? Math.round(v) : fallback));
  };
  return { size: get('cupDivSizes', 'cupDivSize', 3, 10, 6), up: get('cupUps', 'cupUp', 0, 4, 1), down: get('cupDowns', 'cupDown', 0, 4, 1), cc: get('cupToCCs', 'cupToCC', 0, 6, 2) };
}

/** About how many nations a confederation puts in each division. */
export function cupDivSize(league, cfId) {
  return cupRules(league, cfId).size;
}

/** Division sizes for n nations: about cupDivSize each, bigger divisions on top. */
export function divisionSizes(league, n, cfId = null) {
  const s = cupDivSize(league, cfId);
  if (n < 2) return n ? [n] : [];
  const k = Math.max(1, Math.round(n / s));
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

/** Each confederation's divisions for the coming season: { [cf]: [[codes of A], [codes of B], ...] }. */
export function ensureCups(league, core = league.nationsLeagueCore, only = null) {
  league.cups ||= {};
  for (const cf of league.confeds) {
    if (only && !only.includes(cf.id)) continue;
    const members = rankingTable(league, cf.id).map(n => n.code).filter(c => !core.includes(c));
    let divs = league.cups[cf.id]?.divs;
    if (!divs) {
      const sizes = divisionSizes(league, members.length, cf.id);
      divs = [];
      let at = 0;
      for (const n of sizes) { divs.push(members.slice(at, at + n)); at += n; }
      league.cups[cf.id] = { divs, moves: {} };
      continue;
    }
    // Keep membership in step: a dissolved nation's successor takes its place, Nations League
    // nations and departed members drop out, and new members start at the bottom.
    divs = divs.map(d => d.map(c => (members.includes(c) ? c : liveCodes(league, [c])[0] || c)).filter((c, i, arr) => members.includes(c) && arr.indexOf(c) === i));
    for (const c of members) if (!divs.some(d => d.includes(c))) (divs[divs.length - 1] ||= []).push(c);
    league.cups[cf.id].divs = rebalance(league, cf.id, divs.filter(d => d.length || divs.length === 1).map(d => d.map(c => ({ c, how: 'stay' }))));
  }
  return league.cups;
}

/** Move nations between neighbouring divisions until each has its target size.
 *  Overflow goes down from the bottom of a division (never a nation that just went up);
 *  shortfall is filled from the top of the division below (never one that just came down). */
function rebalance(league, cfId, divs) {
  const n = divs.reduce((a, d) => a + d.length, 0);
  const sizes = divisionSizes(league, n, cfId);
  while (divs.length < sizes.length) divs.push([]);
  while (divs.length > sizes.length) { const last = divs.pop(); divs[divs.length - 1].push(...last); }
  for (let d = 0; d < divs.length; d++) {
    while (divs[d].length > sizes[d] && d + 1 < divs.length) {
      let i = divs[d].map(e => e.how).lastIndexOf('stay');
      if (i < 0) i = divs[d].findLastIndex(e => e.how !== 'up');
      if (i < 0) i = divs[d].length - 1;
      const [e] = divs[d].splice(i, 1);
      divs[d + 1].unshift({ ...e, how: 'down' });
    }
    while (divs[d].length < sizes[d] && d + 1 < divs.length && divs[d + 1].length) {
      let i = divs[d + 1].findIndex(e => e.how === 'stay');
      if (i < 0) i = divs[d + 1].findIndex(e => e.how !== 'down');
      if (i < 0) i = 0;
      const [e] = divs[d + 1].splice(i, 1);
      divs[d].push({ ...e, how: 'up' });
    }
  }
  return divs.filter(d => d.length).map(d => d.map(e => e.c));
}

/** End of season: promotion and relegation inside each confederation, plus nations
 *  leaving for or returning from the Nations League. */
function cupTransition(league, y, core, before) {
  if (!league.cups) return;
  for (const cf of league.confeds) {
    const { up, down } = cupRules(league, cf.id);
    const cup = league.cups[cf.id];
    if (!cup) continue;
    const comps = cup.divs.map((d, i) => findCompetition(league, `${y}-CUP-${cf.id}-${divLetter(i)}`));
    const P = cup.divs.map((d, i) => {
      const comp = comps[i];
      const order = comp?.status === 'done' ? comp.placements.filter(c => d.includes(c)) : d.slice();
      return [...order, ...d.filter(c => !order.includes(c))];
    });
    const next = P.map(() => []);
    const moves = {};
    P.forEach((p, i) => {
      const goUp = i > 0 ? p.slice(0, Math.min(up, p.length)) : [];
      // A two-group division sends down the bottom of each group (worked out when it finished).
      const rel = comps[i]?.status === 'done' && comps[i].relegated ? comps[i].relegated.filter(c => p.includes(c)) : null;
      const goDown = i < P.length - 1 ? (rel || p.slice(Math.max(goUp.length, p.length - down))) : [];
      for (const c of p) {
        if (goUp.includes(c)) { next[i - 1].push({ c, how: 'up' }); moves[c] = 'up'; }
        else if (goDown.includes(c)) { next[i + 1].unshift({ c, how: 'down' }); moves[c] = 'down'; }
        else next[i].push({ c, how: 'stay' });
      }
    });
    // To the Nations League, and back from it into Division A.
    for (const d of next) for (let k = d.length - 1; k >= 0; k--) if (core.includes(d[k].c)) { moves[d[k].c] = 'nl'; d.splice(k, 1); }
    for (const c of before) {
      if (!core.includes(c) && league.nations[c]?.confed === cf.id) { (next[0] ||= []).unshift({ c, how: 'down' }); moves[c] = 'fromNL'; }
    }
    const members = rankingTable(league, cf.id).map(n => n.code).filter(c => !core.includes(c));
    for (const c of members) if (!next.some(d => d.some(e => e.c === c))) { (next[next.length - 1] ||= []).push({ c, how: 'new' }); moves[c] = 'new'; }
    for (const d of next) for (let k = d.length - 1; k >= 0; k--) if (!members.includes(d[k].c)) d.splice(k, 1);
    const sizedBefore = next.map(d => d.map(e => e.c));
    cup.divs = rebalance(league, cf.id, next);
    // Extra moves made to keep divisions the same size.
    cup.divs.forEach((d, i) => d.forEach(c => {
      const was = sizedBefore.findIndex(x => x.includes(c));
      if (was > i && !moves[c]) moves[c] = 'up';
      if (was < i && !moves[c]) moves[c] = 'down';
    }));
    cup.moves = moves;
    const names = (k) => Object.entries(moves).filter(([, v]) => v === k).map(([c]) => league.nations[c].name);
    if (names('up').length || names('down').length) {
      league.log.unshift({ year: y, day: 366, kind: 'move', text: `${cf.short} Nations League: ${names('up').length ? `promoted ${names('up').join(', ')}` : ''}${names('up').length && names('down').length ? '; ' : ''}${names('down').length ? `relegated ${names('down').join(', ')}` : ''}` });
    }
  }
}

/** This season's Confederation Cup divisions: one round robin per division at its top-ranked nation's home. */
function buildCups(league, y, core, only = null) {
  ensureCups(league, core, only);
  const ids = league.confeds.map(c => c.id);
  const startOf = (cf, i) => cupStart(league, y, cf, i);
  const out = [];
  const s = league.settings;
  for (const cf of league.confeds) {
    if (only && !only.includes(cf.id)) continue;
    const divs = league.cups[cf.id]?.divs || [];
    const R = cupRules(league, cf.id);
    divs.forEach((d, i) => {
      if (d.length < 2) return;
      const host = d.slice().sort((a, b) => league.nations[b].points - league.nations[a].points)[0];
      const last = i === divs.length - 1;
      // 8 or more nations: two groups, then a knockout decides the places up (or to the
      // Challenger Cup), and the bottom of each group goes down.
      const big = d.length >= CUP_GROUPS_FROM;
      const places = i === 0 ? Math.min(R.cc, d.length) : Math.min(R.up, d.length);
      const c = makeCompetition({
        id: `${y}-CUP-${cf.id}-${divLetter(i)}`, type: 'confedcup', name: `${y} ${cf.short} Nations League · League ${divLetter(i)}`,
        short: `${cf.short} NL ${divLetter(i)}`, year: y, confed: cf.id, host, city: league.nations[host].city, start: startOf(cf.id, i),
        entrants: d, format: big ? { groups: 2, koSize: places > 2 ? 8 : 4, thirdPlace: false } : { groups: 1, koSize: 0, thirdPlace: false },
        places, qualifiesFor: i === 0 && R.cc ? `${y}-CC` : null,
      });
      c.division = i;
      c.divisions = divs.length;
      if (big) {
        c.downPerGroup = true;
        c.down = last ? 0 : 1; // only the last-placed nation in each group goes down
      } else c.down = last ? 0 : Math.min(R.down, d.length - c.places);
      out.push(c);
    });
  }
  return out;
}

/** Apply changed Confederation Cup settings to this season's divisions, for each
 *  confederation whose divisions haven't started. Returns the confederations rebuilt. */
export function refreshCups(league, only = null) {
  const y = league.year;
  const open = league.confeds.map(c => c.id).filter(id => (!only || only.includes(id)) && (() => {
    const cups = league.competitions.filter(c => c.type === 'confedcup' && c.year === y && c.confed === id);
    return cups.length && cups.every(c => c.status === 'scheduled' && !c.matches.length);
  })());
  if (!open.length) return [];
  for (const c of league.competitions.filter(x => x.type === 'confedcup' && x.year === y && open.includes(x.confed))) league.competitions.splice(league.competitions.indexOf(c), 1);
  league.competitions.push(...buildCups(league, y, league.nationsLeagueCore, open));
  const cc = findCompetition(league, `${y}-CC`);
  if (cc && cc.status === 'scheduled' && !cc.matches.length) Object.assign(cc, { entrants: [], host: null, city: null, draw: null, entrantsResolved: false });
  return open;
}

/** Old saves: swap this season's unplayed Challenger Cup qualifiers for Confederation Cups. */
export function adoptCups(league) {
  const y = league.year;
  const ccq = league.competitions.filter(c => c.type === 'ccqual' && c.year === y);
  const cc = findCompetition(league, `${y}-CC`);
  if (league.competitions.some(c => c.type === 'confedcup' && c.year === y)) return false;
  if (!ccq.length || ccq.some(c => c.status !== 'scheduled' || c.matches.length) || !cc || cc.status !== 'scheduled') return false;
  for (const c of ccq) league.competitions.splice(league.competitions.indexOf(c), 1);
  league.competitions.push(...buildCups(league, y, league.nationsLeagueCore));
  Object.assign(cc, { lazy: 'cc', direct: [], entrants: [], host: null, city: null, draw: null, entrantsResolved: false });
  return true;
}

export function advanceYear(league) {
  if (!yearComplete(league)) throw new Error('Finish all competitions first.');
  const y = league.year;
  const before = (league.nlDivs?.[1] || league.nationsLeagueCore || []).slice();
  moveAnnualDivisions(league, y);
  if (league.settings.cups) cupTransition(league, y, league.nlDivs?.[1] || [], before);
  // Unplayed friendlies are dropped.
  const fr = findCompetition(league, `${y}-FR`);
  if (fr) fr.matches = fr.matches.filter(m => m.result);
  if (league.settings.yearlyDevelopment) developNations(league);
  snapshotRankings(league, `${y} end`);
  league.year = y + 1;
  mergeAmericas(league);
  applyHistory(league);
  applyInactivity(league, league.year);
  refreshAllPoints(league);
  generateYear(league);
}

/** For next season's preview: the moves already decided this season (VNL relegation and the
 *  Challenger Cup winner once played; the continental leagues once they've all finished). */
export function decidedMoves(league) {
  const y = league.year;
  const before = (league.nlDivs?.[1] || league.nationsLeagueCore || []).slice();
  moveAnnualDivisions(league, y);
  const cups = league.competitions.filter(c => c.type === 'confedcup' && c.year === y);
  if (league.settings.cups && cups.length && cups.every(c => c.status === 'done')) cupTransition(league, y, league.nlDivs?.[1] || [], before);
}

/**
 * Promotion and relegation in the yearly league at the end of a season, by the rules of
 * the time: between the 2014-2017 groups; Challenger Cup winner up, lowest challenger down
 * (VNL 2018-2023); last place down and the best-ranked outsider up (from 2025). Earlier
 * World League / Grand Prix fields carry over, with the last-placed team replaced by the
 * best-ranked outsider from 2001 (men) / 2003 (women).
 */
function moveAnnualDivisions(league, y) {
  const al = annualLeague(league.gender, y);
  if (!al) return;
  const divs = Object.fromEntries(Object.entries(league.nlDivs || {}).map(([k, v]) => [k, v.slice()]));
  const comp = d => findCompetition(league, d === 1 ? `${y}-NL` : `${y}-NL${d}`);
  const N = c => league.nations[c]?.name || c;
  const log = text => league.log.unshift({ year: y, day: 366, kind: 'move', text });
  const allIn = new Set(Object.values(divs).flat());
  const outsider = (not = []) => rankingTable(league).map(n => n.code).find(c => !allIn.has(c) && !not.includes(c));
  const nl = comp(1);
  if (al.rule === 'challenger' && !findCompetition(league, `${y}-CC`)) {
    // No Challenger Cup this season: the best-ranked outsider goes up instead.
    if (nl?.status === 'done') {
      const down = nl.placements[nl.placements.length - 1];
      divs[1] = divs[1].filter(c => c !== down);
      const up = outsider([down]);
      if (up) divs[1].push(up);
      log(`${N(down)} relegated from the VNL${up ? `; ${N(up)} promoted on the world ranking` : ''}`);
    }
  } else if (al.rule === 'challenger') {
    const cc = findCompetition(league, `${y}-CC`);
    if (nl?.status === 'done' && !al.noRelegation) {
      const core = new Set(league.vnlCore || []);
      const last = vnlRelegated(league, nl);
      const down = last && !core.has(last) ? last : nl.placements.slice().reverse().find(c => !core.has(c));
      if (down && cc?.status === 'done' && cc.placements[0] !== down) { divs[1] = divs[1].filter(c => c !== down); log(`${N(down)} relegated from the VNL`); }
      else if (down && cc?.placements[0] === down) log(`${N(down)} finished last in the VNL but won the Challenger Cup and keep their place`);
    }
    if (cc?.status === 'done' && cc.placements[0] && !divs[1].includes(cc.placements[0])) { divs[1].push(cc.placements[0]); log(`${N(cc.placements[0])} win the Challenger Cup and join the VNL`); }
  } else if (al.rule === 'ranking') {
    if (nl?.status === 'done') {
      const down = nl.placements[nl.placements.length - 1];
      divs[1] = divs[1].filter(c => c !== down);
      const up = outsider([down]);
      if (up) divs[1].push(up);
      log(`${N(down)} relegated from the VNL${up ? `; ${N(up)} promoted on the world ranking` : ''}`);
    }
  } else if (al.divisions.length > 1) {
    for (let d = 1; d < al.divisions.length; d++) {
      const hi = comp(d), lo = comp(d + 1);
      if (hi?.status !== 'done' || lo?.status !== 'done') continue;
      const down = hi.placements.slice().reverse().find(c => c !== hi.finalsHost);
      const up = lo.placements[0];
      divs[d] = divs[d].filter(c => c !== down).concat(up);
      divs[d + 1] = divs[d + 1].filter(c => c !== up).concat(down);
      log(`${N(up)} promoted to ${al.short} Group ${d}; ${N(down)} down to Group ${d + 1}`);
    }
  } else if (nl?.status === 'done' && y >= (league.gender === 'women' ? 2003 : 2001)) {
    const down = nl.placements.slice().reverse().find(c => c !== nl.finalsHost);
    const up = outsider([down]);
    if (down && up) {
      divs[1] = divs[1].filter(c => c !== down).concat(up);
      log(`${N(up)} replace ${N(down)} in the ${al.short}`);
    }
  }
  league.nlDivs = divs;
}

/**
 * Between seasons: a nation's ceiling follows how it actually played this year
 * (results already moved its ratings match by match), then ratings drift toward
 * that ceiling with some year-to-year randomness.
 */
export function developNations(league) {
  const next = league.year + 1;
  const until = league.settings.historyUntil ?? HISTORY_END;
  const blend = clamp(+(league.settings.historyBlend ?? 0.7), 0, 1);
  for (const n of Object.values(league.nations)) {
    if (n.defunct) continue;
    const season = overall(n) - overallStart(n);
    n.potential = clamp(n.potential + season * 0.5 + (overall(n) - n.potential) * 0.1 + normal(league) * 1.2, 20, 98);
    const hist = next <= until && !n.custom ? historyRating(league, n.code, next) : null;
    if (hist != null) n.potential = clamp(blend * hist + (1 - blend) * n.potential, 20, 98);
    const ovr = overall(n);
    for (const k of ['off', 'pit', 'def']) {
      const drift = normal(league) * 1.5 + (n.potential - n.rating[k]) * 0.12;
      let v = n.rating[k] + drift;
      // Mesh with real history: pull toward where the real team was, keeping its own shape.
      if (hist != null) v = blend * (hist + (n.rating[k] - ovr)) + (1 - blend) * v;
      n.rating[k] = clamp(Math.round(v), 10, 99);
    }
    n.ratingF = { ...n.rating };
  }
}

// ---------- friendlies ----------
export function friendlyComp(league) {
  const id = `${league.year}-FR`;
  let c = findCompetition(league, id);
  if (!c) {
    c = makeCompetition({ id, type: 'friendly', name: `${league.year} International Friendlies`, short: 'Friendly', year: league.year, start: 1, entrants: [], format: { groups: 0, koSize: 0 } });
    c.status = 'active';
    league.competitions.push(c);
  }
  return c;
}

export function addFriendly(league, away, home, { neutral = false, day } = {}) {
  if (away === home) throw new Error('Pick two different nations.');
  const c = friendlyComp(league);
  day = Math.max(1, Math.min(365, Math.round(day || nextDay(league) || 120)));
  const H = league.nations[home];
  const m = {
    id: `${c.id}-${++c.seq}`,
    away,
    home,
    stage: 'Friendly',
    group: null,
    round: c.seq,
    day,
    ko: false,
    neutral,
    venue: neutral ? null : { code: home, city: H.city },
    result: null,
    points: null,
  };
  c.matches.push(m);
  return m;
}

// ---------- confederations & nations ----------
export function addConfed(league, { id, name, short }) {
  id = (id || '').toUpperCase().trim();
  if (!id || league.confeds.some(c => c.id === id)) throw new Error('Confederation id must be unique.');
  league.confeds.push({ id, name: name || id, short: short || id });
  league.settings.worldCupSlots[id] = league.settings.worldCupSlots[id] || 0;
  league.settings.olympicSlots[id] = league.settings.olympicSlots[id] || 0;
}

export function removeConfed(league, id) {
  if (nationsInConfed(league, id).length) throw new Error('Move its nations to another confederation first.');
  league.confeds = league.confeds.filter(c => c.id !== id);
  delete league.settings.worldCupSlots[id];
  delete league.settings.olympicSlots[id];
}

export function addNation(league, { code, name, confed, overall: ovr, colors, city, tz, flagStd }) {
  code = (code || '').toUpperCase().trim();
  if (!/^[A-Z]{3}$/.test(code)) throw new Error('Use a 3-letter code.');
  if (league.nations[code]) throw new Error('That code is taken.');
  if (!name) throw new Error('Give the nation a name.');
  if (!league.confeds.some(c => c.id === confed)) throw new Error('Pick a confederation.');
  ovr = clamp(+ovr || 40, 10, 99);
  const style = ['h', colors?.[0] || '#555b66', colors?.[1] || '#ffffff', colors?.[2] || null, city || name];
  const n = (league.nations[code] = makeNation(league, { code, name, confed, ovr, style }));
  n.custom = true;
  joinAtBase(league, n);
  league.nations[code].rating = { off: ovr, pit: ovr, def: ovr };
  league.nations[code].ratingStart = { off: ovr, pit: ovr, def: ovr };
  if (tz) league.nations[code].tz = tz;
  if (flagStd) league.nations[code].flagStd = flagStd;
  return league.nations[code];
}

/**
 * Put a newly admitted nation into this season's events that haven't started: its
 * confederation's Confederation Cup divisions (bottom division) and its championship
 * qualifying (or the championship itself, when everyone goes straight in).
 * Returns the names of the events it joined.
 */
export function welcomeNation(league, code) {
  const n = league.nations[code];
  const y = league.year;
  const joined = [];
  if (league.settings.cups && refreshCups(league, [n.confed]).length) {
    const div = league.competitions.find(c => c.type === 'confedcup' && c.year === y && c.entrants.includes(code));
    if (div) joined.push(div.name);
  }
  if (refreshConfedQuals(league, [n.confed])) {
    const ev = league.competitions.find(c => c.year === y && (c.type === 'confedqual' || c.type === 'confed') && c.confed === n.confed && (c.entrants.includes(code) || c.direct?.includes(code)));
    if (ev) joined.push(ev.name);
  }
  return joined;
}

/** A newly admitted nation starts on the lowest total among ranked nations, whatever its
 *  strength (strength only matters on the field), and is unranked until it has played
 *  PROVISIONAL_GAMES games. Then it climbs by winning. */
function joinAtBase(league, n, played = 0) {
  n.admitted ??= league.year;
  n.provGames = played;
  n.provisional = played < PROVISIONAL_GAMES;
  const ranked = Object.values(league.nations).filter(x => x !== n && !x.provisional && !x.defunct && !x.suspended);
  const floor = ranked.length ? Math.min(...ranked.map(x => x.classicPoints ?? x.points)) : START_BASE;
  const wFloor = ranked.length ? Math.min(...ranked.map(x => ensureWrs(x))) : 0;
  n.wrs = wFloor;
  n.seed = { pts: 0, year: league.year, fit: true };
  refreshPoints(league, n);
  n.seed.pts = Math.round((floor - (n.classicPoints - (n.elo - START_BASE))) * 100) / 100; // bottom of the table, plus anything already won or lost
  refreshPoints(league, n);
}

/**
 * The next World Cup or Olympics and how each confederation's places stand:
 * decided from a finished confed championship, otherwise projected from the ranking.
 */
export function roadTo(league) {
  const y = league.year;
  const isMajor = k => isWorldCupYear(k) || isOlympicYear(k);
  let target = null;
  for (const k of [y, y + 1, y + 2]) {
    if (!isMajor(k)) continue;
    const c = league.competitions.find(x => x.id === `${k}-${isWorldCupYear(k) ? 'WC' : 'OG'}`);
    if (c && c.status === 'done') continue;
    target = k;
    break;
  }
  if (!target) return null;
  const key = isWorldCupYear(target) ? `WC${target}` : `OG${target}`;
  const isWC = key.startsWith('WC');
  const comp = league.competitions.find(c => c.id === `${target}-${key.slice(0, 2)}`);
  // The host: named, else the real one of that edition; if neither, its place is kept open.
  const real = realHost(league.gender, key);
  const host = league.hosts[key] || (real && league.nations[real[0]] && !league.nations[real[0]].defunct ? real[0] : null);
  const hostTbd = !host;
  const slots = majorSlots(league, key);
  const spec = majorSpec(league, key);
  const size = spec?.size || (isWC ? league.settings.worldCupSize : league.settings.olympicsSize);
  const taken = new Set(host ? [host] : []);
  const cy = confedYearBefore(target);
  const fixed = [];
  if (host) fixed.push({ code: host, why: 'Host' });
  if (isWC && league.settings.worldCupDefending !== false) {
    const last = league.competitions.filter(c => c.type === 'worldcup' && c.status === 'done' && c.year < target).sort((a, b) => b.year - a.year)[0];
    const champ = last?.placements[0];
    if (champ && !taken.has(champ) && league.nations[champ] && !league.nations[champ].suspended) { taken.add(champ); fixed.push({ code: champ, why: `${last.year} champion` }); }
  }
  const feeder = olympicFeeder(league, key);
  let feed = null;
  if (feeder) {
    const picks = [];
    const order = feeder.comp?.status === 'done' ? feeder.comp.placements : rankingTable(league).map(x => x.code);
    for (const code of order) { if (picks.length >= feeder.places) break; if (!taken.has(code)) { picks.push(code); taken.add(code); } }
    feed = { ...feeder, picks, decided: feeder.comp?.status === 'done' };
  }
  const rows = [];
  for (const cf of league.confeds) {
    const n = slots[cf.id] || 0;
    const q = league.competitions.find(c => (c.type === 'wcq' || c.type === 'coqt') && c.confed === cf.id && c.qualifiesFor === key);
    const champ = q || league.competitions.find(c => c.type === 'confed' && c.confed === cf.id && c.year === cy);
    const decided = champ && champ.status === 'done';
    const order = decided ? (q ? q.qualified : champ.placements) : rankingTable(league, cf.id).map(x => x.code);
    const picks = [];
    for (const code of order) {
      if (picks.length >= n) break;
      if (taken.has(code) || league.nations[code]?.confed !== cf.id || league.nations[code].suspended) continue;
      picks.push(code);
      taken.add(code);
    }
    rows.push({ confed: cf, slots: n, picks, decided, champ });
  }
  const places = lcqPlaces(league, key);
  const lcqComp = league.competitions.find(c => c.type === 'lcq' && c.qualifiesFor === key) || null;
  const wild = [];
  for (const n of rankingTable(league)) {
    if (taken.size + (hostTbd ? 1 : 0) + wild.length + places >= size) break;
    if (!taken.has(n.code)) wild.push(n.code);
  }
  const lcq = places ? { places, comp: lcqComp, qualified: lcqComp?.status === 'done' ? lcqComp.qualified : null, entrants: lcqComp?.entrantsResolved ? lcqComp.entrants : null } : null;
  return { key, year: target, isWC, name: majorName(isWC ? 'worldcup' : 'olympics', league.gender, target), host, city: host ? (league.hostCities?.[key] || (real && real[0] === host ? real[1] : null) || hostCity(league, key, host)) : null, hostTbd, comp, rows, wild, lcq, size, final: !!comp, fixed, feed };
}

// ---------- editing an event: format, size, hosts ----------
const MAJOR_KEY = c => (c.type === 'worldcup' ? `WC${c.year}` : c.type === 'olympics' ? `OG${c.year}` : null);
/** Can this event's number of teams be changed (its field is built from qualifying or the ranking)? */
export function sizeEditable(comp) {
  return !['friendly', 'confedqual', 'nlgroup', 'confedcup', 'ccqual'].includes(comp.type);
}
/** The number of teams an event is set to have (its field may still be waiting on qualifying). */
export function eventSize(comp) {
  return Math.max(comp.entrants.length, comp.fieldSize || 0);
}

/**
 * Change an event before its first result: hosts (several nations and cities allowed; the
 * first is the main host), where the finals are played, the opening day, the number of
 * teams and the format. With saveDefault the format (and size) also become the default for
 * future editions of this kind of event.
 */
export function editEvent(league, comp, { spec = null, size = null, hosts = null, finalVenue = null, start = null, saveDefault = false, poolVenues = null, weekHosts = null, finals = null } = {}) {
  if (!canEdit(comp)) throw new Error('This event is fixed now that results are in.');
  const key = MAJOR_KEY(comp);
  let refield = false;
  if (hosts) {
    const list = [];
    // The same nation can be listed again for each extra city.
    for (const h of hosts) {
      if (!h.code || !league.nations[h.code]) continue;
      const city = (h.city || '').trim() || league.nations[h.code].city;
      if (!list.some(x => x.code === h.code && x.city.toLowerCase() === city.toLowerCase())) list.push({ code: h.code, city });
    }
    if (!list.length && comp.type !== 'nationsleague') throw new Error('Name at least one host.');
    comp.host = list[0]?.code || null;
    comp.city = list[0]?.city || null;
    comp.coHosts = list.slice(1);
    if (key) {
      league.hosts[key] = comp.host;
      (league.hostCities ||= {})[key] = comp.city;
      (league.coHosts ||= {})[key] = comp.coHosts.map(h => ({ ...h }));
      refield = true;
    }
  }
  if (finalVenue != null) comp.finalVenue = Math.max(0, +finalVenue || 0);
  if (poolVenues) {
    const n = eventVenues(league, comp).length;
    const pv = Object.fromEntries(Object.entries(poolVenues).filter(([, v]) => v !== '' && v != null && +v < n));
    comp.poolVenues = Object.keys(pv).length ? pv : null;
  }
  if (start != null && +start >= 1 && +start <= 360) comp.start = Math.round(+start);
  const oldN = eventSize(comp);
  if (size != null && sizeEditable(comp)) {
    const n = Math.round(+size);
    if (!(n >= 2 && n <= 64)) throw new Error('Choose between 2 and 64 teams.');
    if (key) { (league.majorSize ||= {})[key] = n; refield = true; }
    else if (comp.lazy) {
      // Field still to be settled by earlier events: it will be filled up (or cut) to n.
      comp.fieldSize = n;
      comp.entrantsResolved = false;
      if (comp.lazy === 'cf') {
        comp.entrants = (comp.direct || []).slice(0, n);
        const q = league.competitions.find(x => x.id === `${comp.year}-CQ-${comp.confed}`);
        if (q && q.status === 'scheduled' && !q.matches.some(m => m.result)) q.places = Math.max(0, n - q.direct.length);
      } else comp.entrants = [];
    } else if (comp.type === 'nationsleague') {
      const table = rankingTable(league).map(x => x.code);
      let m = comp.entrants.slice();
      if (n < m.length) m = m.sort((a, b) => table.indexOf(a) - table.indexOf(b)).slice(0, n);
      for (const c of table) { if (m.length >= n) break; if (!m.includes(c)) m.push(c); }
      if (m.length < n) throw new Error(`Only ${m.length} teams can play.`);
      comp.entrants = m;
      league.nlDivs = { ...(league.nlDivs || {}), 1: m.slice() };
      league.nationsLeagueCore = m.slice();
      if (comp.finalsHost && !m.includes(comp.finalsHost)) comp.finalsHost = null;
    } else if (comp.type === 'confed') {
      const members = rankingTable(league, comp.confed).map(x => x.code);
      if (n > members.length) throw new Error(`${confedShort(league, comp.confed)} has only ${members.length} teams.`);
      if (n !== comp.entrants.length || comp.fieldSize !== n) {
        // A new size: the field is kept in the order it was earned (qualifiers first), then the ranking.
        comp.fieldSize = n;
        const hostsIn = eventVenueCodes(comp).filter(c => members.includes(c));
        const earned = earnedOrder(league, comp.confed, comp.year);
        const keep = earned.length ? earned : comp.entrants;
        comp.entrants = [...new Set([...hostsIn, ...keep, ...comp.entrants, ...members])].filter(c => members.includes(c)).slice(0, n);
      }
    }
  }
  if (comp.type === 'confed' && hosts && !comp.lazy) {
    const hostsIn = eventVenueCodes(comp).filter(c => league.nations[c]?.confed === comp.confed && !comp.entrants.includes(c));
    if (hostsIn.length) comp.entrants = [...hostsIn, ...comp.entrants].slice(0, comp.entrants.length);
  }
  if (refield && key) comp.entrants = qualifyFor(league, key, comp.host);
  const n = eventSize(comp) || oldN;
  const useSpec = spec || formatToSpec(comp.format, oldN);
  const errs = checkSpec(useSpec, n);
  if (spec && errs.length) throw new Error(errs[0]);
  comp.format = errs.length ? majorFormat(n) : specToFormat(useSpec, n);
  if (comp.finalsHost && comp.format.stages) { /* keep the VNL finals host */ }
  if (comp.type === 'nationsleague') {
    if (finals) {
      comp.finalsHost = finals.host && league.nations[finals.host] ? finals.host : null;
      comp.finalsCity = (finals.city || '').trim() || (comp.finalsHost ? league.nations[comp.finalsHost].city : comp.finalsCity);
      if (comp.finalsHost) delete comp.finalsVenueCode;
    }
    if (weekHosts && !comp.host) {
      // Pool hosts picked week by week: only teams in the field, each in its own pool once a week.
      const plan = planWeekHosts(league, comp) || [];
      plan.forEach((wk, w) => wk.forEach((_, p) => {
        const h = weekHosts[w]?.[p];
        if (h === undefined) return;
        if (!h || !h.code || !comp.entrants.includes(h.code) || weekHosts[w].findIndex(x => x?.code === h.code) !== p) { wk[p] = null; return; }
        const city = (h.city || '').trim() || vnlCities(league.gender, h.code, league.nations[h.code]?.city)[0];
        wk[p] = { code: h.code, city };
      }));
      comp.weekHosts = plan;
    }
  }
  resetDraw(comp);
  if (saveDefault && spec) {
    (league.settings.formats ||= {})[templateKey(comp)] = JSON.parse(JSON.stringify(spec));
    if (comp.type === 'worldcup') league.settings.worldCupSize = n;
    if (comp.type === 'olympics') league.settings.olympicsSize = n;
    if (comp.type === 'nationsleague') league.settings.nationsLeagueSize = n;
    if (comp.type === 'confed') { (league.settings.confedQual ||= {})[comp.confed] = { ...(league.settings.confedQual?.[comp.confed] || {}), size: n, direct: Math.min(n, league.settings.confedQual?.[comp.confed]?.direct ?? n) }; }
  }
  return comp;
}
function eventVenueCodes(comp) {
  return [comp.host, ...(comp.coHosts || []).map(h => h.code)].filter(Boolean);
}

/** Saved default formats, and putting one back to the FIVB's. */
export function clearTemplate(league, key) {
  if (league.settings.formats) delete league.settings.formats[key];
}
