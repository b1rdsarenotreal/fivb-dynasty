// FIVB World Ranking: Elo-style "SUM" formula (FIFA/FIVB style)
//   P_after = P_before + I * (W - We)
//   We = 1 / (1 + 10^(-(P_team - P_opp) / divisor))
// W reflects the set score (like the FIVB's own ranking), plus placement bonus points
// awarded when a tournament finishes.

/** Result value for the winner by sets won and lost: 3–0 1.0, 3–1 0.85, 3–2 0.7. */
export function resultValue(won, lost) {
  if (lost <= 0) return 1.0;
  if (lost === 1) return 0.85;
  return 0.7;
}

// ---------- the FIVB World Ranking (in use since 2020) ----------
// Before each match the two World Ranking scores give the odds of all six set scores
// (a normal curve with fixed cut-points). The expected match result is the average of the
// set score values (3–0 +2, 3–1 +1.5, 3–2 +1, 2–3 −1, 1–3 −1.5, 0–3 −2) under those odds;
// a team gains (actual − expected) × the match weight ÷ 8. A winner never loses points.
export const FIVB_CUTS = [-1.06, -0.394, 0, 0.394, 1.06];
export const FIVB_SCALE = 8;
export const FIVB_SSV = [2, 1.5, 1, -1, -1.5, -2];
export const FIVB_WIN_MIN = 0.01;
export const FIVB_INACTIVE_LOSS = 50; // no counting matches in the past two years
export const isFivb = league => (league.settings.rankingModel || 'fivb') === 'fivb';

/** Standard normal distribution function. */
export function phi(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

/** Odds of 3–0, 3–1, 3–2, 2–3, 1–3, 0–3 for the team with score `a` against `b`. */
export function fivbOdds(a, b) {
  const D = FIVB_SCALE * (a - b) / 1000;
  const c = FIVB_CUTS.map(k => phi(k + D));
  return [c[0], c[1] - c[0], c[2] - c[1], c[3] - c[2], c[4] - c[3], 1 - c[4]];
}

/** Expected match result (between −2 and +2) for the team with score `a`. */
export function fivbExpected(a, b) {
  return fivbOdds(a, b).reduce((s, p, i) => s + p * FIVB_SSV[i], 0);
}

/** Set score value for a team that won `won` sets and lost `lost`. */
export function fivbSsv(won, lost) {
  const v = lost <= 0 ? 2 : lost === 1 ? 1.5 : 1;
  const w = won <= 0 ? 2 : won === 1 ? 1.5 : 1;
  return won > lost ? v : -w;
}

/** The FIVB match weight factor for a competition. */
export function fivbWeight(league, comp) {
  const w = league.settings.fivbWeights?.[comp.type];
  return w != null ? +w : 30;
}

/** A team's World Ranking score, set from its ranking points the first time it's needed. */
export function ensureWrs(n) {
  if (n.wrs == null) n.wrs = round2(Math.max(5, 120 + ((n.classicPoints ?? n.points ?? 1000) - 1000) * 0.4375));
  return n.wrs;
}

export function expected(pTeam, pOpp, divisor = 600) {
  return 1 / (1 + Math.pow(10, -(pTeam - pOpp) / divisor));
}

export function initialPoints(overall) {
  return Math.round(1000 + (overall - 50) * 16);
}

export function importanceFor(league, comp, match) {
  const imp = league.settings.importance[comp.type] || { group: 10, ko: 10 };
  return match.ko && !match.classif ? imp.ko : imp.group; // classification games count like group games
}

// ---------- confederation strength ----------
/**
 * Confederation coefficients (like FIFA's old confederation weighting): the average
 * strength of a confederation's 8 best nations, against the strongest confederation's,
 * set at the start of each season. 1.0 for the strongest, down to a floor of 0.50.
 * A match counts at the average of the two nations' coefficients, and bonuses from a
 * confederation's own events at its coefficient.
 */
export const COEF_FLOOR = 0.5;
const ovrOf = r => 0.35 * r.off + 0.45 * r.pit + 0.2 * r.def;
export function computeCoefficients(league) {
  const avg = {};
  for (const cf of league.confeds) {
    const top = Object.values(league.nations).filter(n => n.confed === cf.id && isActive(n)).map(n => ovrOf(n.ratingStart || n.rating)).sort((a, b) => b - a).slice(0, 8);
    avg[cf.id] = top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
  }
  const best = Math.max(...Object.values(avg), 1);
  const values = {};
  for (const [id, a] of Object.entries(avg)) values[id] = Math.round(Math.max(COEF_FLOOR, Math.min(1, (a / best) ** 2)) * 100) / 100;
  league.coef = { year: league.year, values, avg };
  return values;
}

/** A confederation's coefficient this season (a manual value from the Office wins). */
export function confedCoef(league, cfId) {
  if (league.settings.confedWeighting === false) return 1;
  const manual = league.settings.confedCoefManual?.[cfId];
  if (manual != null && manual !== '') return Math.max(0.3, Math.min(1.5, +manual));
  if (!league.coef || league.coef.year !== league.year || league.coef.values[cfId] == null) computeCoefficients(league);
  return league.coef.values[cfId] ?? 1;
}

/** The weight a match counts at: the average of the two nations' confederations. */
export function matchCoef(league, a, b) {
  return round2((confedCoef(league, league.nations[a].confed) + confedCoef(league, league.nations[b].confed)) / 2);
}

const FINAL_TOURNAMENTS = new Set(['worldcup', 'olympics', 'confed', 'nationsleague', 'vwc', 'gcc']);

/** Apply ranking change for a played match; stores the change on the match. */
export function applyMatchPoints(league, comp, match) {
  const A = league.nations[match.away];
  const H = league.nations[match.home];
  const r = match.result;
  const I = importanceFor(league, comp, match);
  const div = league.settings.rankingDivisor;
  const awayWon = r.away > r.home;
  const val = awayWon ? resultValue(r.away, r.home) : resultValue(r.home, r.away);
  const Wa = awayWon ? val : 1 - val;
  const We = expected(A.points, H.points, div);
  const C = matchCoef(league, match.away, match.home);
  let dA = I * C * (Wa - We);
  let dH = -dA;
  if (match.ko && !match.classif && league.settings.noLossInKnockouts && FINAL_TOURNAMENTS.has(comp.type)) {
    if (!awayWon && dA < 0) dA = 0;
    if (awayWon && dH < 0) dH = 0;
  }
  dA = Math.round(dA * 100) / 100;
  dH = Math.round(dH * 100) / 100;
  A.elo = round2(A.elo + dA);
  H.elo = round2(H.elo + dH);
  // The FIVB World Ranking, kept alongside (the Office picks which one is the ranking).
  const wA = ensureWrs(A), wH = ensureWrs(H);
  const mwf = fivbWeight(league, comp);
  let fA = 0, fH = 0;
  if (mwf > 0) {
    fA = (fivbSsv(r.away, r.home) - fivbExpected(wA, wH)) * mwf / FIVB_SCALE;
    fH = (fivbSsv(r.home, r.away) - fivbExpected(wH, wA)) * mwf / FIVB_SCALE;
    if (awayWon) fA = Math.max(fA, FIVB_WIN_MIN); else fH = Math.max(fH, FIVB_WIN_MIN);
    fA = round2(fA); fH = round2(fH);
    A.wrs = round2(wA + fA);
    H.wrs = round2(wH + fH);
    A.wrLast = H.wrLast = comp.year;
  }
  match.wr = { away: fA, home: fH };
  countGame(A, 1);
  countGame(H, 1);
  refreshPoints(league, A);
  refreshPoints(league, H);
  match.points = { away: dA, home: dH };
}

/** Undo a match's ranking change (used when editing a result). */
export function revertMatchPoints(league, match) {
  if (!match.points) return;
  const A = league.nations[match.away];
  const H = league.nations[match.home];
  A.elo = round2(A.elo - match.points.away);
  H.elo = round2(H.elo - match.points.home);
  if (match.wr) {
    A.wrs = round2(ensureWrs(A) - match.wr.away);
    H.wrs = round2(ensureWrs(H) - match.wr.home);
    match.wr = null;
  }
  countGame(A, -1);
  countGame(H, -1);
  refreshPoints(league, A);
  refreshPoints(league, H);
  match.points = null;
}

const round2 = x => Math.round(x * 100) / 100;

/** Games played by a new member; it joins the ranking at PROVISIONAL_GAMES. */
function countGame(n, d) {
  if (n.provGames == null) return;
  n.provGames = Math.max(0, n.provGames + d);
  n.provisional = n.provGames < PROVISIONAL_GAMES;
}

// Tournament bonus points count fully for the current and previous year,
// then 50% and 25%, and drop off after 4 years (like FIFA's old 4-year cycle).
export const BONUS_WEIGHTS = [1, 1, 0.5, 0.25];

export function activeBonus(league, n) {
  let total = 0;
  for (const b of n.bonuses) total += b.pts * (BONUS_WEIGHTS[league.year - b.year] || 0);
  return round2(total);
}

/** Every nation starts from a common base plus a starting edge (or deficit) from its
 *  strength. Like FIFA's ranking the edge doesn't fade: a nation that doesn't live up to
 *  it loses points to the nations that beat it, so the table settles on results. */
export const START_BASE = 1000;
export function activeSeed(league, n) {
  return n.seed ? n.seed.pts : 0;
}

/** New members are unranked until they've played this many games. */
export const PROVISIONAL_GAMES = 5;
export const isRanked = n => !n.provisional;

/** Split a nation's starting points into the base (kept) and its starting edge (fades). */
export function seedNation(n, year, start = n.elo) {
  n.seed = { pts: round2(start - START_BASE), year };
  n.elo = round2(n.elo - n.seed.pts);
}

/** Weaker confederations sit on a lower base: (1 − coefficient) × the base span below 1,000.
 *  Without it, every confederation's average would drift to 1,000 as starting points fade,
 *  since most games are played inside a confederation. */
export function confedOffset(league, n) {
  if (league.settings.confedWeighting === false) return 0;
  return round2(-(1 - confedCoef(league, n.confed)) * (league.settings.confedBaseSpan ?? 100));
}

/** Fit a new nation's starting edge so its first total equals its starting points. */
export function fitSeed(league, n) {
  if (n.seed && !n.seed.fit) {
    n.seed.pts = round2(n.seed.pts - confedOffset(league, n));
    n.seed.fit = true;
  }
}

export function refreshPoints(league, n) {
  n.classicPoints = round2(n.elo + confedOffset(league, n) + activeSeed(league, n) + activeBonus(league, n));
  ensureWrs(n);
  n.points = isFivb(league) ? n.wrs : n.classicPoints;
}

/** Ranking change from a match under the ranking in use. */
export function matchRankChange(league, m) {
  return isFivb(league) ? m.wr || null : m.points || null;
}

/** FIVB rule: a team with no counting matches in the past two years loses 50 points. */
export function applyInactivity(league, year) {
  const hit = [];
  for (const n of Object.values(league.nations)) {
    if (n.defunct || n.suspended || n.provisional) continue;
    n.wrLast ??= year - 1;
    if (year - n.wrLast > 2 && n.wrInactive !== year) {
      n.wrs = round2(Math.max(0, ensureWrs(n) - FIVB_INACTIVE_LOSS));
      n.wrInactive = year;
      hit.push(n.code);
    }
  }
  return hit;
}

export function refreshAllPoints(league) {
  for (const n of Object.values(league.nations)) {
    n.bonuses = n.bonuses.filter(b => league.year - b.year < BONUS_WEIGHTS.length);
    refreshPoints(league, n);
  }
}

export function applyBonus(league, comp) {
  const table = league.settings.bonus[comp.type] || [];
  comp.bonus = {};
  comp.placements.forEach((code, i) => {
    // Bonuses from a confederation's own events count at its coefficient.
    const b = round2((table[i] || 0) * (comp.confed ? confedCoef(league, comp.confed) : 1));
    if (b) {
      const n = league.nations[code];
      n.bonuses.push({ year: comp.year, comp: comp.id, pts: b });
      refreshPoints(league, n);
      comp.bonus[code] = b;
    }
  });
}

/** Sorted list of nations by points. */
/** Nations by points; unranked new members come last. */
/** Teams that take part this season (not dissolved, not suspended). */
export const isActive = n => !n.defunct && !n.suspended;
export function rankingTable(league, confed = null, { all = false } = {}) {
  return Object.values(league.nations)
    .filter(n => (all || isActive(n)) && (!confed || n.confed === confed))
    .sort((a, b) => (a.provisional ? 1 : 0) - (b.provisional ? 1 : 0) || b.points - a.points || a.name.localeCompare(b.name));
}

export function worldRankMap(league) {
  const m = {};
  rankingTable(league).forEach((n, i) => (m[n.code] = i + 1));
  return m;
}

export function snapshotRankings(league, label) {
  const pts = {};
  const classic = {}, wrs = {};
  for (const n of Object.values(league.nations)) { pts[n.code] = n.points; classic[n.code] = n.classicPoints ?? n.points; wrs[n.code] = ensureWrs(n); }
  const unranked = Object.values(league.nations).filter(n => n.provisional).map(n => n.code);
  league.rankHistory.push({ label, year: league.year, points: pts, classic, wrs, model: isFivb(league) ? 'fivb' : 'classic', ...(unranked.length ? { unranked } : {}) });
}

/** Past releases in the ranking in use (older releases had only the classic points;
 *  their FIVB scores are estimated from them the same way starting scores are). */
export function syncRankHistory(league) {
  const fivb = isFivb(league);
  for (const h of league.rankHistory || []) {
    const was = h.model || 'classic';
    h.classic ||= was === 'classic' ? { ...h.points } : null;
    h.wrs ||= was === 'fivb' ? { ...h.points } : Object.fromEntries(Object.entries(h.points).map(([c, p]) => [c, round2(Math.max(5, 120 + (p - 1000) * 0.4375))]));
    if (fivb) h.points = { ...h.wrs };
    else if (h.classic) h.points = { ...h.classic };
    h.model = fivb || !h.classic ? (fivb ? 'fivb' : was) : 'classic';
  }
}
