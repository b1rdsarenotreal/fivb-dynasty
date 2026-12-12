// Generic tournament engine: round-robin groups (or Nations League pool weeks),
// then a knockout bracket. Every match carries a day of the year and a venue.
import { applyMatchPoints, applyBonus, snapshotRankings, revertMatchPoints } from './rankings.js?v=20261211224527';
import { applyForm, revertForm } from './form.js?v=20261211224527';
import { vnlPoolHosts } from './editions.js?v=20261211224527';
import { shuffle } from './rng.js?v=20261211224527';

const LETTERS = 'ABCDEFGHIJKLMNOP';

export const RELEASE_GROUPS = {
  confed: 'Confederation Championships',
  confedqual: 'Confederation Qualifiers',
  ccqual: 'Challenger Cup Qualifiers',
  confedcup: 'Continental Nations Leagues',
  wcq: 'World Cup Qualifiers',
  coqt: 'Continental Olympic Qualifiers',
  nlgroup: 'Lower Groups',
};

export function makeCompetition({ id, type, name, short, year, confed = null, host = null, city = null, start, entrants, format, qualifiesFor = null, poolHosts = null, places = 0, lazy = null, direct = null, directBy = null, directFrom = null }) {
  return {
    id,
    type,
    name,
    short: short || name,
    year,
    confed,
    host,
    city,
    start,
    entrants: entrants.slice(),
    format: { groups: 1, koSize: 4, thirdPlace: true, ...format },
    poolHosts,
    groups: [],
    matches: [],
    koRounds: [],
    koStart: null,
    status: 'scheduled',
    draw: null,
    placements: [],
    bonus: {},
    qualifiesFor,
    places, // how many nations qualify onward from this event
    qualified: null,
    lazy, // entrants decided just before the draw ('cc' | 'lcq')
    direct, // nations that skip qualifying (stored on qualifier events)
    ...(directBy ? { directBy, directFrom } : {}), // why each skipped qualifying
    seq: 0,
  };
}

export function newMatch(comp, { away, home, stage, round, day, ko = false, group = null, venue = null }) {
  venue = venue || (comp.host ? { code: comp.host, city: comp.city } : null);
  const homeNation = venue?.code;
  const isHostGame = homeNation && (away === homeNation || home === homeNation);
  if (isHostGame && away === homeNation) [away, home] = [home, away];
  const m = {
    id: `${comp.id}-${++comp.seq}`,
    away,
    home,
    stage,
    group,
    round,
    day,
    ko,
    neutral: !isHostGame,
    venue,
    result: null,
    points: null,
  };
  comp.matches.push(m);
  return m;
}

export function roundRobin(teams) {
  const t = teams.slice();
  if (t.length % 2) t.push(null);
  const n = t.length;
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const x = t[i];
      const y = t[n - 1 - i];
      if (x && y) pairs.push(r % 2 ? [x, y] : [y, x]);
    }
    rounds.push(pairs);
    t.splice(1, 0, t.pop());
  }
  return rounds;
}

function byPoints(league) {
  return (a, b) => league.nations[b].points - league.nations[a].points;
}

// ---------- the draw ----------
/** A ceremony (pots drawn into groups) applies to multi-group events. */
export function hasCeremony(comp) {
  return !comp.format.pools && comp.format.groups > 1;
}
/** Draw, format and fixtures can change until the first result is in. */
export function canEdit(comp) {
  return comp.type !== 'friendly' && comp.status !== 'done' && !comp.matches.some(m => m.result);
}
export function drawComplete(comp) {
  return !!comp.draw && (!comp.draw.order || comp.draw.revealed >= comp.draw.order.length);
}

/**
 * Make the draw: pots by world ranking (host in Pot 1), then each pot is drawn
 * into the groups one nation per group, keeping confederations apart where possible.
 * The result is stored in draw order so it can be revealed one nation at a time.
 */
export function makeDraw(league, comp) {
  let seeded = comp.entrants.slice().sort(byPoints(league));
  // Hosts head Pot 1 (Olympics, World Cup, championships); in the Challenger Cup the host
  // gets no favours: it is seeded by its ranking like everyone else.
  const hostList = comp.type === 'challenger' ? [] : [comp.host, ...(comp.coHosts || []).map(h => h.code)].filter((c, i, a) => c && seeded.includes(c) && a.indexOf(c) === i);
  if (hostList.length) seeded = [...hostList, ...seeded.filter(c => !hostList.includes(c))];
  comp.entrants = seeded;
  comp.groups = [];
  comp.matches = [];
  comp.koRounds = [];
  comp.koStart = null;
  comp.seq = 0;
  if (comp.format.pools) {
    comp.draw = { kind: 'pools' };
    return comp.draw;
  }
  const G = comp.format.groups;
  if (G <= 1) {
    comp.draw = { kind: G === 1 ? 'single' : 'seeded' };
    return comp.draw;
  }
  const pots = [];
  for (let i = 0; i < seeded.length; i += G) pots.push(seeded.slice(i, i + G));
  // Confederation limits: at most ceil(members/G) of one confederation per group.
  const confOf = c => league.nations[c].confed;
  const counts = {};
  seeded.forEach(c => (counts[confOf(c)] = (counts[confOf(c)] || 0) + 1));
  const multiConfed = Object.keys(counts).length > 1;
  const limit = cf => Math.ceil(counts[cf] / G);
  // Each host plays in a pool in its own city (if you've assigned pool cities), else pools A, B…
  const hostTarget = {};
  const takenG = new Set();
  for (const code of hostList) {
    let g = -1;
    if (comp.poolVenues) for (let k = 0; k < G; k++) if (!takenG.has(k) && poolVenue(league, comp, 0, k)?.code === code) { g = k; break; }
    if (g < 0) for (let k = hostList.indexOf(code); k < G; k++) if (!takenG.has(k)) { g = k; break; }
    if (g >= 0) { hostTarget[code] = g; takenG.add(g); }
  }
  const attempt = useLimit => {
    const groups = Array.from({ length: G }, () => []);
    const order = [];
    const place = (potIdx, items) => {
      if (!items.length) return true;
      const [code, ...rest] = items;
      const hi = potIdx === 0 ? hostTarget[code] ?? -1 : -1;
      const options = hi >= 0 && hi < G ? [hi] : shuffle(league, [...Array(G).keys()]);
      for (const g of options) {
        if (groups[g].length > potIdx) continue; // already has a nation from this pot
        if (useLimit && multiConfed && groups[g].filter(x => confOf(x) === confOf(code)).length >= limit(confOf(code))) continue;
        groups[g].push(code);
        order.push({ code, pot: potIdx, group: g });
        if (place(potIdx, rest)) return true;
        groups[g].pop();
        order.pop();
      }
      return false;
    };
    for (let p = 0; p < pots.length; p++) {
      const hs = pots[p].filter(c => hostList.includes(c));
      const potTeams = [...hs, ...shuffle(league, pots[p].filter(c => !hostList.includes(c)))];
      if (!place(p, potTeams)) return null;
    }
    return order;
  };
  const order = attempt(true) || attempt(false);
  comp.draw = { kind: 'pots', pots, order, revealed: 0, separated: multiConfed };
  comp.groups = Array.from({ length: G }, (_, i) => ({ name: `Group ${LETTERS[i]}`, teams: [] }));
  return comp.draw;
}

/** Reveal the next n nations of the draw (all if n is omitted). */
export function revealDraw(league, comp, n = Infinity) {
  if (!comp.draw) makeDraw(league, comp);
  const d = comp.draw;
  if (d.kind !== 'pots') return finishDraw(league, comp);
  d.revealed = Math.min(d.order.length, d.revealed + n);
  comp.groups.forEach(g => (g.teams = []));
  d.order.slice(0, d.revealed).forEach(o => comp.groups[o.group].teams.push(o.code));
  if (d.revealed >= d.order.length) finishDraw(league, comp);
}

/** Move a nation to another group by swapping it with that group's nation from the same pot. */
export function moveInDraw(league, comp, code, toGroup) {
  if (!canEdit(comp)) throw new Error('The draw is final: results are already in.');
  const d = comp.draw;
  if (!d || d.kind !== 'pots' || d.revealed < d.order.length) throw new Error('Finish the draw first.');
  const a = d.order.find(o => o.code === code);
  if (!a || a.group === toGroup) return;
  const b = d.order.find(o => o.group === toGroup && o.pot === a.pot);
  if (b) [a.group, b.group] = [b.group, a.group];
  else {
    if (comp.groups[toGroup].teams.length >= Math.ceil(comp.entrants.length / comp.groups.length)) throw new Error('That group is full.');
    a.group = toGroup;
  }
  d.revealed = 0;
  revealDraw(league, comp);
}

/** Throw away the draw (and any fixtures) so it can be made again. */
export function resetDraw(comp) {
  if (!canEdit(comp)) throw new Error('The draw is final: results are already in.');
  comp.draw = null;
  comp.groups = [];
  comp.matches = [];
  comp.koRounds = [];
  comp.koStart = null;
  comp.seeds = null;
  comp.weekPools = null;
  comp.classTracks = null;
  comp.koPlan = null;
  comp.playoff = null;
  comp.seq = 0;
  comp.status = 'scheduled';
}

/** Apply a format from the format builder (see formats.js) before the first result. Resets the draw. */
export function setCustomFormat(league, comp, format) {
  if (!canEdit(comp)) throw new Error('The format is fixed once results are in.');
  comp.format = format;
  resetDraw(comp);
}

/** Change the format before the first result. Resets the draw. */
export function setFormat(league, comp, patch) {
  if (!canEdit(comp)) throw new Error('The format is fixed once results are in.');
  const n = comp.entrants.length;
  const f = { ...comp.format };
  if (patch.groups != null && !f.pools) {
    const g = Math.max(0, Math.floor(+patch.groups));
    if (g && n && n / g < 3) throw new Error(`${n} nations can't fill ${g} groups (3 or more per group).`);
    f.groups = g;
  }
  if (patch.koSize != null) {
    const k = +patch.koSize;
    if (![0, 2, 4, 8, 16, 32].includes(k)) throw new Error('Knockout size must be 0, 2, 4, 8, 16 or 32.');
    if (n && k > n) throw new Error('The knockout can’t be bigger than the field.');
    if (!f.groups && k < 2) throw new Error('A knockout-only event needs a bracket.');
    f.koSize = k;
  }
  if (patch.thirdPlace != null) f.thirdPlace = !!patch.thirdPlace;
  if (patch.groupHosts != null) f.groupHosts = !!patch.groupHosts;
  if (patch.classification != null) f.classification = !!patch.classification;
  if ((patch.koSize != null && +patch.koSize !== comp.format.koSize) || (patch.groups != null && +patch.groups !== comp.format.groups)) {
    delete f.bracket; // a custom bracket is for one shape only
    f.custom = true; // keep this shape if the field is rebuilt
  }
  comp.format = f;
  if (comp.type === 'confedcup') {
    comp.downPerGroup = f.groups > 1; // two groups: only each group's last-placed nation goes down
    if (comp.downPerGroup && comp.down > 1) comp.down = 1;
  }
  if (patch.start != null) comp.start = Math.max(1, Math.min(360, Math.round(+patch.start)));
  if (patch.host !== undefined) comp.host = patch.host || null;
  if (patch.city) comp.city = patch.city;
  if (patch.finalsHost) comp.finalsHost = patch.finalsHost;
  resetDraw(comp);
}

/** Turn a finished draw into fixtures. */
function finishDraw(league, comp) {
  if (comp.status === 'active' && comp.matches.length) {
    comp.matches = [];
    comp.koRounds = [];
    comp.koStart = null;
    comp.seq = 0;
  }
  comp.status = 'active';
  if (isStaged(comp)) { buildStage(league, comp, 0, comp.start); return; }
  if (comp.format.pools) return buildPoolWeeks(league, comp);
  const g = comp.format.groups;
  if (g === 1) comp.groups = [{ name: comp.type.endsWith('qual') || comp.type === 'lcq' ? 'Qualifying group' : comp.type === 'confedcup' ? 'Round robin' : 'Group A', teams: comp.entrants.slice() }];
  if (g >= 1) {
    const perGroup = comp.groups.map(gr => roundRobin(gr.teams));
    const maxRounds = Math.max(...perGroup.map(r => r.length));
    // Group-only qualifiers: each group is hosted by its top-ranked nation.
    if (comp.format.groupHosts) {
      comp.groupHosts = comp.groups.map(gr => gr.teams.slice().sort(byPoints(league))[0]);
    } else comp.groupHosts = null;
    const multi = eventVenues(league, comp);
    const groupVenue = gi => (comp.groupHosts ? { code: comp.groupHosts[gi], city: league.nations[comp.groupHosts[gi]].city } : poolVenue(league, comp, 0, gi) || (multi.length > 1 ? multi[gi % multi.length] : null));
    for (let r = 0; r < maxRounds; r++) {
      perGroup.forEach((rounds, gi) => {
        (rounds[r] || []).forEach(([away, home]) =>
          newMatch(comp, { away, home, stage: comp.groups[gi].name, group: gi, round: r + 1, day: comp.start + r * poolEvery(comp), venue: groupVenue(gi) }),
        );
      });
    }
  } else {
    comp.koStart = comp.start;
    buildBracket(league, comp, comp.entrants.slice(0, comp.format.koSize).map(c => ({ code: c, group: null })));
  }
}

/** Make (or finish) the draw and build fixtures. Called on the opening day at the latest. */
export function startCompetition(league, comp) {
  if (comp.status === 'done') return;
  if (comp.status === 'active' && comp.matches.length) return;
  if (!comp.draw) makeDraw(league, comp);
  revealDraw(league, comp);
}

/** Days after the opening day that each Nations League week starts: every week is
 *  followed by at least 5 clear days for travel before the next. */
export const NL_TRAVEL_DAYS = 5;
export function poolWeekOffsets(n) {
  const rounds = n >= 8 && n % 4 === 0 ? [n / 2 - 1, n / 4, n / 4] : (() => {
    const total = n % 2 ? n : n - 1;
    const per = Math.ceil(total / 3);
    return [per, per, total - 2 * per];
  })();
  const out = [];
  let d = 0;
  rounds.forEach((r, i) => {
    out.push(d);
    d += r + NL_TRAVEL_DAYS;
  });
  return { offsets: out, finals: Math.max(28, d) , rounds };
}

/** Nations League preliminary round: a single round robin (everyone plays everyone once)
 *  spread over three pool weeks hosted around the world.
 *  Week 1: two pools (X, Y) drawn from ranking pots play within their pool.
 *  Weeks 2 and 3: each pool splits in half and the halves cross over (X1+Y1, X2+Y2, then
 *  X1+Y2, X2+Y1), so every X nation meets every Y nation exactly once. */
function buildPoolWeeks(league, comp) {
  const teams = comp.entrants.slice().sort(byPoints(league));
  comp.groups = [{ name: 'Preliminary round', teams: teams.slice() }];
  const n = teams.length;
  const venueOf = (w, p) => {
    const host = comp.poolHosts[w]?.[p] || comp.poolHosts[0][0];
    return { code: host, city: league.nations[host]?.city || host };
  };
  let round = 0;
  const { offsets } = poolWeekOffsets(n);
  comp.weekStarts = offsets.map(o => comp.start + o);
  const addRound = (pairs, w, r, poolOf) => {
    pairs.forEach(([a, b], k) => {
      const p = poolOf(a);
      const [away, home] = (r + k) % 2 ? [a, b] : [b, a];
      newMatch(comp, { away, home, stage: `Week ${w + 1} · Pool ${'AB'[p]}`, group: 0, round: round + 1, day: comp.start + offsets[w] + r, venue: venueOf(w, p) });
    });
    round++;
  };
  if (n < 8 || n % 4 || comp.poolHosts[0].length < 2) {
    // Small league: one round robin at the week hosts' venues.
    const rr = roundRobin(teams);
    const per = Math.ceil(rr.length / 3);
    comp.weekPools = [];
    rr.forEach((pairs, i) => addRound(pairs, Math.floor(i / per), i % per, () => 0));
    return;
  }
  const h = n / 4;
  const hosts = comp.poolHosts;
  const inTeams = c => teams.includes(c);
  let best = null;
  for (let tries = 0; tries < 300 && !best; tries++) {
    // Pots of two by ranking: one of each pair to X, the other to Y.
    const X = [], Y = [];
    for (let i = 0; i < n; i += 2) {
      const pair = shuffle(league, teams.slice(i, i + 2));
      X.push(pair[0]);
      Y.push(pair[1]);
    }
    const split = side => {
      const a = [], b = [];
      for (let i = 0; i < side.length; i += 2) {
        const pair = shuffle(league, side.slice(i, i + 2));
        a.push(pair[0]);
        b.push(pair[1] ?? pair[0]);
      }
      return [a, b];
    };
    const [X1, X2] = split(X);
    const [Y1, Y2] = split(Y);
    const weeks = [[X, Y], [[...X1, ...Y1], [...X2, ...Y2]], [[...X1, ...Y2], [...X2, ...Y1]]];
    // Each week's hosts should play in the pool they host.
    const ok = weeks.every((pools, w) => pools.every((pool, p) => !inTeams(hosts[w][p]) || pool.includes(hosts[w][p])));
    if (ok || tries === 299) best = { X, Y, X1, X2, Y1, Y2, weeks };
  }
  const { X, Y, X1, X2, Y1, Y2, weeks } = best;
  comp.weekPools = weeks;
  const poolIn = w => c => (weeks[w][0].includes(c) ? 0 : 1);
  // Week 1: round robin inside X and inside Y.
  const rx = roundRobin(X), ry = roundRobin(Y);
  rx.forEach((pairs, r) => addRound([...pairs, ...ry[r]], 0, r, poolIn(0)));
  // Weeks 2-3: the halves cross over.
  const cross = (A, B, r) => A.map((a, i) => [a, B[(i + r) % h]]);
  for (let r = 0; r < h; r++) addRound([...cross(X1, Y1, r), ...cross(X2, Y2, r)], 1, r, poolIn(1));
  for (let r = 0; r < h; r++) addRound([...cross(X1, Y2, r), ...cross(X2, Y1, r)], 2, r, poolIn(2));
}

/**
 * Pool standings, volleyball style: wins, then match points (3 for a 3–0 or 3–1 win,
 * 2 for a 3–2 win, 1 for a 2–3 loss), then set ratio, then point ratio.
 * rf/ra are sets won and lost; pf/pa points (when the set scores are known).
 */
export function groupStandings(league, comp, gi) {
  const teams = comp.groups[gi].teams;
  const rows = {};
  teams.forEach(c => (rows[c] = { code: c, gp: 0, w: 0, l: 0, rf: 0, ra: 0, pf: 0, pa: 0, mp: 0, streak: '' }));
  const carry = comp.groups[gi].carryFrom;
  const inG = new Set(teams);
  const games = comp.matches.filter(m => !m.ko && m.result && (m.group === gi || (carry && carry.includes(m.group) && inG.has(m.away) && inG.has(m.home)))).sort((a, b) => a.day - b.day);
  for (const m of games) {
    const A = rows[m.away];
    const H = rows[m.home];
    if (!A || !H) continue;
    const r = m.result;
    A.gp++;
    H.gp++;
    A.rf += r.away;
    A.ra += r.home;
    H.rf += r.home;
    H.ra += r.away;
    if (r.pts) {
      A.pf += r.pts.away; A.pa += r.pts.home;
      H.pf += r.pts.home; H.pa += r.pts.away;
    }
    const aw = r.away > r.home;
    const five = r.away + r.home === 5;
    (aw ? A : H).w++;
    (aw ? H : A).l++;
    (aw ? A : H).mp += five ? 2 : 3;
    if (five) (aw ? H : A).mp += 1;
    for (const [row, won] of [[A, aw], [H, !aw]]) {
      const k = won ? 'W' : 'L';
      row.streak = row.streak[0] === k ? k + (+row.streak.slice(1) + 1) : k + 1;
    }
  }
  const list = Object.values(rows);
  const ratio = (f, a) => (a ? f / a : f ? Infinity : 0);
  list.forEach(r => {
    r.pct = r.gp ? r.w / r.gp : 0;
    r.rd = r.rf - r.ra;
    r.sr = ratio(r.rf, r.ra);
    r.pr = ratio(r.pf, r.pa);
  });
  const h2h = (a, b) => {
    let wa = 0, wb = 0;
    for (const x of games) {
      if (!((x.away === a && x.home === b) || (x.away === b && x.home === a))) continue;
      const winner = x.result.away > x.result.home ? x.away : x.home;
      winner === a ? wa++ : wb++;
    }
    return wb - wa;
  };
  list.sort((a, b) => {
    if (b.w !== a.w) return b.w - a.w;
    if (a.gp !== b.gp) return b.pct - a.pct;
    if (b.mp !== a.mp) return b.mp - a.mp;
    if (b.sr !== a.sr) return b.sr - a.sr;
    if (b.pr !== a.pr) return b.pr - a.pr;
    const h = h2h(a.code, b.code);
    if (h) return h;
    return league.nations[b.code].points - league.nations[a.code].points;
  });
  list.forEach((r, i) => {
    r.pos = i + 1;
    r.gb = ((list[0].w - r.w) + (r.l - list[0].l)) / 2;
  });
  return list;
}

export function koLabel(teamsInRound) {
  return { 2: 'Final', 4: 'Semifinal', 8: 'Quarterfinal', 16: 'Round of 16' }[teamsInRound] || `Round of ${teamsInRound}`;
}

function currentMaxRound(comp) {
  return comp.matches.reduce((mx, m) => Math.max(mx, m.round), 0);
}

/** Standard seeded bracket order for n (a power of two): 1 v n, and the top seeds meet as late as possible.
 *  Returns pairs of 0-based seed indexes in bracket order (pair 1's winner meets pair 2's, and so on). */
export function seedOrder(n) {
  let slots = [1];
  while (slots.length < n) {
    const m = slots.length * 2;
    slots = slots.flatMap(s => [s, m + 1 - s]);
  }
  const pairs = [];
  for (let i = 0; i < slots.length; i += 2) pairs.push([slots[i] - 1, slots[i + 1] - 1]);
  // Keep the long-standing order for 8 (1v8, 4v5, 2v7, 3v6) and 16.
  if (n === 8) return [[0, 7], [3, 4], [1, 6], [2, 5]];
  if (n === 16) return [[0, 15], [7, 8], [3, 12], [4, 11], [1, 14], [6, 9], [2, 13], [5, 10]];
  return pairs;
}

const knockoutSize = n => (n <= 2 ? 2 : 2 ** Math.ceil(Math.log2(n)));

/**
 * The places a knockout is filled from, for the bracket builder: group places
 * (A1, B2…), the best nations of a place across groups (R3-1 = best third-placed
 * nation), or seeds for a knockout-only event (S1…).
 */
export function bracketSources(comp) {
  const k = comp.format.koSize;
  const g = comp.format.pools ? 1 : comp.format.groups;
  const n = comp.entrants.length;
  if (!g) return Array.from({ length: Math.max(k, n) }, (_, i) => `S${i + 1}`);
  const per = Math.ceil(n / g);
  const out = [];
  for (let pos = 1; pos <= per; pos++) {
    for (let gi = 0; gi < g; gi++) out.push(g === 1 ? `A${pos}` : `${LETTERS[gi]}${pos}`);
    if (g > 1) for (let i = 1; i <= g; i++) out.push(`R${pos}-${i}`);
  }
  return out;
}

export function sourceLabel(src, comp) {
  const single = !comp.format.groups || comp.format.pools || comp.format.groups === 1;
  if (src[0] === 'S') return `Seed ${src.slice(1)}`;
  if (src[0] === 'R') {
    const [pos, i] = src.slice(1).split('-').map(Number);
    return `${i === 1 ? 'Best' : `${ordinalShort(i)} best`} ${ordinalShort(pos)}-placed`;
  }
  const pos = +src.slice(1);
  return single ? `${ordinalShort(pos)} in the table` : `${src} · ${src[0]} ${pos === 1 ? 'winner' : pos === 2 ? 'runner-up' : ordinalShort(pos)}`;
}

/** The standard bracket as a template: places in seed order, same-group meetings avoided. */
export function defaultBracket(comp) {
  const k = comp.format.koSize;
  if (!k) return [];
  const g = comp.format.pools ? 1 : comp.format.groups;
  let seeds;
  if (!g) seeds = Array.from({ length: k }, (_, i) => `S${i + 1}`);
  else if (g === 1) seeds = Array.from({ length: k }, (_, i) => `A${i + 1}`);
  else {
    const per = Math.floor(k / g);
    seeds = [];
    for (let pos = 1; pos <= per; pos++) for (let gi = 0; gi < g; gi++) seeds.push(`${LETTERS[gi]}${pos}`);
    for (let i = 1; seeds.length < k; i++) seeds.push(`R${per + 1}-${i}`);
  }
  const pairs = seedOrder(k).map(([i, j]) => [seeds[i], seeds[j]]);
  const grp = s => (s[0] === 'R' || s[0] === 'S' ? null : s[0]);
  if (g > 1) for (let i = 0; i < pairs.length; i++) {
    if (grp(pairs[i][0]) && grp(pairs[i][0]) === grp(pairs[i][1])) {
      for (let j = 0; j < pairs.length; j++) {
        if (j === i) continue;
        const a = pairs[i][1], b = pairs[j][1];
        if (grp(pairs[i][0]) !== grp(b) && grp(pairs[j][0]) !== grp(a)) {
          pairs[i][1] = b;
          pairs[j][1] = a;
          break;
        }
      }
    }
  }
  return pairs;
}

/** Check a bracket template: the right number of first-round games, each place used once. */
export function validBracket(comp, pairs) {
  const k = comp.format.koSize;
  if (!Array.isArray(pairs) || pairs.length !== k / 2) return `The bracket needs ${k / 2} first-round games.`;
  const flat = pairs.flat();
  const ok = new Set(bracketSources(comp));
  if (flat.some(s => !ok.has(s))) return 'Every slot needs a place from the groups.';
  if (new Set(flat).size !== flat.length) return 'Each place can only be used once.';
  return null;
}

/** Set (or clear) a custom bracket. Allowed until the knockout has started; the group stage can be under way. */
export function setBracket(league, comp, pairs, opts = {}) {
  if (comp.koRounds.length) throw new Error('The knockout has already been drawn up: swap nations in the bracket instead.');
  const f = { ...comp.format };
  if (pairs) {
    const err = validBracket(comp, pairs);
    if (err) throw new Error(err);
    f.bracket = pairs.map(p => p.slice());
  } else delete f.bracket;
  if (opts.koGap != null) f.koGap = Math.max(1, Math.min(14, Math.round(+opts.koGap)));
  if (opts.koRest != null) f.koRest = Math.max(0, Math.min(7, Math.round(+opts.koRest)));
  if (opts.thirdPlace != null) f.thirdPlace = !!opts.thirdPlace;
  if (opts.classification != null) f.classification = !!opts.classification;
  comp.format = f;
}

/** Swap two nations in the knockout's first round (before any of its results). */
export function swapInBracket(league, comp, a, b) {
  const first = (comp.koRounds[0] || []).map(id => getMatch(comp, id));
  if (!first.length) throw new Error('The knockout hasn’t been drawn up yet.');
  if (first.some(m => m.result) || comp.koRounds.length > 1) throw new Error('The first knockout round has started.');
  const ma = first.find(m => m.away === a || m.home === a);
  const mb = first.find(m => m.away === b || m.home === b);
  if (!ma || !mb || a === b) throw new Error('Pick two nations in the first round.');
  const put = (m, from, to) => { if (m.away === from) m.away = to; else m.home = to; };
  if (ma === mb) { [ma.away, ma.home] = [ma.home, ma.away]; return; }
  put(ma, a, '__');
  put(mb, b, a);
  put(ma, '__', b);
}

/** Resolve a custom bracket's places to nations. */
function resolveSources(league, comp, pairs) {
  const tables = comp.groups.map((_, gi) => groupStandings(league, comp, gi));
  const byPos = {};
  const get = src => {
    if (src[0] === 'S') return { code: comp.entrants[+src.slice(1) - 1], group: null, pos: null, tag: String(src.slice(1)) };
    if (src[0] === 'R') {
      const [pos, i] = src.slice(1).split('-').map(Number);
      byPos[pos] ||= tables.map((t, gi) => t[pos - 1] && { ...t[pos - 1], group: gi }).filter(Boolean)
        .sort((x, y) => y.pct - x.pct || y.rd - x.rd || x.ra - y.ra);
      const r = byPos[pos][i - 1];
      return r && { code: r.code, group: r.group, pos, tag: `${LETTERS[r.group]}${pos}` };
    }
    const gi = LETTERS.indexOf(src[0]);
    const r = tables[gi]?.[+src.slice(1) - 1];
    return r && { code: r.code, group: gi, pos: r.pos, tag: comp.groups.length > 1 ? `${LETTERS[gi]}${r.pos}` : ordinalShort(r.pos) };
  };
  return pairs.map(([x, y]) => [get(x), get(y)]);
}

function buildBracket(league, comp, seeds) {
  const custom = comp.format.bracket && !validBracket(comp, comp.format.bracket) ? resolveSources(league, comp, comp.format.bracket) : null;
  if (custom && custom.flat().every(Boolean) && new Set(custom.flat().map(x => x.code)).size === custom.flat().length) return placeBracket(league, comp, custom, custom.flat());
  const n = seeds.length;
  const pairs = seedOrder(knockoutSize(n)).map(([i, j]) => [seeds[i], seeds[j]]);
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i][1] && pairs[i][0].group != null && pairs[i][0].group === pairs[i][1].group && comp.groups.length > 1) {
      for (let j = 0; j < pairs.length; j++) {
        if (j === i || !pairs[j][1]) continue;
        const a = pairs[i][1];
        const b = pairs[j][1];
        if (pairs[i][0].group !== b.group && pairs[j][0].group !== a.group) {
          pairs[i][1] = b;
          pairs[j][1] = a;
          break;
        }
      }
    }
  }
  placeBracket(league, comp, pairs, seeds);
}

function placeBracket(league, comp, pairs, seeds) {
  const n = seeds.length;
  if (comp.koStart == null) {
    const lastDay = comp.matches.reduce((mx, m) => Math.max(mx, m.day), comp.start);
    comp.koStart = comp.format.koStartOffset != null ? comp.start + comp.format.koStartOffset : lastDay + (comp.format.koGap || 2);
  }
  comp.seeds = seeds.map(s => s.code);
  // How each nation reached the knockout: group and place (A1, B2…), or table place in a single group.
  comp.seedTags = {};
  seeds.forEach((s, i) => {
    comp.seedTags[s.code] = s.tag || (s.pos == null ? String(i + 1) : comp.groups.length > 1 ? `${LETTERS[s.group]}${s.pos}` : ordinalShort(s.pos));
  });
  const round = currentMaxRound(comp) + 1;
  const label = koLabel(pairs.length * 2);
  const venue = koVenue(league, comp);
  // Fields that aren't a power of two: the top seeds get byes into the next round.
  const byes = pairs.some(p => !p[1]);
  const plan = pairs.map(([hi, lo]) => (lo ? { id: newMatch(comp, { away: lo.code, home: hi.code, stage: label, round, ko: true, day: comp.koStart, venue }).id } : { bye: hi.code }));
  if (byes) comp.koPlan = plan; else delete comp.koPlan;
  comp.koRounds.push(plan.filter(x => x.id).map(x => x.id));
}

/** First knockout round still waiting for its byes to join (fields that aren't a power of two). */
const byeRound = comp => !!comp.koPlan && comp.koRounds.length === 1 && comp.koPlan.length > 1;

function ordinalShort(n) {
  const v = n % 100;
  return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th');
}

function koAdvancers(league, comp) {
  const k = comp.format.koSize;
  const g = comp.groups.length;
  const tables = comp.groups.map((_, gi) => groupStandings(league, comp, gi));
  const per = Math.max(1, Math.floor(k / g));
  const picked = [];
  tables.forEach((t, gi) => t.slice(0, per).forEach(r => picked.push({ ...r, group: gi })));
  if (picked.length < k) {
    const rest = [];
    tables.forEach((t, gi) => t.slice(per).forEach(r => rest.push({ ...r, group: gi })));
    rest.sort((a, b) => a.pos - b.pos || b.pct - a.pct || b.rd - a.rd);
    picked.push(...rest.slice(0, k - picked.length));
  }
  picked.sort((a, b) => a.pos - b.pos || b.pct - a.pct || b.rd - a.rd || a.ra - b.ra);
  let out = picked.slice(0, k);
  // Finals host qualifies automatically (Nations League)
  const fh = comp.finalsHost;
  if (fh && comp.format.hostInKO && !out.some(r => r.code === fh)) {
    const row = tables.flat().find(r => r.code === fh);
    out = [...out.slice(0, k - 1), { ...row, group: 0 }];
  }
  return out.map(r => ({ code: r.code, group: r.group, pos: r.pos }));
}

export function winnerOf(m) {
  return m.result.away > m.result.home ? m.away : m.home;
}
export function loserOf(m) {
  return m.result.away > m.result.home ? m.home : m.away;
}

export function getMatch(comp, id) {
  return comp.matches.find(m => m.id === id);
}

function overallRecord(comp, code) {
  let w = 0, gp = 0, rd = 0;
  for (const m of comp.matches) {
    if (!m.result || (m.away !== code && m.home !== code)) continue;
    gp++;
    const isAway = m.away === code;
    const f = isAway ? m.result.away : m.result.home;
    const a = isAway ? m.result.home : m.result.away;
    rd += f - a;
    if (f > a) w++;
  }
  return { pct: gp ? w / gp : 0, rd };
}

function computePlacements(league, comp) {
  const placed = [];
  const add = c => !placed.includes(c) && placed.push(c);
  if (comp.playoff) {
    // Direct qualifiers, then series winners (by seed), then series losers, then the rest.
    comp.playoff.direct.forEach(add);
    comp.playoff.ties.forEach(t => add(t.winner));
    comp.playoff.ties.forEach(t => add(t.winner === t.hi ? t.lo : t.hi));
  }
  const sortByRecord = list =>
    list.slice().sort((a, b) => {
      const ra = overallRecord(comp, a), rb = overallRecord(comp, b);
      return rb.pct - ra.pct || rb.rd - ra.rd || league.nations[b].points - league.nations[a].points;
    });
  const tracks = Object.values(comp.classTracks || {}).sort((a, b) => a.base - b.base);
  if (tracks.length) {
    // Medal games first, then each classification track's place games and the rest of its field.
    for (const r of comp.koRounds.slice().reverse()) {
      const ms = r.map(id => getMatch(comp, id));
      const final = ms.find(m => m.stage === 'Final');
      const third = ms.find(m => m.stage === 'Third place');
      if (final) {
        add(winnerOf(final));
        add(loserOf(final));
      }
      if (third) {
        add(winnerOf(third));
        add(loserOf(third));
      }
    }
    // Semifinal losers without a bronze game
    const sf = comp.koRounds.flat().map(id => getMatch(comp, id)).filter(m => m.stage === 'Semifinal' && m.result);
    sortByRecord(sf.map(loserOf).filter(c => !placed.includes(c))).forEach(add);
    for (const t of tracks) {
      const placeGames = t.rounds.flat().map(id => getMatch(comp, id)).filter(m => m.place).sort((a, b) => a.place - b.place);
      placeGames.forEach(m => {
        add(winnerOf(m));
        add(loserOf(m));
      });
      sortByRecord(t.out.filter(c => !placed.includes(c))).forEach(add);
    }
  }
  for (let r = comp.koRounds.length - 1; r >= 0; r--) {
    const ms = comp.koRounds[r].map(id => getMatch(comp, id));
    const final = ms.find(m => m.stage === 'Final');
    const third = ms.find(m => m.stage === 'Third place');
    if (final) {
      add(winnerOf(final));
      add(loserOf(final));
      if (third) {
        add(winnerOf(third));
        add(loserOf(third));
      }
    } else {
      sortByRecord(ms.map(loserOf).filter(c => !placed.includes(c))).forEach(add);
    }
  }
  if (comp.groups.length) {
    const tables = comp.groups.map((_, gi) => groupStandings(league, comp, gi));
    const rest = [];
    tables.forEach((t, gi) => t.forEach(r => !placed.includes(r.code) && rest.push({ ...r, stage: comp.groups[gi].stage ?? 0, size: t.length })));
    // Later rounds first; a two-team playoff ranks below the pools of its round.
    rest.sort((a, b) => b.stage - a.stage || a.pos - b.pos || b.w - a.w || (b.mp ?? 0) - (a.mp ?? 0) || (b.sr ?? 0) - (a.sr ?? 0) || (b.pr ?? 0) - (a.pr ?? 0) || b.pct - a.pct || b.rd - a.rd);
    rest.forEach(r => add(r.code));
  }
  comp.entrants.forEach(add);
  return placed;
}

/** Who a Confederation Cup division sends down: the bottom of each group (two-group
 *  divisions) or the bottom of the table. Live while the division is being played. */
export function cupRelegated(league, comp) {
  if (!comp.down) return [];
  const twoGroups = comp.downPerGroup || comp.groups.length > 1;
  const down = twoGroups ? 1 : comp.down; // two groups: only the last-placed nation in each
  if (twoGroups) return comp.groups.flatMap((_, gi) => groupStandings(league, comp, gi).slice(-down).map(r => r.code));
  if (comp.placements?.length) return comp.placements.slice(-down);
  return comp.groups.length ? groupStandings(league, comp, 0).slice(-down).map(r => r.code) : [];
}

function finishCompetition(league, comp) {
  comp.placements = computePlacements(league, comp);
  for (const m of comp.matches) delete m.form; // results are final now; no need to keep the undo data
  if (comp.places) comp.qualified = comp.placements.slice(0, comp.places);
  if (comp.type === 'confedcup') comp.relegated = cupRelegated(league, comp);
  applyBonus(league, comp);
  comp.status = 'done';
  // Events played side by side (the confederation championships, each round of
  // qualifiers) share one ranking release, published when the last of them ends.
  const group = RELEASE_GROUPS[comp.type];
  if (!group) snapshotRankings(league, `${comp.year} ${comp.short}`);
  else if (!league.competitions.some(c => c !== comp && c.type === comp.type && c.year === comp.year && c.status !== 'done')) {
    snapshotRankings(league, `${comp.year} ${group}`);
  }
  const champ = league.nations[comp.placements[0]];
  const final = comp.matches.find(m => m.stage === 'Final');
  const score = final ? ` (${Math.max(final.result.away, final.result.home)}–${Math.min(final.result.away, final.result.home)} over ${league.nations[loserOf(final)].name})` : '';
  if (comp.type === 'vwc' && comp.places) league.log.unshift({ year: comp.year, day: comp.start + 14, kind: 'lcq', comp: comp.id, text: `${comp.qualified.map(c => league.nations[c].name).join(', ')} qualify for the Olympics from the ${comp.name}` });
  const text = comp.places && comp.type !== 'confed' && comp.type !== 'vwc'
    ? `${comp.qualified.map(c => league.nations[c].name).join(', ')} qualif${comp.qualified.length === 1 ? 'ies' : 'y'} from the ${comp.name}`
    : `${champ.name} win the ${comp.name}${score}`;
  league.log.unshift({ year: comp.year, day: final?.day || comp.start, kind: comp.type, comp: comp.id, text });
}

function progress(league, comp) {
  if (comp.playoff) return advancePlayoff(league, comp);
  if (isStaged(comp) && !comp.koRounds.length) return stageProgress(league, comp);
  if (comp.koRounds.length === 0) {
    if (!comp.matches.every(m => m.result)) return;
    if (comp.format.playoffs && comp.places) return startPlayoff(league, comp);
    if (comp.format.koSize >= 2) {
      const adv = koAdvancers(league, comp);
      buildBracket(league, comp, adv);
      if (comp.format.classification) startConsolation(league, comp, comp.seeds.slice());
    } else finishCompetition(league, comp);
    return;
  }
  advanceMain(league, comp);
  for (const key of Object.keys(comp.classTracks || {})) advanceTrack(league, comp, key);
  if (mainDone(comp) && tracksDone(comp)) finishCompetition(league, comp);
}

// ---------- qualifying playoffs (one match each, two weeks on, at the higher-ranked team's home) ----------
/**
 * Who qualifies straight from the groups and how many play off, for `places` places
 * from `groups` groups: whole rows of group finishers qualify (winners, then runners-up…);
 * the places left over go to playoffs between twice as many of the next-best nations.
 */
export const PLAYOFF_GAP_DAYS = 14; // playoffs come two weeks after the group stage's last day
export function playoffPlan(places, groups) {
  const rows = groups ? Math.floor(places / groups) : 0;
  const left = places - rows * groups;
  return { rows, direct: rows * groups, left, size: 2 * left };
}

/** Group stage done: qualify the direct places, then pair the next-best nations in series. */
function startPlayoff(league, comp) {
  const g = comp.groups.length;
  const plan = playoffPlan(comp.places, g);
  const tables = comp.groups.map((_, gi) => groupStandings(league, comp, gi));
  const byRecord = (a, b) => b.pct - a.pct || b.rd - a.rd || a.ra - b.ra || league.nations[b.code].points - league.nations[a.code].points;
  const direct = [];
  for (let pos = 1; pos <= plan.rows; pos++) tables.map((t, gi) => t[pos - 1] && { ...t[pos - 1], group: gi }).filter(Boolean).sort(byRecord).forEach(r => direct.push(r.code));
  const pool = [];
  for (let pos = plan.rows + 1; pool.length < plan.size; pos++) {
    const row = tables.map((t, gi) => t[pos - 1] && { ...t[pos - 1], group: gi }).filter(Boolean).sort(byRecord);
    if (!row.length) break;
    pool.push(...row);
  }
  const seeds = pool.slice(0, plan.size);
  const n = seeds.length;
  // 1 v n, 2 v n-1…, keeping nations from the same group apart where possible.
  const pairs = [];
  for (let i = 0; i < n / 2; i++) pairs.push([seeds[i], seeds[n - 1 - i]]);
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i][0].group !== pairs[i][1].group) continue;
    for (let j = 0; j < pairs.length; j++) {
      if (j === i) continue;
      const a = pairs[i][1], b = pairs[j][1];
      if (pairs[i][0].group !== b.group && pairs[j][0].group !== a.group) { pairs[i][1] = b; pairs[j][1] = a; break; }
    }
  }
  const lastDay = comp.matches.reduce((mx, m) => Math.max(mx, m.day), comp.start);
  const day = lastDay + PLAYOFF_GAP_DAYS;
  comp.playoff = { direct, day, ties: [], venue: null };
  comp.seedTags = {};
  pairs.forEach(([hi, lo], ti) => {
    // Played at the home of whichever of the two is higher in the world ranking.
    const pts = c => league.nations[c]?.points ?? 0;
    const home = pts(lo.code) > pts(hi.code) ? lo.code : hi.code;
    const tie = { hi: hi.code, lo: lo.code, home, games: [], winner: null, single: true };
    comp.seedTags[hi.code] = `${LETTERS[hi.group]}${hi.pos}`;
    comp.seedTags[lo.code] = `${LETTERS[lo.group]}${lo.pos}`;
    comp.playoff.ties.push(tie);
    // One match each, all on the same day.
    addSeriesGame(league, comp, ti, 1, day);
  });
  if (!comp.playoff.ties.length) finishCompetition(league, comp);
}

function addSeriesGame(league, comp, ti, k, day) {
  const tie = comp.playoff.ties[ti];
  const host = tie.home || tie.hi;
  const venue = tie.single && comp.playoff.venue ? comp.playoff.venue : { code: host, city: league.nations[host].city };
  const m = newMatch(comp, { away: host === tie.hi ? tie.lo : tie.hi, home: host, stage: tie.single ? `Playoff ${ti + 1}` : `Playoff ${ti + 1} · Game ${k}`, round: 100 + k, day, ko: true, venue });
  m.series = { tie: ti, game: k };
  tie.games.push(m.id);
}

/** Series wins for each side of a tie. */
export function seriesScore(comp, tie) {
  const w = { [tie.hi]: 0, [tie.lo]: 0 };
  for (const id of tie.games) {
    const m = getMatch(comp, id);
    if (m.result) w[winnerOf(m)]++;
  }
  return w;
}

function advancePlayoff(league, comp) {
  comp.playoff.ties.forEach((tie, ti) => {
    if (tie.winner) return;
    const w = seriesScore(comp, tie);
    if (tie.single) { if (w[tie.hi] || w[tie.lo]) tie.winner = w[tie.hi] ? tie.hi : tie.lo; return; }
    if (w[tie.hi] >= 2 || w[tie.lo] >= 2) tie.winner = w[tie.hi] >= 2 ? tie.hi : tie.lo;
    else if (w[tie.hi] === 1 && w[tie.lo] === 1 && tie.games.length === 2) addSeriesGame(league, comp, ti, 3, comp.playoff.day + 1);
  });
  if (comp.playoff.ties.every(t => t.winner)) finishCompetition(league, comp);
}

// ---------- rest days ----------
// The Olympics and the World Cup play every other day (pools and knockouts); the VNL Finals
// and the continental championships get a day off before the semifinals; VNL weeks give
// every team one day off (four matches in five days).
const EVERY_OTHER_DAY = ['worldcup', 'olympics'];
const SEMI_REST = ['nationsleague', 'confed'];
/** Days between pool rounds. */
export function poolEvery(comp, spec = {}) {
  return spec.every ?? (EVERY_OTHER_DAY.includes(comp.type) ? 2 : 1);
}
/** Rest days between knockout rounds (your bracket setting, else the event's usual). */
export function koRest(comp) {
  return comp.format.koRest ?? (EVERY_OTHER_DAY.includes(comp.type) ? 1 : 0);
}
/** Day of match round r (0-based) in a VNL week of `perWeek` rounds: a day off in the middle. */
export function weekDayOffset(r, perWeek) {
  return perWeek >= 3 && r >= Math.ceil(perWeek / 2) ? r + 1 : r;
}

/** Day a knockout round is played (0 = first round), with any rest days between rounds. */
export function koRoundDay(comp, i) {
  const size = comp.koPlan ? comp.koPlan.length * 2 : (comp.koRounds?.[0]?.length || 0) * 2;
  const rest = koRest(comp);
  let d = comp.koStart;
  for (let k = 1; k <= i; k++) {
    d += 1 + rest;
    if (!rest && SEMI_REST.includes(comp.type) && size >> k === 4) d += 1; // a day off before the semifinals
  }
  return d;
}

function koVenue(league, comp) {
  if (comp.coHosts?.length) return finalVenue(league, comp);
  if (comp.finalsCity) return { code: comp.finalsHost || comp.finalsVenueCode || comp.host, city: comp.finalsCity };
  return comp.finalsHost ? { code: comp.finalsHost, city: league.nations[comp.finalsHost]?.city } : null;
}

function mainDone(comp) {
  const last = comp.koRounds[comp.koRounds.length - 1].map(id => getMatch(comp, id));
  return !byeRound(comp) && last.every(m => m.result) && last.filter(m => m.stage !== 'Third place').length === 1;
}

function advanceMain(league, comp) {
  const last = comp.koRounds[comp.koRounds.length - 1].map(id => getMatch(comp, id));
  if (!last.every(m => m.result)) return;
  const main = last.filter(m => m.stage !== 'Third place');
  const withByes = byeRound(comp);
  if (main.length === 1 && !withByes) return;
  const round = currentMaxRound(comp) + 1;
  const day = koRoundDay(comp, comp.koRounds.length);
  const venue = koVenue(league, comp);
  const winners = withByes ? comp.koPlan.map(s => s.bye || winnerOf(getMatch(comp, s.id))) : main.map(winnerOf);
  const ids = [];
  if (winners.length === 2 && comp.format.thirdPlace && main.length === 2 && !withByes) {
    const losers = main.map(loserOf);
    ids.push(newMatch(comp, { away: losers[1], home: losers[0], stage: 'Third place', round, ko: true, day, venue }).id);
  }
  for (let i = 0; i < winners.length; i += 2) {
    ids.push(newMatch(comp, { away: winners[i + 1], home: winners[i], stage: koLabel(winners.length), round, ko: true, day, venue }).id);
  }
  comp.koRounds.push(ids);
  // Round-of-16 losers play for 9th to 16th place.
  if (comp.format.classification && main.length === 8 && !withByes && !comp.classTracks?.p9) {
    const losers = main.map(loserOf);
    comp.classTracks = comp.classTracks || {};
    const t = (comp.classTracks.p9 = { label: '9th–16th place', base: 9, size: 8, rounds: [], out: [] });
    t.rounds.push(seedOrder(8).map(([i, j]) => {
      const m = newMatch(comp, { away: losers[j], home: losers[i], stage: '9th–16th round 1', round, ko: true, day, venue });
      m.classif = 'p9';
      return m.id;
    }));
  }
  // Quarterfinal losers play for 5th to 8th place.
  if (comp.format.classification && main.length === 4 && !withByes && !comp.classTracks?.p5) {
    const losers = main.map(loserOf);
    comp.classTracks = comp.classTracks || {};
    comp.classTracks.p5 = { label: '5th–8th place', base: 5, size: 4, rounds: [], out: [] };
    const t = comp.classTracks.p5;
    const pairs = [[losers[0], losers[1]], [losers[2], losers[3]]];
    t.rounds.push(pairs.map(([a, b]) => newMatch(comp, { away: b, home: a, stage: '5th–8th semifinal', round, ko: true, day, venue }).id));
    t.rounds.flat().forEach(id => (getMatch(comp, id).classif = 'p5'));
  }
}

/** Classification bracket (8, 4 or 2 teams) for teams that missed the knockout, from `base` place down. */
function startConsolationRows(league, comp, rest, base) {
  const size = rest.length >= 8 ? 8 : rest.length >= 4 ? 4 : rest.length >= 2 ? 2 : 0;
  if (!size) return;
  const seeds = rest.slice(0, size);
  comp.classTracks = comp.classTracks || {};
  const t = (comp.classTracks.cons = { label: `Classification (${ordinal(base)}–${ordinal(base + size - 1)})`, base, size, rounds: [], out: rest.slice(size).map(r => r.code) });
  const round = currentMaxRound(comp) + 1;
  const venue = koVenue(league, comp);
  if (size === 2) {
    const m = newMatch(comp, { away: seeds[1].code, home: seeds[0].code, stage: `${ordinal(base)} place`, round, ko: true, day: comp.koStart, venue });
    m.classif = 'cons';
    m.place = base;
    t.rounds.push([m.id]);
    return;
  }
  const stage = size === 8 ? 'Classification round 1' : `${ordinal(base)}–${ordinal(base + 3)} semifinal`;
  t.rounds.push(seedOrder(size).map(([i, j]) => {
    const m = newMatch(comp, { away: seeds[j].code, home: seeds[i].code, stage, round, ko: true, day: comp.koStart, venue });
    m.classif = 'cons';
    return m.id;
  }));
}

/** Nations knocked out in the groups play a consolation bracket for the next places. */
function startConsolation(league, comp, advanced) {
  const tables = comp.groups.map((_, gi) => groupStandings(league, comp, gi));
  const rest = [];
  tables.forEach((t, gi) => t.forEach(r => !advanced.includes(r.code) && rest.push({ ...r, group: gi })));
  rest.sort((a, b) => a.pos - b.pos || b.pct - a.pct || b.rd - a.rd || a.ra - b.ra);
  const size = rest.length >= 8 ? 8 : rest.length >= 4 ? 4 : 0;
  if (!size) return;
  const base = advanced.length + 1;
  const seeds = rest.slice(0, size);
  comp.classTracks = comp.classTracks || {};
  const t = (comp.classTracks.cons = { label: `Consolation (${base}th–${base + size - 1}th)`, base, size, rounds: [], out: [] });
  const order = seedOrder(size);
  const round = currentMaxRound(comp) + 1;
  const stage = size === 8 ? 'Consolation round 1' : `${base}th–${base + 3}th semifinal`;
  t.rounds.push(order.map(([i, j]) => {
    const m = newMatch(comp, { away: seeds[j].code, home: seeds[i].code, stage, round, ko: true, day: comp.koStart, venue: koVenue(league, comp) });
    m.classif = 'cons';
    return m.id;
  }));
}

function advanceTrack(league, comp, key) {
  const t = comp.classTracks[key];
  const last = t.rounds[t.rounds.length - 1].map(id => getMatch(comp, id));
  if (!last.every(m => m.result) || last.some(m => m.place)) return;
  const round = currentMaxRound(comp) + 1;
  let day = Math.max(...last.map(m => m.day)) + 1 + koRest(comp);
  // Placement games never run past the final's day.
  const size = comp.koPlan ? comp.koPlan.length * 2 : (comp.koRounds?.[0]?.length || 0) * 2;
  if (size >= 2 && comp.koStart != null) day = Math.min(day, Math.max(koRoundDay(comp, Math.round(Math.log2(size)) - 1), Math.max(...last.map(m => m.day)) + 1));
  const venue = koVenue(league, comp);
  const add = (away, home, stage, place) => {
    const m = newMatch(comp, { away, home, stage, round, ko: true, day, venue });
    m.classif = key;
    if (place) m.place = place;
    return m.id;
  };
  const sub = m => m.sub || 0;
  if (last.length === 4 && t.size === 8 && t.rounds.length === 1) {
    // 8-team bracket, first round: winners play for the top four places, losers for the next four.
    const w = last.map(winnerOf), l = last.map(loserOf);
    const b = t.base;
    const ids = [add(w[1], w[0], `${ordinal(b)}–${ordinal(b + 3)} semifinal`), add(w[3], w[2], `${ordinal(b)}–${ordinal(b + 3)} semifinal`),
      add(l[1], l[0], `${ordinal(b + 4)}–${ordinal(b + 7)} semifinal`), add(l[3], l[2], `${ordinal(b + 4)}–${ordinal(b + 7)} semifinal`)];
    ids.forEach((id, i) => (getMatch(comp, id).sub = i < 2 ? 0 : 1));
    t.rounds.push(ids);
    return;
  }
  // Semifinals (one or two sets): winners play for the top place of their set, losers for the next.
  const ids = [];
  for (const sb of [...new Set(last.map(sub))]) {
    const pair = last.filter(m => sub(m) === sb);
    if (pair.length !== 2) continue;
    const base = t.base + sb * 4;
    const w = pair.map(winnerOf), l = pair.map(loserOf);
    ids.push(add(w[1], w[0], `${ordinal(base)} place`, base), add(l[1], l[0], `${ordinal(base + 2)} place`, base + 2));
  }
  t.rounds.push(ids);
}

function tracksDone(comp) {
  return Object.values(comp.classTracks || {}).every(t => {
    const last = t.rounds[t.rounds.length - 1]?.map(id => getMatch(comp, id)) || [];
    return last.length && last.every(m => m.result && m.place);
  });
}

function ordinal(n) {
  const v = n % 100;
  return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th');
}

export function recordResult(league, comp, match, result) {
  if (match.result) throw new Error('Match already has a result.');
  if (result.away === result.home) throw new Error('A match needs a winner.');
  match.result = result;
  applyMatchPoints(league, comp, match);
  applyForm(league, comp, match);
  if (comp.type !== 'friendly') progress(league, comp);
}

export function isLocked(comp, match) {
  if (comp.type === 'friendly') return false;
  if (comp.status === 'done') return true;
  if (match.series) {
    const tie = comp.playoff.ties[match.series.tie];
    return tie.games.length > match.series.game || (!!tie.winner && match.series.game < tie.games.length);
  }
  if (!match.ko) return comp.koRounds.length > 0 || !!comp.playoff || (isStaged(comp) && (comp.groups[match.group]?.stage ?? 0) < (comp.curStage ?? 0));
  if (match.classif) {
    const t = comp.classTracks[match.classif];
    const idx = t.rounds.findIndex(r => r.includes(match.id));
    return idx < t.rounds.length - 1;
  }
  const idx = comp.koRounds.findIndex(r => r.includes(match.id));
  // A quarterfinal also feeds the 5th–8th bracket.
  return idx < comp.koRounds.length - 1;
}

export function clearResult(league, comp, match) {
  if (match.series && !isLocked(comp, match)) comp.playoff.ties[match.series.tie].winner = null;
  if (isLocked(comp, match)) throw new Error('This result is locked because later games depend on it.');
  revertMatchPoints(league, match);
  revertForm(league, match);
  match.result = null;
}

// =====================================================================
// Multi-stage formats (real FIVB events): rounds of pools, with results carried
// over, crossover playoffs, final-round pools, then a knockout or a final table.
//
// comp.format.stages = [stage, ...]. Stage 0 is filled by the draw; each later stage
// takes its teams from earlier stages (`from`) and lays them out (`layout`).
//   { type: 'pools', pools, legs: 1|2|4, venue: 'host'|'poolhost'|'homeaway'|'finals', name,
//     from: [...], layout: 'snake'|'cross'|'merge'|'pairs23', carry: bool, gap: days }
//   { type: 'weeks', weeks, pool, perWeek, name }  one table; weekly pools at a member's home
//   { type: 'ko', third: bool, classification: bool, venue: 'host'|'finals', from: [...] }
// from items (all relative to the previous stage unless `stage` is given):
//   { top: k } { pos: p } { best: { pos, n } } { host: true } { fill: n }
// =====================================================================
const stageOf = (comp, gi) => comp.groups[gi]?.stage ?? 0;

/** Every host venue of an event: the main host, then any co-hosts (each with its city). */
export function eventVenues(league, comp) {
  const out = [];
  if (comp.host) out.push({ code: comp.host, city: comp.city || league.nations[comp.host]?.city });
  for (const h of comp.coHosts || []) if (h?.code && league.nations[h.code]) out.push({ code: h.code, city: h.city || league.nations[h.code].city });
  return out;
}
/** The city you assigned to a pool (stage, pool number), if any. */
export function poolVenue(league, comp, stage, k) {
  const i = comp.poolVenues?.[`${stage}:${k}`];
  if (i == null || i === '') return null;
  return eventVenues(league, comp)[+i] || null;
}
/** Where the knockout and medal matches are played. */
function finalVenue(league, comp) {
  const v = eventVenues(league, comp);
  return v[Math.min(comp.finalVenue || 0, Math.max(0, v.length - 1))] || null;
}
const recordSort = (a, b) => b.w - a.w || b.mp - a.mp || b.sr - a.sr || b.pr - a.pr;

export function isStaged(comp) {
  return !!comp.format?.stages?.length;
}

function stageVenue(league, comp, spec, teams, k = 0, stage = 0) {
  const v = spec.venue || 'host';
  const venues = eventVenues(league, comp);
  if (v === 'host' && poolVenue(league, comp, stage, k)) return poolVenue(league, comp, stage, k);
  if (v === 'host' && venues.length > 1) return venues[k % venues.length];
  if (v === 'finals' && (comp.finalsCity || comp.finalsHost)) return { code: comp.finalsHost || comp.finalsVenueCode || comp.host, city: comp.finalsCity || league.nations[comp.finalsHost]?.city };
  if (v === 'poolhost') {
    const top = teams.slice().sort(byPoints(league))[0];
    return { code: top, city: league.nations[top].city };
  }
  if (comp.host) return { code: comp.host, city: comp.city || league.nations[comp.host]?.city };
  return null;
}

/** Fixtures for one round of pools, starting on `day`. Returns the last day used. */
function poolFixtures(league, comp, spec, groupIdx, day) {
  const legs = spec.legs || 1;
  let last = day;
  const perGroup = groupIdx.map(gi => roundRobin(comp.groups[gi].teams));
  if (spec.venue === 'homeaway') {
    // World League style: each pair meets on two weekends, two matches at each home.
    // Weekend w: round r = w mod (rounds), home side flips on the second pass.
    const rounds = Math.max(...perGroup.map(r => r.length));
    const passes = Math.max(1, legs / 2);
    let w = 0;
    for (let p = 0; p < passes; p++) {
      for (let r = 0; r < rounds; r++) {
        const d0 = day + w * 7;
        perGroup.forEach((rr, k) => (rr[r] || []).forEach(([a, b]) => {
          const [away, home] = p % 2 ? [b, a] : [a, b];
          const venue = { code: home, city: league.nations[home].city };
          for (let g = 0; g < 2; g++) newMatch(comp, { away, home, stage: comp.groups[groupIdx[k]].name, group: groupIdx[k], round: w * 2 + g + 1, day: d0 + g, venue });
        }));
        last = Math.max(last, d0 + 1);
        w++;
      }
    }
    return last;
  }
  const venues = groupIdx.map((gi, k) => stageVenue(league, comp, spec, comp.groups[gi].teams, k, comp.groups[gi].stage ?? 0));
  if (spec.venue === 'poolhost') comp.groupHosts = (comp.groupHosts || []).concat(venues.map(v => v.code));
  const rounds = Math.max(...perGroup.map(r => r.length));
  const every = poolEvery(comp, spec);
  let d = day, rn = 0;
  for (let l = 0; l < legs; l++) {
    for (let r = 0; r < rounds; r++) {
      rn++;
      perGroup.forEach((rr, k) => (rr[r] || []).forEach(([a, b]) => {
        const [away, home] = l % 2 ? [b, a] : [a, b];
        newMatch(comp, { away, home, stage: comp.groups[groupIdx[k]].name, group: groupIdx[k], round: rn, day: d, venue: venues[k] });
      }));
      last = d;
      d += every;
    }
    if (legs > 1) d += 1;
  }
  return last;
}

/** VNL / Grand Prix style: one table, played in weekly pools hosted by one of the pool's teams. */
/** The VNL's pool hosts for its weekly round (kept on the competition; redone if the field changes size). */
export function planWeekHosts(league, comp, teams = comp.entrants) {
  const spec = (comp.format.stages || []).find(s => s.type === 'weeks');
  if (comp.type !== 'nationsleague' || !spec || !teams?.length) return null;
  const P = spec.pool || 4, W = spec.weeks || 3;
  let cnt = Math.max(1, Math.ceil(teams.length / P));
  if (cnt > 1 && teams.length - (cnt - 1) * P < 3) cnt--;
  if (!comp.weekHosts || comp.weekHosts.length !== W || comp.weekHosts[0]?.length !== cnt) comp.weekHosts = vnlPoolHosts(league.gender, comp.year, teams, cnt, W);
  // Only teams in the field host pools (older saves had neutral hosts): fixed until play starts.
  if (!comp.matches?.some(m => m.result)) comp.weekHosts = comp.weekHosts.map(wk => wk.map(h => (h && teams.includes(h.code) ? h : null)));
  return comp.weekHosts;
}

/**
 * The rounds one weekly pool plays: `k` rounds in which nobody plays twice, chosen so as
 * few pairs as possible have met before (all of the round robin when k covers it).
 */
function poolRounds(pl, k, met, key) {
  const rr = roundRobin(pl);
  const repOf = r => r.filter(([a, b]) => met.has(key(a, b))).length;
  if (k >= rr.length || pl.length > 8) {
    const pick = rr.map(r => ({ r, rep: repOf(r) })).sort((a, b) => a.rep - b.rep).slice(0, k);
    return { rounds: pick.map(x => x.r), rep: pick.reduce((a, x) => a + x.rep, 0) };
  }
  // Every round the pool could play (everyone paired; one team sits out when the pool is odd).
  const all = [];
  const rec = (rest, cur, bye) => {
    if (!rest.length) { all.push({ pairs: cur.slice(), bye }); return; }
    if (rest.length === 1) { if (bye == null) all.push({ pairs: cur.slice(), bye: rest[0] }); return; }
    const [a, ...others] = rest;
    if (rest.length % 2 && bye == null) rec(others, cur, a);
    for (let i = 0; i < others.length; i++) { cur.push([a, others[i]]); rec(others.filter((_, j) => j !== i), cur, bye); cur.pop(); }
  };
  rec(pl, [], null);
  for (const m of all) { m.rep = repOf(m.pairs); m.keys = m.pairs.map(([a, b]) => key(a, b)); }
  all.sort((a, b) => a.rep - b.rep);
  let best = null, steps = 0;
  const pickRounds = (from, chosen, used, byes, rep) => {
    if (best && rep >= best.rep) return;
    if (chosen.length === k) { best = { rounds: chosen.map(m => m.pairs), rep }; return; }
    for (let i = from; i < all.length && steps < 20000; i++) {
      steps++;
      const m = all[i];
      if (m.keys.some(x => used.has(x)) || (m.bye && byes.has(m.bye))) continue;
      m.keys.forEach(x => used.add(x)); if (m.bye) byes.add(m.bye);
      pickRounds(i + 1, [...chosen, m], used, byes, rep + m.rep);
      m.keys.forEach(x => used.delete(x)); if (m.bye) byes.delete(m.bye);
      if (best && !best.rep) return;
    }
  };
  pickRounds(0, [], new Set(), new Set(), 0);
  if (!best) return { rounds: rr.slice(0, k), rep: rr.slice(0, k).reduce((a, r) => a + repOf(r), 0) };
  return best;
}

/**
 * Split the week's teams into pools so that every pool can play its rounds without a
 * repeat: in a pool of n where each team plays k, a team may have met at most n-1-k of
 * its pool-mates before. Depth-first, with a step limit; null if no split is found.
 */
function splitPools(order, sizes, forced, k, met, key) {
  const pools = sizes.map((_, i) => (forced[i] ? [forced[i]] : []));
  const metIn = (pl, c) => pl.filter(x => met.has(key(x, c))).length;
  let steps = 0;
  const place = idx => {
    if (idx === order.length) return true;
    if (++steps > 5000) return false;
    const c = order[idx];
    for (let p = 0; p < pools.length; p++) {
      const pl = pools[p], slack = sizes[p] - 1 - k;
      if (pl.length >= sizes[p] || metIn(pl, c) > slack) continue;
      if (pl.some(x => met.has(key(x, c)) && metIn(pl, x) + 1 > slack)) continue;
      pl.push(c);
      if (place(idx + 1)) return true;
      pl.pop();
    }
    return false;
  };
  return place(0) ? pools : null;
}

function weekFixtures(league, comp, spec, gi, day) {
  const teams = comp.groups[gi].teams.slice();
  const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const hosted = {};
  let last = day;
  const P = spec.pool || 4;
  const perWeek = spec.perWeek || P - 1;
  const W = spec.weeks || 3;
  let cnt = Math.max(1, Math.ceil(teams.length / P));
  if (cnt > 1 && teams.length - (cnt - 1) * P < 3) cnt--;
  const sizes = Array.from({ length: cnt }, (_, i) => (i < cnt - 1 ? P : teams.length - P * (cnt - 1)));
  // VNL pool hosts (real where known); a host whose team plays is in its own pool.
  const wh = comp.type === 'nationsleague' && spec.venue !== 'host' ? planWeekHosts(league, comp, teams) : null;
  const forcedOf = w => (wh?.[w] || []).map((h, i, arr) => (h && teams.includes(h.code) && arr.findIndex(x => x && x.code === h.code) === i ? h.code : null));
  // Plan all the weeks first: pools and rounds with no repeat meetings (as in the real VNL,
  // where nobody meets the same team twice), starting over if a later week can't manage it.
  let plan = null;
  for (let attempt = 0; attempt < 40 && !(plan && plan.rep === 0); attempt++) {
    const met = new Set();
    const weeks = [];
    let total = 0;
    for (let w = 0; w < W; w++) {
      const forced = forcedOf(w);
      let best = null;
      for (let t = 0; t < 60; t++) {
        const order = shuffle(league, teams).filter(c => !forced.includes(c));
        let pools = splitPools(order, sizes, forced, perWeek, met, key);
        if (!pools) {
          pools = sizes.map((_, i) => (forced[i] ? [forced[i]] : []));
          let k = 0;
          pools.forEach((pl, i) => { while (pl.length < sizes[i] && k < order.length) pl.push(order[k++]); });
        }
        const plans = pools.map(pl => poolRounds(pl, perWeek, met, key));
        const rep = plans.reduce((a, x) => a + x.rep, 0);
        if (!best || rep < best.rep) best = { pools, plans, rep };
        if (!rep) break;
      }
      best.plans.forEach(pl => pl.rounds.forEach(r => r.forEach(([a, b]) => met.add(key(a, b)))));
      weeks.push(best);
      total += best.rep;
    }
    if (!plan || total < plan.rep) plan = { weeks, rep: total };
  }
  plan.weeks.forEach((best, w) => {
    best.pools.forEach((pl, pi) => {
      const rr = best.plans[pi].rounds;
      const set = wh?.[w]?.[pi];
      const host = set ? set.code : pl.slice().sort((a, b) => (hosted[a] || 0) - (hosted[b] || 0) || league.nations[b].points - league.nations[a].points)[0];
      hosted[host] = (hosted[host] || 0) + 1;
      const venue = spec.venue === 'host' && comp.host ? { code: comp.host, city: comp.city } : set ? { code: set.code, city: set.city } : { code: host, city: league.nations[host].city };
      rr.forEach((pairs, r) => pairs.forEach(([a, b]) => {
        const d = day + w * (spec.every || 7) + weekDayOffset(r, rr.length);
        newMatch(comp, { away: a, home: b, stage: `Week ${w + 1} · Pool ${String.fromCharCode(65 + pi)}`, group: gi, round: w * 10 + r + 1, day: d, venue });
        last = Math.max(last, d);
      }));
    });
  });
  return last;
}

/** Ordered rows (with group and position) of the pools of one stage. */
function stageRows(league, comp, s) {
  const out = [];
  comp.groups.forEach((g, gi) => {
    if (stageOf(comp, gi) !== s) return;
    groupStandings(league, comp, gi).forEach(r => out.push({ ...r, group: gi }));
  });
  return out;
}

/** The teams a stage starts with, in seeding order. */
function stageEntrants(league, comp, spec, idx) {
  const picked = [];
  const add = r => { if (r && !picked.some(p => p.code === r.code)) picked.push(r); };
  for (const f of spec.from || [{ top: 99 }]) {
    const s = f.stage ?? idx - 1;
    const rows = stageRows(league, comp, s);
    if (f.top) rows.filter(r => r.pos <= f.top).sort((a, b) => a.pos - b.pos || recordSort(a, b)).forEach(add);
    if (f.pos) rows.filter(r => r.pos === f.pos).sort(recordSort).forEach(add);
    if (f.best) rows.filter(r => r.pos === f.best.pos && !picked.some(p => p.code === r.code)).sort(recordSort).slice(0, f.best.n).forEach(add);
    if (f.host) {
      const h = comp.finalsHost || comp.host;
      add(rows.find(r => r.code === h));
    }
    if (f.fill) rows.filter(r => !picked.some(p => p.code === r.code)).sort((a, b) => a.pos - b.pos || recordSort(a, b)).forEach(r => { if (picked.length < f.fill) add(r); });
    if (f.winners) {
      // Winners of a stage of two-team playoffs.
      comp.groups.forEach((g, gi) => {
        if (stageOf(comp, gi) !== s) return;
        add(stageRows(league, comp, s).find(r => r.group === gi && r.pos === 1));
      });
    }
  }
  // The finals host is guaranteed a place but not a seed: it keeps the seed its preliminary
  // finish earned, or the last seed if it finished outside the qualifying places.
  if ((spec.from || []).some(f => f.host)) {
    const h = comp.finalsHost || comp.host;
    const i = picked.findIndex(p => p.code === h);
    if (i >= 0) {
      const [hr] = picked.splice(i, 1);
      const cmp = (a, b) => a.pos - b.pos || recordSort(a, b);
      picked.sort(cmp);
      const at = picked.findIndex(p => cmp(hr, p) < 0);
      picked.splice(at < 0 ? picked.length : at, 0, hr);
    }
  }
  return picked;
}

/** Lay out teams into the pools of a stage. Returns arrays of codes (and carry info). */
function layoutPools(league, comp, spec, ent) {
  const P = spec.pools || 1;
  const pools = Array.from({ length: P }, () => []);
  const lay = spec.layout || 'snake';
  if (lay === 'merge') {
    // Pools of the previous round merge in pairs (A+B, C+D…), keeping their results against each other.
    const prev = [...new Set(ent.map(r => r.group))].sort((a, b) => a - b);
    const per = Math.ceil(prev.length / P);
    ent.forEach(r => pools[Math.min(P - 1, Math.floor(prev.indexOf(r.group) / per))].push(r));
  } else if (lay === 'pairs23') {
    // Crossover playoffs: 2nd of a pool against 3rd of its neighbour.
    const prev = [...new Set(ent.map(r => r.group))].sort((a, b) => a - b);
    const of = (gi, pos) => ent.find(r => r.group === gi && r.pos === pos);
    prev.forEach((gi, i) => {
      const other = prev[i % 2 ? i - 1 : Math.min(i + 1, prev.length - 1)];
      pools[i] = [of(gi, 2), of(other, 3)].filter(Boolean);
    });
  } else if (lay === 'cross') {
    // One of each finishing place per pool, keeping teams from the same earlier pool apart.
    const sorted = ent.slice().sort((a, b) => a.pos - b.pos || recordSort(a, b));
    const cap = Math.ceil(sorted.length / P);
    for (const r of sorted) {
      const options = pools.map((pl, i) => ({ i, n: pl.length, clash: pl.some(x => x.group === r.group) })).filter(o => o.n < cap);
      options.sort((a, b) => (a.clash ? 1 : 0) - (b.clash ? 1 : 0) || a.n - b.n || a.i - b.i);
      pools[options[0].i].push(r);
    }
  } else {
    // Serpentine by seeding.
    ent.forEach((r, i) => {
      const row = Math.floor(i / P);
      pools[row % 2 ? P - 1 - (i % P) : i % P].push(r);
    });
  }
  return pools.filter(p => p.length);
}

function stageName(spec, idx, k, n) {
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (spec.layout === 'pairs23') return `${spec.name || 'Playoff'} ${k + 1}`;
  const base = spec.name || (idx === 0 ? 'Pool' : idx === 1 ? 'Second round' : 'Third round');
  return n === 1 ? base : `${base} · Pool ${L[(spec.letterFrom || 0) + k]}`;
}

/** Build a pools/weeks stage (idx > 0) from earlier results; or fixtures for stage 0 after the draw. */
function buildStage(league, comp, idx, day) {
  const spec = comp.format.stages[idx];
  comp.curStage = idx;
  if (idx === 0) {
    if (spec.type === 'weeks') {
      comp.groups = [{ name: spec.name || 'Preliminary round', teams: comp.entrants.slice(), stage: 0 }];
      return weekFixtures(league, comp, spec, 0, day);
    }
    if (comp.format.groups === 1 || !comp.groups.length) comp.groups = [{ name: spec.name || (comp.type === 'vwc' || comp.type === 'gcc' ? 'Round robin' : 'Pool A'), teams: comp.entrants.slice() }];
    comp.groups.forEach((g, gi) => { g.stage = 0; if (comp.groups.length > 1 && spec.name) g.name = `${spec.name} · ${g.name.replace('Group', 'Pool')}`; else g.name = g.name.replace('Group', 'Pool'); });
    comp.groupHosts = null;
    return poolFixtures(league, comp, spec, comp.groups.map((_, gi) => gi), day);
  }
  const ent = stageEntrants(league, comp, spec, idx);
  if (spec.type === 'ko') {
    comp.format.thirdPlace = spec.third !== false;
    comp.format.classification = !!spec.classification;
    comp.koStart = day;
    if (spec.venue === 'finals' && comp.finalsHost) comp.finalsVenue = true;
    buildBracket(league, comp, ent.map(r => ({ code: r.code, group: r.group, pos: r.pos })));
    // Every place played for: the teams that didn't reach the knockout play their own bracket.
    if (spec.classification) {
      const rest = stageRows(league, comp, idx - 1).filter(r => !ent.some(e => e.code === r.code)).sort((a, b) => a.pos - b.pos || recordSort(a, b));
      startConsolationRows(league, comp, rest, ent.length + 1);
    }
    return day;
  }
  if (spec.type === 'weeks') {
    const gi = comp.groups.push({ name: spec.name || 'Round', teams: ent.map(r => r.code), stage: idx }) - 1;
    return weekFixtures(league, comp, spec, gi, day);
  }
  const pools = layoutPools(league, comp, spec, ent);
  const first = comp.groups.length;
  pools.forEach((pl, k) => {
    const carryFrom = spec.carry ? [...new Set(pl.map(r => r.group))] : null;
    comp.groups.push({ name: stageName(spec, idx, k, pools.length), teams: pl.map(r => r.code), stage: idx, ...(carryFrom ? { carryFrom } : {}) });
  });
  return poolFixtures(league, comp, spec, pools.map((_, k) => first + k), day);
}

/** Called after each result while the event is in its pool stages. */
function stageProgress(league, comp) {
  const s = comp.curStage ?? 0;
  const open = comp.matches.some(m => !m.ko && !m.result && stageOf(comp, m.group) === s);
  if (open) return;
  const stages = comp.format.stages;
  if (s + 1 >= stages.length) return finishCompetition(league, comp);
  const lastDay = comp.matches.reduce((mx, m) => Math.max(mx, m.day), comp.start);
  const spec = stages[s + 1];
  const day = spec.offset != null ? Math.max(lastDay + 1, comp.start + spec.offset) : lastDay + (spec.gap ?? 1) + 1;
  buildStage(league, comp, s + 1, day);
  if (spec.type !== 'ko' && !comp.matches.some(m => !m.result)) stageProgress(league, comp);
}

/** Rough last day of an event not yet finished (for calendars before it is drawn). */
export function plannedEnd(comp) {
  if (comp.format.stages) return comp.start + stagedSpan(comp);
  if (comp.type === 'nationsleague') return comp.start + 30;
  const n = comp.fieldSize || comp.entrants?.length || 8;
  const g = comp.format.groups || 0;
  const ko = Math.log2(comp.format.koSize || 2);
  const pools = g ? (Math.max(2, Math.ceil(n / g)) - 1) * poolEvery(comp) + 2 : 0;
  return comp.start + pools + Math.max(0, ko - 1) * (1 + koRest(comp));
}

/** Total days a staged event lasts (rough, for calendars before it is drawn). */
export function stagedSpan(comp) {
  const st = comp.format.stages || [];
  const n = comp.fieldSize || comp.entrants?.length || 8;
  let d = 0;
  for (const s of st) {
    if (s.type === 'weeks') d += (s.weeks || 3) * 7;
    else if (s.type === 'ko') { const r = Math.ceil(Math.log2(Math.max(2, s.teams || s.size || 8))); d += r + (r - 1) * koRest(comp) + 1; }
    else if (s.venue === 'homeaway') d += 7 * ((s.legs || 4) / 2) * 3;
    else { const per = Math.max(2, Math.ceil(n / (s.pools || 1))); d += (s.legs || 1) * (per - 1) * poolEvery(comp, s) + 1; }
  }
  return d;
}
