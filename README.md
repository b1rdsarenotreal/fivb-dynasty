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

## Calendar: a four-year cycle, from 2000

| Event | When | Format |
|-------|------|--------|
| **Volleyball Nations League** | Every year | 18 teams; three weeks of pools of six (12 matches each), one table; Final Eight knockout at the finals host. The last-placed team goes down; the Challenger Cup winner comes up |
| **Challenger Cup** | Every year, after the VNL preliminary round | 8 teams, knockout: host, the VNL's last-placed team, the top of each continental League A |
| **Continental Nations Leagues** | Every spring | Every nation outside the VNL, in Leagues A, B, C… per confederation with promotion and relegation |
| **Olympics** | 2000, 2004, … | 12 teams in three pools of four, then quarterfinals. Host, the four continental champions of the year before, and seven from the Olympic Qualification Tournament (December of the year before: seven pools of four, winners qualify) |
| **World Championship** | 2002, 2006, … | 32 teams in eight pools of four, then a round of 16. Host, reigning champion, each confederation's quota from its championship the year before (CEV 10, AVC 5, PAVC 6, CAVB 3) and the rest by world ranking |
| **Continental championships** | Odd years from 2001 | EuroVolley 24 (qualifiers the year before), Asia 12, Pan America 12, Africa 13 |

Real hosts are used where they fit: the Olympic hosts (Sydney 2000 … Brisbane 2032), the World Championship hosts of 2002-2022, the continental championship hosts of 2001-2025 and the VNL finals cities. Everything else is chosen in the game.

## Changing an event (Format tab)

Before an event's first result you can change, on its **Format** tab:

- **Hosts & venues:** any number of host nations, each with its own city. Pools are shared out over the host cities, each co-host is drawn into its own group, and you choose where the knockout and medal matches are played. Co-hosts of a World Championship or Olympics qualify automatically.
- **Teams:** the size of a World Championship, Olympics or continental championship (the field is rebuilt from qualifying and the ranking).
- **Format:** any number of groups (sizes as even as possible: 30 teams in 4 groups gives 8, 8, 7, 7), single or double round robin, how many teams go through (top of each group plus the best of the next place), an optional second group round with results carried over, and a knockout of any size: when it isn't 2, 4, 8, 16 or 32, the top seeds get byes. Or a straight knockout, or a league table in weekly pools with finals (VNL style).
- **Use for future events:** saves the format (and size) as the default for every later edition of that event; the Office lets you go back to the FIVB format.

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
