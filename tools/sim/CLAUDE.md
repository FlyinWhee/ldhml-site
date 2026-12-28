# tools/sim/: the data of the draft simulation, and nothing else

**The simulation is a guest** (owner, 2026-12-28: "very well sandboxed", "there must never be any overlap", "the feature might go away, it might be moved to its own location"). It reads the draft; nothing of the site, the admin or the draft night reads the simulation.

- `<seasonId>.json`: the season lines of three past seasons of Rétro and Draft (public NBHPA stats, read once). `{ meta, leagues: { slug: { players: [[nid, gp, g, a, p, pim]], goalies: [[nid, gp, w, l, t, ga, so]] } } }`.
- `past.mjs`: reads one more, on a residential connection: `node tools/sim/past.mjs 3834 "Hiver 2026" retro draft`. Ask the owner first. It writes this folder only, **never** `registry/` nor `data/`.
- `build.mjs`: makes `dist-tools/data/draft-sim.json` from them (called by the main build).
- `registry-ids.json`: the 100 ids that the first version added to `registry/people.json` by mistake (L0288 to L0387). The build leaves them out of `data/people.json` until they play in a season of the site, so the import never matches a player to them.
- The other parts: `tools/public/mock/` (the page, `draft.ldhml.com/mock/`: `engine.js`, `app.js`, `app.css`), `tools/src/sim.js` (one read-only address, `/api/public/sim`), `tools/test/test-sim.mjs` (also checks these rules).
- **No page code shared with the draft page.** `app.js` and `app.css` began as copies of `public/draft/` (2026-12-28). It uses the common helpers only: `shared/draft-core.js`, `shared/guard.js`, `assets/`, `data/player-stats.json`, and `/api/public/draft/code` for the 4-digit code.
- **To remove it:** delete `tools/public/mock/`, `tools/sim/`, `tools/src/sim.js` and `tools/test/test-sim.mjs`; the line of `/api/public/sim` in `src/worker.js`; the lines of `simData` and `simOnlyIds` in `build.mjs`; the link `.dc-simu` in `public/draft/`; one block of `test-draft.mjs`; the test in `package.json`.
- Never: a write to the server, a table, a field in the answer of the draft, a line in `data/people.json` or `data/player-stats.json`, a rank or an older season outside the simulation.
