# LDHML Stats site: agent entry point

Read this file first. Then read the `docs/` file that matches your task (table at the end).
Each subfolder has its own `CLAUDE.md` with local rules.

## What this project is

A static stats site for the LDHML ball/dek hockey leagues. The leagues run on the NBHPA platform
(`league_id=10`, `season_id=4307`, "Automne 2026"). There are six leagues: `retro`, `vintage`, `draft`,
`3v3-a`, `3v3-b`, `4v4-b`. Each league has its own URL, theme and logo.

The first level of the site is the **section**: `draft` (draft leagues, `/draft/`) and `teams` (the other leagues,
working name "Équipes", `/equipes/`). An entry page (`/`) splits into the two sections. Each section page lists its
leagues and its people. Leagues are at `/<section>/<league>/`. The two sections are kept apart on purpose; links
between them are for navigation only.

**Playoffs:** NBHPA keeps them in their own season (`leagues.json` "playoffs", set from the tools season). They sit with their season on the league page ("Séries"), never counted in season stats. See `docs/data-formats.md` (`playoffs.json`) and `docs/gotchas.md`.

**People:** each person has **our own id** (`L0001`) in `registry/people.json` (a source of truth, not a cache). The NBHPA
person id (`nid`) is the foreign key. NBHPA `player_id` values are aliases (one person can have several). A person has one
*instance* per section they play in. A rank exists **per position** (skater `s`, goalie `g`): the NBHPA rank now, our own
rank systems later (for example a draft "salary" under a salary cap).

**Phase 2 (planned, not built):** tools for league captains and admins (only these two roles), for example substitute
requests that arrive pre-validated with all the information needed for one-step approval. Goal: fewer admin tasks,
lean on security and permissions. **Started:** `tools/` is a Cloudflare Worker + D1 database (admin area: passwordless sign-in, captain accounts, access per season and team, audit log). Live since 2026-11-20 at https://admin.ldhml.com/ and https://capitaine.ldhml.com/ (one Worker, one area per address), and https://draft.ldhml.com/ for the draft nights; the read-only demo stays at `ldhml-tools-demo.bones-feiq.workers.dev`. Read `docs/tools.md` and `tools/CLAUDE.md`.

**Who it is for: data nerds.** Nobody else reads the stats of a recreational ball hockey league. Show the data in full, with its
context, and link every piece of data to the page that has more detail about it. A league, a team or a person looks the same on every
page of the platform (logo, colours, badge, full name). Read `docs/presentation.md` before you build or change any view.

- Live site: **https://ldhml.com/** (Cloudflare Worker `ldhml-site`, folder `live/`; owner, 2026-11-20). Dev/staging: https://flyinwhee.github.io/ldhml-site/ (GitHub Pages, repo `FlyinWhee/ldhml-site`), with the branch previews. Both get the same build of `main` from one workflow.
- The site is French by default, with an English toggle.
- The owner is Mathieu (RevOps lead, Joliette QC). He is not a developer. Reply to him in
  Simplified Technical English (ASD-STE100): short sentences, one idea each, active voice, and flag blockers early.

## The architecture in one paragraph

There is no backend. `build.mjs` inlines CSS, JS, JSON data and logos into one HTML file per league
(`dist/<section>/<league>/index.html`), one per section (`dist/<section>/index.html`) and one entry page (`dist/index.html`). The JSON in `data/` is only a **cache**
(a snapshot made by `scraper/fetch.mjs` on the owner's computer). When a visitor opens a page, the browser
reads the **public NBHPA endpoints directly** (CORS is open) and fills in or replaces the cache. The page
must be 100 % functional with live data, and fast with only the cache.

```
NBHPA public endpoints --(residential IP only)--> scraper/fetch.mjs --> data/<slug>/*.json (cache)
                                                                            |
leagues.json + site/* + shared/parsers.js + assets/ ---- build.mjs ---> dist/ (single-file pages + PWA files)
                                                                            |
                                   git push main --> GitHub Actions --> GitHub Pages
                                                                            |
 visitor's browser <-- page (cache inside) <-- reads NBHPA endpoints directly (site/js/3-live.js)
```

## Hard rules (do not break these)

1. **No server-side fetching of NBHPA from the cloud.** Cloudflare blocks data-center IPs (GitHub runners,
   Workers, Worker cron). Only a browser on a normal connection, or a script on the owner's computer or
   home server, can read the data. The Pages workflow builds only. It never fetches.
   The admin's "Données du site public" page (tools) follows this rule: the admin's browser reads NBHPA (`shared/refresh.js`, the same
   steps as `npm run fetch:force`), and the Worker only checks the files and commits them to GitHub (`tools/src/publish.js`).
2. **Never request staff paths.** The official live page `https://admin.nbhpa.com/livegame/<id>` is only
   *linked* (see `feedLink` in `site/js/2-views.js`). Never fetch it. `site/test-live.mjs` fails if a request goes to `livegame/`, `admin/`, `socket` or `ajax`.
3. **Be polite.** One request at a time, with a pause. Nothing runs while `document.hidden`. A 429 pauses 5 minutes. All numbers are in `POLL` (`site/js/3-live.js`). The owner asked to keep rates low. Do not raise them without asking.
4. **A bad answer never replaces good data.** Check the shape of a response before you store it (both in the scraper and in the browser).
5. **No `cphjoliette.com` links or wording** anywhere on the site. The site is not tied to one team.
6. **No player photos.** Team logos are fine. (Photos are a permission risk.)
7. **Every team name and player name is a link** (`#team-<id>`, `#player-<id>`). Use the helpers in `1-core.js`; do not write plain names. **Exception: a list of games** (redesign, 2026-12-15): the whole row is one link to the game page, and the team names are links there. **Exception: an editing flow** (owner, 2026-11-20): in the tools' replacement builder and game lineup page, names are plain text (a link there only takes people out of the flow).
   A team is shown with its badge and colour and its full name (or its code chip in a dense table), always from `shared/look.js` through the helpers.
   A summary page links to the page with the full data (for example a section profile links to the person's page in each league). See `docs/presentation.md`.
   A player link uses **our id** (`L0001`), never an NBHPA `player_id`. Box scores hold `player_id` values: map them with `U()` (or pass them to `pLink`, which does it).
   **One dark look** (owner, 2026-12-15): no light theme. One accent colour per league, in one table (`site/themes.mjs`). Gold is only for the visitor's own player and team ("C'est moi").
8. **French and English.** Every visible string goes through `STR` in `site/js/1-core.js` (fr and en). Never hard-code a user-facing string in a view. This is ball hockey: write "Joueurs" / "Players", never "patineurs" / "skaters".
9. **Content links use class `lnk`, never `more`.** `.more` is the fixed mobile menu. Using it for a link breaks the mobile layout.
10. **Open legal question:** NBHPA has not given permission for outside sites to use their public endpoints and logos. The owner will raise it with them. No heavier polling before that talk. Do not claim the site is "official".
   **What the limits on NBHPA are for** (owner, 2026-12-27: "to avoid dependency, not that the data is off limits"): nothing of ours may stop working when NBHPA does. A one-time read of public data that we then keep (a past season, a season number) is fine, also through `app.php`, the public address of their own league pages. A page of ours that needs a new address each time it opens is a dependency: ask first. Rules 1, 2 and 3 always stay (never from the cloud, never a staff path, be polite).
11. **Never change, reuse or delete an id in `registry/people.json`.** Do not regenerate the file. See `registry/CLAUDE.md`.
13. **The tools are their own operational system** (owner, 2026-10-17). They must work fully without NBHPA: their schedule, teams, rosters, players and rules live in the tools database. NBHPA is an optional source (richer data, easier loading) through imports, never a hard dependency. The stats site stays NBHPA-based; the tools may feed it some of their data (regular lineups, salaries).
   **The public site reads our data live from the tools** (owner, 2026-12-29: "go for live data"; no schedule, no publish button): lineups, captains, team names and logos, past seasons of a player. NBHPA gives the running stats and the games. Only through `tools/src/site-api.js`, which never gives private data, and only for a season that is or was "en cours". No answer from the tools: the site works as without them.
   **The tools become the source of truth for the site's own information** (owner, 2026-12-25; the seasons, leagues and numbers of `leagues.json` are planned, not built): seasons, NBHPA season and playoff numbers, the league ids, champions per season, later the logos. The public site is then only a view of the NBHPA stats and of that information. Do not add new hand-edited settings to `leagues.json`. Plan: `docs/open-items.md` "The admin feeds the public site".
   **The tools are never public** (owner, 2026-10-17): admins do everything (sign-ups included) and offer some of it to captains. No public form, no player accounts. Three exceptions: what the public site reads (teams, lineups, captains, logos, past stats; `tools/src/site-api.js`), the scorekeeper page (read only), and the draft pages (draft.ldhml.com: the big screens, and the captains' view behind a 4-digit code, where a captain sends a pick that an admin presents; owner, 2026-12-27; `docs/draft.md`).
   **The league admins' files are the truth** (owner, 2026-12-25) for players, rosters and salaries, over NBHPA. Use only the files the owner gives and checks; never look for them.
   **Light for the admins** (owner, 2026-10-17): the tools must never make an admin's life harder through technical rigidity. Prefer a warning to a block, no limit the admin must work around, and setup and upkeep by import (NBHPA, the league's Excel file) rather than typing. We cannot prove value if setup and maintenance are hard.
14. **The owner stays on top of the data model** (owner, 2026-12-29: "it should be clearly stated how we're changing it and using it for new features ... so I can make better informed decisions"). The map is `docs/data-map.md` (drawn: `docs/data-map/page.html`), made from `docs/data-map/model.mjs`.
   - **Before you build** a feature or a refactor that touches the data, say it in your plan, in plain words: **Uses** (which tables), **Changes** (new, moved or removed tables and fields, or "nothing"), **Why this way** (the other way you saw, and what the choice makes easy or hard later). A change of the model waits for the owner's yes.
   - **In the same commit**, edit `model.mjs` (tables, CHANGES, FEATURES, PLANNED) and run `npm run datamap`. `tools/test/test-data-map.mjs` fails when the map does not say what the database is.
   - **When it is done**, say what changed in the model, also when it is nothing. Then update the owner's private page with `page.html` (the link is in `docs/tools.md` "The data map").
12. **No personal data in git** (the repo is public): admin and captain emails, sessions and requests live only in the tools database (D1). Every tools feature is **per season** and **audited**. See `tools/CLAUDE.md`.

## Commands

```
npm install
npm run fetch:force      # refresh data/ from NBHPA (run on a residential connection only)
npm run registry         # give our id to new people of data/ (fetch does it too)
npm run build            # dist/
npm test                 # the full chain (see docs/testing.md). Must pass before every commit.
```

Open `dist/<section>/<league>/index.html` (for example `dist/draft/retro/index.html`) to see a league. The entry page is `dist/index.html`, a section is `dist/<section>/index.html`.

## Where to change what

| I want to change | Go to |
|---|---|
| The data model (a table, a column), or how a feature uses it | `tools/migrations/`, then `docs/data-map/model.mjs` (rule 14) |
| The careers (past seasons of a player), the NBHPA number of a league | `tools/src/careers.js`, `docs/tools.md` "The careers" |
| The league's data from an Excel file or a sentence (teams, rosters, salaries…) | the skill `league-data`, `tools/scripts/league/`, `docs/tools.md` "The league's data from its files" |
| The draft simulation (a guest: nothing else may read it) | `tools/sim/CLAUDE.md`, then `docs/draft.md` |
| A parser, or a field the source sends | `shared/parsers.js`, then `scraper/test.mjs` |
| A page (table, card, layout) | `site/js/2-views.js` and `site/style.css` |
| A number, a rule, a derived stat | `site/js/1-core.js` (`buildModel`) |
| The data refresh steps (script and admin page) | `shared/refresh.js` (used by `scraper/fetch.mjs` and the tools; see `docs/operations.md`) |
| A season (or one more league) on the public site, from the admin | `tools/src/site-season.js`, `tools/public/admin/site.js`, `docs/tools.md` "A season on the public site" |
| What the public site reads from the tools (lineups, careers) | `tools/src/site-api.js`, `askOurs` and `askCareer` in `site/js/3-live.js`, `useLineups` in `site/hub/hub.js` |
| Live behavior, polling | `site/js/3-live.js` (and `site/test-live.mjs`) |
| A text (fr/en) | `STR` in `site/js/1-core.js` (entry and section pages: `STR` in `site/hub/hub.js`) |
| Entry page, section pages, section player page | `site/hub/hub.js`, `site/hub/hub.css` |
| Admin / captain tools (Worker, D1, sign-in) | `tools/` (see `docs/tools.md`, `tools/CLAUDE.md`) |
| People, our ids, ranks per position | `registry/` (data), `scraper/registry.mjs`, `site/people.mjs`, `scraper/test-registry.mjs` |
| The accent colour of a league | `site/themes.mjs` |
| The look of the tools (admin, captains) | `tools/site-classic.css` (frozen copy of the old site look) |
| How teams look on every page (colours, badges, chips) | `shared/look.js` (see `docs/presentation.md`) |
| Add a league, a section or a new season | `leagues.json` (see `docs/operations.md`) |
| The live site on ldhml.com (Worker, domains, deploy) | `live/` (see `live/CLAUDE.md`), `.github/workflows/refresh.yml` |
| PWA, icons, build output | `build.mjs`, `assets/` (see `docs/build-and-pwa.md`) |

## Working method (to avoid regressions)

1. Read the file you change **and** its tests. Read `docs/gotchas.md`.
2. Make the smallest change. Do not reformat files.
3. Run `npm test`. If you change behavior, add or extend a test in the same commit.
4. For anything visual, look at it: build, open `dist/<section>/<league>/index.html` (desktop and a 400 px wide window). jsdom tests do not see layout.
5. Commit with a clear message. For a big or risky change, push a branch first: its preview is at `/preview/<branch>/` (see `docs/operations.md`). Push to `main`. Pages deploys by itself in about a minute.
6. After a push, check the live site: https://ldhml.com/<section>/<league>/ (staging: https://flyinwhee.github.io/ldhml-site/<section>/<league>/).

## The docs

| File | Read it when |
|---|---|
| `docs/data-map.md` | **Always, before a feature that touches the data.** The tables, how they connect, how each feature uses them, what changed and what could change |
| `docs/architecture.md` | You need the big picture: files, build, data flow, page model |
| `docs/data-formats.md` | You touch `data/*.json`, parsers, or the source endpoints |
| `docs/live-engine.md` | You touch polling, live games, the box score cache |
| `docs/presentation.md` | **Always, for any view.** The data-nerd principle; how leagues, teams, people and numbers look and link |
| `docs/frontend.md` | You touch views, routes, STR, styles, themes, the hub |
| `docs/build-and-pwa.md` | You touch `build.mjs`, the service worker, icons, the Artifact preview |
| `docs/testing.md` | You run or write tests. Has the manual regression checklist |
| `docs/operations.md` | Refresh data, deploy, add a league, start a new season, Unraid |
| `docs/gotchas.md` | Always. Known traps and past bugs |
| `docs/decisions.md` | You want to know why something is done this way, or what was tried and dropped |
| `docs/tools.md` | You touch the admin or captain tools, sign-in, the database, or deploy them |
| `docs/draft.md` | You touch the draft night, the player import or its file formats |
| `docs/open-items.md` | You look for the next task |
| `docs/redesign/README.md` | You want the source of the December 2026 redesign (Dek Mixte branding, prototype). It is built: the current rules are in `frontend.md` and `presentation.md` |
