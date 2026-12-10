// Engine test: plays both dynasties from 2000 to 2032 on today's FIVB structure and checks
// the calendar, the fields, the hosts and the scoring.  Run: npm test
import assert from 'node:assert/strict';
import { createLeague, simulate, advanceYear, yearComplete, yearCompetitions, migrateLeague } from '../js/engine/league.js';
import { recordResult, clearResult } from '../js/engine/tournament.js';
import { manualResult } from '../js/engine/sim.js';
import { isWorldChampYear, isOlympicYear, isConfedYear } from '../js/engine/era.js';
import { annualLeague, challengerCup, worldChamp, olympics, continental, COPY_UNTIL } from '../js/engine/editions.js';

const END = +(process.env.END || 2032);
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

for (const gender of ['men', 'women']) {
  const L = createLeague(7, gender);
  ok(L.year === 2000, 'starts in 2000');
  ok(L.nations.YUG && L.nations.RUS && L.nations.CZE && !L.nations.URS && !L.nations.SRB, 'the 2000 world: Yugoslavia, Russia, Czechia; no Soviet Union, no Serbia yet');

  // A hand-entered score in the first event.
  const first = yearCompetitions(L).sort((a, b) => a.start - b.start)[0];
  simulate(L, 'day');
  const m = first.matches.find(x => !x.result);
  if (m) {
    const r = manualResult({ line: { away: [25, 22, 26, 25], home: [20, 25, 24, 19] } });
    ok(r.away === 3 && r.home === 1 && r.pts.away === 98, 'set scores add up to a 3–1 win');
    recordResult(L, first, m, r);
    ok(m.points, 'ranking points applied');
    clearResult(L, first, m);
    ok(!m.result, 'result cleared');
  }
  assert.throws(() => manualResult({ away: 3, home: 3 }), /three sets/);
  assert.throws(() => manualResult({ line: { away: [25, 25, 25, 25], home: [20, 20, 20, 20] } }), /already won/);

  for (let y = 2000; y <= END; y++) {
    simulate(L, 'year');
    ok(yearComplete(L), `${gender} ${y} completes`);
    const comps = yearCompetitions(L);
    const has = t => comps.some(c => c.type === t);
    ok(has('worldcup') === isWorldChampYear(y), `${gender} ${y}: World Championship only in its years`);
    ok(has('olympics') === isOlympicYear(y), `${gender} ${y}: Olympics only in its years`);
    ok(has('confed') === isConfedYear(y), `${gender} ${y}: continental championships only in their years`);
    ok(has('nationsleague'), `${gender} ${y}: VNL every year`);
    ok(!has('vwc') && !has('gcc') && !has('challenger') && !has('wcq') && !has('coqt'), `${gender} ${y}: no events outside today's structure`);
    const nl = comps.find(c => c.type === 'nationsleague');
    ok(nl.entrants.length === 18 && nl.matches.filter(m => !m.ko).length === 18 * 12 / 2, `${gender} ${y}: VNL 18 teams, 12 matches each (${nl.matches.filter(m => !m.ko).length})`);
    ok(nl.koRounds[0].length === 4, `${gender} ${y}: VNL Final Eight`);
    ok(has('lcq') === isOlympicYear(y + 1), `${gender} ${y}: Olympic qualification tournaments the year before the Games`);
    for (const cf of ['EU', 'AS', 'NC', 'SA', 'AF']) {
      const spec = continental(gender, cf, y);
      const c = comps.find(x => x.id === `${y}-CF-${cf}`);
      ok(!!spec === !!c, `${gender} ${y} ${cf}: continental championship in even years`);
      if (spec && c && cf !== 'EU') ok(c.entrants.length === Math.min(spec.size, Object.values(L.nations).filter(n => n.confed === cf && !n.defunct && !n.suspended).length), `${gender} ${y} ${cf}: ${spec.size} teams (${c.entrants.length})`);
      if (spec?.host && c && L.nations[spec.host]) ok(c.host === spec.host, `${y} ${cf}: real host ${spec.host}`);
    }
    const ogs = olympics(y);
    if (ogs) ok(comps.find(c => c.type === 'olympics').host === ogs.host, `${y}: Olympic host ${ogs.host}`);
    const wcs = worldChamp(gender, y);
    if (wcs?.host) ok(comps.find(c => c.type === 'worldcup').host === wcs.host, `${y}: World Championship host ${wcs.host}`);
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
          ok(maxPts >= 25, `${x.id}: rally-point sets to 25`);
        }
      }
    }
    const wc = comps.find(c => c.type === 'worldcup');
    if (wc) ok(wc.entrants.length === 32 && wc.groups.filter(g => !g.stage).length === 8 && wc.koRounds[0].length === 8, `${gender} ${y}: 32-team World Championship, 8 pools, round of 16`);
    const og = comps.find(c => c.type === 'olympics');
    if (og) ok(og.entrants.length === 12 && og.groups.length === 3, `${gender} ${y}: 12 Olympic teams in 3 pools`);
    if (y === 2022 || y === 2025) ok(!comps.some(c => c.entrants.includes('RUS')), `${y}: Russia suspended`);
    advanceYear(L);
  }
  ok(L.nations.SCG && L.nations.SRB && L.nations.MNE, 'Serbia and Montenegro, then Serbia and Montenegro apart');
  ok(L.nations.YUG.defunct === 2002 && L.nations.SCG.defunct === 2006, 'dissolution years');
  const copy = migrateLeague(JSON.parse(JSON.stringify(L)));
  ok(copy.year === L.year && copy.gender === gender, 'save round trip');
  console.log(`${gender}: ${L.year - 1990} seasons, ${L.competitions.length} competitions`);
}
console.log(`ok — ${checks} checks`);
