// Engine test: plays both dynasties from 2000 to 2032 on today's FIVB structure and checks
// the calendar, the fields, the hosts and the scoring.  Run: npm test
import assert from 'node:assert/strict';
import { scheduleDay } from '../js/engine/time.js';
import { createLeague, simulate, advanceYear, yearComplete, yearCompetitions, migrateLeague } from '../js/engine/league.js';
import { recordResult, clearResult, groupStandings, makeDraw } from '../js/engine/tournament.js';
import { manualResult } from '../js/engine/sim.js';
import { isWorldChampYear, isOlympicYear, isConfedYear } from '../js/engine/era.js';
import { roadTo, confedQualifiers, setConfedHost, yearEndOrder, decidedMoves, generateYear, editEvent, refreshConfedQuals, mergeAmericas, qualWindowPassed, buildConfedQual, nextDay } from '../js/engine/league.js';
import { checkSpec } from '../js/engine/formats.js';
import { fivbOdds, fivbExpected, rankingTable, refreshAllPoints } from '../js/engine/rankings.js';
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
    ok(has('worldcup') === isWorldChampYear(y), `${gender} ${y}: World Cup only in its years`);
    ok(has('olympics') === isOlympicYear(y), `${gender} ${y}: Olympics only in its years`);
    ok(has('confed') === isConfedYear(y), `${gender} ${y}: continental championships only in their years`);
    ok(has('nationsleague'), `${gender} ${y}: VNL every year`);
    ok(!has('vwc') && !has('gcc') && !has('wcq') && !has('coqt'), `${gender} ${y}: no events outside today's structure`);
    const ccy = comps.find(c => c.type === 'challenger');
    ok(ccy && ccy.entrants.length === 8 && ccy.status === 'done', `${gender} ${y}: 8-team Challenger Cup`);
    ok(ccy.entrants.filter(c => comps.find(x => x.type === 'nationsleague').entrants.includes(c)).join() === (ccy.relegatedEntrant || ''), `${gender} ${y}: Challenger Cup: outside the VNL, plus the VNL's last team`);
    const cups = comps.filter(c => c.type === 'confedcup');
    ok(L.confeds.every(cf => cups.some(c => c.confed === cf.id && c.division === 0)), `${gender} ${y}: a League A in every confederation`);
    ok(cups.some(c => /Nations League · League A/.test(c.name)), `${gender} ${y}: continental Nations League names`);
    const nl = comps.find(c => c.type === 'nationsleague');
    ok(nl.entrants.length === 18 && nl.matches.filter(m => !m.ko).length === 18 * 12 / 2, `${gender} ${y}: VNL 18 teams, 12 matches each (${nl.matches.filter(m => !m.ko).length})`);
    ok(nl.koRounds[0].length === 4, `${gender} ${y}: VNL Final Eight`);
    ok(has('lcq') === isOlympicYear(y + 1), `${gender} ${y}: Olympic qualification tournaments the year before the Games`);
    for (const cf of ['EU', 'AS', 'NC', 'AF']) {
      const spec = continental(gender, cf, y);
      const c = comps.find(x => x.id === `${y}-CF-${cf}`);
      ok(!!spec === !!c, `${gender} ${y} ${cf}: continental championship in even years`);
      if (spec && c && cf !== 'EU') ok(c.entrants.length === Math.min(spec.size, Object.values(L.nations).filter(n => n.confed === cf && !n.defunct && !n.suspended).length), `${gender} ${y} ${cf}: ${spec.size} teams (${c.entrants.length})`);
      if (spec?.host && c && L.nations[spec.host]) ok(c.host === spec.host, `${y} ${cf}: real host ${spec.host}`);
    }
    const ogs = olympics(y);
    if (ogs) ok(comps.find(c => c.type === 'olympics').host === ogs.host, `${y}: Olympic host ${ogs.host}`);
    const wcs = worldChamp(gender, y);
    if (wcs?.host) ok(comps.find(c => c.type === 'worldcup').host === wcs.host, `${y}: World Cup host ${wcs.host}`);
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
    if (wc) ok(wc.entrants.length === 32 && wc.groups.filter(g => !g.stage).length === 8 && wc.koRounds[0].length === 8, `${gender} ${y}: 32-team World Cup, 8 pools, round of 16`);
    const og = comps.find(c => c.type === 'olympics');
    if (og) ok(og.entrants.length === 12 && og.groups.length === 3, `${gender} ${y}: 12 Olympic teams in 3 pools`);
    if (og && y > 2000) {
      const v = Object.values(L.qualificationNotes[`OG${y}`]);
      ok(v.filter(x => / #\d+$/.test(x)).length === 4 && v.filter(x => x === 'Olympic Qualification Tournament').length === 7 && v.includes('Host'), `${gender} ${y}: Olympics = host + 4 continental champions + 7 from the OQT`);
    }
    if (wc) {
      const v = Object.values(L.qualificationNotes[`WC${y}`]);
      const q = { CEV: 10, AVC: 5, PAVC: 6, CAVB: 3 };
      ok(Object.entries(q).every(([k, n]) => v.filter(x => x.startsWith(k + ' #')).length === n), `${gender} ${y}: World Cup quotas from the continental championships`);
    }
    ok(has('worldcup') + has('olympics') + has('confed') === 1, `${gender} ${y}: one of Olympics, World Cup or continental championships`);
    if (y === 2022 || y === 2025) ok(!comps.some(c => c.entrants.includes('RUS')), `${y}: Russia suspended`);
    const ccWin = ccy.placements[0], nlLast = nl.placements[nl.placements.length - 1];
    advanceYear(L);
    const vnlNext = L.nlDivs[1];
    ok(vnlNext.length === 18 && (L.nations[ccWin].defunct || L.nations[ccWin].suspended || vnlNext.includes(ccWin)) && (ccWin === nlLast || !vnlNext.includes(nlLast) || nl.entrants.some(c => L.nations[c].suspended || L.nations[c].defunct)), `${gender} ${y}: Challenger Cup winner up, last in the VNL down`);
  }
  ok(L.nations.SCG && L.nations.SRB && L.nations.MNE, 'Serbia and Montenegro, then Serbia and Montenegro apart');
  ok(L.nations.YUG.defunct === 2002 && L.nations.SCG.defunct === 2006, 'dissolution years');
  const copy = migrateLeague(JSON.parse(JSON.stringify(L)));
  ok(copy.year === L.year && copy.gender === gender, 'save round trip');
  console.log(`${gender}: ${L.year - 1990} seasons, ${L.competitions.length} competitions`);
}
// ---------- format builder, byes and co-hosts ----------
{
  const L = createLeague(11, 'men');
  // Play to the 2002 World Cup and rebuild it: 5 groups (uneven), 7 through to a knockout (one bye),
  // co-hosted by Italy (Rome) and Bulgaria (Sofia), final in Sofia, 30 teams.
  simulate(L, 'year'); advanceYear(L); simulate(L, 'year'); advanceYear(L);
  const wc = L.competitions.find(c => c.id === '2002-WC');
  editEvent(L, wc, { size: 30, hosts: [{ code: 'ITA', city: 'Rome' }, { code: 'BUL', city: 'Sofia' }], finalVenue: 1,
    spec: { kind: 'groups', groups: 5, legs: 1, through: 7, round2: null, through2: 0, ko: { third: true, classification: false } }, saveDefault: true });
  ok(wc.entrants.length === 30 && wc.entrants.includes('ITA') && wc.entrants.includes('BUL'), 'co-hosts qualify; 30 teams');
  simulate(L, 'year');
  ok(wc.status === 'done', 'custom World Cup completes');
  ok(wc.groups.filter(g => !g.stage).length === 5 && wc.groups.filter(g => !g.stage).map(g => g.teams.length).sort().join() === '6,6,6,6,6', '5 groups of 6');
  const gi = t => wc.groups.findIndex(g => g.teams.includes(t));
  ok(gi('ITA') !== gi('BUL'), 'co-hosts drawn into different groups');
  const venues = new Set(wc.matches.filter(m => !m.ko).map(m => m.venue?.city));
  ok(venues.has('Rome') && venues.has('Sofia'), 'pools spread over both host cities');
  ok(wc.matches.filter(m => m.ko).every(m => m.venue?.city === 'Sofia'), 'knockout in the chosen final venue');
  ok(wc.koPlan && wc.koPlan.filter(p => p.bye).length === 1 && wc.koRounds[0].length === 3, '7-team knockout: one bye, three quarterfinals');
  ok(wc.placements.length === 30 && new Set(wc.placements).size === 30, 'every team placed');
  ok(L.settings.formats.worldcup && L.settings.worldCupSize === 30, 'saved as the default');
  advanceYear(L); simulate(L, 'year'); advanceYear(L);
  // A 12-team Olympics with a second round (results carried over), then a 6-team knockout.
  const og = L.competitions.find(c => c.id === '2004-OG');
  editEvent(L, og, { spec: { kind: 'groups', groups: 2, legs: 1, through: 8, round2: { groups: 2, carry: true }, through2: 6, ko: { third: true } } });
  simulate(L, 'year');
  ok(og.status === 'done' && og.koPlan?.filter(p => p.bye).length === 2, '6-team knockout after a second round: two byes');
  ok(og.groups.some(g => g.carryFrom), 'second round carries results over');
  ok(checkSpec({ kind: 'groups', groups: 7, through: 4, ko: {} }, 12).length > 0, 'impossible formats are refused');
  advanceYear(L); simulate(L, 'year'); advanceYear(L);
  const wc3 = L.competitions.find(c => c.id === '2006-WC');
  ok(wc3.entrants.length === 30 && wc3.format.spec?.groups === 5, 'the next World Cup uses the saved default');
}
// ---------- team counts for events still waiting on qualifying, and the VNL ----------
{
  const L = createLeague(12, 'women');
  simulate(L, 'year'); advanceYear(L);
  const eu = L.competitions.find(c => c.id === '2001-CF-EU');
  editEvent(L, eu, { size: 20, spec: { kind: 'groups', groups: 4, legs: 1, through: 8, round2: null, through2: 0, ko: { third: true } } });
  const nl = L.competitions.find(c => c.id === '2001-NL');
  editEvent(L, nl, { size: 16 });
  simulate(L, 'year');
  ok(eu.entrants.length === 20 && eu.status === 'done', 'Euro resized to 20');
  ok(nl.entrants.length === 16 && nl.status === 'done', 'VNL resized to 16');
}
// ---------- two cities in one host country ----------
{
  const L = createLeague(14, 'women');
  const og = L.competitions.find(c => c.id === '2000-OG');
  editEvent(L, og, { hosts: [{ code: 'AUS', city: 'Sydney' }, { code: 'AUS', city: 'Melbourne' }], finalVenue: 0 });
  simulate(L, 'year');
  const cities = new Set(og.matches.filter(m => !m.ko).map(m => m.venue?.city));
  ok(cities.has('Sydney') && cities.has('Melbourne') && og.entrants.filter(c => c === 'AUS').length === 1, 'one host nation, two cities');
  ok(og.matches.filter(m => m.ko).every(m => m.venue.city === 'Sydney'), 'finals in Sydney');
}
// ---------- changing continental qualifying in a championship year ----------
{
  const L = createLeague(15, 'men');
  for (let i = 0; i < 3; i++) { simulate(L, 'year'); advanceYear(L); } // 2003: the Euro field was earned in 2002
  L.settings.confedQual.AS = { size: 8, direct: 4, format: 'groups' };
  L.settings.confedQual.EU = { size: 16, direct: 8, format: 'groups' };
  const n = refreshConfedQuals(L, ['AS', 'EU'], { force: true });
  // The fields were earned in 2002's qualifiers: they stay, resized from the qualifiers' order, then the ranking.
  const earned = cfId => { const q = L.competitions.find(c => c.id === `2002-CQ-${cfId}`); return q ? [...q.direct, ...q.qualified] : []; };
  const cfOf = cfId => L.competitions.find(c => c.id === `2003-CF-${cfId}`);
  const asq = L.competitions.find(c => c.id === '2003-CQ-AS');
  ok(n === 2 && asq && asq.places === 4, 'same-year qualifiers added where the field was not earned yet');
  ok(!L.competitions.some(c => c.id === '2003-CQ-EU') && cfOf('EU').entrants.every(c => earned('EU').includes(c) || L.nations[c].successorOf) && cfOf('EU').entrants.length === 16, 'an earned field keeps its teams (no second round of qualifying)');
  simulate(L, 'year');
  const as = L.competitions.find(c => c.id === '2003-CF-AS'), eu = L.competitions.find(c => c.id === '2003-CF-EU');
  ok(as.entrants.length === 8 && eu.entrants.length === 16 && as.status === 'done' && eu.status === 'done', 'championships played with the new fields');
}
// ---------- classification without quarterfinals ----------
{
  const L = createLeague(13, 'men');
  const og = L.competitions.find(c => c.id === '2000-OG');
  editEvent(L, og, { spec: { kind: 'groups', groups: 2, legs: 1, through: 4, round2: null, through2: 0, ko: { third: true, classification: true } } });
  const wc = null;
  simulate(L, 'year');
  const cls = og.matches.filter(m => m.classif === 'cons');
  ok(og.status === 'done' && cls.length === 8 + 4, `semifinal start: the other 8 teams play for 5th–12th (${cls.length} matches)`);
  ok(cls.filter(m => m.place).map(m => m.place).sort((a, b) => a - b).join() === '5,7,9,11', 'place matches for 5th, 7th, 9th and 11th');
  ok(new Set(og.placements).size === 12, 'all 12 placed');
}
{
  // Office change after this year's Euro qualifiers are played: the championship takes the new size.
  const L = createLeague(1, 'men');
  simulate(L, 'year'); advanceYear(L);
  for (let i = 0; i < 6; i++) simulate(L, 'week');
  L.settings.confedQual.EU = { size: 16, direct: 8, format: 'groups' };
  ok(refreshConfedQuals(L, ['EU'], { force: true }) === 1, 'change applied in the championship year');
  const eu = L.competitions.find(c => c.id === '2001-CF-EU');
  simulate(L, 'year');
  ok(eu.status === 'done' && eu.placements.length === 16, 'the 16-team Euro is played');
}
{
  // Qualifying playoffs: one match per tie, two weeks after the groups, at the higher-ranked team's home.
  const L = createLeague(3, 'men');
  L.settings.confedQual.EU = { size: 16, direct: 4, format: 'playoffs' };
  refreshConfedQuals(L, ['EU'], { force: true });
  const q = L.competitions.find(c => c.id === '2000-CQ-EU');
  while (!q.playoff && nextDay(L) != null) simulate(L, 'day');
  const pts = Object.fromEntries(Object.values(L.nations).map(n => [n.code, n.points]));
  const lastGroup = Math.max(...q.matches.filter(m => !m.series).map(m => m.day));
  simulate(L, 'year');
  ok(q.playoff.ties.length === 4 && q.playoff.ties.every(t => t.games.length === 1 && t.winner), 'four one-match playoffs');
  ok(q.playoff.day === lastGroup + 14 && q.matches.filter(m => m.series).every(m => m.day === lastGroup + 14), 'played two weeks after the groups');
  ok(q.playoff.ties.every(t => { const m = q.matches.find(x => x.id === t.games[0]); const top = pts[t.hi] >= pts[t.lo] ? t.hi : t.lo; return m.home === top && m.venue.code === top && m.venue.city === L.nations[top].city; }), "each at the higher-ranked team's home");
  const cf = L.competitions.find(c => c.id === '2001-CF-EU');
  ok(!cf || q.playoff.day < cf.start, 'over before the championship');
}
{
  // FIVB World Ranking: the FIVB's own worked example (415 v 192 at weight 50).
  const o = fivbOdds(415, 192);
  ok(Math.abs(o[0] - 0.765) < 0.002 && Math.abs(o[1] - 0.152) < 0.002 && Math.abs(fivbExpected(415, 192) - 1.76) < 0.01, 'FIVB odds and expected result');
  ok(Math.abs((1 - fivbExpected(192, 415)) * 50 / 8 - 17.25) < 0.1, 'an upset 3-2 is worth about 17.25');
  const L = createLeague(9, 'men');
  ok(L.settings.rankingModel === 'fivb', 'new leagues use the FIVB ranking');
  simulate(L, 'year');
  const played = L.competitions.flatMap(c => c.matches).filter(m => m.result && m.wr && L.settings.fivbWeights[L.competitions.find(c => c.matches.includes(m)).type] > 0);
  ok(played.length > 300, 'matches carry FIVB changes');
  ok(played.every(m => (m.result.home > m.result.away ? m.wr.home : m.wr.away) >= 0.01), 'winners never lose points');
  ok(rankingTable(L).every(n => n.points === n.wrs), 'the table is the FIVB score');
  L.settings.rankingModel = 'classic'; refreshAllPoints(L);
  ok(rankingTable(L).every(n => n.points === n.classicPoints), 'switching back to classic');
}
{
  // VNL pool hosts: the real 2025 cities, each playing host in its own pool.
  const L = createLeague(7, 'men');
  while (L.year < 2025) { simulate(L, 'year'); advanceYear(L); }
  simulate(L, 'year');
  const nl = L.competitions.find(c => c.id === '2025-NL');
  const cities = [...new Set(nl.matches.filter(m => /^Week/.test(m.stage)).map(m => m.venue.city))];
  const real = [['CAN', 'Quebec City'], ['BRA', 'Rio de Janeiro'], ['CHN', "Xi'an"], ['BUL', 'Burgas'], ['USA', 'Hoffman Estates'], ['SRB', 'Belgrade'], ['POL', 'Gdańsk'], ['SLO', 'Ljubljana'], ['JPN', 'Chiba']];
  ok(real.filter(([c]) => nl.entrants.includes(c)).every(([, x]) => cities.includes(x)) && real.filter(([c]) => !nl.entrants.includes(c)).every(([, x]) => !cities.includes(x)), '2025 VNL pools in the real cities of the teams in the field');
  const pools = {};
  nl.matches.filter(m => /^Week/.test(m.stage)).forEach(m => { (pools[m.stage] ||= { v: m.venue.code, t: new Set() }).t.add(m.home).add(m.away); });
  ok(Object.values(pools).every(p => !nl.entrants.includes(p.v) || p.t.has(p.v)), 'a host that plays is in its own pool');
}
{
  // NORCECA + CSV = Pan American Volleyball Confederation (new dynasties start merged).
  const L = createLeague(13, 'women');
  ok(!L.confeds.some(c => c.id === 'SA') && L.confeds.find(c => c.id === 'NC').short === 'PAVC', 'four confederations, PAVC included');
  ok(L.nations.BRA.confed === 'NC' && L.nations.USA.confed === 'NC', 'Brazil and the USA in the PAVC');
  // An older save: split again, then merged at the start of the next season.
  L.confeds.push({ id: 'SA', name: 'CSV', short: 'CSV', champ: 'South American Championship' });
  for (const c of ['BRA', 'ARG', 'PER', 'COL', 'CHI', 'VEN', 'URU', 'PAR', 'BOL', 'ECU']) if (L.nations[c]) L.nations[c].confed = 'SA';
  L.settings.lcqOlympic = { EU: 4, AS: 2, NC: 2, SA: 1, AF: 1 };
  L.cups.SA = { divs: [['ARG', 'PER', 'COL'], ['CHI', 'VEN', 'URU', 'PAR', 'BOL', 'ECU']], moves: {} };
  simulate(L, 'year'); advanceYear(L);
  ok(!L.confeds.some(c => c.id === 'SA') && L.nations.ARG.confed === 'NC' && L.settings.lcqOlympic.NC === 3, 'older save merged at the new season');
  ok(L.competitions.some(c => c.year === 2001 && c.type === 'confedcup' && c.confed === 'NC' && c.entrants.includes('ARG')), 'Argentina plays the Pan American Nations League');
  simulate(L, 'year'); advanceYear(L);
  const pan = L.competitions.find(c => c.id === '2001-CF-NC');
  ok(pan && pan.entrants.length === 12 && pan.entrants.some(c => ['BRA', 'ARG'].includes(c)) && pan.name.includes('Pan American Championship'), '12-team Pan American Championship');
}
{
  // Office places: World Cup and Olympic continental places; the VNL's last team in the Challenger Cup.
  const L = createLeague(21, 'men');
  L.settings.worldCupSlots = { EU: 4, AS: 2, NC: 1, AF: 1 };
  L.settings.olympicSlots = { EU: 1, AS: 1, NC: 1, AF: 1 };
  simulate(L, 'year');
  const cc = L.competitions.find(c => c.id === '2000-CC'), nl = L.competitions.find(c => c.id === '2000-NL');
  ok(cc.entrants.includes(nl.placements[nl.placements.length - 1]) && cc.relegatedEntrant === nl.placements[nl.placements.length - 1], "the VNL's last team plays the Challenger Cup");
  ok(cc.start > nl.start + 28, 'Challenger Cup after the VNL preliminary round');
  advanceYear(L); simulate(L, 'year'); advanceYear(L); simulate(L, 'year');
  const notes = Object.values(L.qualificationNotes.WC2002);
  ok(notes.filter(v => /^CEV #/.test(v)).length === 4 && notes.filter(v => /^AVC #/.test(v)).length === 2, 'World Cup continental places from the Office');
  while (L.year < 2004) { advanceYear(L); simulate(L, 'year'); }
  const og = Object.values(L.qualificationNotes.OG2004);
  ok(['CEV', 'AVC', 'PAVC', 'CAVB'].every(k => og.some(v => v.startsWith(k + ' #'))), 'Olympic continental places from the Office');
}
{
  // Qualifying added after this season's window: played in January-February of the championship year.
  const L = createLeague(5, 'men');
  for (let i = 0; i < 8; i++) simulate(L, 'week');
  ok(qualWindowPassed(L), 'qualifying window has passed');
  L.settings.confedQual.AS = { size: 12, direct: 6, format: 'groups' };
  refreshConfedQuals(L, ['AS'], { force: true });
  ok(!L.competitions.some(c => c.id === '2000-CQ-AS'), 'no qualifier squeezed in mid-season');
  simulate(L, 'year'); advanceYear(L);
  const q = L.competitions.find(c => c.id === '2001-CQ-AS');
  ok(q && q.start >= 20 && q.start <= 50 && q.places === 6 && q.qualifiesFor === '2001-CF-AS', 'qualifiers in January-February 2001');
  simulate(L, 'year');
  ok(L.competitions.find(c => c.id === '2001-CF-AS').entrants.length === 12, '12-team Asian Championship');
}
{
  // A save with qualifiers dropped in mid-season (draws made): they move to January of the championship year on load.
  const L = createLeague(5, 'men');
  while ((nextDay(L) ?? 999) < 129) simulate(L, 'day');
  for (const cf of ['AS', 'NC', 'AF']) L.settings.confedQual[cf] = { size: 12, direct: 6, format: 'groups' };
  for (const cf of L.confeds.filter(c => c.id !== 'EU')) { const q = buildConfedQual(L, cf, 2000, undefined, { start: 130 }); if (q) L.competitions.push(q); }
  const M = migrateLeague(JSON.parse(JSON.stringify(L)));
  ok(!M.competitions.some(c => c.type === 'confedqual' && c.year === 2000 && c.start > 45), 'mid-season qualifiers taken off this season');
  simulate(M, 'year'); advanceYear(M);
  const qs = M.competitions.filter(c => c.type === 'confedqual' && c.year === 2001);
  ok(qs.length === 3 && qs.every(q => q.start >= 20 && q.start <= 50), 'and played in January-February 2001');
}
{
  // Planned from the preview a season early: co-hosts, pool cities; each host plays in its own city.
  const L = createLeague(17, 'men');
  simulate(L, 'year'); advanceYear(L); simulate(L, 'year');
  L.plans = { '2002-WC': { hosts: [{ code: 'POL', city: 'Katowice' }, { code: 'POL', city: 'Gliwice' }, { code: 'SLO', city: 'Ljubljana' }], finalVenue: 0,
    poolVenues: { '0:0': '0', '0:1': '1', '0:2': '2', '0:3': '2', '0:4': '0', '0:5': '1', '0:6': '0', '0:7': '1' } } };
  advanceYear(L);
  const wc = L.competitions.find(c => c.id === '2002-WC');
  ok(wc.host === 'POL' && wc.coHosts.length === 2 && wc.entrants.includes('SLO') && !L.plans['2002-WC'], 'planned hosts applied when the season begins');
  simulate(L, 'year');
  const cityOf = gi => wc.matches.find(m => m.group === gi && !m.ko).venue.city;
  ok(['Katowice', 'Gliwice', 'Ljubljana', 'Ljubljana', 'Katowice', 'Gliwice', 'Katowice', 'Gliwice'].every((c, k) => cityOf(k) === c), 'each pool in its chosen city');
  const gSlo = wc.groups.findIndex(g => (g.stage ?? 0) === 0 && g.teams.includes('SLO'));
  ok(cityOf(gSlo) === 'Ljubljana', 'Slovenia plays at home in Ljubljana');
}
{
  // The 2000 start: the real ranking order at the top, and only teams that were playing then.
  const top = (g, k) => rankingTable(createLeague(3, g)).slice(0, k).map(r => r.code ?? r.nation?.code);
  ok(top('men', 10).join() === 'ITA,RUS,CUB,BRA,USA,YUG,NED,ESP,ARG,KOR', 'men start in the January 2000 order');
  ok(top('women', 12).join() === 'CUB,RUS,BRA,CHN,KOR,JPN,NED,ITA,USA,CRO,GER,PER', 'women start in the January 2000 order');
  const W = createLeague(3, 'women'), M = createLeague(3, 'men');
  ok(!['GBR', 'KSA', 'QAT', 'PAK', 'IRI', 'BRN', 'UAE', 'LBA'].some(c => W.nations[c]), 'no women\'s teams that did not exist yet');
  ok(!M.nations.GBR && M.nations.IRI && M.nations.QAT, 'men: no Great Britain yet, Gulf men\'s teams present');
  for (let y = 2000; y < 2008; y++) { simulate(W, 'year'); advanceYear(W); }
  ok(W.nations.GBR && W.nations.IRI && W.nations.BRN && !W.nations.KSA && !W.nations.QAT, 'later teams join in their real first seasons');
}
{
  // VNL pool hosts: only teams in the field, and editable before play starts.
  for (const g of ['men', 'women']) {
    const L = createLeague(9, g);
    for (let y = 2000; y < 2027; y++) {
      for (const c of L.competitions.filter(c => c.type === 'nationsleague' && c.weekHosts)) ok(c.weekHosts.flat().every(h => !h || c.entrants.includes(h.code)), `${c.id} hosts are all in the field`);
      if (y < 2026) { simulate(L, 'year'); advanceYear(L); }
    }
  }
  const L = createLeague(11, 'women');
  const vnl = L.competitions.find(c => c.type === 'nationsleague' && c.weekHosts);
  const [a, b, d] = vnl.entrants;
  const wh = vnl.weekHosts.map(wk => wk.map(() => null));
  wh[0][0] = { code: a, city: 'Somewhere' }; wh[0][1] = { code: b, city: '' }; wh[1][0] = { code: 'ZZZ', city: 'X' };
  editEvent(L, vnl, { weekHosts: wh, finals: { host: d, city: 'Final City' } });
  ok(vnl.weekHosts[0][0].city === 'Somewhere' && vnl.weekHosts[0][1].code === b && vnl.weekHosts[0][1].city && vnl.weekHosts[1][0] === null, 'pool hosts set by hand; outsiders refused');
  ok(vnl.finalsHost === d && vnl.finalsCity === 'Final City', 'finals host set');
  simulate(L, 'year');
  const pool = vnl.matches.filter(m => m.stage === 'Week 1 · Pool A');
  ok(pool.length && pool.every(m => m.venue.city === 'Somewhere') && pool.some(m => m.home === a || m.away === a), 'the host plays its pool at home');
}
{
  // Macau: a playing nation in both dynasties, and added to older saves.
  for (const g of ['men', 'women']) {
    const L = createLeague(4, g);
    ok(L.nations.MAC && L.nations.MAC.confed === 'AS' && L.nations.MAC.city === 'Macau', `${g}: Macau plays`);
    const old = JSON.parse(JSON.stringify(L)); delete old.nations.MAC; delete old.settings.addMacau;
    const M = migrateLeague(old);
    ok(M.nations.MAC && rankingTable(M).some(r => (r.code ?? r.nation?.code) === 'MAC'), `${g}: Macau joins an older save`);
  }
}
{
  // Hosting the Challenger Cup earns no place: the host stages it, the field is on merit.
  const L = createLeague(6, 'men');
  const cc = L.competitions.find(c => c.id === '2000-CC');
  cc.host = 'MAC'; cc.city = 'Macau';
  simulate(L, 'year');
  ok(cc.entrants.length === 8 && !cc.entrants.includes('MAC'), 'host not entered automatically');
  ok(cc.matches.length && cc.matches.every(m => m.venue.city === 'Macau'), 'still played in the host city');
}
{
  // Rest days: Olympics and World Cup every other day, VNL weeks 4 matches in 5 days, a day off before the VNL semifinals.
  const L = createLeague(8, 'men');
  for (let y = 2000; y < 2003; y++) { simulate(L, 'year'); if (y < 2002) advanceYear(L); }
  const gaps = (c, t) => { const d = c.matches.filter(m => m.home === t || m.away === t).map(m => m.day).sort((a, b) => a - b); return d.slice(1).map((x, i) => x - d[i]); };
  for (const id of ['2000-OG', '2002-WC']) {
    const c = L.competitions.find(x => x.id === id);
    ok(c.entrants.every(t => gaps(c, t).every(g => g >= 2)), `${id}: every team rests a day between matches`);
  }
  const nl = L.competitions.find(c => c.id === '2002-NL');
  const weekDays = nl.matches.filter(m => /^Week 1/.test(m.stage)).map(m => m.day);
  ok(new Set(weekDays).size === 4 && Math.max(...weekDays) - Math.min(...weekDays) === 4, 'VNL week: four match days in five');
  const sf = nl.matches.filter(m => m.stage === 'Semifinal'), qf = nl.matches.filter(m => m.stage === 'Quarterfinal');
  ok(sf.length && sf[0].day - Math.max(...qf.map(m => m.day)) === 2, 'a day off before the VNL semifinals');
}
{
  // Next season's preview, once the season is played: the Challenger Cup winner is in next year's VNL.
  const L = createLeague(12, 'men');
  simulate(L, 'year');
  const PL = JSON.parse(JSON.stringify(L));
  decidedMoves(PL); PL.year++; generateYear(PL);
  const win = L.competitions.find(c => c.id === '2000-CC').placements[0];
  const nl = L.competitions.find(c => c.id === '2000-NL');
  const down = nl.placements[nl.placements.length - 1];
  const pv = PL.competitions.find(c => c.id === '2001-NL');
  ok(pv.entrants.includes(win) && pv.entrants.length === 18 && (win === down || !pv.entrants.includes(down)), 'preview VNL: Challenger Cup winner up, last place down');
  advanceYear(L);
  ok(L.competitions.find(c => c.id === '2001-NL').entrants.slice().sort().join() === pv.entrants.slice().sort().join(), 'the preview field is the real one');
}
{
  // A smaller VNL drops last season's lowest finishers, never the Challenger Cup winner.
  const L = createLeague(13, 'women');
  simulate(L, 'year');
  const win = L.competitions.find(c => c.id === '2000-CC').placements[0];
  L.settings.nationsLeagueSize = 16; L.settings.followEra = false;
  advanceYear(L);
  const nl = L.competitions.find(c => c.id === '2001-NL');
  ok(nl.entrants.length === 16 && nl.entrants.includes(win), 'smaller VNL keeps the Challenger Cup winner');
}
{
  // A championship whose qualifiers were played last season keeps the qualified teams when its
  // format, size or qualifying rules are changed.
  const L = createLeague(14, 'women');
  for (const cf of ['EU']) L.settings.confedQual[cf] = { size: 12, direct: 4, format: 'playoffs' };
  refreshConfedQuals(L, ['EU'], { force: true });
  simulate(L, 'year'); advanceYear(L);
  const q = L.competitions.find(c => c.id === '2000-CQ-EU');
  const earned = [...q.direct, ...q.qualified];
  const cf = () => L.competitions.find(c => c.id === '2001-CF-EU');
  const has = () => earned.every(c => cf().entrants.includes(c));
  ok(has(), 'EuroVolley field: the qualified teams');
  editEvent(L, cf(), { size: 12, spec: { kind: 'groups', groups: 2, legs: 1, through: 4, ko: { third: true, classification: true } } });
  ok(has() && cf().entrants.length === 12, 'still there after a format change');
  refreshConfedQuals(L, ['EU'], { force: true });
  ok(has() && cf().entrants.length === 12, 'still there after the qualifying rules are saved');
  editEvent(L, cf(), { size: 14 });
  ok(has() && cf().entrants.length === 14, 'a bigger field adds teams on top of the qualifiers');
}
{
  // Every confederation, every cycle: the teams that qualify (and the host) all play the championship,
  // and format edits or qualifying-rule saves don't change that.
  const spec = { kind: 'groups', groups: 2, legs: 1, through: 4, ko: { third: true, classification: true } };
  for (const g of ['men', 'women']) {
    const L = createLeague(21, g);
    for (const cf of ['EU', 'AS', 'NC', 'AF']) L.settings.confedQual[cf] = { size: cf === 'EU' ? 12 : 8, direct: 4, format: 'playoffs' };
    refreshConfedQuals(L, null, { force: true });
    for (let y = 2000; y < 2008; y++) {
      if (y % 2) for (const cf of ['EU', 'AS', 'NC', 'AF']) {
        const c = () => L.competitions.find(x => x.id === `${y}-CF-${cf}`);
        const q = L.competitions.find(x => x.id === `${y - 1}-CQ-${cf}`);
        if (!q || !c()) continue;
        const earned = [...q.direct, ...q.qualified].filter(x => !L.nations[x].defunct && !L.nations[x].suspended);
        const all = tag => ok(earned.every(x => c().entrants.includes(x)), `${g} ${y} ${cf}: qualified teams in the championship (${tag})`);
        all('as built');
        if (y === 2001) {
          editEvent(L, c(), { size: c().entrants.length, spec });
          all('after a format edit');
          refreshConfedQuals(L, [cf], { force: true });
          all('after saving qualifying rules');
        }
      }
      simulate(L, 'year'); advanceYear(L);
    }
  }
}
{
  // A nation that dissolves while in a continental league: its successor takes its place there.
  const L = createLeague(1, 'men');
  for (let y = 2000; y < 2002; y++) { simulate(L, 'year'); advanceYear(L); }
  simulate(L, 'year');
  const nl = L.competitions.find(c => c.id === '2002-NL');
  nl.placements = [...nl.placements.filter(c => c !== 'YUG'), 'YUG'];
  advanceYear(L);
  const inA = L.competitions.find(c => c.id === '2003-CUP-EU-A')?.entrants.includes('SCG'), inVNL = L.competitions.find(c => c.id === '2003-NL').entrants.includes('SCG');
  ok(inA || inVNL, 'Serbia and Montenegro take relegated Yugoslavia\'s place (League A, or the VNL if a place opened up)');
  ok(!L.competitions.some(c => c.type === 'confedcup' && c.year === 2003 && c.division > 0 && c.entrants.includes('SCG')), 'not dropped into a lower league as a new member');
}
{
  // VNL preliminary round: 12 matches each, never against the same team twice; hosts in their own pools.
  for (const g of ['men', 'women']) {
    const L = createLeague(31, g);
    for (let y = 2000; y < 2006; y++) {
      simulate(L, 'year');
      const nl = L.competitions.find(c => c.id === `${y}-NL`);
      const pre = nl.matches.filter(m => /^Week/.test(m.stage));
      const pairs = new Set(pre.map(m => [m.home, m.away].sort().join('-')));
      ok(pairs.size === pre.length, `${g} ${y} VNL: no team meets another twice`);
      ok(nl.entrants.every(t => pre.filter(m => m.home === t || m.away === t).length === 12), `${g} ${y} VNL: 12 matches each`);
      ok((nl.weekHosts || []).every((wk, w) => wk.every((h, p) => !h || !nl.entrants.includes(h.code) || pre.some(m => m.stage === `Week ${w + 1} · Pool ${'ABC'[p]}` && (m.home === h.code || m.away === h.code)))), `${g} ${y} VNL: hosts play in their own pools`);
      advanceYear(L);
    }
  }
}
{
  // The gold medal match is the last game of every event: last day, latest start (after the bronze and placement games).
  for (const g of ['men', 'women']) {
    const L = createLeague(41, g);
    for (let y = 2000; y < 2006; y++) {
      simulate(L, 'year');
      for (const c of L.competitions.filter(c => c.year === y)) {
        const f = c.matches.find(m => m.ko && !m.classif && m.stage === 'Final');
        if (!f) continue;
        const games = L.competitions.flatMap(cc => cc.matches.filter(m => m.day === f.day).map(match => ({ comp: cc, match })));
        const sch = scheduleDay(L, y, games);
        ok(c.matches.every(m => m === f || m.day < f.day || (m.day === f.day && sch.get(m.id).utc < sch.get(f.id).utc)), `${c.id}: the final is the last game`);
      }
      advanceYear(L);
    }
  }
}
{
  // World Cup ranking places come from the year-end World Ranking of the season before, even if
  // the field is rebuilt later in the World Cup year.
  for (const g of ['men', 'women']) {
    const L = createLeague(51, g);
    simulate(L, 'year'); advanceYear(L); simulate(L, 'year'); advanceYear(L); // 2002
    const wc = L.competitions.find(c => c.id === '2002-WC');
    const notes = L.qualificationNotes.WC2002;
    const byRank = wc.entrants.filter(c => /World ranking/.test(notes[c] || ''));
    const order = yearEndOrder(L, 2001).filter(c => !wc.entrants.includes(c) || byRank.includes(c));
    ok(byRank.length && byRank.every(c => order.indexOf(c) < byRank.length), `${g}: World Cup ranking places from the 2001 year-end ranking`);
    // Shake up the live ranking, then rebuild the field: the same teams get the ranking places.
    for (const n of Object.values(L.nations)) n.points = n.wrs = Math.random() * 500;
    editEvent(L, wc, { size: wc.entrants.length + 2 });
    ok(byRank.every(c => wc.entrants.includes(c)), `${g}: a rebuilt World Cup field keeps the year-end ranking places`);
  }
}
{
  // A championship host you pick replaces the edition's real host: it takes the automatic place.
  const L = createLeague(61, 'women');
  L.settings.confedQual.NC = { size: 10, direct: 4, format: 'playoffs' };
  refreshConfedQuals(L, ['NC'], { force: true });
  for (let i = 0; i < 2; i++) { simulate(L, 'year'); advanceYear(L); } // 2002: qualifiers for the 2003 championship
  const real = continental('women', 'NC', 2003)?.host;
  const pickHost = rankingTable(L, 'NC').map(n => n.code).find(c => c !== real && c !== 'BRA' && c !== 'USA');
  setConfedHost(L, 'NC', 2003, pickHost);
  const q = L.competitions.find(c => c.id === '2002-CQ-NC');
  ok(q && q.direct.includes(pickHost) && q.directBy[pickHost]?.by === 'host' && !Object.entries(q.directBy).some(([c, v]) => v.by === 'host' && c !== pickHost), 'the picked host has the automatic place, not the real one');
  simulate(L, 'year'); advanceYear(L);
  const ch = L.competitions.find(c => c.id === '2003-CF-NC');
  ok(ch.host === pickHost && ch.entrants.includes(pickHost), 'and hosts the championship');
}
{
  // Olympic qualification tournament: the best-ranked teams not yet qualified, no confederation places.
  for (const g of ['men', 'women']) {
    const L = createLeague(71, g);
    for (let i = 0; i < 3; i++) { simulate(L, 'year'); advanceYear(L); } // 2003: OQT for 2004
    const lcq = L.competitions.find(c => c.id === '2003-LCQ');
    let checked = false;
    while (!checked && nextDay(L) != null) {
      simulate(L, 'day');
      if (lcq.entrantsResolved) {
        const { qualified } = confedQualifiers(L, 'OG2004', L.hosts.OG2004 || null, { decidedOnly: true });
        // (The day's matches can nudge teams right at the cut-off after the field was set.)
        const ranked = rankingTable(L).map(n => n.code).filter(c => !qualified.includes(c));
        const n = lcq.fieldSize;
        ok(lcq.entrants.length === n && lcq.entrants.every(c => ranked.indexOf(c) < n + 2) && ranked.slice(0, n - 2).every(c => lcq.entrants.includes(c)), `${g}: OQT field is the top ${n} of the ranking not yet qualified`);
        const byCf = {}; for (const c of lcq.entrants) byCf[L.nations[c].confed] = (byCf[L.nations[c].confed] || 0) + 1;
        checked = true;
      }
    }
    ok(checked, `${g}: OQT field built`);
  }
}
{
  // Road to the Olympics: the host's place shows as the host (the real one before it's named), not a ranking place.
  const L = createLeague(5, 'women');
  for (let i = 0; i < 2; i++) { simulate(L, 'year'); advanceYear(L); }
  simulate(L, 'year');
  delete L.hosts.OG2004;
  const r = roadTo(L);
  ok(r.key === 'OG2004' && r.host === 'GRE' && !r.wild.length, 'Road to 2004: Greece as host, no world-ranking place');
}
{
  // Olympic qualification tournament: three pools of seven; the top two of each pool and the best third qualify.
  const L = createLeague(81, 'men');
  for (let i = 0; i < 3; i++) { simulate(L, 'year'); advanceYear(L); }
  simulate(L, 'year');
  const q = L.competitions.find(c => c.id === '2003-LCQ');
  ok(q.entrants.length === 21 && q.groups.length === 3 && q.groups.every(g => g.teams.length === 7), 'OQT: 3 pools of 7');
  ok(q.entrants.every(t => q.matches.filter(m => m.home === t || m.away === t).length === 6), 'OQT: a full round robin in each pool');
  const tables = q.groups.map((_, gi) => groupStandings(L, q, gi));
  const top2 = tables.flatMap(t => t.slice(0, 2).map(r => r.code));
  const thirds = tables.map(t => t[2]).sort((a, b) => b.w - a.w || (b.mp ?? 0) - (a.mp ?? 0) || (b.sr ?? 0) - (a.sr ?? 0) || (b.pr ?? 0) - (a.pr ?? 0));
  ok(q.qualified.length === 7 && top2.every(c => q.qualified.includes(c)) && q.qualified.includes(thirds[0].code), 'OQT: top two of each pool and the best third qualify');
  const og = L.competitions.find(c => c.id === '2004-OG') || null;
  ok(!og || q.qualified.every(c => og.entrants.includes(c)), 'and they play the Olympics');
}
{
  // VNL Finals: the host keeps the seed it earned in the preliminary round, or is 8th if it finished outside the top 8.
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const L = createLeague(seed, 'men'); simulate(L, 'year');
    const nl = L.competitions.find(c => c.id === '2000-NL');
    const table = groupStandings(L, nl, 0).map(r => r.code);
    const top = table.slice(0, 8);
    const want = top.includes(nl.finalsHost) ? top : [...table.filter(c => c !== nl.finalsHost).slice(0, 7), nl.finalsHost];
    ok(nl.seeds.slice(0, 8).join() === want.join(), `VNL Finals seeds follow the preliminary table (host ${nl.finalsHost} ${table.indexOf(nl.finalsHost) + 1}th)`);
  }
}
{
  // Hosts get no seed they didn't earn: the VNL Finals host keeps its preliminary place (8th if it
  // finished outside the top 8); the Challenger Cup host is seeded by its ranking.
  for (const seed of [1, 2, 3, 5]) {
    const L = createLeague(seed, 'men');
    simulate(L, 'year');
    const nl = L.competitions.find(c => c.id === '2000-NL');
    const table = groupStandings(L, nl, nl.groups.findIndex(g => (g.stage ?? 0) === 0)).map(r => r.code);
    const qf = nl.koRounds[0].map(id => nl.matches.find(m => m.id === id));
    const p = table.indexOf(nl.finalsHost) + 1;
    const expectSeed = p <= 8 ? p : 8;
    const opp = qf.find(m => m.home === nl.finalsHost || m.away === nl.finalsHost);
    const other = opp.home === nl.finalsHost ? opp.away : opp.home;
    const otherSeed = p <= 8 ? table.indexOf(other) + 1 : table.indexOf(other) + 1;
    ok(expectSeed + otherSeed === 9, `seed ${seed}: VNL Finals host (prelim ${p}) plays as the ${expectSeed} seed`);
    const cc = L.competitions.find(c => c.id === '2000-CC');
    const c = JSON.parse(JSON.stringify(cc));
    const byPts = c.entrants.slice().sort((a, b) => L.nations[b].points - L.nations[a].points);
    c.host = byPts[byPts.length - 1];
    makeDraw(L, c);
    ok(c.entrants.join() === byPts.join(), `seed ${seed}: Challenger Cup host seeded by its ranking, not first`);
  }
}
console.log(`ok — ${checks} checks`);
