# 🏐 Volleyball Dynasty

An unofficial, fan-made dynasty simulator of FIVB international volleyball, starting in **2000** and played on **today's FIVB structure** from the first season. Play the men's and women's national-team worlds side by side: simulate matches or enter set scores by hand, and follow the world ranking season after season.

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
| 2003 | Yugoslavia becomes Serbia and Montenegro |
| 2007 | Serbia and Montenegro become separate teams |
| 2022 | Russia and Belarus suspended (lift it on a team's Edit tab) |

A successor takes over its predecessor's ranking points.

## Calendar: today's FIVB structure, from 2000

| Event | When | Format |
|-------|------|--------|
| **Volleyball Nations League** | Every year | 18 teams; three weeks of pools of six (12 matches each), one table; Final Eight knockout at the finals host. The last-placed team goes down and the best-ranked team outside comes up |
| **World Championship** | Every odd year from 2001 | 32 teams in eight pools of four, then a round of 16. Host, reigning champion, the five continental champions and the rest by world ranking |
| **Olympics** | 2000, 2004, … | 12 teams in three pools of four, then quarterfinals. Host, six places from three Olympic qualification tournaments of eight the year before (top two each), five by world ranking (the Paris 2024 system) |
| **Continental championships** | Every even year from 2000 | Today's field sizes (EuroVolley 24 teams with a round of 16; European qualifiers the year before) |

Real hosts are used where they fit: the real Olympic hosts (Sydney 2000 … Los Angeles 2028, Brisbane 2032), each year's real World League / Grand Prix / VNL finals city for the VNL Finals, the 2025 World Championship hosts and the 2026 continental hosts. Everything else is chosen in the game.

Not part of this structure: the World League, Grand Prix, World Cup, Grand Champions Cup and Challenger Cup.

## Matches

- Simulated rally by rally, best of five, rally-point scoring: sets to 25, the fifth to 15, win by two.
- Enter a result set by set, or just the sets won (3–1).
- Pool tables: wins, then match points (3 for a 3–0 or 3–1 win, 2 for a 3–2 win, 1 for a 2–3 loss), set ratio, point ratio.

## World ranking

An Elo-style "SUM" formula like FIFA's and FIVB's: `P_after = P_before + I × (W − We)`. W reflects the set score (3–0 = 1.0, 3–1 = 0.85, 3–2 = 0.7; the loser takes the rest). Importance runs from friendlies to Olympic knockouts, and placement bonuses fade over four years. Editable in the Office.

## Development

The engine (`js/engine/`) is pure JS with no DOM, so it runs in Node:

```
npm test                  # plays men's and women's dynasties 2000–2032 and checks the calendar, fields, hosts and formats
python3 tests/ui_test.py  # Playwright: walks every page for both genders, enters set scores, sims several seasons
```

Key files: `js/engine/nations.js` (teams and history curves), `js/engine/era.js` (calendar and rules by season), `js/engine/sim.js` (match simulation), `js/engine/league.js` (seasons, qualifying, history changes).

Flags come from the MIT-licensed [flag-icons](https://github.com/lipis/flag-icons) set; dissolved teams use simple colour badges.
