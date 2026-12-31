# Gotchas and past bugs

Each item is a trap that already cost time. Check this list before a change.

## Live and data
1. **Running score in the schedule.** The schedule shows the score of a game in progress, so `played(g)` is true for live games. Use `eff(g)` / `liveOf(id)`. (Bug: live games showed FINAL and vanished from the live page.)
2. **Two live cycles at once** broke the polite-gap test (93 ms between recaps). The test hook waits for `liveBusy`. Do not call `run()` directly.
3. **Old box format.** Goals with fewer than 6 items have no tally/value. `boxMissing` refetches them. Do not remove that check until every cached box is new.
4. **Goal value.** Women's goals count 2 in mixed leagues. The value comes from the step in the scorer's running tally (`weighGoals`), never from sex alone.
5. **Cloudflare.** Data-center IPs are challenged: GitHub runners, Workers, Worker cron. Do not add a server-side fetch. The scraper must run from a residential IP (Windows PC or Unraid at home).
6. **The scraper refuses to overwrite** when parsing finds problems (`assemble().problems`). That is intended. Read the message; do not bypass it.
7. **`fetchedAt` drives freshness.** If you change what `meta.fetchedAt` means, `boxMissing` changes too.
8. Do not `fetch` `/livegame/<id>` (staff page). Test `test-live` fails on `livegame/`, `admin/`, `socket`, `ajax`.
9. `fetch.mjs` fetches recaps for new games, and for games whose saved box was taken less than 6 h after the start (`LDParsers.boxUnsettled`, also used by the page). The league does not change a game after it is played (owner, 2026-11-08). Do not widen this window to days.
10. Times are Toronto local time. `todayStr()` uses `America/Toronto`. Do not use the visitor's time zone.

## UI
11. **Class `more` is the fixed mobile menu** (`#more.more`). A content link with class `more` overlaps the page on mobile. Use `lnk`.
12. `.lose` hover specificity: there are explicit fixes in `style.css`; a new row style may need one.
13. Header: one row at 900 px and wider; `fitNav()` adds class `two` (second row) when the nav does not fit. Test at 900-1100 px after any nav label change (French labels are longer).
14. A variable named `LANG` does not exist; the language variable is `lang`. (Bug: ReferenceError in `viewTeams`.)
15. There is no Teams page since December 2026: the standings are the team list (`#teams` opens them).
16. Penalty row ("Au banc des pénalités") must be hidden when nobody is in the box (`liveOnIce`).
17. A full-screen "live frame" on the game page was tried and rejected by the owner. Only the scoreboard border (`.gboard:has(.livebadge)`) stays.
18. The whole top of a live card is one link (`.lv-head`), and a game row (`gameRow`) is one link as a whole. Never put a link inside a game row: nested links break the HTML.
19. Finished games on the live page go in a collapsed `<details class="lv-done" id="lvdone">` **below** the live section. The open state is kept in `LIVE.doneOpen`.

## Build and deploy
20. **Placeholders** `/*__CSS__*/`, `/*__JS__*/`, `/*__DATA__*/` are replaced with function replacers so `$` in code is safe. Keep it so.
21. JSON in `<script>` is escaped for `<`, U+2028, U+2029 (`safe()`). Keep using it.
22. `site/test-all.mjs` runs `test-ui` for every league of `leagues.json` (pages are in `dist/<section>/<league>/`). It no longer scans `dist/`.
23. The service worker version is a hash of the HTML, so each deploy refreshes it. The SW never intercepts cross-origin requests (NBHPA calls). Do not change that: it would cache live data.
24. In the Artifact preview, live mode is blocked by the sandbox. Do not "fix" that.
25. Syncing a stale working copy over the repo overwrote the Unraid section of README once. Always `git pull` before you edit.
26. `.gitattributes` forces line endings for the scripts (`.sh` must stay LF). Keep it.
27. `dist/` and `node_modules/` and `raw/` are git-ignored. Do not commit them.

## Environment
28. Playwright is not a project dependency. It was used from the build sandbox only. The repo tests use jsdom.
29. jsdom does not do layout. Mobile and overlap bugs need a real browser look.

## Tests tied to the data snapshot
30. `site/test-ui.mjs` has a Retro-only block (`if (slug === 'retro')`). Most checks there are now computed from `data/` (top scorer, upcoming games, last night, multi-team players). Some names are still fixed: leader "Ghostbusters" in the standings, player "Michael Jobin", game `2539180` (scorer "Bellerose"), band text "TOP", search "gagnon", filter "lévesque". A data refresh can break them (it happened on 2026-10-15). When the test fails after a refresh and the page looks right, fix the test to read the value from `data/` instead of editing the data.

## People and sections
31. **An NBHPA `player_id` is not a person.** One person can have several (Marco Normandin had two in Retro, so he showed as two people). The person key is our id (registry), mapped from `nid`. Box rows hold `player_id`: always go through `U()` / `pLink`.
32. **`registry/people.json` is a source of truth.** Do not regenerate it, do not renumber it. The refresh scripts must commit it with `data/`. If the registry lags behind `data/`, the build still works (temporary ids `n<nid>`, no cross links) but `npm test` fails: run `npm run registry`.
33. A person's NBHPA rank is per position. Do not merge the skater rank and the goalie rank into one field.
34. The section page shows snapshot numbers for people (no live polling there, on purpose). The league pages have the live numbers.
35. **Branch previews:** the deploy always runs from `main` (the `github-pages` environment lets only `main` deploy). `preview.yml` only starts `refresh.yml` on `main`. Do not make the deploy run from the branch ref.
36. Headless Edge has a minimum window width (about 500 px): a `--window-size=400,...` screenshot looks clipped on the right. To check 400 px, put the page in a 400 px wide `<iframe>` and take the shot of that.
37. **Main team, one rule everywhere:** most games (skater + goalie together), a tie goes to the team of the latest game. League pages (`mainTeam` in `1-core.js`) and section pages (`site/people.mjs`) must agree; `test-ui` checks it. Two past bugs: `Math.max` on date strings gave `NaN` (ties went to the first team listed), and the main team came from the skater row only (a person who skated for one team and played goal for another).
38. **No inline images in repeated markup.** League badges first carried the league logo as a data URI: the player list became several MB of HTML per render and the filters ran jsdom out of memory. Logos are now CSS classes (`.lg-logo-<key>`, defined once per page by `build.mjs`). `test-hub` fails if the player list HTML passes 500 KB.
39. **Tests used to block every network call, so live-only code paths never ran.** The section page's live standings refresh crashed for months without a sign (`standingsOf` returned `{ played, top }` instead of the list, and the refresh swallowed the error). With routes, returning to `#home` then crashed the page. `test-hub` now also runs a section page with a fake API that answers. A refresh must count only request and parsing failures; a drawing error must surface.

## A brand-new Worker: "This Worker does not exist on your account" [code: 10007] (2026-11-20)
The first `wrangler deploy` of a new Worker (`ldhml-site`, `ldhml-tools`) uploads it, then fails while attaching the custom domains. Cloudflare needs about a minute to finish creating it. Run the same deploy again after a minute; nothing else is wrong.

## Tests and the calendar (2026-11-20)
When the season ended, three tests failed: they expected a game still to play. The tools test now runs on a fixed "today" in the middle of the season (`fixClock` in `tools/test/test-tools.mjs`, for Node and both jsdom pages); `site/test-live.mjs` replays the last game night as still to play when no game is left. A test must not depend on today's date.

## The playoffs are another NBHPA season (2026-11-25)
The playoff games were missing from the site: NBHPA keeps them in their own season (4409 "LDHML AUTOMNE 2026 SÉRIES", same category ids), and the site read only `seasonId`. Four traps:
- **Not every season has one.** Only Automne 2025, Hiver 2026 and Automne 2026 have a playoff season. In the others (every summer, and before Automne 2025) the playoff games are inside the season with no mark.
- **New team ids.** NBHPA makes new team records for the playoff season (TOP GUN is 204339 in the season, 207827 in the playoffs). The refresh maps them to the season teams by name, then by code (`assemblePlayoffs` in `shared/refresh.js`; `teamMap` in `playoffs.json`). Never show a playoff team id on the site.
- **The running goal totals start again** in the playoff season. Weigh the playoff box scores on their own (`weighGoals` with the playoff games only), never mixed with the season.
- **The stats pages have no stats block before the first playoff game** (`parsePlayers` throws). That is an empty list, not an error.
NBHPA's own league site knows which games are playoffs (`app.php` action `league_games`, `isPlayoff`), but the site and the refresh do not depend on `app.php` (rule 10). A one-time read of it is fine: action `league_filters`, `leagueId=10` (a form POST) lists every season with its number and the leagues of each season.

## The demo environment inherits "routes" (2026-11-20)
In tools/wrangler.jsonc, "routes" is inherited by env.demo. With the real custom domains at the top level, a demo deploy moved admin.ldhml.com and capitaine.ldhml.com to the demo Worker and turned its workers.dev address off (error 1042). env.demo now has "routes": [] and "workers_dev": true. Never remove them. After a config change, run the demo deploy with --dry-run first and read the warnings.

## Redesign traps (2026-12-15)
- **The tools do not follow `site/style.css`.** They load `tools/site-classic.css` (frozen). A change to a shared component in `shared/look.js` must still look right there: the classes `.tchip`, `.crest`, `.lgb` exist in both files.
- **Widths change when the fonts arrive.** The calendar strip is centred again on `document.fonts.ready` (`centerNight`).
- **A view must not read "regular season" when it means "latest night".** During the playoffs the latest night is in `allGames` / `NIGHTS`, not in `D.games`. Two tests had this bug.
- **The test clock:** `site/test-ui.mjs` sets `LDHML_NOW` to the next game night of the data, so it passes at any date.

## An admin tab keeps old scripts (2026-12-07)
The admin refresh of 7 December saved no playoffs, although the playoff steps were online since 25 November. The leagues were saved 6 to 10 seconds apart; with the playoffs the pauses alone take 12 seconds, so the run used the old steps: most likely a tab opened before 25 November (a page keeps its scripts until it is reloaded). Two protections:
- Each run loads `parsers.js`, `refresh.js` and `refresh-run.js` again first (`rfLatest` in `tools/public/admin/admin.js`). If they do not load, nothing is read.
- The publish sends `steps`. The Worker refuses a number under `STEPS` (`tools/src/publish.js`) with `reload_page`. Raise both numbers when the steps read something new that old pages would miss.

## Tools pages: blocks that touch each other (2026-12-25)
`tools/site-classic.css` resets every margin, and its hub part sets `main#main { padding-block: 0 }`. So a new block in the admin had no room unless its own class gave it. The rules are now in one place, at the end of `tools/public/admin/admin.css` ("The vertical rhythm"): do not add margins block by block. A rule of one class loses to them on purpose (`main.ta-body > * + *`).

## Real phones (2026-12-28)
- **Never `<datalist>` to choose a person in the tools** (owner, 2026-12-28): on a phone the browser's list did not show, so nobody could add a player to a team; it also ignores accents badly. Use `LDPick.field` (`tools/public/admin/pick.js`). Test every form on a phone, not only its size on a computer.
- **A phone page scrolls like a normal page. Never a locked frame** (owner, 2026-12-28: after a pick, the top of the captains' page was gone and nothing brought it back, "we can't have the site break for people on draft night"). For a few hours that page was a box of `100dvh` with `overflow: hidden` on `html` and `body`, and only the list scrolled. When the phone moves such a page (its keyboard does), nobody can move it back, and pull-to-refresh is off too. No test browser shows it. So: no `overflow: hidden`, `overscroll-behavior: none` or fixed height on `html` or `body` of a phone page (`test-draft.mjs` checks it). A bar at the top or a search line is `position: sticky`, the tabs are `position: fixed; bottom: 0`.
- **The tabs under the edge of the phone** (the reason for that frame) come from content wider than the screen: the page becomes wider and taller than what the phone shows. Look for the wide element; do not lock the page.
- **A field under 16 px makes an iPhone zoom in** when it is touched, and the page stays zoomed. Every `input` and `select` of a phone page is 16 px or more.
- **Do not redraw a list on the `change` event of a search field:** it comes when the field loses the focus, so exactly at the first tap on a row, and that tap is lost. Use `input`.
- **The height of a sticky bar changes** (fonts, clock text, the phone turns). What sticks under it follows a `ResizeObserver` (`barH` in the draft pages), not one measure.
- **"La page n’a pas pu démarrer" while the page only loads** (owner, 2026-12-31): Cloudflare adds its visitor counter (static.cloudflareinsights.com) to every page of the domain, our Content-Security-Policy blocks it, and `shared/guard.js` took that for our page that cannot start. The guard counts only the files of our own address. A curl does not show that script: Cloudflare adds it for browsers only.
