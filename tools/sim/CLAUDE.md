# tools/sim/: the rules of the draft simulation

**The simulation is a guest** (owner, 2026-12-28: "very well sandboxed", "there must never be any overlap", "the feature might go away, it might be moved to its own location"). It reads the draft and the careers; nothing of the site, the admin or the draft night reads the simulation.

- **Its past seasons are the careers** (owner, 2026-12-28: "we're capturing old season data outside of the simulation"): `tools/src/careers.js`, `docs/tools.md` "The careers". They belong to the players, not to the simulation. The files of past seasons that were here (`3689.json`…, `past.mjs`) are gone.
- The parts: `tools/public/mock/` (the page, `draft.ldhml.com/mock/`: `engine.js`, `app.js`, `app.css`), `tools/src/sim.js` (one read-only address, `/api/public/sim`), `tools/test/test-sim.mjs` (also checks these rules).
- `registry-ids.json`: the 100 ids that the first version added to `registry/people.json` by mistake (L0288 to L0387). The build (`build.mjs` here) leaves them out of `data/people.json` until they play in a season of the site.
- **No page code shared with the draft page.** `app.js` and `app.css` began as copies of `public/draft/` (2026-12-28). It uses the common helpers only: `shared/draft-core.js`, `shared/guard.js`, `assets/`, `data/player-stats.json`, and `/api/public/draft/code` for the 4-digit code.
- **To remove it:** delete `tools/public/mock/`, `tools/src/sim.js` and `tools/test/test-sim.mjs`; the line of `/api/public/sim` in `src/worker.js`; the link `.dc-simu` in `public/draft/`; one block of `test-draft.mjs`; the test in `package.json`. Keep `registry-ids.json` and `build.mjs` here until the 100 ids are removed. The careers stay.
- Never: a write to the server, a table of its own, a field in the answer of the draft, a line in `data/people.json` or `data/player-stats.json`. The stats rank and the older seasons do not show on the real draft pages.
