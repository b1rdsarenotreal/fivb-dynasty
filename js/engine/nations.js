// The volleyball world from 1990: every national team with a real-history strength curve
// for its men's and women's sides (0-100, keyframes by year, straight lines in between),
// the years it existed, and what became of it.
//
// [code, name, confed, men curve, women curve, options]
//   curve: 'year:rating ...' (a bare number means the same all the way through)
//   options: { from, to, into, susp: [[from, to|null]], city, tz, flag: [orient, c1, c2, c3] }
//     from/to: first and last season the team existed; into: who inherits its ranking points.
//     susp: seasons it was barred from FIVB events (to: null = still barred).
// The curves are a rough reading of results (Olympic, World Cup, World League,
// Grand Prix and continental finishes); edit any nation in the game.

export const CONFEDS = [
  { id: 'EU', name: 'Confédération Européenne de Volleyball', short: 'CEV', champ: 'European Championship', champShort: 'EuroVolley' },
  { id: 'AS', name: 'Asian Volleyball Confederation', short: 'AVC', champ: 'Asian Championship', champShort: 'Asian Championship' },
  { id: 'NC', name: 'Pan American Volleyball Confederation', short: 'PAVC', champ: 'Pan American Championship', champShort: 'Pan American Championship' },
  { id: 'AF', name: 'Confédération Africaine de Volleyball', short: 'CAVB', champ: 'African Championship', champShort: 'African Championship' },
];

// NORCECA and the CSV merged into the Pan American Volleyball Confederation (id 'NC').
// Older saves keep their history under the old names.
export const FORMER_CONFEDS = [
  { id: 'SA', name: 'Confederación Sudamericana de Voleibol', short: 'CSV', champ: 'South American Championship', champShort: 'South American Championship', mergedInto: 'NC' },
];
export const OLD_NC = { name: 'North, Central America and Caribbean Volleyball Confederation', short: 'NORCECA', champ: 'NORCECA Championship', champShort: 'NORCECA Championship' };

export const VB_NATIONS = [
  // ---------- Europe (CEV) ----------
  ['ITA', 'Italy', 'EU', '1990:93 1994:95 1998:94 2000:91 2004:90 2008:86 2010:85 2012:87 2016:89 2018:84 2021:90 2022:94 2024:92 2025:94', '1990:70 1996:74 2000:80 2002:92 2007:92 2010:85 2014:86 2016:84 2018:91 2021:92 2022:90 2024:97 2025:97', { city: 'Rome' }],
  ['NED', 'Netherlands', 'EU', '1990:83 1992:89 1996:92 1998:86 2000:83 2004:76 2010:74 2016:72 2022:76 2025:76', '1990:76 1995:85 1996:83 2000:74 2007:84 2010:78 2015:84 2016:86 2018:83 2020:76 2024:82', { city: 'Rotterdam' }],
  ['URS', 'Soviet Union', 'EU', '92', '94', { to: 1991, into: 'EUN', city: 'Moscow', tz: 'Europe/Moscow', flag: ['d', '#cc0000', '#ffd700'] }],
  ['EUN', 'Unified Team', 'EU', '86', '92', { from: 1992, to: 1992, into: 'RUS', city: 'Moscow', tz: 'Europe/Moscow', flag: ['h', '#ffffff', '#0081c8', '#ffffff'] }],
  ['RUS', 'Russia', 'EU', '1993:87 1998:88 1999:90 2002:89 2008:89 2011:91 2012:93 2013:92 2016:88 2019:90 2021:92', '1993:87 1997:90 2000:93 2002:92 2004:93 2006:95 2010:94 2012:90 2014:86 2016:85 2021:84', { from: 1993, susp: [[2022, null]] }],
  ['YUG', 'Yugoslavia', 'EU', '1990:74 1994:80 1996:85 1998:87 2000:92 2002:88', '1990:68 1996:70 2000:66 2002:70', { to: 2002, into: 'SCG', susp: [[1992, 1994]], flag: ['h', '#0c4076', '#ffffff', '#c6363c'], city: 'Belgrade', tz: 'Europe/Belgrade' }],
  ['SCG', 'Serbia and Montenegro', 'EU', '1990:88 2006:89', '1990:76 2006:86', { from: 2003, to: 2006, into: 'SRB', flag: ['h', '#0c4076', '#ffffff', '#c6363c'], city: 'Belgrade', tz: 'Europe/Belgrade' }],
  ['SRB', 'Serbia', 'EU', '2007:87 2010:86 2016:86 2019:88 2022:78 2024:77', '2007:86 2011:89 2016:92 2018:96 2019:94 2021:91 2022:95 2024:84 2025:86', { from: 2007 }],
  ['MNE', 'Montenegro', 'EU', '2007:62 2016:64', '2007:50', { from: 2007 }],
  ['TCH', 'Czechoslovakia', 'EU', '79', '76', { to: 1992, into: 'CZE', flag: ['v', '#11457e', '#ffffff', '#d7141a'], city: 'Prague', tz: 'Europe/Prague' }],
  ['CZE', 'Czechia', 'EU', '1993:74 2001:76 2010:70 2020:67 2025:72', '1993:72 2010:70 2020:72 2024:76', { from: 1993, city: 'Prague' }],
  ['SVK', 'Slovakia', 'EU', '1993:66 2010:72 2020:64', '1993:66 2010:62 2020:60', { from: 1993, city: 'Bratislava' }],
  ['GDR', 'East Germany', 'EU', '70', '80', { to: 1990, into: 'GER', flag: ['h', '#000000', '#dd0000', '#ffce00'], city: 'East Berlin', tz: 'Europe/Berlin' }],
  ['GER', 'Germany', 'EU', '1990:72 2000:70 2010:78 2014:85 2017:80 2021:76 2024:82', '1990:68 1991:78 1996:74 2002:80 2010:80 2016:76 2024:74', { city: 'Berlin' }],
  ['BUL', 'Bulgaria', 'EU', '1990:81 1996:78 2006:85 2010:83 2014:78 2020:74 2024:77 2025:87', '1990:74 2001:82 2010:75 2024:72', { city: 'Sofia' }],
  ['POL', 'Poland', 'EU', '1990:70 1996:72 2000:75 2006:87 2009:85 2010:80 2012:87 2014:93 2016:86 2018:94 2022:92 2023:95 2024:94 2025:93', '1990:62 2003:85 2005:86 2008:76 2016:72 2022:80 2023:84 2024:86 2025:84', { city: 'Katowice' }],
  ['FRA', 'France', 'EU', '1990:74 2002:84 2006:80 2015:89 2016:86 2020:93 2022:90 2024:94 2025:86', '1990:62 2010:62 2024:72', { city: 'Paris' }],
  ['ESP', 'Spain', 'EU', '1990:66 1992:70 2007:81 2010:72 2020:62', '1990:58 2010:60', { city: 'Madrid' }],
  ['GRE', 'Greece', 'EU', '1990:70 1994:72 2004:73 2010:66 2020:60', '1990:60 2004:62 2020:52', { city: 'Athens' }],
  ['SWE', 'Sweden', 'EU', '1990:76 1996:68 2000:60 2020:56', '1990:52', { city: 'Stockholm' }],
  ['FIN', 'Finland', 'EU', '1990:62 2007:70 2015:73 2020:66', '1990:52 2020:56', { city: 'Helsinki' }],
  ['BEL', 'Belgium', 'EU', '1990:62 2014:77 2017:72 2024:70', '1990:58 2013:81 2016:76 2024:78', { city: 'Antwerp' }],
  ['TUR', 'Türkiye', 'EU', '1990:58 2010:68 2023:77 2025:77', '1990:58 2003:77 2010:82 2012:83 2017:85 2019:87 2021:86 2023:94 2024:91 2025:93', { city: 'Istanbul' }],
  ['ROU', 'Romania', 'EU', '1990:71 2000:60 2020:56', '1990:72 2000:62 2020:54', { city: 'Bucharest' }],
  ['POR', 'Portugal', 'EU', '1990:60 2005:70 2020:64', '1990:46', { city: 'Lisbon' }],
  ['GBR', 'Great Britain', 'EU', '2006:50 2012:56 2020:48', '2006:46 2012:52 2020:44', { city: 'London', from: 2006, joinText: 'England, Scotland, Wales and Northern Ireland formed a combined Great Britain team' }],
  ['AUT', 'Austria', 'EU', '1990:54 2020:58', '1990:48', { city: 'Vienna' }],
  ['SUI', 'Switzerland', 'EU', '1990:50', '1990:50 2020:56', { city: 'Zurich' }],
  ['HUN', 'Hungary', 'EU', '1990:58 2020:56', '1990:66 2000:56 2020:58', { city: 'Budapest' }],
  ['ISR', 'Israel', 'EU', '1990:56', '1990:50', { city: 'Tel Aviv' }],
  ['DEN', 'Denmark', 'EU', '1990:48', '1990:46', { city: 'Copenhagen' }],
  ['NOR', 'Norway', 'EU', '1990:48', '1990:46'],
  ['SLO', 'Slovenia', 'EU', '1992:55 2010:62 2014:72 2015:84 2019:86 2022:87 2024:85', '1992:58 2020:62 2024:74', { from: 1992, city: 'Ljubljana' }],
  ['CRO', 'Croatia', 'EU', '1992:60 2000:66 2015:62 2024:64', '1992:74 1995:81 1999:85 2000:78 2010:74 2016:70 2024:68', { from: 1992, city: 'Zagreb' }],
  ['BIH', 'Bosnia and Herzegovina', 'EU', '1992:52', '1992:52', { from: 1992 }],
  ['MKD', 'North Macedonia', 'EU', '1992:52 2019:60', '1992:48', { from: 1992 }],
  ['UKR', 'Ukraine', 'EU', '1993:73 2010:68 2023:80 2025:80', '1993:77 2000:70 2010:64 2024:72', { from: 1993, city: 'Kyiv' }],
  ['BLR', 'Belarus', 'EU', '1993:66 2010:64', '1993:68 2010:70', { from: 1993, susp: [[2022, null]] }],
  ['EST', 'Estonia', 'EU', '1993:60 2015:68 2020:66', '1993:50', { from: 1993 }],
  ['LAT', 'Latvia', 'EU', '1993:58 2018:62', '1993:56', { from: 1993 }],
  ['LTU', 'Lithuania', 'EU', '1993:52', '1993:52', { from: 1993 }],
  ['AZE', 'Azerbaijan', 'EU', '1993:46', '1993:58 2005:79 2010:74 2017:70 2024:62', { from: 1993 }],

  // ---------- Asia & Oceania (AVC) ----------
  ['JPN', 'Japan', 'AS', '1990:76 1996:70 2000:66 2008:70 2016:70 2020:78 2023:88 2024:89 2025:84', '1990:82 1996:74 2000:68 2004:79 2010:87 2012:88 2016:80 2020:78 2024:84 2025:86', { city: 'Tokyo' }],
  ['CHN', 'China', 'AS', '1990:72 2000:70 2008:73 2016:66 2024:66', '1990:91 1992:82 1996:90 1998:89 2000:82 2003:95 2004:96 2008:90 2012:86 2014:91 2015:94 2016:95 2018:92 2019:95 2021:84 2024:88 2025:86', { city: 'Beijing' }],
  ['KOR', 'Korea', 'AS', '1990:75 2000:72 2010:70 2020:65 2024:62', '1990:80 1996:78 2004:76 2012:83 2021:84 2022:70 2024:66', { city: 'Seoul' }],
  ['TPE', 'Chinese Taipei', 'AS', '1990:58 2020:56', '1990:66 2010:68 2020:62', { city: 'Taipei' }],
  ['THA', 'Thailand', 'AS', '1990:52 2020:56', '1990:58 2009:78 2012:80 2019:78 2024:74 2025:76', { city: 'Bangkok' }],
  ['KAZ', 'Kazakhstan', 'AS', '1993:55 2020:56', '1993:66 2008:74 2016:64 2020:58', { from: 1993 }],
  ['IRI', 'Iran', 'AS', '1990:55 2004:64 2011:78 2014:86 2016:84 2018:83 2024:76', '2007:40 2020:50', { start: { women: 2007 } }],
  ['QAT', 'Qatar', 'AS', '1990:45 2010:58 2023:68 2025:70', '2022:28', { start: { women: 2022 } }],
  ['AUS', 'Australia', 'AS', '1990:58 2000:72 2007:74 2014:72 2024:62', '1990:55 2000:62 2020:54', { city: 'Sydney' }],
  ['NZL', 'New Zealand', 'AS', '1990:44', '1990:42'],
  ['IND', 'India', 'AS', '1990:62 2020:60', '1990:50'],
  ['PAK', 'Pakistan', 'AS', '1990:55 2020:60', '2024:30', { start: { women: 2024 } }],
  ['VIE', 'Vietnam', 'AS', '1990:48', '1990:50 2024:64'],
  ['PHI', 'Philippines', 'AS', '1990:46 2025:54', '1990:50 2025:56', { city: 'Manila' }],
  ['INA', 'Indonesia', 'AS', '1990:52 2024:56', '1990:46 2024:52', { city: 'Jakarta' }],
  ['HKG', 'Hong Kong', 'AS', '1990:44', '1990:48'],
  ['MAC', 'Macau', 'AS', '1990:39', '1990:37', { city: 'Macau' }],
  ['KSA', 'Saudi Arabia', 'AS', '1990:50', '1990:28', { start: { women: null } }],
  ['UAE', 'United Arab Emirates', 'AS', '1990:46', '2008:26', { start: { women: 2008 } }],
  ['BRN', 'Bahrain', 'AS', '1990:50', '2008:28', { start: { women: 2008 } }],
  ['UZB', 'Uzbekistan', 'AS', '1993:50', '1993:48', { from: 1993 }],

  // ---------- North, Central America & Caribbean (NORCECA) ----------
  ['USA', 'United States', 'NC', '1990:88 1992:88 1996:76 2000:74 2004:84 2008:92 2012:87 2014:89 2016:89 2018:88 2020:86 2022:84 2024:89 2025:84', '1990:88 1992:88 1996:78 2000:80 2002:89 2004:80 2008:90 2012:92 2014:94 2016:92 2018:88 2021:95 2022:85 2024:92 2025:84', { city: 'Anaheim', tz: 'America/Los_Angeles' }],
  ['CUB', 'Cuba', 'NC', '1990:89 1996:85 1998:88 2000:82 2004:75 2010:86 2012:75 2016:72 2022:76 2024:75', '1990:92 1992:96 1994:96 1996:96 1998:95 2000:94 2004:86 2008:84 2010:70 2016:60 2024:62', { city: 'Havana' }],
  ['CAN', 'Canada', 'NC', '1990:74 2000:72 2010:76 2016:82 2018:82 2024:78', '1990:66 2016:72 2024:78', { city: 'Winnipeg', tz: 'America/Winnipeg' }],
  ['PUR', 'Puerto Rico', 'NC', '1990:62 2008:70 2016:66', '1990:55 2010:66 2016:70 2024:64', { city: 'San Juan' }],
  ['DOM', 'Dominican Republic', 'NC', '1990:50 2020:56', '1990:55 2004:74 2008:80 2010:80 2016:82 2020:84 2024:86 2025:82', { city: 'Santo Domingo' }],
  ['MEX', 'Mexico', 'NC', '1990:62 2014:70 2024:62', '1990:62 2024:66', { city: 'Mexico City' }],
  ['TTO', 'Trinidad and Tobago', 'NC', '1990:50', '1990:54'],
  ['CRC', 'Costa Rica', 'NC', '1990:46', '1990:50', { city: 'San José' }],
  ['PAN', 'Panama', 'NC', '1990:44', '1990:44', { city: 'Panama City' }],
  ['GUA', 'Guatemala', 'NC', '1990:44', '1990:44', { city: 'Guatemala City' }],
  ['BAR', 'Barbados', 'NC', '1990:44', '1990:42'],
  ['HON', 'Honduras', 'NC', '1990:40', '1990:40', { city: 'Tegucigalpa' }],

  // ---------- South America (formerly CSV, now Pan American) ----------
  ['BRA', 'Brazil', 'NC', '1990:84 1992:92 1996:85 2000:86 2002:95 2004:97 2006:97 2008:95 2010:96 2012:93 2014:92 2016:93 2018:90 2021:89 2024:85 2025:84', '1990:84 1994:92 1996:91 2000:89 2004:89 2006:93 2008:96 2010:93 2012:94 2014:93 2016:92 2021:90 2022:90 2024:91 2025:90', { city: 'Rio de Janeiro' }],
  ['ARG', 'Argentina', 'NC', '1990:82 1996:80 2000:81 2002:82 2010:78 2016:80 2021:85 2024:80', '1990:62 2018:70 2021:72 2024:70', { city: 'Buenos Aires' }],
  ['VEN', 'Venezuela', 'NC', '1990:66 2008:72 2016:68', '1990:58 2020:56', { city: 'Caracas' }],
  ['CHI', 'Chile', 'NC', '1990:58 2016:66', '1990:52', { city: 'Santiago' }],
  ['COL', 'Colombia', 'NC', '1990:55 2024:62', '1990:54 2019:66 2024:62', { city: 'Bogotá', tz: 'America/Bogota' }],
  ['PER', 'Peru', 'NC', '1990:55', '1990:85 1993:80 1996:70 2000:66 2010:62 2024:60', { city: 'Lima' }],
  ['URU', 'Uruguay', 'NC', '1990:52', '1990:50', { city: 'Montevideo' }],
  ['PAR', 'Paraguay', 'NC', '1990:48', '1990:48'],
  ['BOL', 'Bolivia', 'NC', '1990:42', '1990:42'],
  ['ECU', 'Ecuador', 'NC', '1990:44', '1990:42', { city: 'Quito', tz: 'America/Guayaquil' }],

  // ---------- Africa (CAVB) ----------
  ['EGY', 'Egypt', 'AF', '1990:66 2010:72 2024:70', '1990:56 2020:58', { city: 'Cairo' }],
  ['TUN', 'Tunisia', 'AF', '1990:66 2010:67 2024:66', '1990:55'],
  ['CMR', 'Cameroon', 'AF', '1990:58 2010:62 2024:62', '1990:50 2017:67 2024:64'],
  ['ALG', 'Algeria', 'AF', '1990:60', '1990:55 2012:62 2020:52'],
  ['MAR', 'Morocco', 'AF', '1990:55', '1990:45'],
  ['KEN', 'Kenya', 'AF', '1990:45', '1990:58 2004:66 2020:60', { city: 'Nairobi' }],
  ['NGR', 'Nigeria', 'AF', '1990:48', '1990:52', { city: 'Abuja', tz: 'Africa/Lagos' }],
  ['LBA', 'Libya', 'AF', '1990:50', '1990:30', { start: { women: null } }],
  ['RSA', 'South Africa', 'AF', '1992:45', '1992:42', { from: 1992, city: 'Johannesburg' }],
  ['SEN', 'Senegal', 'AF', '1990:45', '1990:48'],
  ['RWA', 'Rwanda', 'AF', '1990:40', '1990:45'],
  ['BOT', 'Botswana', 'AF', '1990:40', '1990:40', { city: 'Gaborone' }],
  ['UGA', 'Uganda', 'AF', '1990:40', '1990:40', { city: 'Kampala' }],
];

/** Read a curve string into sorted [year, rating] pairs. */
export function parseCurve(s) {
  const out = [];
  for (const part of String(s).trim().split(/\s+/)) {
    if (!part) continue;
    const [a, b] = part.split(':');
    if (b == null) out.push([0, +a]);
    else out.push([+a, +b]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

/** A curve's value in a year: straight lines between keyframes, flat beyond the ends. */
export function curveAt(pairs, year) {
  if (!pairs?.length) return 45;
  if (year <= pairs[0][0]) return pairs[0][1];
  for (let i = 1; i < pairs.length; i++) {
    if (year <= pairs[i][0]) {
      const [y0, v0] = pairs[i - 1];
      const [y1, v1] = pairs[i];
      return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
    }
  }
  return pairs[pairs.length - 1][1];
}

export const NATION_META = {};
for (const [code, name, confed, men, women, opts = {}] of VB_NATIONS) {
  NATION_META[code] = { code, name, confed, curve: { men: parseCurve(men), women: parseCurve(women) }, ...opts };
}

/** Is a team around in a season? */
export function existsIn(meta, year, gender) {
  const from = startYear(meta, gender);
  return from !== Infinity && (from == null || year >= from) && (meta.to == null || year <= meta.to);
}
/**
 * First season a team plays. `start: { women: 2007 }` delays one side only
 * (many countries fielded a men's team long before a women's one); `null` there means
 * that side has no senior national team at all.
 */
export function startYear(meta, gender) {
  const g = gender && meta.start && gender in meta.start ? meta.start[gender] : undefined;
  if (g === null) return Infinity;
  if (g == null) return meta.from ?? null;
  return Math.max(g, meta.from ?? g);
}

/**
 * The real order of the FIVB World Ranking going into 2000: the January 2000 Olympic
 * seeding list, with the December 1999 table filling the gaps. A new dynasty starts its
 * ranking points in this order; team strength still comes from the rating curves.
 */
export const START_ORDER = {
  2000: {
    men: { ITA: 1, RUS: 2, CUB: 3, BRA: 4, USA: 5, YUG: 6, NED: 7, ESP: 8, ARG: 9, KOR: 10, CAN: 11, EGY: 23 },
    women: { CUB: 1, RUS: 2, BRA: 3, CHN: 4, KOR: 5, JPN: 6, NED: 7, ITA: 8, USA: 9, CRO: 10, GER: 11, PER: 12, KEN: 15 },
  },
};
/** Is a team barred from FIVB events in a season? */
export function suspendedIn(meta, year) {
  return (meta.susp || []).some(([a, b]) => year >= a && (b == null || year <= b));
}
