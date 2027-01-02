# Open items

Status as of 2026-10-15.

## Needs the owner
- **NBHPA permission.** No contract or expectation that outside sites may use their public pages, endpoints or logos. The owner will raise it. Offer to draft the message (what is read, how often, no photos, unofficial label, ask for a read-only API or export).
- **Unraid refresh.** Not set up. The owner is new to Unraid: walk step by step (see `operations.md`).
- **Owner cleanup:** delete the Worker in the Cloudflare account and the GitHub variable `LDHML_API` (the repo no longer uses them). Keep the rest as is.

## Draft night (2026-12-25)
- **Online since 2026-12-25** (admin.ldhml.com, migrations 0015 to 0018, deployed from `draft-night`, merged into `main` the same day). To do before the night: the admins' accounts, a mock draft, then a rehearsal with the real list on the real projector.
- **The live database was filled on 2026-12-25** from the league's files (Automne 2026: six leagues with teams, rosters and salaries; the ratings list; no payments). Season "Pratique" (Retro, captains placed) is for mock drafts: when done, "Recommencer à zéro", "Vider la liste des joueurs", then delete it in Configuration.
- **To confirm with the league:** the Maniacs line-up (the left one was used), Barbares (3v3 B), the players with no salary, and a few people with several rows or two NBHPA numbers (the owner has the list; no names here, the repo is public).
- **New data to come from the owner:** Hiver 2027 with NBHPA nos. and birth years; leagues that change identity and new leagues.
- **The captain belongs to the team, not to the sign-up** (owner, 2026-12-28; planned, waits for a yes): move `league_players.hold` to `rosters` (a migration that copies the open ones; `src/roster-api.js`, `carry.js`, `drafts.js`, `import.js`; the pages do not change). After the drafts of 2027-01-03.
- **The import is a step of the season setup, league by league** (owner, 2026-12-28; plan to agree with the owner). It puts things in their place: players on the player list; captains on their team, draft leagues too; for a regular league every player on their team; unknown people created and matched with their NBHPA number. Most of it works today (`src/import.js`). Missing: the captain mark on the roster (line above), the import as a step of the setup of a league, and a clear list of the people with no NBHPA number.
- **The presenter's page on an iPad** (owner, 2026-12-28: "We will also look at how it would work on an iPad"): it is made for a phone now. With the room of a tablet, the players or the teams could stay beside the team on the clock. Plan first.
- **98 unused ids** (between L0288 and L0387, `tools/sim/registry-ids.json`): the simulation added 100 to `registry/people.json` by mistake. Two are players of our lineups and are in use since 2026-12-29. Nothing uses the others. Removing them needs the owner's yes (rule 11).
- **Next seasons:** protected players flagged by the captains, and the expansion team rules (`docs/draft.md` "Next seasons"): write the rules with the owner first.
- **To confirm with the league:** number of rounds, order of round 1 (**drawn live on the night**, then a full snake for Rétro; owner, 2026-12-27), clock or not, men and women per team and the cap for each league (Retro: 4 and 4; cap below), salaries on the public page or not, new draft leagues (not in `leagues.json` yet).
- **Later:** ratings on the draft pages, our own sign-up form.

## Moving away from the Excel files (owner, 2026-12-29)
Built: the four team leagues of Hiver 2027, caps, ratings and shirt numbers loaded, and one way to update from a file or a sentence (`docs/tools.md` "The league's data from its files"). Left:
- **A page that says, league by league, what is complete and what is missing** (captains, salaries, birth years, NBHPA numbers). After the drafts of 2027-01-03.
- **Prices and payments:** wait for the league. The imports of the draft leagues wrote 200 $ for each player (the default): when the real prices are known, set those amounts too, because a league price only fills the empty ones.
- **Birth years:** from this year's Google Form. The import page already reads them.
- **An import of the whole workbook in the admin**, so the admins need nobody for it.

## The admin feeds the public site (owner, 2026-12-25: "very soon"; plan, not built)
Goal: create a season in the admin, type its NBHPA numbers, and the public site follows. No hand edit of `leagues.json`.
**Already there:** champions of the current season and the NBHPA playoff number (admin → one commit in `leagues.json`).
**How:** what makes the pages (seasons, leagues, NBHPA numbers) is written into `leagues.json` by the admin, with one GitHub commit (`tools/src/publish.js`). What only shows on a page (lineups, captains, logos, careers) is read live from the tools (owner, 2026-12-29). The site still works when the tools are down.
**Rule** (owner, 2026-12-26): the public site shows the season "en cours" of the tools. An upcoming season never changes it, so the last season's stats stay online while the next one is prepared.
0. **The NBHPA numbers of Hiver 2027** (read 2026-12-27): season **4443** "LDHML HIVER 2027"; categories 3v3 A 1896, 3v3 B 1909, 4v4 B 1913, Draft 2433, Retro 6796, **Draft Récré 8281**. Vintage (3661) is not in that season yet. Not entered in the tools. Rétro there (read 2026-12-27): the ten teams exist with **new team ids** (209984 to 210050), no logo, and no game in the schedule yet.
1. **Season switch** (first: Hiver 2027 needs it): the NBHPA category id of each league (done: `league_nbhpa`, the same in every season), a check of each number from the admin's browser before saving, then "Mettre cette saison sur le site": moves the old data to `data/archive/<seasonId>/`, writes `leagues.json`, starts the data refresh. **Decided** (owner, 2026-12-26): nothing of a season shows on the site before its NBHPA season no. is entered; and past seasons may show under the new name of a league ("not the end of the world"), so the archive does not need to keep the old names.
2. **Leagues in the database: built in the tools** (2026-12-26, `docs/tools.md`): a new league, and names, colours and logos per season, with no deploy. **Left for the public site:** write them into `leagues.json` with the season switch (point 1), and a build that accepts a league with no NBHPA data yet (Draft Récré).
3. **Champions of every season:** the database and the admin have them for every season (2026-12-26). Left: show the past champions on the site (with "Past seasons" below).
4. **League logos uploaded from the admin:** the browser makes the sizes (page, tab icon, app icons), the Worker commits them to `assets/`.
5. **Our lineups and careers on the public site: built, live on ldhml.com since 2026-12-29** (owner, 2026-12-29: "go for live data"; replaces "one small file committed by the admin"). Read live from the tools: `docs/tools.md` "What the public site reads". Decided: players with no NBHPA stats show, captains are marked, no salary, nothing scheduled and no publish button, our copies of the logos are fine.
   - **Checked on Automne 2026 (data of 2026-12-29):** all 43 teams show their exact lineup and captain; 336 places, 70 of them are players with no line in the NBHPA lists of the season (dashes). They are 62 people: the 27 with an NBHPA person number have an id and a page (2026-12-29), and this is automatic from now on; the 35 with no number stay as they are (owner). The NBHPA numbers are the same with and without our data, except one player whose guessed team was wrong. No team of Automne 2026 has our logo: the 15 of Hiver 2027 do.
   - **Left:** a copy of the lineups saved by "Données du site public", for when the tools do not answer; past season pages (frozen: standings, lineups, champions, from Automne 2026).
6. **"Mettre sur le site", guided: built** (owner, 2026-12-29; it holds points 1, 2 and 4): `docs/tools.md` "A season on the public site". Tried on a private copy with the real NBHPA answers for Hiver 2027 (2026-12-29): Rétro, Compé, 3v3 A, 3v3 B and 4v4 B have their teams; Vintage ("3x3 30 ans+") and Récré have none yet and wait.
   - **To decide by an admin on that page:** "La Vieille École" (4v4 B) is perhaps "MBR" at NBHPA; "Iron Boots" and "Jets" (3v3 B) are not there; "Draft Mailloux" is the sixth Compé team at NBHPA and not in the tools.
   - **Left:** the tools keep their own copy of the site's data (`/data/season.json`), so a switch needs one deploy of the tools after it. Better: they read `api/season.json` of the live site.

## The admin laid out like a CRM (owner, 2026-12-26; steps 1 and 2 built, step 3 left)
The rules are in `tools/CLAUDE.md` rule 7. **Built:** the two bars, Accueil with the game nights, Ligues, Saisons, Gestion, settings in a window, champions per season; then the teams (table, or all rosters side by side), the team page, the players of a league, the player panel. **No page for a game** (owner, 2026-12-26: "the current workflow should suffice"): the night, "Alignements", then the guided replacement. **Step 3:** payments in one table with "+ Paiement", and one player list with the salaries of both sections. **Later:** the same pass on the captain site. Also left: the NBHPA number of each league in Ligues ("The admin feeds the public site", 1).
Mockup (private to the owner): https://claude.ai/artifact/MU3dChYQn1mwKScDhiS71J

## Hiver 2027: the two drafts, then the leagues (owner, 2026-12-26)
The owner gave the Inscription workbook of the season (`private/league-files/2027-hiver/`). **The drafts of Rétro (4 against 4) and Draft (3 against 3, "compétition") are on the next Sunday.** **Both lists are in the live season "Hiver 2027"** (2026-12-26): Rétro 90, Compé 40, both drafts in setup. Compé has 5 of its 6 teams, each with its captain. Still to fill in: the sixth team and its captain, the cap of Compé, two salaries (the page shows who), the order of both drafts. The same workbook can be imported again when it changes. How the file is read: `docs/draft.md` "The league's own files".
- **Rétro is complete:** 40 men, 40 women, 10 goalies for 10 teams, and every captain has signed up.
- **The leagues of the season** (from the league's posters, given by the owner; the names there are the ones to use):

  | League | Ours today | Night | Cap |
  |---|---|---|---|
  | Draft Compé 3x3 (`D3C`) | `draft`, renamed | Sunday | to confirm |
  | Draft Rétro 4x4 (`D4R`) | `retro`, renamed | Wednesday | 39 (the league, 2026-12-26) |
  | Draft Récré 3x3 (`D3R`), men, a development league, salaries 1M to 6M | `draft-recre`, new | Sunday | to confirm |
  | Division 3x3 (A) | `3v3-a` | Sunday | 50 |
  | Division 3x3 (B) | `3v3-b` | Sunday | 40 |
  | Division 4x4 (B) | `4v4-b` | Sunday | 55 |
  | Division 3x3 (30 ans+) | `vintage`, renamed | Wednesday | 50 |

  So no league leaves: Vintage gets a new name and Récré is a seventh league. **Both are done in the tools** (names from Hiver 2027 on). The public site still shows the old names, until the season switch.
- **Draft Compé is nearly full:** 40 sign-ups (23 men, 11 women, 6 goalies) and a poster that says "quelques places, hommes et femmes": 6 teams of 4 men, 2 women and a goalie (confirmed by the league, 2026-12-26), not the 8 teams of last season.
- **Logos** (owner, 2026-12-27): the 15 team logos, the two league logos and the logo and background of the Méga Draft 27 are in the tools database (made from the owner's Illustrator files). The sixth Compé team needs its logo when it is known.
- **Hot Wheels replaces the Masters in Rétro** (owner, 2027-01-01): new name, code `HOT`, logo and colour, in Hiver 2027 and in Pratique. NBHPA made it a **new team** (210194, in the same Rétro category 6796; the Masters team of that season is gone). So Automne 2026 keeps the Masters, their code and their stats, and only `teams.prev_team` says that one follows the other.
- **After the drafts: a practice season made from a real one** (owner, 2027-01-01: "a practice season should be able to clone a real season when needed for testing purposes, so we will need to formalize that after we're all set up for sunday"). Today the copy was made once with a script. To plan first (rule 14): what is copied (teams, captains, players, salaries, rules, draft settings), from where in Saisons, and how the copy is made again from the real season.
- **Colours of the names in the lists** (green, orange, yellow): the meaning is not known; ignored for now (owner). Everybody on the list is loaded.
- **The cap in their file is a formula:** the sum of all salaries / the number of teams, + 1 (Rétro: rounded down). The protection list is 60 % of it. It moves with each sign-up, so set it the day of the draft. Idea: show this suggested cap on the draft page.
- **Draft Récré is a new league:** it exists in the tools with its 19 sign-ups (7 with no salary). To come from the league: teams, captains, cap, men per team. Its poster says men, and one woman is on the list. No NBHPA category yet.
- **The other leagues:** the file says who is back by the colour of the team name (green yes, yellow to confirm, red no). Set up later from the season page; the team tabs are not final.

## A new season from the last one (owner, 2026-12-25; plan approved "as a very good starting point", built the same day)
How it works: `docs/tools.md` "A new season". Why: `docs/decisions.md`. Next:
- **The owner reviews the whole workflow of the admin** (his next step; "still a little contrived", 2026-12-26), and the navigation, "a little tricky in spots". The draft page was redone first (2026-12-26): lists and tables, `tools/CLAUDE.md` rule 19. The other pages follow after his notes.
- **Captains in the league's Excel file:** the Inscription workbook marks the captain of each team with a **yellow name cell** (all six leagues, no column says it). The import does not read it yet: captains are marked by hand (the C button). To propose: the import reads the yellow cell, the export writes it.
- Small defect: the ratings export writes a goalie who has no rating as a player.

## Redesign (December 2026)
- **Admin refresh and the playoffs:** fixed and deployed (2026-12-15; cause in `docs/gotchas.md`, "An admin tab keeps old scripts"). Deployed from `main` plus this fix only; the fix is committed on `redesign`, so **do not deploy the tools from `main` before the merge**. Still to see: a real refresh from the admin that saves the playoffs.
- **The public site refresh runs only from admin.ldhml.com (2026-12-17).** The demo published the 17 December refresh with its old steps (no playoffs; only the dates changed). The demo can no longer publish (code on `redesign`; its `GITHUB_TOKEN` secret must be deleted). The real tools need their own `GITHUB_TOKEN` (the owner sets it; see `operations.md`).
- **The live admin is basically empty (owner, 2026-12-15): to tackle soon.** No live season yet (`/api/public/season` answers `season: null`). The refresh then uses the playoff no. of `leagues.json`.
- **One accent for every league?** The owner may decide later (`site/themes.mjs`).
- **Desktop pass (next big step, owner 2026-12-15: "much needed"):** the layouts are phone first; the wide-screen layouts need their own design.
- **The tools' look:** captains and admins move to the new look, but not right away (owner, 2026-12-15).
- **Wordmark:** `assets/logos/wordmark.webp` is cut from the banner picture. A vector or a larger original would be sharper.

## Phase 2: tools for captains and admins (planned)
Goal: fewer admin tasks. Captains act on their own, within limits; admins validate in one step with all the information in front of them.
Roles: **admin** and **captain** only. Players get nothing directly; other roles use the NBHPA system. Keep security and permissions lean.
- **Backend: decided (2026-10-16):** Cloudflare Worker + D1, our own passwordless sign-in (Access free plan is capped at 50 users; 43 teams). Admin area built on branch `admin`, tested locally; deploy steps in `docs/tools.md`. Email: **Workers Paid + Cloudflare Email Service (decided 2026-10-16), set up later**; until then build and test locally (`scripts/tools-dev.bat`). To do at setup: add the Cloudflare email mode in `tools/src/email.js`.
- **Substitute rules:** replacement requests are built (2026-10-16, `docs/tools.md`): cap, age, list, schedule checks. To confirm with the league: the Retro rules (cap sum, ages, goalie age, the age date), the rules of the other leagues, and whether a replacement may come from another team of the same league. Replacing with a player who is not on the list: built ("Joueur hors-ligue", always non-conforming).
- **Imports first (owner, 2026-10-17: a big thing):** the admins already have their own files; the tools prove value only if setup and upkeep are easy. Built: NBHPA teams and schedule. Next: **the league's Excel file** (people, sex, birth dates, salaries, rosters; format to get from the league). Questions for the league: the doc "LDHML tools: questions for the league leadership" (https://claude.ai/code/artifact/42d1c61f-80b7-4ff3-9794-655fcb36b15c).
- **Season setup, sign-ups and payments: waiting on the admins** (owner, 2026-11-20). The owner talks to the league admins first: too many assumptions about who does what, in which tool, from sign-up to the first game. Known so far:
  - **NBHPA cannot start a season:** rosters and payments exist before NBHPA has them. The way in is the league's Excel files or the admin itself; NBHPA ids are linked **later** (match the people and teams of the public site snapshot after a refresh: exact match automatic, doubtful match one click; never a block, never a new NBHPA request). The schema already allows it (`nid`, `nbhpa_team_id`, `nbhpa_game_id` are optional).
  - **Now:** import the current Excel files once, as the baseline of this season (not an autofill of next season). Waiting for the files (personal data: never in git).
  - **Excel round trip:** an export with our id on each row; an import updates a row with an id and creates a row without one, after a duplicate check ("same person as…?"). The export is the failsafe if the tools are down.
  - **Playoff season link (on hold, owner 2026-11-25):** today the admin types the NBHPA playoff season no. on the season (Saisons, Modifier; the admin refresh writes it into `leagues.json`). Finding the no. is the hard part (NBHPA makes the playoffs a separate season, shortly before they start). Idea: a "Trouver" button that reads the NBHPA season list in the admin's browser (`app.php`, action `league_filters`: a new data source, rule 10) and suggests "<season> SÉRIES"; maybe a home warning when a playoff season exists but is not linked. Evaluate with the season setup and import work, once the owner uses the live admin.
  - **One regular goalie per team** (owner, 2026-11-20). A second goalie on a team in the NBHPA stats is a replacement who played for it, never a regular. An import (NBHPA or Excel) must not put such a goalie on the roster.
  - **Payments: built 2026-11-21** (docs/tools.md "Payments"). Still open: the Excel import of the current payments, and what the admins say after trying it.
  - **Today:** one admin, a few files on their computer. Moving to an online sheet (Google Sheets or other) that the tools read and write is an idea, not decided. An xlsx import covers both meanwhile (Google Sheets downloads as xlsx).
- **A draft run by the tools** (later, maybe never): the draft pool (sign-ups with no team) is ready for it. Without it, admins create teams and add players.
- **Our own rank systems:** not defined yet (maybe per league). Draft "salary" and a team salary cap are a core part of the draft leagues. Shape is ready (`rankSystems`, registry `ranks`); no system is declared.
- **Easy-to-query data** (an MCP-like layer): the build already makes a clean people index; a JSON export of it is a small step.
- **Names to decide:** the non-draft section ("Équipes" for now) and the URL of the draft league (`/draft/ldhml/` for now). Both are one line in `leagues.json`.
- **NBHPA permission** matters more before phase 2 goes live (the tools depend on their data).

## Past seasons on the public site (owner, 2026-10-16: wanted "at some point")
A player's performance in earlier seasons, the results of past years. Ready: our person ids stay the same across seasons (`registry/people.json`), and a season's stats are kept at the switch (`data/archive/<seasonId>/`, docs/operations.md). **The careers are in the tools since 2026-12-28** (`docs/tools.md` "The careers"): one line per player, league and season back to Automne 2020, for the admin and the simulation. The public site does not show them yet. To decide: the URLs (for example `/archives/<season>/draft/retro/`), what a person page shows (one line per season: a career table), and whether past seasons also show tools data (salaries, replacements; public or not). Past seasons are frozen: built once, no live polling.

## Possible work
- PWA "Install" button (Android hides "Add to Home screen"). Check offline behavior in a real browser.
- Local clock countdown between polls (smooth game clock without more requests).
- Android app (Capacitor) with local notifications; push notifications would need a server.
- Verify English wording across all views.
- Box scores in `data/` grow every game day; if pages exceed a few MB, split box data into a lazily fetched file.

## Known source limits
See `data-formats.md` (team goals without scorer, penalties without a player, goalie data only when recorded). The source has no birth date or age for players.
