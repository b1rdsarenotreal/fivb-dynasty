// The FIVB calendar as it really ran from 1990, and how it carries on after the present.
// Everything here is keyed by gender ('men' | 'women') and season.

export const START_YEAR = 1990;
/** The last season the real-history curves cover; after it the simulation takes over. */
export const HISTORY_END = 2026;

// ---------- which events run ----------
/** World Championship: every 4 years to 2022, then every odd year from 2025. */
export const isWorldChampYear = y => (y <= 2022 ? y % 4 === 2 : y >= 2025 && y % 2 === 1);
export const isOlympicYear = y => y >= 1992 && y % 4 === 0;
/** Continental championships: odd years to 2023, even years from 2026 (CEV's switch). */
export const isConfedYear = y => (y <= 2023 ? y % 2 === 1 : y >= 2026 && y % 2 === 0);
/** FIVB World Cup in Japan (odd years before an Olympics, 1991-2019). */
export const isVolleyWorldCupYear = y => y >= 1991 && y <= 2019 && y % 4 === 3;
/** World Grand Champions Cup in Japan (the year after an Olympics, 1993-2017). */
export const isGrandChampionsYear = y => y >= 1993 && y <= 2017 && y % 4 === 1;
export const isChallengerYear = y => y >= 2018;

/** The yearly league: World League (men, 1990-2017), World Grand Prix (women, 1993-2017), then the VNL. */
export function annualLeague(gender, y) {
  if (y >= 2018) return { name: 'FIVB Volleyball Nations League', short: 'VNL', label: 'VNL', size: y >= 2025 ? 18 : 16, promotion: true };
  if (gender === 'men') {
    const size = y === 1990 ? 8 : y === 1991 ? 10 : y <= 2000 ? 12 : 16;
    return { name: 'FIVB World League', short: 'World League', label: 'World League', size, promotion: false };
  }
  if (y < 1993) return null;
  const size = y <= 2003 ? 8 : y <= 2010 ? 12 : y <= 2012 ? 16 : 12;
  return { name: 'FIVB World Grand Prix', short: 'Grand Prix', label: 'Grand Prix', size, promotion: false };
}

export function challengerSize(y) {
  return y === 2018 ? 6 : 8;
}

// ---------- names ----------
export function genderWord(gender) {
  return gender === 'women' ? "Women's" : "Men's";
}
export function majorName(type, gender, y) {
  const g = genderWord(gender);
  if (type === 'worldcup') return `${y} FIVB Volleyball ${g} World Championship`;
  if (type === 'olympics') return `${y} Olympic ${g} Volleyball Tournament`;
  if (type === 'vwc') return `${y} FIVB Volleyball ${g} World Cup`;
  if (type === 'gcc') return `${y} FIVB Volleyball ${g} World Grand Champions Cup`;
  return `${y}`;
}

// ---------- real hosts ----------
export const REAL_HOSTS = {
  men: {
    WC1990: ['BRA', 'Rio de Janeiro'], WC1994: ['GRE', 'Athens'], WC1998: ['JPN', 'Tokyo'], WC2002: ['ARG', 'Buenos Aires'],
    WC2006: ['JPN', 'Tokyo'], WC2010: ['ITA', 'Rome'], WC2014: ['POL', 'Katowice'], WC2018: ['ITA', 'Turin'], WC2022: ['POL', 'Katowice'],
    WC2025: ['PHI', 'Manila'],
  },
  women: {
    WC1990: ['CHN', 'Beijing'], WC1994: ['BRA', 'São Paulo'], WC1998: ['JPN', 'Osaka'], WC2002: ['GER', 'Berlin'],
    WC2006: ['JPN', 'Osaka'], WC2010: ['JPN', 'Tokyo'], WC2014: ['ITA', 'Milan'], WC2018: ['JPN', 'Yokohama'], WC2022: ['NED', 'Apeldoorn'],
    WC2025: ['THA', 'Bangkok'],
  },
  both: {
    OG1992: ['ESP', 'Barcelona'], OG1996: ['USA', 'Atlanta'], OG2000: ['AUS', 'Sydney'], OG2004: ['GRE', 'Athens'], OG2008: ['CHN', 'Beijing'],
    OG2012: ['GBR', 'London'], OG2016: ['BRA', 'Rio de Janeiro'], OG2020: ['JPN', 'Tokyo'], OG2024: ['FRA', 'Paris'], OG2028: ['USA', 'Los Angeles'],
    OG2032: ['AUS', 'Brisbane'],
  },
};
export function realHost(gender, key) {
  return REAL_HOSTS[gender]?.[key] || REAL_HOSTS.both[key] || null;
}

// ---------- how many teams, and how they qualify ----------
/**
 * Settings for one season: field sizes, confederation places and the qualifying routes
 * to the World Championship and the Olympics. Applied at the start of every season up to
 * HISTORY_END; after that the settings stay as you leave them.
 */
export function eraSettings(gender, y) {
  const s = {};
  const al = annualLeague(gender, y);
  if (al) s.nationsLeagueSize = al.size;
  s.challengerSize = challengerSize(y);

  // World Championship (the next one on the calendar).
  const wy = nextYear(y, isWorldChampYear);
  if (wy <= 1994 || (gender === 'women' && wy <= 1998)) {
    s.worldCupSize = 16;
    s.worldCupSlots = { EU: 6, AS: 3, NC: 2, SA: 2, AF: 1 };
  } else if (wy <= 2022) {
    s.worldCupSize = 24;
    s.worldCupSlots = { EU: 9, AS: 5, NC: 4, SA: 2, AF: 2 };
  } else {
    s.worldCupSize = 32;
    s.worldCupSlots = { EU: 1, AS: 1, NC: 1, SA: 1, AF: 1 }; // continental champions; the rest by ranking
  }

  // Olympics (the next one).
  const oy = nextYear(y, isOlympicYear);
  s.olympicsSize = 12;
  if (oy <= 2016) {
    s.olympicSlots = { EU: 1, AS: 1, NC: 1, SA: 1, AF: 1 }; // continental qualification
    s.olympicFeeder = { from: 'vwc', places: oy === 2004 || oy === 2016 ? 2 : 3 }; // the World Cup the autumn before
    s.olympicRanking = 0; // the rest through the World Olympic Qualification Tournament
  } else if (oy === 2020) {
    s.olympicSlots = { EU: 1, AS: 1, NC: 1, SA: 1, AF: 1 };
    s.olympicFeeder = { from: null, places: 0 };
    s.olympicRanking = 0; // 6 Olympic Qualification Tournament places
  } else if (oy === 2024) {
    s.olympicSlots = { EU: 0, AS: 0, NC: 0, SA: 0, AF: 0 };
    s.olympicFeeder = { from: null, places: 0 };
    s.olympicRanking = 5; // 6 OQT places, then 5 by world ranking
  } else {
    s.olympicSlots = { EU: 0, AS: 0, NC: 0, SA: 0, AF: 0 };
    s.olympicFeeder = { from: 'worldcup', places: 5 }; // the World Championship the year before
    s.olympicRanking = 6;
  }

  // Continental championships.
  const eu = y <= 2005 ? { size: 12, direct: 6 } : y <= 2017 ? { size: 16, direct: 8 } : { size: 24, direct: 16 };
  s.confedQual = {
    EU: { ...eu, format: 'groups' },
    AS: { size: y <= 2000 ? 12 : 16, direct: 16, format: 'groups' },
    NC: { size: 8, direct: 8, format: 'groups' },
    SA: { size: 6, direct: 6, format: 'groups' },
    AF: { size: 8, direct: 8, format: 'groups' },
  };
  return s;
}

/** The first year from y on that passes test. */
export function nextYear(y, test) {
  for (let k = y; k < y + 12; k++) if (test(k)) return k;
  return y;
}

/** The last continental-championship season before a year. */
export function confedYearBefore(y) {
  for (let k = y - 1; k > y - 6; k--) if (isConfedYear(k)) return k;
  return y - 1;
}

/** Day of the year each kind of event opens. */
export const VB_EVENT_DAYS = {
  nationsleague: 140, // ~May 20
  challenger: 176, // ~June 25
  olympics: 208, // ~July 27
  worldcup: 236, // ~Aug 24 (World Championship)
  vwc: 305, // ~Nov 1 (World Cup, Japan)
  gcc: 316, // ~Nov 12 (Grand Champions Cup, Japan)
};
export const VB_EVENT_WINDOWS = {
  ccqual: [85, 108],
  confedcup: [84, 108],
  confedqualSameYear: [100, 125], // spring qualifiers for this year's championships
  confed: [244, 274], // continental championships: September
  confedqual: [12, 45], // qualifiers for next year's championships: January–February
};
