// The calendar, played from 2000: the VNL every year (18 teams, Final Eight) with the
// Challenger Cup; a four-year cycle of the Olympics (2000, 2004…), a 32-team World
// Championship two years later (2002, 2006…) and continental championships in the odd years
// between. Real hosts are used where they fit (Olympic hosts, the World Cups of
// 2002-2022, the continental championships of 2001-2025, VNL finals); the rest are chosen in the game.
//
// Formats are lists of stages for tournament.js (see "Multi-stage formats" there). The tables
// of older real editions below are kept for their hosts.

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
  men: { 2018: ['FRA', 'Lille'], 2019: ['USA', 'Chicago'], 2021: ['ITA', 'Rimini'], 2022: ['ITA', 'Bologna'], 2023: ['POL', 'Gdańsk'], 2024: ['POL', 'Łódź'], 2025: ['CHN', 'Ningbo'], 2026: ['CHN', 'Ningbo'] },
  women: { 2018: ['CHN', 'Nanjing'], 2019: ['CHN', 'Nanjing'], 2021: ['ITA', 'Rimini'], 2022: ['TUR', 'Ankara'], 2023: ['USA', 'Arlington'], 2024: ['THA', 'Bangkok'], 2025: ['POL', 'Łódź'], 2026: ['CHN', 'Macau'] },
};

// ---------- VNL preliminary pools: real hosts, and the usual hosts for other years ----------
// Each week's pools as [host code, city]. Real for 2022-2026 (and the women's 2019 season,
// whose first three weeks are used); the 2022-2024 seasons had two pools a week, so the
// third is filled from the usual hosts. Hong Kong and Macau pools are listed under China.
const P = s => s.split(';').map(w => w.split(',').map(x => { const [c, ...city] = x.trim().split(' '); return [c, city.join(' ')]; }));
const VNL_POOLS = {
  men: {
    2022: P('BRA Brasília, CAN Ottawa; PHI Quezon City, BUL Sofia; JPN Osaka, POL Gdańsk'),
    2023: P('CAN Ottawa, JPN Nagoya; NED Rotterdam, FRA Orléans; USA Anaheim, PHI Pasay'),
    2024: P('TUR Antalya, BRA Rio de Janeiro; JPN Fukuoka, CAN Ottawa; SLO Ljubljana, PHI Manila'),
    2025: P("CAN Quebec City, BRA Rio de Janeiro, CHN Xi'an; BUL Burgas, USA Hoffman Estates, SRB Belgrade; POL Gdańsk, SLO Ljubljana, JPN Chiba"),
    2026: P('CAN Ottawa, BRA Brasília, CHN Linyi; FRA Orléans, POL Gliwice, SLO Ljubljana; SRB Belgrade, USA Hoffman Estates, JPN Osaka'),
  },
  women: {
    2019: P('POL Opole, BUL Ruse, BRA Brasília; ITA Conegliano, TUR Ankara, CHN Macau; CHN Hong Kong, USA Lincoln, THA Bangkok'),
    2022: P('USA Bossier City, TUR Ankara; BRA Brasília, PHI Quezon City; CAN Calgary, BUL Sofia'),
    2023: P('TUR Antalya, JPN Nagoya; CHN Hong Kong, BRA Brasília; KOR Suwon, THA Bangkok'),
    2024: P('TUR Antalya, BRA Rio de Janeiro; CHN Macau, USA Arlington; CHN Hong Kong, JPN Fukuoka'),
    2025: P('CAN Ottawa, BRA Rio de Janeiro, CHN Beijing; TUR Istanbul, CHN Hong Kong, SRB Belgrade; NED Apeldoorn, USA Arlington, JPN Chiba'),
    2026: P('CAN Quebec City, BRA Brasília, CHN Nanjing; TUR Ankara, PHI Pasig, THA Bangkok; SRB Belgrade, CHN Hong Kong, JPN Osaka'),
  },
};
// The nations that usually host VNL pools: the weeks they tend to host and their cities.
// `neutral`: hosts even when its own team isn't in the VNL (the Philippines, Hong Kong, Macau).
const VNL_REGULARS = {
  men: [
    { code: 'BRA', weeks: [1], cities: ['Rio de Janeiro', 'Brasília', 'Belo Horizonte'] },
    { code: 'CAN', weeks: [1, 2], cities: ['Ottawa', 'Quebec City', 'Calgary'] },
    { code: 'CHN', weeks: [1, 2], cities: ["Xi'an", 'Linyi', 'Jiangmen'] },
    { code: 'JPN', weeks: [2, 3], cities: ['Osaka', 'Chiba', 'Nagoya', 'Fukuoka'] },
    { code: 'USA', weeks: [2, 3], cities: ['Hoffman Estates', 'Anaheim', 'Chicago'] },
    { code: 'POL', weeks: [2, 3], cities: ['Gdańsk', 'Gliwice', 'Katowice'] },
    { code: 'SLO', weeks: [2, 3], cities: ['Ljubljana'] },
    { code: 'SRB', weeks: [2, 3], cities: ['Belgrade'] },
    { code: 'BUL', weeks: [2], cities: ['Sofia', 'Burgas', 'Varna'] },
    { code: 'FRA', weeks: [2], cities: ['Orléans'] },
    { code: 'NED', weeks: [2], cities: ['Rotterdam'] },
    { code: 'TUR', weeks: [1], cities: ['Antalya'] },
    { code: 'ITA', weeks: [3], cities: ['Bologna', 'Rimini'] },
    { code: 'PHI', weeks: [2, 3], cities: ['Manila', 'Pasay'], neutral: true },
  ],
  women: [
    { code: 'BRA', weeks: [1, 2], cities: ['Rio de Janeiro', 'Brasília'] },
    { code: 'CAN', weeks: [1, 3], cities: ['Ottawa', 'Quebec City', 'Calgary'] },
    { code: 'CHN', weeks: [1], cities: ['Beijing', 'Nanjing', 'Ningbo', 'Jiangmen'] },
    { code: 'TUR', weeks: [1, 2], cities: ['Antalya', 'Ankara', 'Istanbul'] },
    { code: 'USA', weeks: [2, 3], cities: ['Arlington', 'Bossier City', 'Lincoln'] },
    { code: 'JPN', weeks: [1, 3], cities: ['Chiba', 'Osaka', 'Nagoya', 'Fukuoka'] },
    { code: 'SRB', weeks: [2, 3], cities: ['Belgrade'] },
    { code: 'NED', weeks: [3], cities: ['Apeldoorn'] },
    { code: 'THA', weeks: [2, 3], cities: ['Bangkok'] },
    { code: 'KOR', weeks: [3], cities: ['Suwon'] },
    { code: 'BUL', weeks: [3], cities: ['Sofia', 'Ruse'] },
    { code: 'ITA', weeks: [2], cities: ['Conegliano', 'Rimini'] },
    { code: 'POL', weeks: [1], cities: ['Opole', 'Łódź'] },
    { code: 'CHN', key: 'CHN-HK', weeks: [2, 3], cities: ['Hong Kong', 'Macau'], neutral: true },
    { code: 'PHI', weeks: [2], cities: ['Quezon City', 'Pasig'], neutral: true },
  ],
};
const hash = (y, k) => { let h = y * 2654435761 >>> 0; for (const ch of k) h = Math.imul(h ^ ch.charCodeAt(0), 2246822519) >>> 0; return h / 4294967296; };

/**
 * The VNL's preliminary pool hosts for a season: `weeks` lists of `pools` hosts
 * ({ code, city }). The real hosts where known; otherwise the usual hosts, each in a week
 * it tends to host, rotating cities. A host whose team plays is drawn into its own pool;
 * neutral hosts (the Philippines, Hong Kong, Macau) host without a team of their own.
 * Pools no regular host takes are left null (the best-ranked team in them hosts).
 */
export function vnlPoolHosts(gender, y, participants, pools = 3, weeks = 3) {
  const plays = new Set(participants);
  const real = VNL_POOLS[gender]?.[y];
  const out = Array.from({ length: weeks }, (_, w) => Array.from({ length: pools }, (_, p) => {
    const r = real?.[w]?.[p];
    return r && plays.has(r[0]) ? { code: r[0], city: r[1], real: true } : null; // only teams in the field host
  }));
  const used = new Map(); // country -> times used
  out.flat().forEach(h => h && used.set(h.code, (used.get(h.code) || 0) + 1));
  const regs = VNL_REGULARS[gender] || [];
  const ok = (r, w) => plays.has(r.code) && !out[w].some(h => h && h.code === r.code) && (used.get(r.key || r.code) || 0) < 1;
  for (let w = 0; w < weeks; w++) {
    for (let p = 0; p < pools; p++) {
      if (out[w][p]) continue;
      const wk = weeks === 3 ? w + 1 : null;
      const pickFrom = list => list.filter(r => ok(r, w)).sort((a, b) => hash(y * 10 + w, a.key || a.code) - hash(y * 10 + w, b.key || b.code))[0];
      const r = pickFrom(regs.filter(x => wk == null || x.weeks.includes(wk))) || pickFrom(regs);
      if (!r) continue;
      used.set(r.key || r.code, 1);
      out[w][p] = { code: r.code, city: r.cities[(y + w) % r.cities.length] };
    }
  }
  return out;
}

/** Cities a nation usually hosts VNL pools in (its home city if none are known). */
export function vnlCities(gender, code, home) {
  const list = [];
  for (const r of VNL_REGULARS[gender] || []) if (r.code === code) list.push(...r.cities);
  for (const yr of Object.values(VNL_POOLS[gender] || {})) for (const wk of yr) for (const h of wk) if (h?.[0] === code && !list.includes(h[1])) list.push(h[1]);
  if (home && !list.includes(home)) list.push(home);
  return list;
}

function firstRound(kind, size) {
  if (kind === 'ha2') return [pools(2, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha3') return [pools(3, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha4') return [pools(4, { legs: 4, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'ha3x6') return [pools(3, { legs: 2, venue: 'homeaway', name: 'Intercontinental Round' })];
  if (kind === 'wk3') return [{ type: 'weeks', weeks: 3, pool: 4, perWeek: 3, name: 'Preliminary Round' }];
  if (kind === 'wk5') return [{ type: 'weeks', weeks: 5, pool: 4, perWeek: 3, name: 'Preliminary Round' }];
  if (kind === 'bubble') return [pools(1, { name: 'Preliminary Round' })];
  if (kind === 'wk3x8') return [{ type: 'weeks', weeks: 3, pool: 8, perWeek: 4, every: 14, name: 'Preliminary Round' }];
  if (kind === 'wk3x9') return [{ type: 'weeks', weeks: 3, pool: 6, perWeek: 4, every: 14, name: 'Preliminary Round' }]; // 18 teams: three pools of six a week
  return [];
}

/**
 * The yearly league for a season: its name, its divisions (Group 1, 2, 3 in 2014-2017) and
 * how teams get in and out. Null when it wasn't held.
 */
export function annualLeague(gender, y) {
  if (y < 2000) return null;
  // Finals host: the real VNL finals host, or that year's World League / Grand Prix finals host.
  const real = VNL_HOSTS[gender][y] || (gender === 'men' ? WL : GP)[y];
  const [host, city] = real ? (real.length === 2 ? real : [real[3], real[4]]) : [null, null];
  return {
    name: 'FIVB Volleyball Nations League', short: 'VNL', label: 'VNL', size: 18, start: 152,
    divisions: [{ div: 1, size: 18, stages: [...firstRound('wk3x9'), ...FINALS.ko8()], finalsHost: host, finalsCity: city }],
    rule: 'challenger', // last place down; the Challenger Cup winner up (no protected core teams)
  };
}

/** Challenger Cup: [host, city, teams]. */
const CC = {
  men: { 2018: ['POR', 'Matosinhos', 6], 2019: ['SLO', 'Ljubljana', 6], 2022: ['KOR', 'Seoul', 8], 2023: ['QAT', 'Doha', 8], 2024: ['CHN', 'Linyi', 8] },
  women: { 2018: ['PER', 'Lima', 6], 2019: ['PER', 'Lima', 6], 2022: ['CRO', 'Zadar', 8], 2023: ['FRA', 'Laval', 8], 2024: ['PHI', 'Manila', 8] },
};
export function challengerCup(gender, y) {
  // Today's Challenger Cup every season: 8 teams, straight knockout; the winner joins next
  // year's VNL. The real host where there was one; otherwise chosen once the field is set.
  if (y < 2000) return null;
  const r = CC[gender][y];
  return { host: r ? r[0] : null, city: r ? r[1] : null, size: 8, format: { groups: 0, koSize: 8, thirdPlace: false }, start: 178 };
}

// ---------- World Cup ----------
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
// Four-year cycle: Olympics (2000, 2004…), World Cup two years later (2002, 2006…),
// continental championships in the odd years between (2001, 2003…).
export const isWorldChampYear = y => y >= 2002 && y % 4 === 2;

/** A World Cup: host, field size, format and qualification route. */
export function worldChamp(gender, y) {
  if (!isWorldChampYear(y)) return null;
  // Today's 32-team format; the real host of that year where there was one (2002-2022).
  const r = WCH[gender][y];
  const [host, city] = r ? [r[0], r[1]] : [null, null];
  const stages = WCH_FORMATS.k32();
  // Qualification: host, holder, then each confederation's quota from its championship the
  // year before (top finishers not already in), and the rest by world ranking.
  const slots = { EU: 10, AS: 5, NC: 6, AF: 3 };
  return { host, city, size: 32, stages, slots, route: 'champions', defending: true };
}

// ---------- Olympics ----------
export const isOlympicYear = y => y >= 2000 && y % 4 === 0;
const OG_HOSTS = {
  1992: ['ESP', 'Barcelona'], 1996: ['USA', 'Atlanta'], 2000: ['AUS', 'Sydney'], 2004: ['GRE', 'Athens'], 2008: ['CHN', 'Beijing'],
  2012: ['GBR', 'London'], 2016: ['BRA', 'Rio de Janeiro'], 2020: ['JPN', 'Tokyo'], 2021: ['JPN', 'Tokyo'], 2024: ['FRA', 'Paris'], 2028: ['USA', 'Los Angeles'], 2032: ['AUS', 'Brisbane'],
};
/**
 * An Olympic tournament and how its 12 places were filled:
 *   feeder: top finishers of the World Cup the autumn before (1992-2016), later the World Cup;
 *   confed: one continental place each, from the continental championships (1992) or the
 *           continental Olympic qualifiers in January of the Olympic year (1996-2016, 2020);
 *   wqt: the world Olympic qualification tournament (places, pools, year and day);
 *   ranking: places by world ranking (2024 on).
 */
export function olympics(y) {
  if (!isOlympicYear(y)) return null;
  const [host, city] = OG_HOSTS[y] || [null, null];
  // Paris 2024 format: three pools of four and quarterfinals.
  // Qualifying: the host, the continental champions of the year before, and the rest from the
  // Olympic Qualification Tournament in December of the year before (pools of four, winners qualify).
  const stages = [pools(3), ko([{ top: 2 }, { best: { pos: 3, n: 2 } }])];
  return { host, city, size: 12, stages, feeder: null, confed: { from: 'champions' }, wqt: null, ranking: 0 };
}
/** The Olympics a season's qualifying feeds (the next Games). */
export function nextOlympics(y) {
  for (let k = y; k <= y + 5; k++) if (isOlympicYear(k)) return k;
  return null;
}

// ---------- World Cup and Grand Champions Cup (Japan) ----------
export const isVolleyWorldCupYear = () => false; // not part of today's structure
export const isGrandChampionsYear = () => false;
export const worldCupStages = () => rr({ name: 'Round robin' });
export const grandChampionsStages = () => rr({ name: 'Round robin' });

// ---------- continental championships ----------
export const isConfedYear = y => y >= 2001 && y % 2 === 1;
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

// Today's continental championships: field size, and the real hosts of 2026.
const CONT_NOW = {
  // NC is the Pan American Championship (NORCECA and South America together): 12 teams.
  men: { EU: [24, [['BUL', 'Sofia']]], AS: [12, [['JPN', 'Fukuoka']]], AF: [13, [['TUN', 'Tunis']]], SA: [5, [['BRA', 'Rio de Janeiro']]], NC: [12, [['CAN', 'Moncton']]] },
  women: { EU: [24, [['TUR', 'Istanbul']]], AS: [14, [['THA', 'Nakhon Ratchasima']]], AF: [12, [['KEN', 'Nairobi']]], SA: [5, [['BRA', 'Rio de Janeiro']]], NC: [12, [['DOM', 'Santo Domingo']]] },
};
/** The usual format for a continental championship of `size` teams. */
export function confedStages(cf, size) {
  return cf === 'EU' ? euroStages(size, 2026) : genericStages(size);
}

/** A continental championship (every odd year): host, size and format. */
export function continental(gender, cf, y) {
  if (!isConfedYear(y)) return null;
  const [size] = CONT_NOW[gender][cf] || [8, []];
  // The real host of that year's championship where there was one (NORCECA's for the Pan Americans).
  const real = (CONT[gender][cf] || []).find(r => r[0] === y);
  const [host, city] = real && real[1] ? [real[1], real[2]] : [null, null];
  return { host, city, size, stages: cf === 'EU' ? euroStages(size, 2026) : genericStages(size) };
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
  if (type === 'worldcup') return `${y} FIVB Volleyball ${g} World Cup`;
  if (type === 'olympics') return `${y} Olympic ${g} Volleyball Tournament`;
  if (type === 'vwc') return `${y} FIVB Volleyball ${g} World Cup`;
  if (type === 'gcc') return `${y} FIVB Volleyball ${g} World Grand Champions Cup`;
  return `${y}`;
}
