// Rally-by-rally volleyball match simulation, best of five sets, with the scoring of the era:
//   to 1998: side-out scoring (only the serving team scores), sets to 15 capped at 17;
//            the fifth set rally-point to 15 (since 1988).
//   from 1999: rally-point scoring, sets to 25, fifth set to 15, win by two, no cap.
import { rand, normal } from './rng.js?v=20261209194525';

export const SETS_TO_WIN = 3;
export const RALLY_FROM = 1999;
export const scoringFor = year => (year >= RALLY_FROM ? 'rally' : 'sideout');

export function setRules(scoring, setNo) {
  if (setNo === 5) return { to: 15, rally: true, cap: null };
  return scoring === 'rally' ? { to: 25, rally: true, cap: null } : { to: 15, rally: false, cap: 17 };
}

/** One number for a team: attack, serve & block, reception & defence. */
export function strength(r) {
  return 0.35 * r.off + 0.45 * r.pit + 0.2 * r.def;
}

const SERVE_WIN = 0.37; // a serving team wins about 37% of rallies between equal sides
const EDGE = 0.0042; // each rating point of difference shifts every rally by this much

function playSet(league, eA, rules, aServes) {
  let a = 0, h = 0;
  let serveA = aServes;
  const pA = s => Math.max(0.03, Math.min(0.97, (s ? SERVE_WIN : 1 - SERVE_WIN) + eA));
  for (let guard = 0; guard < 400; guard++) {
    const aWon = rand(league) < pA(serveA);
    if (rules.rally) {
      if (aWon) a++; else h++;
    } else if (aWon === serveA) {
      if (aWon) a++; else h++;
    }
    serveA = aWon;
    const hi = Math.max(a, h), lo = Math.min(a, h);
    if (rules.cap && hi >= rules.cap) break;
    if (hi >= rules.to && hi - lo >= 2) break;
  }
  return [a, h];
}

function gameForm(league, r, homeBoost) {
  return strength(r) + normal(league) * 2.6 + homeBoost;
}

/**
 * Simulate one match. awayR/homeR are rating objects {off, pit, def}.
 * Returns a result in the same shape a hand-entered score produces.
 */
export function simulateGame(league, awayR, homeR, { neutral = true, year = league.year || 2000 } = {}) {
  const scoring = scoringFor(year);
  const A = gameForm(league, awayR, 0);
  const H = gameForm(league, homeR, neutral ? 0 : 1.8);
  let sa = 0, sh = 0;
  const la = [], lh = [];
  let aServes = rand(league) < 0.5;
  for (let set = 1; sa < SETS_TO_WIN && sh < SETS_TO_WIN; set++) {
    if (set === 5) aServes = rand(league) < 0.5;
    const eA = (A - H + normal(league) * 1.6) * EDGE;
    const [pa, ph] = playSet(league, eA, setRules(scoring, set), aServes);
    la.push(pa);
    lh.push(ph);
    pa > ph ? sa++ : sh++;
    aServes = !aServes;
  }
  return finish(sa, sh, { away: la, home: lh }, scoring, true);
}

function finish(sa, sh, line, scoring, simulated) {
  const sum = xs => xs.reduce((x, y) => x + y, 0);
  const pts = line ? { away: sum(line.away), home: sum(line.home) } : null;
  return {
    away: sa,
    home: sh,
    innings: sa + sh, // sets played (kept under this name for older code paths)
    sets: sa + sh,
    extra: sa + sh === 5,
    runRule: false,
    line,
    pts,
    scoring,
    hits: null,
    errors: null,
    simulated,
  };
}

/**
 * Build a result from an entered score: either set scores (points per set), which then set
 * the sets won, or just the sets won (3–1).
 */
export function manualResult({ away, home, line = null, scoring = 'rally' }) {
  const num = v => (v === '' || v == null ? null : Math.max(0, Math.floor(+v)));
  if (line) {
    const a = line.away.map(num), h = line.home.map(num);
    const sets = [];
    for (let i = 0; i < Math.max(a.length, h.length); i++) {
      if (a[i] == null && h[i] == null) continue;
      if (a[i] == null || h[i] == null) throw new Error(`Set ${i + 1}: enter both scores.`);
      if (a[i] === h[i]) throw new Error(`Set ${i + 1} can't be tied.`);
      sets.push([a[i], h[i]]);
    }
    if (sets.length) {
      line = { away: sets.map(s => s[0]), home: sets.map(s => s[1]) };
      away = sets.filter(s => s[0] > s[1]).length;
      home = sets.length - away;
      // No set may be played once a side has three.
      let x = 0, y = 0;
      for (const [p, q] of sets) {
        if (x === 3 || y === 3) throw new Error('A set was entered after the match was already won.');
        p > q ? x++ : y++;
      }
    } else line = null;
  }
  away = num(away);
  home = num(home);
  if (away == null || home == null) throw new Error('Enter the sets won by each team (or the set scores).');
  if (Math.max(away, home) !== 3 || Math.min(away, home) > 2) throw new Error('A match ends when one team wins three sets (3–0, 3–1 or 3–2).');
  return finish(away, home, line, scoring, false);
}

/** Set score text: "25–21, 23–25, 25–18, 25–22". */
export function setScores(r, flip = false) {
  if (!r?.line) return '';
  return r.line.away.map((a, i) => (flip ? `${r.line.home[i]}–${a}` : `${a}–${r.line.home[i]}`)).join(', ');
}

// ---------- win probability ----------
// Estimated by simulating the matchup on a private random sequence (so it never
// changes the dynasty's own results). Cached per pair of ratings.
const probCache = new Map();
export function winProbability(awayR, homeR, { neutral = true, year = 2000 } = {}) {
  const sc = scoringFor(year);
  const key = `${awayR.off},${awayR.pit},${awayR.def}|${homeR.off},${homeR.pit},${homeR.def}|${neutral ? 1 : 0}|${sc}`;
  if (probCache.has(key)) return probCache.get(key);
  let seed = 0;
  for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const scratch = { rngState: seed };
  const N = 300;
  let away = 0;
  for (let i = 0; i < N; i++) {
    const r = simulateGame(scratch, awayR, homeR, { neutral, year });
    if (r.away > r.home) away++;
  }
  const p = { away: away / N, home: 1 - away / N };
  if (probCache.size > 5000) probCache.clear();
  probCache.set(key, p);
  return p;
}
