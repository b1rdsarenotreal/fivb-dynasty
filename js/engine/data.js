// Starting world for FIVB Dynasty (1990). The nations and their real-history strength
// curves are in nations.js; the calendar and qualifying routes by era are in era.js.
import { CONFEDS, VB_NATIONS } from './nations.js?v=20261210211536';
import { VB_EVENT_DAYS, VB_EVENT_WINDOWS } from './era.js?v=20261210211536';

export const DEFAULT_CONFEDS = CONFEDS;
// [code, name, iso2 (unused), confed]
export const NATIONS = VB_NATIONS.map(([code, name, confed]) => [code, name, '', confed]);

export function flagFromIso2() {
  return '🏐';
}

// Flag colors for badges: 2-3 stripes; orientation h (horizontal), v (vertical) or d (disc on a field).
// And each nation's home city for hosted events (nations.js can override the city).
export const NATION_STYLE = {
  USA: ['h', '#3c3b6e', '#ffffff', '#b22234', 'Oklahoma City'],
  CAN: ['v', '#d80621', '#ffffff', '#d80621', 'Surrey'],
  MEX: ['v', '#006847', '#ffffff', '#ce1126', 'Monterrey'],
  PUR: ['h', '#ed0000', '#ffffff', '#0050f0', 'San Juan'],
  VEN: ['h', '#ffcc00', '#00247d', '#cf142b', 'Caracas'],
  CUB: ['h', '#002a8f', '#ffffff', '#cf142b', 'Havana'],
  BRA: ['h', '#009c3b', '#ffdf00', '#002776', 'São Paulo'],
  DOM: ['h', '#002d62', '#ffffff', '#ce1126', 'Santo Domingo'],
  COL: ['h', '#fcd116', '#003893', '#ce1126', 'Barranquilla'],
  ARG: ['h', '#74acdf', '#ffffff', '#74acdf', 'Paraná'],
  PER: ['v', '#d91023', '#ffffff', '#d91023', 'Lima'],
  PAN: ['v', '#005293', '#ffffff', '#d21034', 'Panama City'],
  GUA: ['v', '#4997d0', '#ffffff', '#4997d0', 'Guatemala City'],
  NCA: ['h', '#0067c6', '#ffffff', '#0067c6', 'Managua'],
  CHI: ['h', '#0039a6', '#ffffff', '#d52b1e', 'Santiago'],
  BAH: ['h', '#00abc9', '#fae042', '#000000', 'Nassau'],
  CUW: ['h', '#002b7f', '#f9e814', '#002b7f', 'Willemstad'],
  ARU: ['h', '#418fde', '#ffd100', '#418fde', 'Oranjestad'],
  ESA: ['h', '#0047ab', '#ffffff', '#0047ab', 'San Salvador'],
  ECU: ['h', '#ffdd00', '#034ea2', '#ed1c24', 'Guayaquil'],
  HON: ['h', '#0073cf', '#ffffff', '#0073cf', 'Tegucigalpa'],
  CRC: ['h', '#002b7f', '#ce1126', '#002b7f', 'San José'],
  URU: ['h', '#ffffff', '#0038a8', '#ffffff', 'Montevideo'],
  ISV: ['h', '#0f4e9a', '#ffffff', '#f4c300', 'Charlotte Amalie'],
  ITA: ['v', '#009246', '#ffffff', '#ce2b37', 'Bollate'],
  NED: ['h', '#ae1c28', '#ffffff', '#21468b', 'Haarlem'],
  CZE: ['h', '#ffffff', '#d7141a', '#11457e', 'Prague'],
  GBR: ['h', '#012169', '#ffffff', '#c8102e', 'London'],
  ESP: ['h', '#aa151b', '#f1bf00', '#aa151b', 'Madrid'],
  GER: ['h', '#000000', '#dd0000', '#ffce00', 'Mannheim'],
  ISR: ['h', '#ffffff', '#0038b8', '#ffffff', 'Tel Aviv'],
  FRA: ['v', '#002395', '#ffffff', '#ed2939', 'Paris'],
  GRE: ['h', '#0d5eaf', '#ffffff', '#0d5eaf', 'Athens'],
  AUT: ['h', '#ed2939', '#ffffff', '#ed2939', 'Vienna'],
  BEL: ['v', '#000000', '#fdda24', '#ef3340', 'Antwerp'],
  UKR: ['h', '#0057b7', '#ffd700', null, 'Kyiv'],
  IRL: ['v', '#169b62', '#ffffff', '#ff883e', 'Dublin'],
  SVK: ['h', '#ffffff', '#0b4ea2', '#ee1c25', 'Trnava'],
  SWE: ['h', '#006aa7', '#fecc00', '#006aa7', 'Stockholm'],
  DEN: ['h', '#c8102e', '#ffffff', '#c8102e', 'Copenhagen'],
  POL: ['h', '#ffffff', '#dc143c', null, 'Warsaw'],
  SUI: ['d', '#d52b1e', '#ffffff', null, 'Zurich'],
  CRO: ['h', '#ff0000', '#ffffff', '#171796', 'Zagreb'],
  SLO: ['h', '#ffffff', '#0000ff', '#ff0000', 'Ljubljana'],
  HUN: ['h', '#cd2a3e', '#ffffff', '#436f4d', 'Budapest'],
  TUR: ['d', '#e30a17', '#ffffff', null, 'Istanbul'],
  FIN: ['h', '#ffffff', '#002f6c', '#ffffff', 'Helsinki'],
  BUL: ['h', '#ffffff', '#00966e', '#d62612', 'Sofia'],
  SRB: ['h', '#c6363c', '#0c4076', '#ffffff', 'Belgrade'],
  JPN: ['d', '#ffffff', '#bc002d', null, 'Tokyo'],
  AUS: ['h', '#012169', '#ffffff', '#e4002b', 'Sydney'],
  TPE: ['h', '#ffffff', '#002f6c', '#c8102e', 'Taipei'],
  CHN: ['h', '#ee1c25', '#ffde00', '#ee1c25', 'Beijing'],
  NZL: ['h', '#000000', '#ffffff', '#000000', 'Auckland'],
  PHI: ['h', '#0038a8', '#ffffff', '#ce1126', 'Manila'],
  KOR: ['d', '#ffffff', '#cd2e3a', null, 'Seoul'],
  INA: ['h', '#ce1126', '#ffffff', null, 'Jakarta'],
  HKG: ['d', '#de2910', '#ffffff', null, 'Hong Kong'],
  MAC: ['d', '#00785e', '#fbd116', '#ffffff', 'Macau'],
  SGP: ['h', '#ef3340', '#ffffff', null, 'Singapore'],
  IND: ['h', '#ff9933', '#ffffff', '#138808', 'New Delhi'],
  FIJ: ['h', '#68bfe5', '#012169', null, 'Suva'],
  THA: ['h', '#a51931', '#2d2a4a', '#a51931', 'Bangkok'],
  PNG: ['h', '#000000', '#ce1126', null, 'Port Moresby'],
  GUM: ['h', '#00297b', '#c62139', null, 'Hagåtña'],
  MAS: ['h', '#cc0001', '#ffffff', '#010066', 'Kuala Lumpur'],
  SAM: ['h', '#ce1126', '#002b7f', null, 'Apia'],
  PAK: ['v', '#ffffff', '#01411c', null, 'Lahore'],
  SRI: ['v', '#ffb700', '#8d153a', null, 'Colombo'],
  RSA: ['h', '#de3831', '#007a4d', '#002395', 'Johannesburg'],
  BOT: ['h', '#75aadb', '#000000', '#75aadb', 'Gaborone'],
  ZIM: ['h', '#319208', '#ffd200', '#de2010', 'Harare'],
  ZAM: ['h', '#198a00', '#de2010', '#000000', 'Lusaka'],
  UGA: ['h', '#000000', '#fcdc04', '#d90000', 'Kampala'],
  KEN: ['h', '#000000', '#bb0000', '#006600', 'Nairobi'],
  NGR: ['v', '#008751', '#ffffff', '#008751', 'Lagos'],
  NAM: ['h', '#003580', '#d21034', '#009543', 'Windhoek'],
  TAN: ['h', '#1eb53a', '#000000', '#00a3dd', 'Dar es Salaam'],
  GHA: ['h', '#ce1126', '#fcd116', '#006b3f', 'Accra'],
  MAW: ['h', '#000000', '#ce1126', '#339e35', 'Lilongwe'],
  EGY: ['h', '#ce1126', '#ffffff', '#000000', 'Cairo'],
};


export const DEFAULT_HOST_CITIES = {};
export const EVENT_DAYS = VB_EVENT_DAYS;
export const EVENT_WINDOWS = VB_EVENT_WINDOWS;
export const DEFAULT_HOSTS = {};

export const DEFAULT_SETTINGS = {
  startYear: 2000,
  historyBlend: 0.7, // how strongly ratings follow the real-history curves each off-season (0 = not at all, 1 = exactly)
  historyUntil: 2025, // the curves stop here; after it the simulation decides
  followEra: true, // apply the real field sizes and qualifying routes each season up to historyUntil
  askHosts: false, // continental hosts are chosen by the federation (turn on in the Office to choose them yourself)
  cups: true, // continental Nations Leagues (League A, B, C…) for every nation outside the VNL
  challengerCup: true, // the Challenger Cup: the winner joins next year's VNL
  challengerRelegated: true, // the VNL's last-placed team plays the Challenger Cup for its place back
  nationsLeagueSize: 18,
  challengerSize: 8,
  // Confederation Cups: each confederation's nations outside the Nations League, in divisions.
  cupDivSize: 6, // about this many nations per division (default)
  cupUp: 1, // promoted from each division
  cupDown: 1, // relegated from each division
  cupToCC: 2, // top of each Division A go to the Challenger Cup
  // Per confederation, overriding the defaults above: { PA: 5, ... }
  cupDivSizes: {},
  cupUps: {},
  cupDowns: {},
  cupToCCs: {},
  confedMaxEntrants: 16,
  confedDirect: 12, // top-ranked members go straight into their championship; the rest qualify
  confedQual: {}, // per confederation: { size, direct, format: 'groups' | 'playoff' }
  dynamicRatings: true, // results move ratings during the season
  formSpeed: 1,
  worldCupSize: 32,
  worldCupDefending: true, // the reigning world champion qualifies
  olympicsSize: 12,
  // Qualification slots (host gets an extra automatic slot; leftovers go to best-ranked wildcards)
  worldCupSlots: { EU: 10, AS: 5, NC: 6, AF: 3 },
  olympicSlots: { EU: 1, AS: 1, NC: 1, AF: 1 },
  olympicFeeder: { from: null, places: 0 }, // places from an earlier event (World Cup, later the World Cup)
  olympicRanking: 0, // places by world ranking
  // Nations each confederation sends to the Last-Chance Qualifier (best not yet qualified at its championship).
  lcqWorldCup: { EU: 0, AS: 0, NC: 0, AF: 0 },
  lcqOlympic: { EU: 4, AS: 2, NC: 3, AF: 1 },
  // Ranking formula (Elo-style, like FIFA SUM / FIVB)
  // Which ranking counts: 'fivb' (the FIVB World Ranking, as used since 2020) or 'classic'
  // (the Elo formula below with placement bonuses). Both are kept up to date.
  rankingModel: 'fivb',
  // FIVB match weight factors. Olympics, World Cup, VNL, continental championships
  // and annual continental events are the FIVB's own; the rest are set to fit.
  fivbWeights: {
    olympics: 50, worldcup: 50, nationsleague: 40, confed: 40, challenger: 35, lcq: 40, coqt: 40,
    confedcup: 30, confedqual: 30, ccqual: 30, wcq: 30, nlgroup: 30, vwc: 50, gcc: 45, friendly: 0,
  },
  rankingDivisor: 600,
  confedWeighting: true, // scale match and bonus points by confederation strength
  confedCoefManual: {}, // per confederation: a fixed coefficient instead of the automatic one
  confedBaseSpan: 100, // a weaker confederation's base sits (1 − coefficient) × this below 1,000
  noLossInKnockouts: true, // FIFA rule: KO losers in final tournaments don't lose points
  importance: {
    friendly: { group: 5, ko: 5 },
    nationsleague: { group: 15, ko: 20 },
    challenger: { group: 10, ko: 10 },
    confed: { group: 20, ko: 25 },
    worldcup: { group: 35, ko: 40 },
    olympics: { group: 40, ko: 45 },
    confedqual: { group: 10, ko: 10 },
    ccqual: { group: 8, ko: 8 },
    confedcup: { group: 8, ko: 8 },
    lcq: { group: 25, ko: 30 },
    vwc: { group: 35, ko: 35 },
    wcq: { group: 12, ko: 12 },
    coqt: { group: 20, ko: 25 },
    nlgroup: { group: 8, ko: 10 },
    gcc: { group: 30, ko: 30 },
  },
  // Bonus points by final placement (index 0 = champion)
  bonus: {
    olympics: [70, 50, 40, 25, 10, 10, 10, 10],
    worldcup: [60, 45, 35, 25, 15, 15, 15, 15, 5, 5, 5, 5, 5, 5, 5, 5],
    confed: [30, 20, 15, 10, 5, 5, 5, 5],
    nationsleague: [25, 18, 12, 8],
    challenger: [10, 5],
    friendly: [],
    confedqual: [],
    ccqual: [],
    confedcup: [],
    lcq: [],
    vwc: [45, 35, 25, 15, 8, 8],
    wcq: [],
    coqt: [],
    nlgroup: [10, 5],
    gcc: [35, 25, 18, 10, 5, 5],
  },
  managed: [], // nations whose games stop bulk-sims for manual entry
  pauseOnManaged: true,
  yearlyDevelopment: true,
};
