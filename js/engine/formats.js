// Format builder: a plain description of how an event runs, turned into stages for
// tournament.js. Any numbers work: groups of uneven size, any number of teams through,
// knockouts of any size (the top seeds get byes when the field isn't a power of two).
//
// spec = {
//   kind: 'groups' | 'knockout' | 'league',
//   groups, legs (1 | 2),            group stage
//   through,                         teams that go on from the group stage
//   round2: { groups, carry } | null second group round (results between pool-mates carry over)
//   through2,                        teams that go on from the second round
//   ko: { teams, third, classification } | null   knockout (null: the table decides)
//   weeks, pool, perWeek,            league (VNL style): one table, weekly pools
//   finalsTeams, finalsKind: 'ko' | 'pools' | 'table'   finals after a league
// }

const pools = (n, o = {}) => ({ type: 'pools', pools: n, legs: 1, venue: 'host', ...o });

/** "Top 2 of each of 4 groups plus the best 2 third-placed teams" for `teams` out of `groups` groups. */
export function advanceFrom(teams, groups) {
  const per = Math.floor(teams / groups);
  const extra = teams - per * groups;
  const out = [];
  if (per > 0) out.push({ top: per });
  if (extra > 0) out.push({ best: { pos: per + 1, n: extra } });
  return out;
}

export function advanceText(teams, groups) {
  const per = Math.floor(teams / groups);
  const extra = teams - per * groups;
  const place = p => ['', 'winners', 'runners-up', 'third-placed teams', 'fourth-placed teams'][p] || `${p}th-placed teams`;
  const parts = [];
  if (per === 1) parts.push(groups === 1 ? 'the winner' : 'the group winners');
  else if (per > 1) parts.push(groups === 1 ? `the top ${per}` : `the top ${per} of each group`);
  if (extra > 0) parts.push(`the ${extra === 1 ? 'best' : `${extra} best`} ${extra === 1 ? place(per + 1).replace(/s$/, '').replace('runners-up', 'runner-up') : place(per + 1)}`);
  return parts.join(' and ') || 'nobody';
}

/** Group sizes for n teams in g groups: as even as possible, bigger groups first. */
export function groupSizes(n, g) {
  if (!g) return [];
  const base = Math.floor(n / g);
  return Array.from({ length: g }, (_, i) => base + (i < n % g ? 1 : 0));
}

/** Check a spec against a field of n teams; returns a list of problems (empty if fine). */
export function checkSpec(spec, n) {
  const err = [];
  if (spec.kind === 'knockout') {
    if (n < 2) err.push('A knockout needs at least 2 teams.');
    return err;
  }
  if (spec.kind === 'league') {
    if (spec.pool < 2) err.push('Weekly pools need at least 2 teams.');
    if (spec.perWeek > spec.pool - 1) err.push(`In a pool of ${spec.pool} a team can play at most ${spec.pool - 1} matches a week.`);
    if (spec.finalsTeams > n) err.push('More finalists than teams.');
    return err;
  }
  const g = spec.groups;
  if (g < 1) err.push('Choose at least one group.');
  if (g && n / g < 2) err.push(`${n} teams can't fill ${g} groups (at least 2 per group).`);
  const next = spec.round2 || spec.ko;
  if (next) {
    if (spec.through > n) err.push(`Only ${n} teams can go through.`);
    if (spec.through < 2) err.push('At least 2 teams must go through.');
    if (spec.through === n && !spec.round2) err.push('Every team goes through: pick fewer, or play the knockout only.');
  }
  if (spec.round2) {
    if (spec.round2.groups < 1 || spec.through / spec.round2.groups < 2) err.push(`${spec.through} teams can't fill ${spec.round2.groups} second-round groups.`);
    if (spec.ko && (spec.through2 < 2 || spec.through2 > spec.through)) err.push('Teams through from the second round must be between 2 and those in it.');
  }
  return err;
}

/** Turn a spec into tournament stages (or a plain knockout format). */
export function specToFormat(spec, n) {
  if (spec.kind === 'knockout') {
    return { groups: 0, koSize: n, thirdPlace: spec.ko?.third !== false, classification: !!spec.ko?.classification, spec };
  }
  const stages = [];
  if (spec.kind === 'league') {
    stages.push({ type: 'weeks', weeks: spec.weeks, pool: spec.pool, perWeek: spec.perWeek, every: spec.every || 14, name: 'Preliminary Round' });
    const k = spec.finalsTeams;
    const from = [{ host: true }, { fill: k }];
    if (spec.finalsKind === 'pools' && k >= 6) {
      const g = Math.max(2, Math.round(k / 4));
      stages.push(pools(g, { name: 'Final Round', venue: 'finals', from, gap: 8 }));
      stages.push({ type: 'ko', from: [{ top: 2 }], third: true, venue: 'finals' });
    } else if (spec.finalsKind === 'table') {
      stages.push(pools(1, { name: 'Final Round', venue: 'finals', from, gap: 8 }));
    } else if (k >= 2) {
      stages.push({ type: 'ko', from, third: spec.ko?.third !== false, venue: 'finals', gap: 8 });
    }
  } else {
    stages.push(pools(spec.groups, { legs: spec.legs || 1 }));
    let groups = spec.groups;
    let through = spec.through;
    if (spec.round2) {
      stages.push(pools(spec.round2.groups, { name: 'Second round', from: advanceFrom(through, groups), layout: spec.round2.carry ? 'merge' : 'cross', carry: !!spec.round2.carry, letterFrom: groups }));
      groups = spec.round2.groups;
      through = spec.through2;
    }
    if (spec.ko) stages.push({ type: 'ko', from: advanceFrom(through, groups), third: spec.ko.third !== false, classification: !!spec.ko.classification });
  }
  const s0 = stages[0];
  const koSt = stages.find(s => s.type === 'ko');
  const koTeams = spec.kind === 'league' ? spec.finalsTeams : spec.round2 ? spec.through2 : spec.through;
  return { groups: s0.type === 'weeks' ? 1 : s0.pools, pools: s0.type === 'weeks', koSize: koSt ? koTeams : 0, thirdPlace: koSt ? koSt.third !== false : false, classification: !!koSt?.classification, stages, spec };
}

/** Best-effort reading of an existing format back into a spec (to fill the editor). */
export function formatToSpec(format, n) {
  if (format.spec) return JSON.parse(JSON.stringify(format.spec));
  const st = format.stages;
  if (!st) {
    if (!format.groups) return { kind: 'knockout', ko: { teams: n, third: format.thirdPlace !== false, classification: !!format.classification } };
    return { kind: 'groups', groups: format.groups, legs: 1, through: format.koSize || 0, round2: null, through2: 0, ko: format.koSize ? { third: format.thirdPlace !== false, classification: !!format.classification } : null };
  }
  const count = (from, groups) => (from || []).reduce((a, f) => a + (f.top ? f.top * groups : 0) + (f.best ? f.best.n : 0) + (f.pos ? groups : 0) + (f.fill || 0), 0);
  if (st[0].type === 'weeks') {
    const fin = st[1];
    const kind = !fin ? 'ko' : fin.type === 'ko' ? 'ko' : fin.pools > 1 ? 'pools' : 'table';
    const k = fin ? Math.max(...(fin.from || []).map(f => f.fill || 0), 0) || 8 : 0;
    return { kind: 'league', weeks: st[0].weeks, pool: st[0].pool, perWeek: st[0].perWeek, every: st[0].every, finalsTeams: k, finalsKind: kind, ko: { third: true } };
  }
  const spec = { kind: 'groups', groups: st[0].pools, legs: st[0].legs || 1, through: 0, round2: null, through2: 0, ko: null };
  let gPrev = st[0].pools;
  for (let i = 1; i < st.length; i++) {
    const s = st[i];
    const c = count(s.from, gPrev);
    if (s.type === 'pools' && !spec.round2 && s.layout !== 'pairs23') {
      spec.through = c;
      spec.round2 = { groups: s.pools, carry: !!s.carry };
      gPrev = s.pools;
    } else if (s.type === 'pools' && s.layout === 'pairs23') {
      spec.through = gPrev * 3; // playoffs: winners plus runners-up and thirds
      gPrev = s.pools;
    } else if (s.type === 'ko') {
      if (spec.round2) spec.through2 = c || gPrev * 2; else spec.through = c || (s.from.some(f => f.winners) ? gPrev * 2 : 2);
      spec.ko = { third: s.third !== false, classification: !!s.classification };
    } else if (s.type === 'pools') {
      if (spec.round2) spec.through2 = c;
      gPrev = s.pools;
    }
  }
  if (!spec.through) spec.through = Math.min(n, spec.groups * 2);
  return spec;
}

/** One-line summary of a spec. */
export function specSummary(spec, n) {
  if (spec.kind === 'knockout') return `${n}-team knockout${byesText(n)}`;
  if (spec.kind === 'league') return `${n} teams in one table over ${spec.weeks} weeks (pools of ${spec.pool}, ${spec.perWeek} matches a week), then ${spec.finalsTeams} in the finals`;
  const sizes = groupSizes(n, spec.groups);
  let t = `${spec.groups} group${spec.groups > 1 ? 's' : ''} (${[...new Set(sizes)].join(' or ')} teams)`;
  if (spec.round2) t += `, ${spec.through} to a second round of ${spec.round2.groups} group${spec.round2.groups > 1 ? 's' : ''}${spec.round2.carry ? ' (results carry over)' : ''}`;
  const k = spec.round2 ? spec.through2 : spec.through;
  if (spec.ko) t += `, ${k}-team knockout${byesText(k)}`;
  else t += ', final table decides';
  return t;
}
export function byesText(k) {
  if (k < 2) return '';
  const size = 2 ** Math.ceil(Math.log2(k));
  const byes = size - k;
  return byes ? ` (${byes} bye${byes > 1 ? 's' : ''} for the top seed${byes > 1 ? 's' : ''})` : '';
}
