// The FIVB calendar by season. The real editions (hosts, sizes, formats) live in
// editions.js; this module answers "what runs this year" and keeps the Office settings
// in step with the real rules up to COPY_UNTIL.
import {
  COPY_UNTIL, annualLeague, isWorldChampYear, isOlympicYear, isConfedYear, isVolleyWorldCupYear, isGrandChampionsYear,
  worldChamp, olympics, continental, euroDirect, confedYearBefore, genderWord, majorName, nextOlympics,
} from './editions.js?v=20261209205041';

export { COPY_UNTIL, annualLeague, isWorldChampYear, isOlympicYear, isConfedYear, isVolleyWorldCupYear, isGrandChampionsYear, confedYearBefore, genderWord, majorName, nextOlympics };

export const START_YEAR = 2000;
/** The last season the real-history rating curves cover; after it the simulation takes over. */
export const HISTORY_END = COPY_UNTIL;
export const isChallengerYear = () => false;

/** Host of a World Championship / Olympics (real ones to 2025, plus the announced Olympic hosts). */
export function realHost(gender, key) {
  const y = +key.slice(2);
  const spec = key.startsWith('WC') ? worldChamp(gender, y) : olympics(y);
  return spec?.host ? [spec.host, spec.city] : null;
}

/** The first year from y on that passes test. */
export function nextYear(y, test) {
  for (let k = y; k < y + 12; k++) if (test(k)) return k;
  return y;
}

/**
 * Office settings for one season, taken from the real editions: field sizes and the
 * qualifying routes of the next World Championship and Olympics, and the European
 * Championship's qualifying. Applied every season up to COPY_UNTIL.
 */
export function eraSettings(gender, y) {
  const s = {};
  const al = annualLeague(gender, y);
  if (al) s.nationsLeagueSize = al.divisions[0].size;
  const wy = nextYear(y, isWorldChampYear);
  const wc = worldChamp(gender, wy);
  if (wc) { s.worldCupSize = wc.size; s.worldCupSlots = { ...wc.slots }; }
  const oy = nextOlympics(y);
  const og = oy && olympics(oy);
  if (og) {
    s.olympicsSize = og.size;
    s.olympicSlots = Object.fromEntries(['EU', 'AS', 'NC', 'AF'].map(k => [k, og.confed ? 1 : 0]));
    s.olympicFeeder = og.feeder ? { from: og.feeder.from, places: og.feeder.places } : { from: null, places: 0 };
    s.olympicRanking = og.ranking || 0;
    s.olympicWqt = og.wqt ? { places: og.wqt.places, pools: og.wqt.pools, poolSize: og.wqt.poolSize || 4 } : { places: 0, pools: 0, poolSize: 4 };
  }
  const cy = nextYear(y + 1, isConfedYear);
  const eu = continental(gender, 'EU', cy);
  s.confedQual = {};
  for (const cf of ['EU', 'AS', 'NC', 'AF']) {
    const c = continental(gender, cf, cy) || continental(gender, cf, nextYear(cy + 1, isConfedYear));
    const size = c?.size || 8;
    s.confedQual[cf] = { size, direct: cf === 'EU' && eu ? euroDirect(size) : size, format: 'groups' };
  }
  return s;
}

/** Day of the year each kind of event opens. */
export const VB_EVENT_DAYS = {
  nationsleague: 152,
  challenger: 178,
  olympics: 208, // ~July 27
  worldcup: 236, // ~Aug 24 (World Championship)
  vwc: 305, // ~Nov 1 (World Cup, Japan)
  gcc: 316, // ~Nov 12 (Grand Champions Cup, Japan)
  coqt: 3, // continental Olympic qualifiers, early January
};
export const VB_EVENT_WINDOWS = {
  ccqual: [85, 108],
  confedcup: [128, 160], // continental Nations Leagues: May – early June, before the Challenger Cup
  confedqualSameYear: [20, 50], // qualifiers in the championship year itself: January – February
  confed: [228, 258], // continental championships: late August – September
  confedqual: [14, 45], // European Championship qualifiers: January – February
  wcq: [96, 128], // World Championship qualifiers: April – May, the year before
};
