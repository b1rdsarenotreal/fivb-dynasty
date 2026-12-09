# Volleyball Dynasty (fivb-dynasty)

## Workflow (from the owner)

- **Push straight to `main`.** No feature branches or pull requests unless the owner asks for one. GitHub Pages serves `main`, so the live site updates a minute or two after each push.
- Before every commit run `python3 tools/stamp.py` (cache-busting version stamps on every CSS/JS link and import; GitHub Pages caches files for ~10 minutes), then `npm test` and `python3 tests/ui_test.py`.
- After pushing, rebuild the single-file copy (esbuild bundle of `js/main.js` with `css/style.css` inlined into `index.html`) and republish the existing claude.ai artifact if one is in use.

## Notes

- Save format version is `SAVE_VERSION` in `js/engine/league.js`. Keep old saves loading when adding fields.
- Flags: `js/flags.js` and `js/world.js` (WebP data URLs, flag-icons MIT). Dissolved teams (URS, YUG, TCH, GDR, EUN, SCG) use colour badges.
- Two saves: `men` and `women` slots in IndexedDB `vb-dynasty`; `league.gender` picks the slot.
- History: `js/engine/nations.js` (curves, dissolutions, suspensions), `js/engine/era.js` (calendar and rules by season).
- Keep the page clearly unofficial (no FIVB logo or branding; keep the fan-sim note in the footer).
