# Decisions and dead ends

## Why a static site with no backend
Goal: lean, cheap, nothing to keep alive. GitHub Pages hosts it. The browser does the work. Live data is read directly from public NBHPA endpoints (CORS is open). The JSON in `data/` is only a cache for speed and as a fallback.

## Why one HTML file per page
No asset paths, works from a file, easy to host anywhere, easy to preview as an Artifact. Cost: duplicated CSS/JS per page. Accepted.

## Why hash routes
GitHub Pages has no server rewrites. Hash routes work on any static host and from a file.

## Why plain JS, no framework
The site is small; the owner is not a developer; fewer tools to break. Files are concatenated into one scope. If a framework is ever used, the usual reason would be one real URL per team/player for search engines (not needed now).

## Why the scraper runs at home
Cloudflare challenges data-center IPs. Confirmed for GitHub Actions runners, a Cloudflare Worker, and a Worker cron. Only residential browsers and a local script pass. So: Windows `refresh.bat` and a planned Unraid script.

## The Cloudflare Worker (dead end)
Plan: a Worker caches NBHPA answers for 10-60 s so 200 visitors cost 1 request. Result: the Worker itself is blocked by the challenge. The code and its hooks (`worker/`, `wrangler.toml`, `LDHML_API`, the `ldhml-api` meta) were removed on 2026-10-15.

## Standings history (dropped)
A history of standings over time was considered and not built. Per-game data in box scores covers the need.

## Cache-first box scores
Problem: per-team splits need box scores of all played games; if the daily refresh is late the stats would be wrong. Decision: the build seeds box scores; the page diffs them against the live schedule and fetches only the gap (max 3 per tick). "Hope for the cache, work with live data." See `live-engine.md`.

## Default scope "main team"
A substitute's stats were combined across teams in the source. The owner prefers to see the person on the main team, with a `SUB:` list. Scope toggle `all` shows the combined line.

## Live status handling
`/livegame_json` gives status `playing`/`over` (seen on real games). Anything not `over` is live. The schedule's running score must not make a game final (see gotchas).

## Poll rates
The owner asked to keep live rates low: 30 s clock, 120 s recap, 5-15 min page data. A 5 s scheduler tick only decides what is due.

## Photos: no
Player photos exist on the official site. Not used: permission risk. Team logos are used (loaded from NBHPA at runtime, not copied).

## No cphjoliette.com
The site must not point to or mention one team's website.

## Official live feed link
Each live game links to `https://admin.nbhpa.com/livegame/<id>` (opens NBHPA's page). The site never fetches it.

## Live UI choices
- Whole top of a live card is a link (the owner found the small link invisible on mobile).
- Finished games of the night collapse in a section **below** live ones.
- Full-screen red live frame on the game page: tried, rejected. Only the scoreboard keeps the red border.
- Mobile: no floating button for the live box score. Same pattern as desktop.

## PWA
Chosen over a native app for phase one: no account, no store. Names "LDHML - <league>". A Capacitor APK is possible later (local notifications possible without a server; live push needs a server, for example on Unraid).

## Language
French default, English toggle, saved in `localStorage`. Replies to the owner are in Simplified Technical English; this is a chat rule, not a site rule.

## Alphabetical team list
The Teams page is sorted by name (not by standings) at the owner's request. Standings stay on the Standings page.

## Two sections: draft leagues and the other leagues (2026-10-15)
The owner wants the draft leagues split from the others "as much as possible": an entry page, then a section page each (`/draft/`, `/equipes/`), then the leagues. Each section has its own player page; links across sections exist only to make navigation nicer. The name "Équipes"/"Teams" for the non-draft section is a working name. Breaking the old URLs (`/retro/`) was accepted (the site was not launched).

## Our own person id, NBHPA id as foreign key (2026-10-15)
A platform for captains and admins needs one record per person. NBHPA `player_id` is a registration (one person can have several); `nbhpa_player_id` (`nid`) is the person. We keep our own id (`L0001`) in a committed file (`registry/people.json`) because there is no backend; ids are assigned on the owner's computer during the refresh, never in CI, so they stay stable. Our own data about people (ranks, later captain flags, sub eligibility) hangs off our id.

## Ranks per position, and our own rank systems (2026-10-15)
A rank only exists per position (skater, goalie). The NBHPA rank is one value per person and position (checked across all leagues). Our own rank systems are planned (not defined yet: maybe per league): `rankSystems` in `leagues.json` declares them per section (optionally per league), values live in the registry. First use: a draft "salary" per player, with a salary cap per team.

## Branch previews on the same Pages site (2026-10-15)
Pages holds one site per repo. Options were: a second host with per-branch URLs (Cloudflare Pages, Netlify), or building every branch into `/preview/<branch>/` of the one Pages site. Chosen: the Pages subfolder. No new account or service, everything stays in GitHub. Cost: each deploy builds all branches (a few seconds each), and previews are public.

## The site is for data nerds; one look for every entity (2026-10-15)
The owner's core principle: only people who love data read a recreational league's stats site. So every piece of data links to its most detailed page, and a league, a team or a person looks the same on every page of the platform. The rules are in `presentation.md`. Team colours and badges moved from `1-core.js` to `shared/look.js` (`LDLook`), so the section pages (and the tools to come) draw teams with the same code as the league pages. The section profile now shows the team badges, full names, games per team, the main team (same rule as the league page, computed at build time from the box scores) and a "Full stats" link to each league page.

## League badge as a container (2026-10-15)
Problem: on a person's section profile, the team badges opened the team pages, but in that context a reader wants the person's stats in the league; plain-text league links looked poor. Idea from the owner: a league badge that contains the team chips. Rule: a team chip always opens the team page (its meaning never changes); the league part opens the league in the current context (on a person: the person's page in that league). Tooltips say where each part goes. Rejected: making team badges open different pages on different pages (harder to learn).

## Tools stack: Cloudflare Workers + D1, our own passwordless sign-in (2026-10-16)
Captain tools need writes, sign-in and stored state. Chosen: one Cloudflare Worker (pages + API) and a D1 database; the stats site stays on GitHub Pages. Cloudflare Access (free up to 50 users) was the simplest sign-in, but 43 teams plus admins can pass 50, and paid seats ($7 per user a month) are too expensive; so we built a small passwordless sign-in (emailed code, hashed storage, strict cookies). Supabase was set aside: free projects pause after a week without activity (off-season). Email: Workers Paid ($5 a month) with Cloudflare Email Service, one vendor (decided 2026-10-16; set up later). Admin and captain areas are kept apart (tables, cookies, sessions, URLs). Every feature is per season and audited. Budget: under $100 a year.

## Replacement requests: one game, checked before they reach an admin (2026-10-16)
A request is one game of one team, one line per absent player; the checks (cap, age, list, schedule, duplicates) are coded one by one, no rule engine (rules change between seasons). Failing requests can still be sent with a note: leagues make exceptions, and the admin decides. Every request goes to an admin for now; auto-approval when all checks pass is a later per-league option. The builder is shared by captains and admins (admins act for captains who are less at ease with tech). The captain area goes straight to the captain's team (owner: most captains have one team; no fussing). The builder is a guided page in four steps with a few suggestions, not a modal or a long form (owner: too cramped, too much). Replacements are always the same sex as the absent player, in every league (owner rule, coded, not a setting). A cancelled request is deleted (it serves no purpose); a refused one stays.

## The tools stand on their own; NBHPA is an optional source (2026-10-17)
Owner: if NBHPA falls through, the league still has a platform for its needs. The tools keep their own schedule, teams, logos, rosters and players; NBHPA brings richer data and easier loading through imports (that only add and update, and never overwrite a correction made by hand). The stats site stays NBHPA-based; later the tools feed it some of their data (regular lineups, salaries).

## One live season; archived = read only; leagues per season (2026-10-16)
The season "en cours" is the reference for the tools, the captains and the public site (owner: a big deal). One at a time; archived seasons are read only (server-enforced); a league can be switched off for a season. The league's season row is the old `league_rules` row, renamed `season_leagues` (owner: rules are per league and season, so that is where it lives). The status is set by an admin, not derived from game dates: leagues work before the first game and after the last one. The public site cannot follow the live season automatically (new NBHPA nos., a fetch from home): `npm run season:check` and a warning on the admin home tie the two together.

## "Déclarer un remplacement", not "demander" (2026-10-16)
The captain does not ask for a replacement: they tell the league. The admins validate it (they make sure no other team is wronged by an invalid player). The words follow: Déclarer un remplacement, Mes remplacements, Remplacement no N, À valider / Validé / Refusé, Valider (admin). In code and in the database the table keeps its name (`replacements`, a "request" in comments).

## One sign-up entity per league, not a draft pool (2026-10-17)
Team leagues join as a team; draft leagues take people one by one until the places are full (places per team include the captain). A draft-only pool would hold the same fact as "this person plays in this league this season" for half the leagues. One table (`league_players`) for all leagues answers it everywhere: team leagues write it with the roster, draft leagues through an admin's sign-up. A person in both draft leagues has two rows. Salaries stay per section (owner: the purpose of a section); replacement players have no sign-up (owner: they only need to be known, with a salary). The tools are never public: admins enter sign-ups.

## Sign-ups without limits; light for the admins (2026-10-17)
The first version had places per team, a waiting list and statuses. Dropped the same day (owner): limits are a problem waiting to happen, and admins manage that themselves. A sign-up is there or not. The draft pool exists only so the tools can run a draft later; without it, admins create teams and add players, as before. General rule from this: a robust, business-like system can rub admins the wrong way through technical rigidity, so prefer warnings to blocks, and imports (NBHPA, the league's Excel file) to typing. The value of the tools depends on easy setup and upkeep.

## The admin: context first, not function first (2026-10-17, branch admin-context)
The first admin had function tabs (Équipes, Calendrier, Remplacements, Joueurs, Configuration) with the context as a filter (a scope bar: season, section, league). The owner found it flattened: admins think "I work on Retro", then "what is there to do". The admin now follows the public site: LDHML > section > league, each level with its own tabs, and a context bar with a switcher. What a section shares (the player list, salaries) lives at the section; what a league owns (schedule, teams, replacements, rules) lives in the league; seasons, leagues on or off and captain accounts live at the LDHML level. One flattened view stays on purpose: the home queue of replacements to validate. Built on its own branch so it can be rolled back; the owner said the scope bar may not be the last word ("try it, tweak after").

## Games read "vs", never "at" or home/away (2026-10-18)
Every LDHML game is played at the same place (owner), so home and away mean nothing to the players. Game lines in the tools always read "<date> · <time> · vs <team>". The schedule still stores away and home (NBHPA sends them; the order may matter for score sheets).

## The stats site refresh runs in the admin's browser (2026-10-30)
The owner wants to refresh the public site without running a script. The Worker cannot read NBHPA (Cloudflare is blocked, hard rule 1), so the admin's browser does it, like the stats site already does for visitors (CORS is open). The steps are one shared file (`shared/refresh.js`) for the script and the page, so they never drift apart. The Worker holds the GitHub token and checks every file again before the commit: a browser could send anything, and the repo is public. The token is a fine-grained token on this repo only. Dropped: a GitHub token in the browser (anyone signed in could read it), a Worker cron (blocked by NBHPA).

## ldhml.com on Cloudflare; GitHub Pages is staging (2026-11-20)
The owner bought ldhml.com (Cloudflare) and wants the public site there, with GitHub Pages as the dev/staging copy. The live site is a small Worker with static assets (`live/`), deployed by the same "Refresh and publish" run as Pages, from the same build: staging and live never differ, and the data refresh reaches both. Kept on Pages: the branch previews. The tools moved from the planned `app.<domain>` to one address per area (admin.ldhml.com, capitaine.ldhml.com), served by the same Worker: a captain never lands on the admin sign-in, and each area has its own cookies. Sign-in emails: Cloudflare Email Service (decided 2026-10-16), no other vendor.

## The playoffs sit with their season, from their own NBHPA season (2026-11-25)
The owner: "playoff is part of the season story, and it needs to sit alongside it, with a bit more presence"; "a small extra set of games framed as playoffs", no custom bracket (this year's format is unusual). So: one league page, a "Séries" page and tab, the playoff games in the schedule, home and live with a label, team and player pages with season, playoffs and total side by side. Season standings and stats never count a playoff game. Playoff numbers come from the box scores (every team, substitutes included) so they work live with one extra request (the playoff schedule). Considered and dropped: a separate league page per playoff season (teams would lose their continuity), and NBHPA's `app.php` (`isPlayoff` filter; a new data source, rule 10). The NBHPA playoff no. is set in the tools (an admin option) and written into `leagues.json` by the admin refresh.

## Payments: the league price is not per season; an inscription carries its own terms (2026-11-21)
Rule 2 asks a `season_id` on every feature table. `league_prices` has none on purpose (owner: "a league setting… we can just toggle it when we need it, and look at the state of the setting when applying changes"). What must not move is on the inscription: its amount and its number of seasons are copied when it is made or changed, so a later price change never rewrites what someone owes. `inscriptions` keep a `season_id` (their first season). A multi-season plan is one inscription with one amount (partial payments against it), not one row per season: splitting partial payments across seasons was the headache the owner wanted to avoid.


## The Dek Mixte redesign (2026-12-15)
From the wireframe in `docs/redesign/`. The owner decided:
- **The whole site gets the new layout**: the six leagues, the section pages and the entry page.
- **Dark only**, as in the wireframe. The light look, the dark toggle and the "Thème" button are gone.
- **One accent colour per league for now.** "We might go for just one for all, but not yet": the accents are one small table (`site/themes.mjs`).
Choices made during the work (the owner can change them):
- Game lists: the whole row is one link to the game. The team names in it are not links (an exception to rule 7).
- The Teams page (alphabetical cards) is merged into the standings. `#teams` still works.
- Joueurs, Gardiens, Meneurs are one "Stats" page with three segments. This replaces the "Statistiques" menu of 2026-11-25.
- "Séries" is in the phone tabs too, during the playoffs (owner, 2026-12-15: "must be in the mobile menu").
- "C'est moi" keeps the player in the browser only. No account, nothing is sent. Linking and unlinking happen on the "Moi" page only; the home page has a small banner that can be closed (owner, 2026-12-15: less invasive).
- **Words: this is ball hockey.** Never "patineurs" or "skaters" in a visible text: "Joueurs" / "Players" (owner, 2026-12-15). The code keeps `skater` as a name.
- The Teams page merged into the standings: approved by the owner (2026-12-15).
- **The home page is short** (owner, 2026-12-15: "there's too much stuff", "I don't know what I'm supposed to be looking at"). It answers two questions: my next game, and what happens in the league now or just before. The standings, the leaders, and the personal ranks left the home page. The ribbon stays on every page, the home page too (owner: "it needs to always be available"); it may repeat the games of the page. Information density is for the pages people choose to open.
- **The closing band says "Ta ligue, ton sport, ta gang"** on every page, all year (owner, 2026-12-15). "La course au championnat" was a promo line for the new look: do not bring it back.
- **"En direct" stays a menu item, always** (owner, 2026-12-15). The wireframe had removed it (D3); the owner wants it back, on top of the red marks in the ribbon and on the home page. Phones: seven tabs during the playoffs, each as wide as its word.
- **Season and playoffs are a switch, not a stack** (owner, 2026-12-15: the playoff tables at the bottom are "confusing" and "overload the page"). This replaces the side by side tables of 2026-11-25 on the team page. The player page keeps one small season / playoffs / total table, in "Total".
- **Team and player pages also offer season + playoffs added ("Total"), and start there during the playoffs** (owner, 2026-12-15). Not the Stats pages: the season standings, leaders and tables still never count a playoff game.
- **No disclaimer footer and no points chart** (owner, 2026-12-15: "pointless"; the league menu already has the links).
- **"Équipe principale / Toutes les équipes" is gone** (owner: its purpose is not clear). Team page: "Réguliers / Remplaçants". Stats and player pages: "Inclure les matchs comme remplaçant", on or off.
- **Champions are picked in the tools** (owner, 2026-12-17: NBHPA has no way to give them). They reach the site through `leagues.json` (a commit from the Worker), like the playoff season: the site makes no request to the tools, and works with a minimal tools setup (one season row). **Our database holds them for every season** (owner, 2026-12-26: "should live in the database, and the public site should use it from there"); `leagues.json` is the published copy for the season on the site.
- The tools (admin, captains) keep their own stylesheet, `tools/site-classic.css` (a copy of the old CSS), so a site change never breaks them. **Restyle (owner, 2026-12-17: "just the styling, no layout/functional changes yet"):** the tools now take the Dek Mixte colours (the site tokens mapped to the old names in `:root`), the fonts (Saira italic 900 for titles, Inter for text), dark only, and the slanted stripe under the top bar. The layout and the classes did not change.

## The draft night in the tools (2026-12-25)
Details: `docs/draft.md`.
- **The admins' own files are the truth** (owner): "we have Excel files of the league admins that are actually the source of truth for our records". NBHPA lacks some players. Rosters and draft lists are the league's own. An import replaces what we have; NBHPA only gives a link (its number) and past numbers.
- **The owner gives and checks each file.** Nobody takes a league file from a computer folder on their own. Tests use invented players.
- **Two pages by private link: a second exception to "never public".** The projector page must open on any computer and on the players' phones with no sign-in. It is read only, with names, positions and picks. The captains' view (with the salaries) uses its own key, because captain accounts are not in use yet.
- **A pick writes the roster at once.** No second step to create the teams after the draft.
- **Trades are their own record, not edits of the picks,** so that the history is right and a trade can be undone.
- **Never stuck during the draft** (owner): every pick, player and trade can be corrected at any time, in one or two taps. **Except the order: locked once the draft has started** (owner, 2026-12-26): only trades move a pick. It keeps the night clear and the code simple. The list of situations is in `docs/draft.md`.
- **Captains and protected players are the same thing in the data:** on a team without a pick, with a reason (`hold`). So the protected players of the next seasons need a page for the captains, not a new model.
- **The captain is the owner of the team** (owner, 2026-12-25): flagged on every draft page. The players added after them are protected players.
- **The big screen shows what each team costs so far** (owner, 2026-12-25), also when the salary of each player is hidden.
- **Captains announce, league admins enter** (owner, 2026-12-25): on the draft night the captains say their choices and trades out loud, NHL style, and an admin captures them; then they go on the screen. The captains' page stays read only. Captains who send their own moves: not built. If it comes one day (a draft that is not live), it is behind a switch, off by default, and an admin still confirms each move.
- **Rules warn, admins decide** (owner, 2026-12-25): "it shouldn't block". The cap and the men and women per team are league settings per season; the person who enters the pick or the trade sees the warning and can still confirm.
- **No clock by default** (owner, 2026-12-25: "I don't know if we want to have a clock"). It stays one switch away.
- **The draft order is a pattern, then free:** three usual patterns and a direction per round make the whole order, with a preview; every pick can then be changed by hand. No order rule is fixed in the code of the draft itself: it only reads the list of picks.
- **The league's Excel files stay the format** (owner, 2026-12-25): the admins may go back to them if something goes wrong, so the tools read them as they are and write the same layouts back. A new format of our own was proposed and dropped.
- **The admin feeds the site by commits, not by live requests** (2026-12-25): the owner wants seasons, league ids, champions and logos to live in the tools database. The database is the source; `leagues.json` becomes its published copy, so the site stays static, fast, and independent of the tools.
- **The ratings list (`ratings`) is not per season, on purpose:** the league keeps one evaluation list and corrects it over the years. The salary of a season is copied to `section_players` at the sign-up, so a later correction does not change a past season.
- **Unused parts are hidden, not removed** (`features`: replacements, calendar, payments, captains; off by default, super admins switch them). **Not per season, on purpose:** it says what the admins use now, not season data. Hidden only in the admin pages: the API and the data stay. **Payments are off for everybody** (owner, 2026-12-25): the captains' API sends no payment data while the switch is off, and the address of the admin's Paiements page opens the league's overview.
- **Sign-ups by import still create the inscription** (what the player owes) even with payments hidden, so nothing is missing when payments are switched on.
- **A new season copies nothing on its own** (owner, 2026-12-25): "it needs to be controlled per league and when it is useful for the user. Not a ton of options that show up when activating a season". So the form has two fields, and last season stands beside the new one while it is prepared. A first version with choices in the form was dropped.
- **The order of the seasons is a number the admin gives, not read from winter, summer or fall** (owner, 2026-12-25): the league can change its calendar or its names and nothing breaks. "Last season" is the one before in this order, never the last one created.
- **The draft page is a workspace, not a list of steps** (owner, 2026-12-26: "a better tool first than a good-looking one", "just a list"). The first version put eight cards in one column and showed the teams in three columns of cards with arrows. Now: a list to drag on the left, tables in tabs on the right, rare actions in a menu. Kept because the owner likes them: one row per round with all the teams, "Remplacer l'ordre", the team icons. The mouse drag is our own small code (pointer events), no library.
- **No fourth season status** (2026-12-26): the owner asked for a state to prepare a season while the public site still shows the last one. The status `upcoming` is that state; it only was not clear ("À venir", now **"En préparation"**, his word), and the admin always opened on the current season. So: clearer texts, and the admin remembers the upcoming season in use.
- **Goals against per game, not the save percentage** (owner, 2026-12-26: "shot data isn't captured well"). Checked on the season so far: goals against equal the final score in 304 of 312 goalie games; four of the six leagues have almost no saves recorded. The shots and saves of a goalie are gone too ("it shouldn't be reflected at the goalie level"); they stay on the page of a game. Rule for every page: `docs/presentation.md`.

## The admin: two bars and tables (2026-12-26)
Owner: "it's too happy with big cards", "a more CRM-like layout would give us better control". The league admins work in Excel today. A clickable mockup was shown and approved before the build.
- **Two bars instead of three levels.** One bar never changes; the second one says where you are, with a switcher at each step. "Configuration" was a place where everything ended up: it is now Ligues, Saisons and Gestion, and a league's settings are a window over the page.
- **The game night first.** Replacing players for a night is the most frequent work, then the payments. So Accueil shows them with their buttons, and a league opens on its games during the season.
- **Cells edited in place, saved at once, with "Annuler".** No edit mode on these tables: a mistake is undone in one click.
- **Champions: a pick never removes another one.** The first version wrote the list of the tools over the list of the site. The database had none, so one pick would have removed five champions. The six of Automne 2026 were copied into the database, and the write now merges.
- **No page for a game** (owner, 2026-12-26). It was in the mockup; the night, "Alignements" and the guided replacement already do the work.
- **Names in white in the tables.** With thirty names on a page, a pink link on each one hides what matters (orange = missing, red = over).
- **A trade during the draft stops everything until an admin clicks** (owner, 2026-12-26: "we need to be given control for it to move forward so the timer doesn't keep going or just restart without warning"). Before, the trade showed for 12 seconds while the clock went on, and a traded pick on the clock got a full clock by itself. No new column: `announce_trade` with no `announce_at` means "on hold".
- **The import page finds a league's list by the title inside the sheet**, not only by the tab name: the league renamed its tabs for Hiver 2027, and the Rétro import would have opened the Draft list.
- **The name of a league belongs to a season** (owner, 2026-12-26: "rename/rebrand"). One name per league would have changed Automne 2026 and its champions too. A name counts from a season on, so it is typed once. The code of a league never changes: every table uses it.
- **Our own logos live in the tools database, not in git** (owner, 2026-12-27: "official ways of storing logos"). The NBHPA ones are small. An admin must be able to change one without a deploy, and the repo is public while some team logos are known brands. No file storage (R2) to set up: about 20 small pictures a season fit in D1.
- **The table `images` has no `season_id`:** a picture belongs to nothing by itself. What uses it (team, league, draft night) is per season, so an old season keeps its logos.
- **The browser makes the sizes, not the Worker:** no image library to run, and the admin gives any common file. An SVG is accepted but stored as WebP, because an SVG can hold a script.
- **The simulation of a draft runs in the captain's browser, not on the server** (owner, 2026-12-27: "100% solo for one captain to try stuff out"). A second draft on the server would need its own code, reset and clean-up, and could be mixed up with the real one a few days before the night. The price: captains cannot play one simulation together, and the admins do not see them.
- **The stats rank of the simulation: last season and three older ones, for Rétro and Draft only** (owner, 2026-12-27: "go 3 seasons back where available. Since it's only for drafts now, only those 2 is fine"). Été 2026, Hiver 2026 and Automne 2025 were read once from NBHPA and are kept in `tools/sim/`: the limits on NBHPA are there "to avoid dependency, not that the data is off limits". With them the rank of Compé follows the salaries better (men .54 to .70, women .45 to .55), Rétro about the same; only four more Rétro players get stats, because the 27 others did not play in these two leagues. Not in the rank, on the owner's request: the last five games and the NBHPA rank.
- **The careers: one summary line per player, league and finished season, in our database** (owner, 2026-12-28; `docs/tools.md` "The careers"). This replaces "no backfill" (2026-10-16) and "older seasons only for the simulation" (2026-12-28). Every line of our leagues is kept by NBHPA number, not only those of our players: about 9,000 short lines, and a player who signs up later has their career with no new read. `stat_lists` and `stat_lines` have no `season_id`: most of these seasons are older than the tools; they are tied by the NBHPA season number and the order (`seq`).
- **The value of a player: 100 = an average player, made by the server from the careers** (owner, 2026-12-28). It replaces the mix of metrics that the simulation computed in the browser (points, goals against, wins, games played, each as a place in the group). One number is easier to explain and the admin can show it too; on the Rétro list men moved by about 1 place, women by 1 or 2, goalies not at all. **The weights were tested on the past seasons** (841 cases of Rétro and Draft, predict the next season from the ones before): the ones we had give a correlation of .73 for players, the best other mix .74, this league only .72, every league the same .72, last season only .71. So they stay. For goalies it is about .2: goals against depend on the team, so the page says that it is only a hint. Not stored in the database: made in one read, and always up to date.
- **The stats rank since 2026-12-28:** a playoff game counts as a season game, the league of the draft counts the most, and every LDHML league is read, not only Rétro and Draft. The comparison with the league average stays (owner: "a nice way of evening things out across our leagues").
- **The simulation is a guest, on a page of its own** (owner, 2026-12-28: "it acts like its own application", "they never overlap functionally"). The first version was a mode of the captains' view: the two looked the same, its older seasons were in the answer of the real draft and in the people list that the import of the admin matches against, and 100 people who only played then had an id in `registry/people.json`. Nothing was linked to them and the public site did not change. Now: `draft.ldhml.com/mock/`, its own files, one address for its data. **Its page code is a copy, not shared,** because it may go away or move: to delete it must never touch the draft. The price: a fix of the draft page that is useful there is made twice.
- **Before the start, the order is not sent to any public page** (owner, 2026-12-28). To hide it only in the page would leave it in the answer of the server.
- **The big screen has no top bar and is built around the art of the night** (owner, 2026-12-27, mockup B). The bar "Repêchage" said nothing useful; its place went to the logos. The extra information went only into the empty space around the clock.
- **The movements play even when the computer asks for less motion** (2026-12-27): Windows with its effects off is common on a projector laptop, the owner's computer included, and the screen is a show. The button ✦ turns them off. A phone and the captains' view have none.
- **The captains' view is a list first on a phone** (owner, 2026-12-27): the earlier page showed the clock, the team and the filters before the first player.
- **The draft had to feel immediate** (owner, 2026-12-27: clicks took several seconds, the big screen up to 10). Measured: about 17 questions to the database one after the other, each a trip from Montréal to Newark, 1.2 to 2.7 s per answer. Now: the Worker runs beside the database, one group of questions, the clock buttons work on the page first, and the tabs of one browser talk to each other. No live connection (WebSocket): one short question per second is enough and cannot break on the night.
- **The action bar of the draft is one line** (owner, 2026-12-27: "a mess"): icons for the clock, small buttons, no "Au tour de". "Passer ce tour" is in "Plus", because a skipped pick almost never happens.
- **A trade in the last events says what each team gives,** in short ("CAL → #18, #23", the logo is beside it), and a traded turn to come shows the logo of the team it came from (owner, 2026-12-27).

## The captains send their draft picks (owner, 2026-12-27)
- **It replaces "captains only announce"** (2026-12-25). The host must only confirm with the captain and click.
- **A 4-digit code, no accounts, no limit on the tries.** The code opens a list of players and salaries that are public anyway, and a pick only counts when an admin presents it. Everybody at the arena shares one internet address, so a limit per address would lock out the captains, not a joker. The off switch and "Nouveau code" are the answer if somebody plays with it.
- **The clock stops when a pick comes in** (our proposal, accepted): the captain did their part; the walk to the stage does not count.
- **The big screen is published per draft, by an admin** (off by default), so a rehearsal never shows on ldhml.com.
- **draft.ldhml.com is the same Worker as the tools**, not the public site: one database, one deploy. It answers the public API only.

## The league's data from its files (owner, 2026-12-29)
- **A tool on the owner's computer, driven by a skill, before an import page.** The files are few, their colours carry meaning, and half of the updates come as a sentence. The changes still go through the API of the admin, on a copy, so no second set of rules exists.
- **The rating scale is code, not a table per season.** It is one list of the league that does not change with the season, and nothing is computed from it: it suggests a value for an empty cell. The league's hand-set salaries stay the truth.
- **`to_confirm` on the team, not a list of statuses.** A team that does not come back is not created; a team that is sure needs no mark.
- **The birth year alone decides the age.** One rule for every league, no setting to explain.

## The public site reads our data live (owner, 2026-12-29)
- **It replaces "the admin feeds the site by commits, not by live requests"** (2026-12-25) for the lineups, captains, team names, logos and careers. A copy needs something to send it: the owner wants nothing scheduled, and a publish button is one more task for the admins. The page already works this way with NBHPA. The price: these parts are missing while the tools are down; the page is then what it was before.
- **The page asks for its own season, by the NBHPA number,** not for "the current one". Otherwise "Mettre en cours" in the tools would put the lineups of the new season on the pages of the old one.
- **A season in preparation is never sent,** so the drafts stay private.
- **Dashes, not zeros, for a player with no NBHPA numbers.** Measured on Automne 2026: 70 of our 336 roster places are players with no line in the NBHPA lists of the season (34 of them do have an NBHPA person number). One team of 7 has 6 such players, and its game sheets show 1.7 players per game. They played; NBHPA did not record them.
- **A substitute is somebody on no lineup of the league.** The guess by games called 233 of them regulars.
- **The answer is written field by field, and a test compares all of it.** A list "without the private fields" would leak the next field somebody adds.
