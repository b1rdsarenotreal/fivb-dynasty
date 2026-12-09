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

## Calendar

| Event | When |
|-------|------|
| **World League** (men) → **VNL** | Every year from 1990; VNL from 2018 (16 teams, 18 from 2025) |
| **World Grand Prix** (women) → **VNL** | Every year from 1993; VNL from 2018 |
| **Challenger Cup** | Every year from 2018; the winner is promoted to the VNL, the VNL's last team relegated |
| **Continental championships** | Odd years to 2023, even years from 2026 |
| **World Championship** | 1990, 1994 … 2022 (16 then 24 teams); every odd year from 2025 (32 teams) |
| **Olympics** | 1992, 1996 … at the real host cities (12 teams) |
| **FIVB World Cup** (Japan) | 1991–2019, the autumn before each Olympics; top finishers qualify for the Games |
| **World Grand Champions Cup** (Japan) | 1993–2017 |
| **Olympic Qualification Tournament** | The year before each Olympics, for the places not otherwise given out |

Field sizes and qualifying routes follow each season's real rules up to the present (Office → Simulation → *Use the real field sizes and qualifying routes*); after that they stay as you set them.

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
