# Volleyball Dynasty (fivb-dynasty)

## Workflow (from the owner)

- **Push straight to `main`.** No feature branches or pull requests unless the owner asks for one. GitHub Pages serves `main`, so the live site updates a minute or two after each push.
- Before every commit run `python3 tools/stamp.py` (cache-busting version stamps on every CSS/JS link and import; GitHub Pages caches files for ~10 minutes), then `npm test` and `python3 tests/ui_test.py`.
- After pushing, rebuild the single-file copy (esbuild bundle of `js/main.js` with `css/style.css` inlined into `index.html`) and republish the existing claude.ai artifact if one is in use.

## Notes

- Save format version is `SAVE_VERSION` in `js/engine/league.js`. Keep old saves loading when adding fields.
- Flags: `js/flags.js` and `js/world.js` (WebP data URLs, flag-icons MIT). Dissolved teams (URS, YUG, TCH, GDR, EUN, SCG) use colour badges.
- Two saves: `men` and `women` slots in IndexedDB `vb-dynasty`; `league.gender` picks the slot.
- Dynasties start in 2000 on a four-year cycle (`js/engine/editions.js`): Olympics 2000, 2004… (host + continental champions of the year before + OQT: 21 best-ranked teams not yet qualified, no confederation places, 3 pools of 7, top two of each pool + best third qualify), 32-team World Cup 2002, 2006… (host, holder, confederation quotas from the championships the year before, rest by the previous season's year-end World Ranking, `yearEndOrder`), continental championships in odd years; VNL 18 every year. Real hosts only where they fit.
- Confederations: CEV, AVC, CAVB and the Pan American Volleyball Confederation (PAVC, id `NC`: NORCECA + CSV). Older saves merge at their next season (`mergeAmericas`); `FORMER_CONFEDS` keeps the CSV for history.
- VNL pyramid: last-placed VNL team relegated, Challenger Cup (8, knockout) winner promoted; everyone else plays its continental Nations League (`type: 'confedcup'`, League A, B, C… with promotion/relegation; top of each League A → Challenger Cup).
- VNL pool hosts: real ones in `VNL_POOLS` (`js/engine/editions.js`), the usual hosts in `VNL_REGULARS` for other years; only teams in that VNL host pools, editable in the Format tab (`editEvent` `weekHosts`/`finals`). World Ranking: FIVB 2020 formula by default (`settings.rankingModel`), classic Elo kept alongside.
- Qualifying playoffs (confederation qualifiers, format `playoffs`): one match per tie, 14 days after the last group match (`PLAYOFF_GAP_DAYS`), at the home of the higher world-ranked team of each tie.
- Rest days (`js/engine/tournament.js`): Olympics and World Cup play every other day (`poolEvery`, `koRest`); VNL weeks are 4 match days in 5 (`weekDayOffset`); VNL Finals and continental championships get a day off before the semifinals. Next season's preview applies the moves already decided (`decidedMoves`).
- History: `js/engine/nations.js` (rating curves, dissolutions, suspensions; `start: { women: 2007 }` delays one side's first season, `null` = no team; `START_ORDER` sets the real Jan 2000 ranking order for new dynasties), `js/engine/era.js` (calendar by season).
- Design: "league hub" look (css/style.css header): midnight-violet masthead with pill nav into a full-width hero (angled edge, outlined `data-mark` letters), quick tiles on the overview, Montserrat + Inter.
- Keep the page clearly unofficial (no FIVB logo or branding; keep the fan-sim note in the footer).
