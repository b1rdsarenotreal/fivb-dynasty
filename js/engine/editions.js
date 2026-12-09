// Every real FIVB edition from 1990 to 2025, men's and women's: host, number of teams
// and format, round by round. After 2025 the last real format carries on and hosts are
// chosen in the game. Team names come from your own qualifying, by the real rules.
//
// Formats are lists of stages for tournament.js (see "Multi-stage formats" there).

export const COPY_UNTIL = 2025;

// ---------- format building blocks ----------
const pools = (n, o = {}) => ({ type: 'pools', pools: n, legs: 1, venue: 'host', ...o });
const ko = (from, o = {}) => ({ type: 'ko', from, third: true, ...o });
const rr = (o = {}) => [pools(1, { name: 'Round robin', ...o })];

/** Final rounds of the World League / Grand Prix / VNL, at the finals host (who plays automatically). */
const FINALS = {
  ko4: n => [ko([{ host: true }, { fill: 4 }], { venue: 'finals', gap: 8 })],
  rr4: () => [pools(1, { name: 'Final Round', venue: 'finals', from: [{ host: true }, { fill: 4 }], gap: 8 })],
  p3: () => [pools(2, { name: 'Final Round', venue: 'finals', from: [{ host: true }, { fill: 6 }], gap: 8 }), ko([{ top: 2 }], { venue: 'finals' })],
  rr6: () => [pools(1, { name: 'Final Round', venue: 'finals', from: [{ host: true }, { fill: 6 }], gap: 8 })],
  p4: () => [pools(2, { name: 'Final Round', venue: 'finals', from: [{ host: true }, { fill: 8 }], gap: 8 }), ko([{ top: 2 }], { venue: 'finals' })],
  ko8: () => [ko([{ host: true }, { fill: 8 }], { venue: 'finals', gap: 8 })],
  sf4: () => [ko([{ fill: 4 }], { venue: 'finals', gap: 1 })],
};

// ---------- yearly league: World League (men), Grand Prix (women), VNL ----------
// [size, first round, final round, finals host code, finals city]
const WL = {
  1990: [8, 'ha2', 'ko4', 'JPN', 'Osaka'], 1991: [10, 'ha2', 'ko4', 'ITA', 'Milan'], 1992: [12, 'ha3', 'ko4', 'ITA', 'Genoa'],
  1993: [12, 'ha3', 'ko4', 'BRA', 'São Paulo'], 1994: [12, 'ha3', 'p3', 'ITA', 'Milan'], 1995: [12, 'ha3', 'p3', 'BRA', 'Rio de Janeiro'],
  1996: [11, 'ha3', 'p3', 'NED', 'Rotterdam'], 1997: [12, 'ha3', 'p3', 'RUS', 'Moscow'], 1998: [12, 'ha3', 'rr4', 'ITA', 'Milan'],
  1999: [12, 'ha3', 'p3', 'ARG', 'Mar del Plata'], 2000: [12, 'ha3', 'p3', 'NED', 'Rotterdam'], 2001: [16, 'ha4', 'p4', 'POL', 'Katowice'],
  2002: [16, 'ha4', 'p4', 'BRA', 'Belo Horizonte'], 2003: [16, 'ha4', 'p4', 'ESP', 'Madrid'], 2004: [12, 'ha3', 'ko4', 'ITA', 'Rome'],
  2005: [12, 'ha3', 'ko4', 'SCG', 'Belgrade'], 2006: [16, 'ha4', 'p3', 'RUS', 'Moscow'], 2007: [16, 'ha4', 'p3', 'POL', 'Katowice'],
  2008: [16, 'ha4', 'p3', 'BRA', 'Rio de Janeiro'], 2009: [16, 'ha4', 'p3', 'SRB', 'Belgrade'], 2010: [16, 'ha4', 'p3', 'ARG', 'Córdoba'],
  2011: [16, 'ha4', 'p4', 'POL', 'Gdańsk'], 2012: [16, 'ha4', 'p3', 'BUL', 'Sofia'], 2013: [18, 'ha3x6', 'p3', 'ARG', 'Mar del Plata'],
  2014: [12, 'wk3', 'p3', 'ITA', 'Florence'], 2015: [12, 'wk3', 'p3', 'BRA', 'Rio de Janeiro'], 2016: [12, 'wk3', 'p3', 'POL', 'Kraków'],
  2017: [12, 'wk3', 'p3', 'BRA', 'Curitiba'],
};
const GP = {
  1993: [8, 'wk3', 'p3', 'HKG', 'Hong Kong'], 1994: [12, 'wk3', 'rr4', 'CHN', 'Shanghai'], 1995: [8, 'wk3', 'rr4', 'CHN', 'Shanghai'],
  1996: [8, 'wk3', 'rr4', 'CHN', 'Shanghai'], 1997: [8, 'wk3', 'rr4', 'JPN', 'Kobe'], 1998: [8, 'wk3', 'ko4', 'HKG', 'Hong Kong'],
  1999: [8, 'wk3', 'ko4', 'CHN', 'Yuxi'], 2000: [8, 'wk3', 'ko4', 'PHI', 'Manila'], 2001: [8, 'wk3', 'p4', 'CHN', 'Macau'],
  2002: [8, 'wk3', 'ko4', 'HKG', 'Hong Kong'], 2003: [12, 'wk3', 'rr6', 'ITA', 'Andria'], 2004: [12, 'wk3', 'p3', 'ITA', 'Reggio Calabria'],
  2005: [12, 'wk3', 'rr6', 'JPN', 'Sendai'], 2006: [12, 'wk3', 'p3', 'ITA', 'Reggio Calabria'], 2007: [12, 'wk3', 'rr6', 'CHN', 'Ningbo'],
  2008: [12, 'wk3', 'rr6', 'JPN', 'Yokohama'], 2009: [12, 'wk3', 'rr6', 'JPN', 'Tokyo'], 2010: [12, 'wk3', 'rr6', 'CHN', 'Ningbo'],
  2011: [16, 'wk3', 'p4', 'CHN', 'Macau'], 2012: [16, 'wk3', 'rr6', 'CHN', 'Ningbo'], 2013: [20, 'wk3', 'rr6', 'JPN', 'Sapporo'],
  2014: [12, 'wk3', 'rr6', 'JPN', 'Tokyo'], 2015: [12, 'wk3', 'rr6', 'USA', 'Omaha'], 2016: [12, 'wk3', 'p3', 'THA', 'Bangkok'],
  2017: [12, 'wk3', 'p3', 'CHN', 'Nanjing'],
};
// Lower groups of 2014-2017 (size per group; final four at the best-ranked team's home).
const LOWER = {
  men: { 2014: [16], 2015: [12, 8], 2016: [12, 12], 2017: [12, 12] },
  women: { 2014: [12, 4], 2015: [12, 4], 2016: [12, 4], 2017: [12, 8] },
};
const VNL_HOSTS = {
  men: { 2018: ['FRA', 'Lille'], 2019: ['USA', 'Chicago'], 2021: ['ITA', 'Rimini'], 2022: ['ITA', 'Bologna'], 2023: ['POL', 'Gdańsk'], 2024: ['POL', 'Łódź'], 2025: ['CHN', 'Ningbo'] },
  women: { 2018: ['CHN', 'Nanjing'], 2019: ['CHN', 'Nanjing'], 2021: ['ITA', 'Rimini'], 2022: ['TUR', 'Ankara'], 2023: ['USA', 'Arlington'], 2024: ['THA', 'Bangkok'], 2025: ['POL', 'Łódź'] },
};

function firstRound(kind, size) {
  if (kind === 'ha2') return [pools(2, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha3') return [pools(3, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha4') return [pools(4, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha3x6') return [pools(3, { legs: 2, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'wk3') return [{ type: 'weeks', weeks: 3, pool: 4, perWeek: 3, name: 'Preliminary Round' }];
  if (kind === 'wk5') return [{ type: 'weeks', weeks: 5, pool: 4, perWeek: 3, name: 'Preliminary Round' }];
  if (kind === 'bubble') return [pools(1, { name: 'Preliminary Round' })];
  if (kind === 'wk3x8') return [{ type: 'weeks', weeks: 3, pool: 8, perWeek: 4, every: 14, name: 'Preliminary Round' }];
  if (kind === 'wk3x9') return [{ type: 'weeks', weeks: 3, pool: 9, perWeek: 4, every: 14, name: 'Preliminary Round' }];
  return [];
}

/**
 * The yearly league for a season: its name, its divisions (Group 1, 2, 3 in 2014-2017) and
 * how teams get in and out. Null when it wasn't held.
 */
export function annualLeague(gender, y) {
  if (y === 2020) return null; // cancelled (COVID-19)
  if (y >= 2018) {
    const [host, city] = VNL_HOSTS[gender][Math.min(y, COPY_UNTIL)] || [null, null];
    const real = y <= COPY_UNTIL;
    const size = y >= 2025 ? 18 : 16;
    const first = y <= 2019 ? 'wk5' : y === 2021 ? 'bubble' : y >= 2025 ? 'wk3x9' : 'wk3x8';
    const fin = y <= 2019 ? 'p3' : y === 2021 ? 'sf4' : 'ko8';
    return {
      name: 'FIVB Volleyball Nations League', short: 'VNL', label: 'VNL', size, start: y === 2021 ? 145 : y <= 2019 ? 145 : 152,
      divisions: [{ div: 1, size, stages: [...firstRound(first), ...FINALS[fin]()], finalsHost: real ? host : null, finalsCity: real ? city : null, bubble: y === 2021 ? ['ITA', 'Rimini'] : null }],
      rule: y >= 2025 ? 'ranking' : 'challenger', noRelegation: y === 2024, core: 12,
    };
  }
  const table = gender === 'men' ? WL : GP;
  const row = table[y];
  if (!row) return null;
  const [size, first, fin, host, city] = row;
  const name = gender === 'men' ? 'FIVB World League' : 'FIVB World Grand Prix';
  const short = gender === 'men' ? 'World League' : 'Grand Prix';
  const divisions = [{ div: 1, size, stages: [...firstRound(first, size), ...FINALS[fin]()], finalsHost: host, finalsCity: city }];
  (LOWER[gender][y] || []).forEach((n, i) => divisions.push({ div: i + 2, size: n, stages: [...firstRound('wk3', n), ...FINALS.ko4()], finalsHost: null, finalsCity: null }));
  return { name, short, label: short, size: divisions.reduce((a, d) => a + d.size, 0), start: gender === 'men' ? 130 : 150, divisions, rule: 'invitation' };
}

/** Challenger Cup: [host, city, teams]. */
const CC = {
  men: { 2018: ['POR', 'Matosinhos', 6], 2019: ['SLO', 'Ljubljana', 6], 2022: ['KOR', 'Seoul', 8], 2023: ['QAT', 'Doha', 8], 2024: ['CHN', 'Linyi', 8] },
  women: { 2018: ['PER', 'Lima', 6], 2019: ['PER', 'Lima', 6], 2022: ['CRO', 'Zadar', 8], 2023: ['FRA', 'Laval', 8], 2024: ['PHI', 'Manila', 8] },
};
export function challengerCup(gender, y) {
  const r = CC[gender][y];
  if (!r) return null;
  const [host, city, size] = r;
  const format = size === 6 ? { groups: 2, koSize: 4, thirdPlace: true, stages: [pools(2, { name: 'Pool' }), ko([{ top: 2 }])] } : { groups: 0, koSize: 8, thirdPlace: false };
  return { host, city, size, format, start: y <= 2019 ? 178 : 210 };
}

// ---------- World Championship ----------
// [host, city, teams, format key]
const WCH = {
  men: {
    1990: ['BRA', 'Rio de Janeiro', 16, 'po16'], 1994: ['GRE', 'Athens', 16, 'po16'], 1998: ['JPN', 'Tokyo', 24, 'm1998'],
    2002: ['ARG', 'Buenos Aires', 24, 'm2002'], 2006: ['JPN', 'Tokyo', 24, 'x2006'], 2010: ['ITA', 'Rome', 24, 'm2010'],
    2014: ['POL', 'Katowice', 24, 'x2014'], 2018: ['ITA', 'Turin', 24, 'm2018'], 2022: ['POL', 'Katowice', 24, 'm2022'],
    2025: ['PHI', 'Manila', 32, 'k32'],
  },
  women: {
    1990: ['CHN', 'Beijing', 16, 'po16'], 1994: ['BRA', 'São Paulo', 16, 'po16'], 1998: ['JPN', 'Osaka', 16, 'w1998'],
    2002: ['GER', 'Berlin', 24, 'w2002'], 2006: ['JPN', 'Osaka', 24, 'x2006'], 2010: ['JPN', 'Tokyo', 24, 'x2006'],
    2014: ['ITA', 'Milan', 24, 'x2014'], 2018: ['JPN', 'Yokohama', 24, 'x2014'], 2022: ['NED', 'Apeldoorn', 24, 'w2022'],
    2025: ['THA', 'Bangkok', 32, 'k32'],
  },
};
const WCH_FORMATS = {
  // 4 pools of 4; winners to the quarterfinals, 2nd v 3rd crossover playoffs for the other places.
  po16: () => [pools(4), pools(4, { name: 'Playoff', from: [{ pos: 2 }, { pos: 3 }], layout: 'pairs23' }), ko([{ pos: 1, stage: 0 }, { winners: true }], { classification: true })],
  m1998: () => [pools(6), pools(2, { name: 'Second round', from: [{ top: 2 }, { best: { pos: 3, n: 4 } }], layout: 'cross', letterFrom: 6 }), ko([{ top: 2 }])],
  m2002: () => [pools(6), pools(4, { name: 'Second round', from: [{ top: 2 }, { best: { pos: 3, n: 4 } }], layout: 'cross', letterFrom: 6 }), ko([{ top: 2 }], { classification: true })],
  x2006: () => [pools(4), pools(2, { name: 'Second round', from: [{ top: 4 }], layout: 'merge', carry: true, letterFrom: 4 }), ko([{ top: 2 }])],
  m2010: () => [pools(6), pools(6, { name: 'Second round', from: [{ top: 3 }], layout: 'cross', letterFrom: 6 }), pools(4, { name: 'Third round', from: [{ top: 2 }], layout: 'cross', letterFrom: 12 }), ko([{ top: 1 }])],
  x2014: () => [pools(4), pools(2, { name: 'Second round', from: [{ top: 4 }], layout: 'merge', carry: true, letterFrom: 4 }), pools(2, { name: 'Third round', from: [{ top: 3 }], layout: 'cross', letterFrom: 6 }), ko([{ top: 2 }])],
  m2018: () => [pools(4), pools(4, { name: 'Second round', from: [{ top: 4 }], layout: 'cross', letterFrom: 4 }), pools(2, { name: 'Third round', from: [{ top: 1 }, { best: { pos: 2, n: 2 } }], layout: 'cross', letterFrom: 8 }), ko([{ top: 2 }])],
  m2022: () => [pools(6), ko([{ top: 2 }, { best: { pos: 3, n: 4 } }])],
  w1998: () => [pools(4), pools(2, { name: 'Second round', from: [{ top: 3 }], layout: 'merge', carry: true, letterFrom: 4 }), ko([{ top: 2 }])],
  w2002: () => [pools(4), pools(3, { name: 'Second round', from: [{ top: 3 }], layout: 'cross', letterFrom: 4 }), ko([{ top: 2 }, { best: { pos: 3, n: 2 } }], { classification: true })],
  w2022: () => [pools(4), pools(2, { name: 'Second round', from: [{ top: 4 }], layout: 'merge', carry: true, letterFrom: 4 }), ko([{ top: 4 }])],
  k32: () => [pools(8), ko([{ top: 2 }])],
};
export const isWorldChampYear = y => (y <= 2022 ? y >= 1990 && y % 4 === 2 : y >= 2025 && y % 2 === 1);

/** A World Championship: host, field size, format and qualification route. */
export function worldChamp(gender, y) {
  if (!isWorldChampYear(y)) return null;
  const r = WCH[gender][y] || [null, null, 32, 'k32'];
  const [host, city, size, fmt] = r;
  const stages = WCH_FORMATS[fmt]();
  // Qualification: continental qualifiers the year before (to 2022); from 2025 the
  // continental champions and the world ranking.
  let slots, route;
  if (size === 16) { slots = { EU: 6, AS: 3, NC: 2, SA: 2, AF: 1 }; route = y === 1990 ? 'ranking' : 'wcq'; }
  else if (size === 24) { slots = { EU: 8, AS: 4, NC: 4, SA: 3, AF: 3 }; route = 'wcq'; }
  else { slots = { EU: 1, AS: 1, NC: 1, SA: 1, AF: 1 }; route = 'champions'; }
  return { host, city, size, stages, slots, route, defending: true };
}

// ---------- Olympics ----------
export const isOlympicYear = y => y === 2021 || (y >= 1992 && y % 4 === 0 && y !== 2020);
const OG_HOSTS = {
  1992: ['ESP', 'Barcelona'], 1996: ['USA', 'Atlanta'], 2000: ['AUS', 'Sydney'], 2004: ['GRE', 'Athens'], 2008: ['CHN', 'Beijing'],
  2012: ['GBR', 'London'], 2016: ['BRA', 'Rio de Janeiro'], 2021: ['JPN', 'Tokyo'], 2024: ['FRA', 'Paris'], 2028: ['USA', 'Los Angeles'], 2032: ['AUS', 'Brisbane'],
};
/**
 * An Olympic tournament and how its 12 places were filled:
 *   feeder: top finishers of the World Cup the autumn before (1992-2016), later the World Championship;
 *   confed: one continental place each, from the continental championships (1992) or the
 *           continental Olympic qualifiers in January of the Olympic year (1996-2016, 2020);
 *   wqt: the world Olympic qualification tournament (places, pools, year and day);
 *   ranking: places by world ranking (2024 on).
 */
export function olympics(y) {
  if (!isOlympicYear(y)) return null;
  const [host, city] = OG_HOSTS[y] || [null, null];
  const twoPools = y <= 2021;
  const stages = twoPools
    ? [pools(2), ko([{ top: 4 }], { classification: y <= 1996 })]
    : [pools(3), ko([{ top: 2 }, { best: { pos: 3, n: 2 } }])];
  const name = y === 2021 ? 'Tokyo 2020' : null;
  if (y === 1992) return { host, city, size: 12, stages, feeder: { from: 'vwc', year: 1991, places: 3 }, confed: { from: 'champ', year: 1991 }, wqt: { year: 1992, day: 124, places: 3, pools: 3 }, ranking: 0 };
  if (y <= 2016) {
    const fp = y === 2004 || y === 2016 ? 2 : 3;
    return { host, city, size: 12, stages, feeder: { from: 'vwc', year: y - 1, places: fp }, confed: { from: 'coqt', year: y }, wqt: { year: y, day: 124, places: 12 - 1 - fp - 5, pools: 12 - 1 - fp - 5 }, ranking: 0 };
  }
  if (y === 2021) return { host, city, size: 12, stages, name, feeder: null, confed: { from: 'coqt', year: 2020 }, wqt: { year: 2019, day: 221, places: 6, pools: 6 }, ranking: 0 };
  if (y === 2024) return { host, city, size: 12, stages, feeder: null, confed: null, wqt: { year: 2023, day: 273, places: 6, pools: 3, poolSize: 8 }, ranking: 5 };
  return { host, city, size: 12, stages, feeder: { from: 'worldcup', year: y - 1, places: 5 }, confed: null, wqt: null, ranking: 6 };
}
/** The Olympics a season's qualifying feeds (the next Games). */
export function nextOlympics(y) {
  for (let k = y; k <= y + 5; k++) if (isOlympicYear(k)) return k;
  return null;
}

// ---------- World Cup and Grand Champions Cup (Japan) ----------
export const isVolleyWorldCupYear = y => y >= 1991 && y <= 2019 && y % 4 === 3;
export const isGrandChampionsYear = y => y >= 1993 && y <= 2017 && y % 4 === 1;
export const worldCupStages = () => rr({ name: 'Round robin' });
export const grandChampionsStages = () => rr({ name: 'Round robin' });

// ---------- continental championships ----------
export const isConfedYear = y => (y <= 2023 ? y % 2 === 1 : y >= 2026 && y % 2 === 0);
// [year, host code, city, teams]
const CONT = {
  men: {
    EU: [[1991, 'GER', 'Berlin', 12], [1993, 'FIN', 'Turku', 12], [1995, 'GRE', 'Athens', 12], [1997, 'NED', 'Eindhoven', 12], [1999, 'AUT', 'Vienna', 8], [2001, 'CZE', 'Ostrava', 12],
      [2003, 'GER', 'Berlin', 12], [2005, 'ITA', 'Rome', 12], [2007, 'RUS', 'Moscow', 16], [2009, 'TUR', 'İzmir', 16], [2011, 'AUT', 'Vienna', 16], [2013, 'POL', 'Gdańsk', 16],
      [2015, 'BUL', 'Sofia', 16], [2017, 'POL', 'Kraków', 16], [2019, 'FRA', 'Paris', 24], [2021, 'POL', 'Katowice', 24], [2023, 'ITA', 'Rome', 24]],
    AS: [[1991, 'AUS', 'Perth', 15], [1993, 'THA', 'Nakhon Ratchasima', 16], [1995, 'KOR', 'Seoul', 14], [1997, 'QAT', 'Doha', 17], [1999, 'IRI', 'Tehran', 14], [2001, 'KOR', 'Changwon', 12],
      [2003, 'CHN', 'Tianjin', 15], [2005, 'THA', 'Suphan Buri', 18], [2007, 'INA', 'Jakarta', 17], [2009, 'PHI', 'Manila', 18], [2011, 'IRI', 'Tehran', 16], [2013, 'UAE', 'Dubai', 21],
      [2015, 'IRI', 'Tehran', 16], [2017, 'INA', 'Gresik', 16], [2019, 'IRI', 'Tehran', 16], [2021, 'JPN', 'Chiba', 16], [2023, 'IRI', 'Urmia', 17]],
    AF: [[1991, 'EGY', 'Cairo', 10], [1993, 'ALG', 'Algiers', 10], [1995, 'TUN', 'Tunis', 6], [1997, 'NGR', 'Lagos', 8], [1999, 'EGY', 'Cairo', 6], [2001, 'NGR', 'Port Harcourt', 5],
      [2003, 'EGY', 'Cairo', 8], [2005, 'EGY', 'Cairo', 10], [2007, 'RSA', 'Durban', 9], [2009, 'MAR', 'Tétouan', 9], [2011, 'MAR', 'Tangier', 8], [2013, 'TUN', 'Sousse', 6],
      [2015, 'EGY', 'Cairo', 9], [2017, 'EGY', 'Cairo', 14], [2019, 'TUN', 'Tunis', 10], [2021, 'RWA', 'Kigali', 16], [2023, 'EGY', 'Cairo', 15]],
    SA: [[1991, 'BRA', 'Osasco', 7], [1993, 'ARG', 'Córdoba', 6], [1995, 'BRA', 'Porto Alegre', 8], [1997, 'VEN', 'Caracas', 10], [1999, 'ARG', 'Córdoba', 9], [2001, 'COL', 'Cali', 9],
      [2003, 'BRA', 'Rio de Janeiro', 5], [2005, 'BRA', 'Lages', 6], [2007, 'CHI', 'Santiago', 8], [2009, 'COL', 'Bogotá', 7], [2011, 'BRA', 'Cuiabá', 7], [2013, 'BRA', 'Cabo Frio', 5],
      [2015, 'BRA', 'Maceió', 8], [2017, 'CHI', 'Santiago', 8], [2019, 'CHI', 'Santiago', 8], [2021, 'BRA', 'Brasília', 5], [2023, 'BRA', 'Recife', 5]],
    NC: [[1991, 'CAN', 'Regina', 9], [1993, 'USA', 'New Orleans', 6], [1995, 'CAN', 'Edmonton', 7], [1997, 'PUR', 'Caguas', 8], [1999, 'MEX', 'Monterrey', 8], [2001, 'BAR', 'Bridgetown', 7],
      [2003, 'MEX', 'Culiacán', 7], [2005, 'CAN', 'Winnipeg', 8], [2007, 'USA', 'Anaheim', 8], [2009, 'PUR', 'Bayamón', 8], [2011, 'PUR', 'Mayagüez', 8], [2013, 'CAN', 'Langley', 9],
      [2015, 'MEX', 'Córdoba', 7], [2017, 'USA', 'Colorado Springs', 10], [2019, 'CAN', 'Winnipeg', 7], [2021, 'MEX', 'Durango', 8], [2023, 'USA', 'Charleston', 7]],
  },
  women: {
    EU: [[1991, 'ITA', 'Rome', 12], [1993, 'CZE', 'Brno', 12], [1995, 'NED', 'Arnhem', 12], [1997, 'CZE', 'Brno', 12], [1999, 'ITA', 'Rome', 8], [2001, 'BUL', 'Sofia', 12],
      [2003, 'TUR', 'Ankara', 12], [2005, 'CRO', 'Zagreb', 12], [2007, 'BEL', 'Antwerp', 16], [2009, 'POL', 'Łódź', 16], [2011, 'ITA', 'Monza', 16], [2013, 'GER', 'Berlin', 16],
      [2015, 'BEL', 'Antwerp', 16], [2017, 'AZE', 'Baku', 16], [2019, 'TUR', 'Ankara', 24], [2021, 'SRB', 'Belgrade', 24], [2023, 'BEL', 'Brussels', 24]],
    AS: [[1991, 'THA', 'Bangkok', 14], [1993, 'CHN', 'Shanghai', 14], [1995, 'THA', 'Chiang Mai', 9], [1997, 'PHI', 'Manila', 9], [1999, 'HKG', 'Hong Kong', 9], [2001, 'THA', 'Nakhon Ratchasima', 9],
      [2003, 'VIE', 'Ho Chi Minh City', 10], [2005, 'CHN', 'Taicang', 12], [2007, 'THA', 'Nakhon Ratchasima', 13], [2009, 'VIE', 'Hanoi', 14], [2011, 'TPE', 'Taipei', 14], [2013, 'THA', 'Nakhon Ratchasima', 16],
      [2015, 'CHN', 'Tianjin', 14], [2017, 'PHI', 'Manila', 14], [2019, 'KOR', 'Seoul', 13], [2023, 'THA', 'Nakhon Ratchasima', 14]],
    AF: [[1991, 'EGY', 'Cairo', 8], [1993, 'NGR', 'Lagos', 10], [1995, 'TUN', 'Tunis', 6], [1997, 'NGR', 'Lagos', 5], [1999, 'NGR', 'Lagos', 4], [2001, 'NGR', 'Port Harcourt', 4],
      [2003, 'KEN', 'Nairobi', 8], [2005, 'NGR', 'Abuja', 8], [2007, 'KEN', 'Nairobi', 10], [2009, 'ALG', 'Blida', 6], [2011, 'KEN', 'Nairobi', 9], [2013, 'KEN', 'Nairobi', 6],
      [2015, 'KEN', 'Nairobi', 8], [2017, 'CMR', 'Yaoundé', 9], [2019, 'EGY', 'Cairo', 7], [2021, 'RWA', 'Kigali', 9], [2023, 'CMR', 'Yaoundé', 12]],
    SA: [[1991, 'BRA', 'Osasco', 9], [1993, 'PER', 'Cusco', 6], [1995, 'BRA', 'Porto Alegre', 8], [1997, 'PER', 'Lima', 6], [1999, 'VEN', 'Valencia', 7], [2001, 'ARG', 'Morón', 8],
      [2003, 'COL', 'Bogotá', 9], [2005, 'BOL', 'La Paz', 7], [2007, 'CHI', 'Rancagua', 8], [2009, 'BRA', 'Porto Alegre', 8], [2011, 'PER', 'Callao', 7], [2013, 'PER', 'Ica', 6],
      [2015, 'COL', 'Cartagena', 8], [2017, 'COL', 'Cali', 6], [2019, 'PER', 'Cajamarca', 8], [2021, 'COL', 'Barrancabermeja', 5], [2023, 'BRA', 'Recife', 5]],
    NC: [[1991, 'CAN', 'Regina', 7], [1993, 'USA', 'Colorado Springs', 6], [1995, 'DOM', 'Santo Domingo', 6], [1997, 'PUR', 'Caguas', 8], [1999, 'MEX', 'Monterrey', 8], [2001, 'DOM', 'Santo Domingo', 6],
      [2003, 'DOM', 'Santo Domingo', 7], [2005, 'TTO', 'Port of Spain', 8], [2007, 'CAN', 'Winnipeg', 8], [2009, 'PUR', 'Bayamón', 8], [2011, 'PUR', 'Caguas', 9], [2013, 'USA', 'Omaha', 9],
      [2015, 'MEX', 'Morelia', 8], [2017, null, null, 12], [2019, 'PUR', 'San Juan', 8], [2021, 'MEX', 'Guadalajara', 7], [2023, 'CAN', 'Quebec City', 7]],
  },
};

/** The European Championship's format by field size and era. */
function euroStages(size, y) {
  if (size === 8) return [pools(2), ko([{ top: 2 }])];
  if (size === 12) return [pools(2), ko([{ top: 2 }])];
  if (size === 16 && y <= 2009) return [pools(4), pools(2, { name: 'Second round', from: [{ top: 3 }], layout: 'merge', carry: true, letterFrom: 4 }), ko([{ top: 2 }])];
  if (size === 16) return [pools(4), pools(4, { name: 'Playoff', from: [{ pos: 2 }, { pos: 3 }], layout: 'pairs23' }), ko([{ pos: 1, stage: 0 }, { winners: true }])];
  return [pools(4), ko([{ top: 4 }])]; // 24 teams: round of 16
}
/** Other continental championships: pools of about four, then a knockout. */
export function genericStages(n) {
  if (n <= 6) return rr({ name: 'Round robin' });
  if (n <= 11) return [pools(2), ko([{ top: 2 }])];
  if (n <= 13) return [pools(3), ko([{ top: 2 }, { best: { pos: 3, n: 2 } }], { classification: true })];
  return [pools(4), ko([{ top: 2 }], { classification: true })];
}

/** A continental championship: host, size and format (null when it wasn't held). */
export function continental(gender, cf, y) {
  if (!isConfedYear(y)) return null;
  if (y <= COPY_UNTIL) {
    const row = (CONT[gender][cf] || []).find(r => r[0] === y);
    if (!row) return null; // not held (e.g. the 2021 Asian women's championship, cancelled)
    const [, host, city, size] = row;
    return { host, city, size, stages: cf === 'EU' ? euroStages(size, y) : genericStages(size) };
  }
  // From 2026 the last real size carries on.
  const last = (CONT[gender][cf] || []).slice(-1)[0];
  const size = last ? last[3] : 8;
  return { host: null, city: null, size, stages: cf === 'EU' ? euroStages(size, y) : genericStages(size) };
}
/** European Championship qualifying: automatic places in the next championship. */
export function euroDirect(size) {
  return size === 8 ? 4 : size === 12 ? 6 : size === 16 ? 8 : 16;
}

/** Last year of a continental championship before y. */
export function confedYearBefore(y) {
  for (let k = y - 1; k > y - 6; k--) if (isConfedYear(k)) return k;
  return y - 1;
}

// ---------- names ----------
export function genderWord(gender) {
  return gender === 'women' ? "Women's" : "Men's";
}
export function majorName(type, gender, y) {
  const g = genderWord(gender);
  if (type === 'worldcup') return `${y} FIVB Volleyball ${g} World Championship`;
  if (type === 'olympics') return y === 2021 ? `Tokyo 2020 Olympic ${g} Volleyball Tournament` : `${y} Olympic ${g} Volleyball Tournament`;
  if (type === 'vwc') return `${y} FIVB Volleyball ${g} World Cup`;
  if (type === 'gcc') return `${y} FIVB Volleyball ${g} World Grand Champions Cup`;
  return `${y}`;
}
