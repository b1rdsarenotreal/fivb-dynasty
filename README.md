# 🏐 Volleyball Dynasty

An unofficial, fan-made dynasty simulator of FIVB international volleyball, starting in **1990**. Play the men's and women's national-team worlds side by side: simulate matches or enter set scores by hand, and follow the world ranking season after season, through real history and beyond it.

Not affiliated with or endorsed by the FIVB or any confederation. Real event names and history are used for reference; the results are yours.

Built on the [WFF Dynasty](https://github.com/b1rdsarenotreal/wff-dynasty) engine.

## Play

- **Online:** enable GitHub Pages (Settings → Pages → Deploy from branch → `main` / root), then open `https://<you>.github.io/fivb-dynasty/`.
- **Locally:** run `python3 -m http.server` in this folder and open http://localhost:8000. (Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.)

Both dynasties autosave in the browser (IndexedDB, one save each for men and women). Use **Federation Office → Archive** to back them up.

## The world

Five confederations: **CEV** (Europe), **AVC** (Asia & Oceania), **NORCECA**, **CSV** (South America) and **CAVB** (Africa), about 90 national teams.

Each team has a **real-history strength curve** for its men's and its women's side (`js/engine/nations.js`). Between seasons, ratings move toward where the real team was the next year, blended with how it actually did in your dynasty: the **Follow real history** slider (Office → Simulation, default 70%) sets the mix. After 2026 the curves end and the simulation takes over.

History happens on schedule:

| Season | Change |
|--------|--------|
| 1991 | East Germany merges into Germany |
| 1992 | The Soviet Union becomes the Unified Team; Croatia, Slovenia, Bosnia and North Macedonia join; South Africa returns; Yugoslavia is suspended (to 1994) |
| 1993 | Russia succeeds the Unified Team; Ukraine, Belarus, Kazakhstan, the Baltic states and Azerbaijan join; Czechoslovakia splits into Czechia and Slovakia |
| 2003 | Yugoslavia becomes Serbia and Montenegro |
| 2007 | Serbia and Montenegro become separate teams |
| 2022 | Russia and Belarus suspended (lift it on a team's Edit tab) |

A successor takes over its predecessor's ranking points.

## Calendar: every real edition, 1990–2025

From 1990 to 2025 every tournament copies its real edition: **the same host, the same number of teams and the same format, round by round** (`js/engine/editions.js`). Which teams fill the places depends on how qualifying goes in your dynasty, under the real rules of the time. From 2026 you run it: the last real formats carry on and hosts are chosen in the game.

| Event | Real editions copied |
|-------|----------------------|
| **World League** (men, 1990–2017) | Intercontinental Round in pools, each pair meeting four times home and away on weekends (1990–2013), then Final Round at the real host: final four, final six (two pools of three + semis), final eight or round robin, as each year had it. 2014–2017 with Groups 1, 2 and 3 and promotion/relegation between them |
| **World Grand Prix** (women, 1993–2017) | Weekly pools of four hosted by one of the teams, one table, then the real Final Round (round robin of four or six, pools + semis, final eight). Groups 1–3 in 2014–2017 |
| **VNL** (2018–2025) | 2018–19: five weeks of pools of four + Final Six; 2020 cancelled; 2021: Rimini bubble + Final Four; 2022–25: three weeks in pools of eight (12 matches each) + Final Eight. Challenger Cup winner promoted, lowest challenger relegated (none in 2024); from 2025 18 teams, last place down and the best-ranked outsider up |
| **Challenger Cup** | 2018–19 (6 teams), 2022–24 (8, knockout), real hosts; not held 2020–21 or from 2025 |
| **World Championship** | 1990–94: four pools of four + crossover playoffs + quarterfinals; 1998–2022: each edition's own multi-round format (carry-over pools in 2006, 2010, 2014, 2018, 2022…); 2025 on: 32 teams, eight pools + round of 16 |
| **Olympics** | 1992–2021: two pools of six + quarterfinals (Tokyo 2020 held in 2021); 2024 on: three pools of four + quarterfinals |
| **FIVB World Cup** (Japan, 1991–2019) | 12-team round robin; top 2–3 qualify for the next Olympics (to 2015) |
| **Grand Champions Cup** (Japan, 1993–2017) | 6-team round robin: host and continental champions |
| **Continental championships** | Every European, Asian, African, South American and NORCECA edition with its real host and team count (odd years to 2023, even from 2026). EuroVolley's format changes by era: 12 teams in two pools (to 2005), 16 with a carry-over second round (2007–09) or playoffs (2011–17), 24 with a round of 16 (2019 on) |

## Qualifying, by the real routes

- **World Championship (1994–2022):** host, reigning champion and continental qualifying tournaments the year before (pool winners qualify, with each confederation's real number of places). 2025 on: host, champion, the continental champions and the world ranking.
- **Olympics:** host; the World Cup's top finishers (1992–2016); one place per confederation from the continental Olympic qualifiers each January (1996–2016, 2020) or the continental championships (1992); the world Olympic qualification tournament for the rest; 2024: three qualification tournaments of eight (top two each) plus five places by world ranking. After 2025: the previous year's World Championship and the ranking.
- **European Championship:** qualifiers the year before for the places beyond the automatic ones.

## Matches

- Simulated rally by rally, best of five, with the **scoring of the era**: side-out scoring to 1998 (sets to 15, capped at 17; fifth set rally point to 15), rally-point scoring from 1999 (sets to 25, fifth set to 15, win by two).
- Enter a result set by set, or just the sets won (3–1).
- Pool tables: wins, then match points (3 for a 3–0 or 3–1 win, 2 for a 3–2 win, 1 for a 2–3 loss), set ratio, point ratio.

## World ranking

An Elo-style "SUM" formula like FIFA's and FIVB's: `P_after = P_before + I × (W − We)`. W reflects the set score (3–0 = 1.0, 3–1 = 0.85, 3–2 = 0.7; the loser takes the rest). Importance runs from friendlies to Olympic knockouts, and placement bonuses fade over four years. Editable in the Office.

## Development

The engine (`js/engine/`) is pure JS with no DOM, so it runs in Node:

```
npm test                  # plays men's and women's dynasties 1990–2032 and checks calendar, fields and scoring
python3 tests/ui_test.py  # Playwright: walks every page for both genders, enters set scores, sims several seasons
```

Key files: `js/engine/nations.js` (teams and history curves), `js/engine/era.js` (calendar and rules by season), `js/engine/sim.js` (match simulation), `js/engine/league.js` (seasons, qualifying, history changes).

Flags come from the MIT-licensed [flag-icons](https://github.com/lipis/flag-icons) set; dissolved teams use simple colour badges.
