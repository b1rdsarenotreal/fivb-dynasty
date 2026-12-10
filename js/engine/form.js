// Dynamic ratings: every result nudges both nations' attack, serve & block and
// defence a little, by how they did against what was expected, plus a touch of
// luck. Changes are stored on the match so a cleared result undoes them exactly.
import { normal } from './rng.js?v=20261209194525';

const K = { olympics: 1.2, worldcup: 1.2, vwc: 1.1, gcc: 1.1, wcq: 0.8, coqt: 1, nlgroup: 0.8, confed: 1, nationsleague: 1, challenger: 0.9, lcq: 0.9, confedqual: 0.8, ccqual: 0.8, confedcup: 0.8, friendly: 0.5 };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function ovr(r) {
  return 0.35 * r.off + 0.45 * r.pit + 0.2 * r.def;
}

/** Fractional ratings behind the whole-number ones shown in the game. */
function exact(n) {
  if (!n.ratingF || ['off', 'pit', 'def'].some(k => Math.round(n.ratingF[k]) !== n.rating[k])) n.ratingF = { ...n.rating };
  return n.ratingF;
}

/** Apply a change and return what was actually applied (the 10–99 limits can cut it short). */
function apply(n, d, sign) {
  const f = exact(n);
  const done = {};
  for (const k of ['off', 'pit', 'def']) {
    const v = clamp(f[k] + sign * d[k], 10, 99);
    done[k] = (v - f[k]) * sign;
    f[k] = v;
    n.rating[k] = Math.round(f[k]);
  }
  return done;
}

export function applyForm(league, comp, match) {
  if (league.settings.dynamicRatings === false || !match.result) return;
  const A = league.nations[match.away];
  const H = league.nations[match.home];
  const r = match.result;
  const k = 1.6 * (K[comp.type] ?? 1) * (league.settings.formSpeed ?? 1);
  const diff = ovr(H.rating) + (match.neutral ? 0 : 1.8) - ovr(A.rating);
  const weHome = 1 / (1 + 10 ** (-diff / 14));
  // How a side did against what was expected: the share of sets (and points, when known) it won.
  const share = (f, a) => (f + a ? f / (f + a) : 0.5);
  const side = (sf, sa, pf, pa, won, we) => {
    const base = k * ((won ? 1 : 0) - we);
    const exp = 0.5 + (we - 0.5) * 0.6;
    const perf = clamp((share(sf, sa) - exp) * 6 + (pf + pa ? (share(pf, pa) - (0.5 + (we - 0.5) * 0.15)) * 20 : 0), -4, 4);
    const luck = () => normal(league) * 0.12 * k;
    const round = x => Math.round(x * 1000) / 1000;
    return { off: round(0.7 * base + 0.05 * k * perf + luck()), pit: round(0.7 * base + 0.05 * k * perf + luck()), def: round(0.45 * base + 0.04 * k * perf + luck()) };
  };
  const homeWon = r.home > r.away;
  const p = r.pts || { away: 0, home: 0 };
  const dA = side(r.away, r.home, p.away, p.home, !homeWon, 1 - weHome);
  const dH = side(r.home, r.away, p.home, p.away, homeWon, weHome);
  match.form = { away: apply(A, dA, 1), home: apply(H, dH, 1) };
}

export function revertForm(league, match) {
  if (!match.form) return;
  apply(league.nations[match.away], match.form.away, -1);
  apply(league.nations[match.home], match.form.home, -1);
  match.form = null;
}

/** Keep the exact ratings in step after a hand edit. */
export function syncExact(n) {
  n.ratingF = { ...n.rating };
}
