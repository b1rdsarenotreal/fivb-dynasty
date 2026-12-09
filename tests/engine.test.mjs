// Engine test: plays both dynasties from 1990 to 2032 and checks the calendar, the fields
// and the scoring rules of each era.  Run: npm test
import assert from 'node:assert/strict';
import { createLeague, simulate, advanceYear, yearComplete, yearCompetitions, migrateLeague } from '../js/engine/league.js';
import { recordResult, clearResult } from '../js/engine/tournament.js';
import { manualResult } from '../js/engine/sim.js';
import { isWorldChampYear, isOlympicYear, isConfedYear } from '../js/engine/era.js';

const END = +(process.env.END || 2032);
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

for (const gender of ['men', 'women']) {
  const L = createLeague(7, gender);
  ok(L.year === 1990, 'starts in 1990');
  ok(L.nations.URS && L.nations.YUG && L.nations.TCH && L.nations.GDR, 'the 1990 world has the USSR, Yugoslavia, Czechoslovakia and East Germany');
  ok(!L.nations.RUS && !L.nations.CZE && !L.nations.SRB, 'and none of their successors yet');

  // A hand-entered score in the first event.
  const first = yearCompetitions(L).sort((a, b) => a.start - b.start)[0];
  simulate(L, 'day');
  const m = first.matches.find(x => !x.result);
  if (m) {
    const r = manualResult({ line: { away: [15, 12, 16, 15], home: [10, 15, 14, 9] }, scoring: 'sideout' });
    ok(r.away === 3 && r.home === 1 && r.pts.away === 58, 'set scores add up to a 3–1 win');
    recordResult(L, first, m, r);
    ok(m.points, 'ranking points applied');
    clearResult(L, first, m);
    ok(!m.result, 'result cleared');
  }
  assert.throws(() => manualResult({ away: 3, home: 3 }), /three sets/);
  assert.throws(() => manualResult({ line: { away: [25, 25, 25, 25], home: [20, 20, 20, 20] } }), /already won/);

  for (let y = 1990; y <= END; y++) {
    simulate(L, 'year');
    ok(yearComplete(L), `${gender} ${y} completes`);
    const comps = yearCompetitions(L);
    const has = t => comps.some(c => c.type === t);
    ok(has('worldcup') === isWorldChampYear(y), `${gender} ${y}: World Championship only in its years`);
    ok(has('olympics') === isOlympicYear(y), `${gender} ${y}: Olympics only in its years`);
    ok(has('confed') === isConfedYear(y), `${gender} ${y}: continental championships only in their years`);
    ok(has('nationsleague') === (gender === 'men' || y >= 1993), `${gender} ${y}: yearly league`);
    ok(has('vwc') === (y >= 1991 && y <= 2019 && y % 4 === 3), `${gender} ${y}: World Cup 1991–2019`);
    ok(has('challenger') === (y >= 2018), `${gender} ${y}: Challenger Cup from 2018`);
    for (const c of comps) {
      for (const code of c.entrants) {
        const n = L.nations[code];
        ok(n && !n.defunct, `${c.id}: ${code} exists`);
        ok(!n.suspended || c.status === 'done', `${c.id}: ${code} is not suspended`);
      }
      for (const x of c.matches) {
        const r = x.result;
        ok(Math.max(r.away, r.home) === 3 && Math.min(r.away, r.home) <= 2, `${x.id}: best of five`);
        if (r.line && r.simulated) {
          const maxPts = Math.max(...r.line.away.slice(0, 4), ...r.line.home.slice(0, 4));
          if (y < 1999) ok(maxPts <= 17, `${x.id}: side-out sets capped at 17`);
          else ok(maxPts >= 25, `${x.id}: rally-point sets to 25`);
        }
      }
    }
    const wc = comps.find(c => c.type === 'worldcup');
    if (wc) ok(wc.entrants.length === (y >= 2025 ? 32 : y <= 1994 || (gender === 'women' && y <= 1998) ? 16 : 24), `${gender} ${y}: World Championship size ${wc.entrants.length}`);
    const og = comps.find(c => c.type === 'olympics');
    if (og) ok(og.entrants.length === 12, `${gender} ${y}: 12 Olympic teams`);
    if (y === 2022 || y === 2025) ok(!comps.some(c => c.entrants.includes('RUS')), `${y}: Russia suspended`);
    advanceYear(L);
  }
  ok(L.nations.RUS && L.nations.SRB && L.nations.CZE, 'successors exist');
  ok(L.nations.URS.defunct === 1991 && L.nations.YUG.defunct === 2002, 'dissolution years');
  const copy = migrateLeague(JSON.parse(JSON.stringify(L)));
  ok(copy.year === L.year && copy.gender === gender, 'save round trip');
  console.log(`${gender}: ${L.year - 1990} seasons, ${L.competitions.length} competitions`);
}
console.log(`ok — ${checks} checks`);
