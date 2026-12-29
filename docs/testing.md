# Testing

`npm test` runs, in order (stops at the first failure):

| Step | File | Checks |
|---|---|---|
| 1 | `scraper/test.mjs` | Parsers with real markup samples (standings, players, goalies, schedule, recap, live JSON, `weighGoals`, `niceName`). |
| 1b | `scraper/test-registry.mjs` | Our ids: stable, never reused, one record per `nid`, aliases, refuses contradictions; people index (merge of two `player_id`, rank per position, own ranks per section); the committed registry covers every person in `data/`. |
| 2 | `node build.mjs` | The build itself (placeholders, data load). |
| 3 | `site/test-all.mjs` | Runs `site/test-ui.mjs <slug>` for every league of `leagues.json`, side by side. |
| 4 | `site/test-hub.mjs` | Entry page: one card per section, links, fr/en, no request. Section pages: one card per league of the section, picker, player list, every profile, links to league pages and the other section, polite requests. |
| 5 | `site/test-live.mjs` | Live engine with a fake clock and fake server (see below). |
| 5b | `site/test-ours.mjs` | Our own data on a league page (lineups, captain, substitutes, names and logos, past seasons), the same NBHPA numbers with and without it, and every wrong or missing answer of the tools. |
| 6 | `site/test-pwa.mjs` | Manifest, icons, service worker, no SW in the preview build. |
| 7 | `tools/test/test-tools.mjs` | The tools: the real Worker on an in-memory database, admin and captain pages. |
| 8 | `tools/test/test-leagues.mjs` | Leagues made and renamed in the admin: a name from a season on, a new league, the draft page, the captains, the import. Invented names only. |
| 8 | `tools/test/test-sim.mjs` | The simulation of a draft (`/mock/`): complete teams, the same salary decided by the stats, the rank and the value, the text that explains them, undo, trades, its page, nothing written to the server, closed once the real draft starts, and kept apart (one link in the draft page, no shared page code, no older season in the files of the site, the admin or the draft). No Worker. |
| 9 | `tools/test/test-data.mjs` | The league's data from its files: the workbook and its colours, the three-way comparison, the changes on a private copy, the fence, the SQL. Invented people only. |
| 9b | `tools/test/test-data-map.mjs` | The data map says what the database is: every table, column, link and migration, every feature and the tables its code writes, and the generated files are up to date. |
| 8 | `tools/test/test-site-season.mjs` | "Mettre sur le site": the whole way in the admin page with a fake NBHPA (teams at 0 games, no stats block) and a fake GitHub that keeps files; the old season kept byte for byte; then the files of the commit are built and the pages opened. |
| 8 | `tools/test/test-careers.mjs` | The careers: the read, the checks, less never replaces more, the average of the same games, the player page, Ligues and Saisons. Invented numbers only. |
| 8 | `tools/test/test-site-api.mjs` | What the public site reads: the whole answer compared field by field, no private data, which season answers, the career before a season. |
| 8 | `tools/test/test-images.mjs` | Our own pictures: what is taken and refused, the address, a team, a league, the draft night, the cleaning, the forms, the waiting screen. |
| 8 | `tools/test/test-draft.mjs` | The draft night (`docs/draft.md`): file reader, import, draft, trades, what the public pages may show, pages. Invented players only. |

The steps after the build do not depend on each other: run them at the same time to save time.

All tests use **jsdom** (no real browser, no layout, no CSS cascade for visibility). No network is used.

## `test-ui.mjs` (per league)
Loads `dist/<section>/<league>/index.html`, then: opens every top-level route; every team page; every player page; every game page (played games must have a scoreboard and 2 box tables); follows every internal link and fails on a broken one; checks that every person has our id, that an old `player_id` link still works, that a person with two `player_id` rows is listed once, and the cross links; checks the theme attribute, the picker, the footer link to the hub, standings order, the number of team cards, no `cphjoliette` link, no all-caps names, theme toggle, and goal tooltips.
It fails on any page script error (`jsdomError`).

## `test-live.mjs`
Builds a fake NBHPA server inside the test (`calls[]` records every request) and a fake clock (`LDHML_NOW`). It checks: the live clock of tonight's game is read and only tonight's games; live badge, nav dot, LED digits, period clock, penalty time left; goalie name cleaning; step 1b: the schedule lists a running score yet the game stays LIVE (no FINAL); game page uses the live score; bad answers do not wipe data; politeness (>= 300 ms between requests, no staff endpoints); game over: badge gone, a stats refresh is planned; no-network message.
If you change polling, rules or the live markup, update this test in the same commit.

## What the tests do NOT cover
- Layout, overlap, mobile menu, fonts, colors.
- Real NBHPA behavior (their markup can change; parser tests use copied samples dated 2026-10-09).
- Service worker behavior in a browser.
- English wording.

## Manual regression checklist (run before a push that changes UI or live code)
1. `npm test` passes.
2. Open `dist/draft/retro/index.html` (a file is fine), plus `dist/index.html` and a section page with a player profile, at 1280 px and at 400 px wide. Visit: home, standings, a team, a player, a game with a box score, schedule, live.
3. Header: at 900-1100 px the nav is one row, or cleanly two rows. No overlap of links with the fixed mobile menu at 400 px.
4. Toggle language (EN, in the footer). Link a player on the "Moi" page: the home page, the ribbon and the tables mark that person in gold. Check the contrast on the live card and the scoreboard.
5. Open the league menu in the header (it must not be cut at 360 px); switch league; its links to the section and entry pages work.
6. Draft pages (`/draft/`, `/mock/`, the presenter), on a **real phone**: scroll the players down, send a pick, type in the search and close the keyboard. The bar, the search and the tabs stay in sight, the page goes back to the top, and pull-to-refresh works. A computer does not show the bugs of a phone's keyboard.
7. Game night only (real data): `#live` shows LIVE badge, clock, score, goalies, penalty box only when someone is in it; click the top of a card: goes to the game page; the game page stays LIVE (not FINAL) while play continues; a finished game goes to the collapsed section below.
8. Network panel: requests are spaced, no `livegame/` page, nothing while the tab is in the background.
9. After push: https://ldhml.com/<section>/<league>/ (and the staging copy on GitHub Pages) loads with fresh data; the footer has only the language button (no "offline" line).

## Writing a new test
Copy the style of an existing file: top-level `await`, `node:assert/strict`, one JSDOM, `console.log` at the end. Add it to the `test` script in `package.json`. Prefer testing behavior (what the visitor sees) over internals.
For parser tests, copy a small real sample into `scraper/test.mjs`; do not invent markup.
