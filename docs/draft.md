# The draft night

Built 2026-12-25 (owner: "the strict requirement is making the draft possible"). Admin page to run it, a public page for the
projector and the phones, and a captains' view. The result is the team rosters.

## How to use it (admin)
League page of a draft league → **Repêchage**. One work page, the same frame before, during and after the draft (owner, 2026-12-26: "a better tool first than a good-looking one"):
- **Top bar:** the season, the state, the big screen, the captains' view, **Plus** (everything used now and then) and one main button.
- **Left:** a list. Before: the order of the teams. During: the coming turns.
- **Right, in tabs:** Rondes (one row per round), Joueurs, Équipes, Historique. On a phone everything is a tab.

**To prepare** (any order; the line under the title says what is there and what is missing, and each warning opens its list):
1. **Season.** Choose the season to prepare. Leave it "En préparation": it does not have to be the current one, nor exist in NBHPA. Its teams come from the Équipes page ("Dernière saison").
2. **Team rules.** The salary cap, and the number of men and women per team, the goalie not counted ("Modifier" opens the league's settings). Empty = no check.
3. **Joueurs.** "Importer" the sign-ups (below), again each time people sign up; "+ Ajouter" for one person. The **pool** ("À repêcher") is everybody signed up in the league with no team. Search, filter (men, women, goalies, no salary, no sex), sort by a header; touch a line to correct it. Plus → "Reprendre les joueurs d'une saison": the players of a past season, with their salaries.
4. **Équipes.** One line per team: captain, protected players, men, women, goalies, payroll, room left. The captain is the owner of the team (owner, 2026-12-25). "+ Capitaine", then "+" for a protected player; or from the import (EQUIPE and CAPITAINE columns). Both are on the team from the start: not in the pool, and their salary counts. The arrow opens the players of a team.
5. **Ordre.** Drag the teams (mouse: anywhere on the line; finger: the grip; keyboard: up and down on the grip), or at random; the number of rounds and their direction. Rondes shows the preview, nothing is saved before "Créer l'ordre" or "Remplacer l'ordre"; tap a round to turn it. Directions: **a snake, every other round bottom to top (the default; owner, 2026-12-27: "enforce the same style (snake draft)")**, round 2 bottom to top and the others top to bottom, always top to bottom, or round by round. In the saved order, tap a pick to change its team, swap, insert or remove it, or drag it with the mouse. Plus → "Importer un ordre" reads a file (template given).
6. **Plus → Affichage, horloge et liens.** A clock per pick (**off by default**), the salary of each player on the big screen (**on by default**: the salaries are ratings to balance the teams, everybody must see them; owner, 2026-12-27), the captains' picks (on by default), the public big screen (off by default), the captains' code and the links.

**The night:** "Démarrer". A captain sends a pick with their phone: a green card shows at the top, "Présenter" makes it official (next section). Or touch a player, confirm. The public page shows the pick. "Prochain choix" shows the next team and starts its clock. With a clock: Pause, "+1 min", "Repartir l'horloge". Time over: nothing happens by itself. At the end: "Terminer". The rosters are normal rosters: change them on the Équipes page. Plus → "Rouvrir" puts the draft back live. The list downloads as CSV.

**Start over: Plus → "Recommencer à zéro", in every state.** With picks or trades made (also in a finished draft, with a stronger warning): all of them are taken back, the players return to the pool, the teams, captains, players and the first order stay. Before any pick: the order is cleared.

## A mock draft with real players
Do it in the season to come, before the real list is ready:
1. Players step: "Reprendre les joueurs de" last season (or import last season's file). Set the captains and the order.
2. Run the draft on the projector.
3. "Recommencer à zéro": the picks and trades are taken back.
4. "Vider la liste des joueurs" (only for a season to come, with no pick made): everybody leaves the list, the captains too. The teams, the rules, the order and the people's records stay. Then import the real list.

## The simulation: a captain practises alone (owner, 2026-12-27)
"The goal is 100% solo for one captain to try stuff out", "for them to play all roles and see how a draft could play out". **A page of its own, https://draft.ldhml.com/mock/** (owner, 2026-12-28), with the same 4-digit code, **only while the draft is in preparation**. The draft page has one small link to it before the start. Every draft has it; no switch, nothing to clean before the night.
- **It is a guest** (owner, 2026-12-28: "very well sandboxed", "it acts like its own application"). Its own folder (`tools/public/mock/`: `engine.js`, `app.js`, `app.css`), its own address for the data (`/api/public/sim`, `src/sim.js`) and its own look (amber, no art of the draft night). The two pages share no page code, on purpose: `app.js` and `app.css` began as copies of the draft page, so a change of one never breaks the other. Parts, rules and how to remove it: `tools/sim/CLAUDE.md`.
- **It never writes to the server.** It asks once for the players and the teams, then plays on the device; one short question a minute: did the real draft start? It never gets the real order, a pick or a trade: only the direction of each round. A test fails on any write.
- **The pages look like the real ones:** the players, my team, the teams, the history, and the big screen ("Grand écran"). The band "Simulation" is always there, with "Quitter" (back to the draft page). When the real draft starts, the band says so, with the way there; a new visit then says that the simulation is closed.
- **The other captains: automatic or by hand** (owner). Chosen at the start, and changed at any moment with "Autres : auto / à la main". Automatic: they pick one after the other; "À mon tour" goes there at once. By hand: the captain plays every team. "Choix auto" makes one pick.
- **Trades** between any two teams, always accepted (never the captain of a team). **"Annuler"** takes back the last thing the captain did, with what the page picked after it. "Recommencer" goes back to the first page.
- **Order:** the teams are drawn at random for **each** new simulation, also when the league has saved an order, because the league draws it live on the night (owner, 2026-12-27: "redraw the order but keep the draw order setting"). The directions of the rounds are those of the saved order, else a snake; each team gets the picks it needs. The picks traded before the draft are not in it (owner, 2026-12-28: nothing of the real order there).
- **Kept on the device** (`localStorage`, `ldhml-draft-sim-<draft>`): the order and the steps, never the state. The state is made again from the real list each time, so a corrected salary or a new player shows at once. A step that is not possible any more ends the replay there.
- **What makes a good pick is declared** (owner: "declaratively"): `METRICS` (points per game of the season, playoffs; goalies: goals against per game and wins; games played), each with a weight, and `PICK` (salary, stats, the last ones at a salary, luck, the cap). **At the same salary the best stats always win; a player with no stats comes last at that salary** (owner). Never shots or save percentage. Add a metric: one line in `METRICS` and its text `y_<key>` in `mock/app.js`, fr and en.
- **The stats rank, "Femme n° 3"** (owner, 2026-12-27: "a rank for each player based on their data for that type of activity", offered in the simulation): the place of each player of this draft in their group (men, women, goalies), from the same declared metrics (`marks` in `engine.js`). Each league is first compared with its own average. Games in the format of this draft (`FORMAT`: 3 or 4 a side) count for 1, the others for half. The playoffs of last season count apart. **Three older seasons** (Été 2026, Hiver 2026, Automne 2025; Rétro and Draft only, `tools/sim/`; asked at `/api/public/sim` when a simulation opens) count for .5, .35 and .25 of a game (`PAST`), each compared with the average of its own league and season. **Fewer than 3 games (every league and season together): no rank** (`MIN`; owner, 2026-12-27, "as a failsafe"), and at the same salary the page picks them with the players who have no stats. **Never the last five games or the NBHPA rank** (owner, 2026-12-27). "Trier → Rang stats" sorts by it. It never changes a salary and is not the NBHPA rank. **The numbers behind it are on the page** (owner, 2026-12-27: "see the player by those numbers instead of just ranked"): in the simulation the list shows games, points per game, playoffs, goals against and win %, every league and season together ("dernière saison : Hiver 2026" when there is nothing newer), and sorts by each one; the player window starts with a table of each number, its place ("n° 5 sur 26") and its weight. The real captains' view keeps its own columns (this league only). A draft league that is new needs its line in `FORMAT`.
- **It says why:** each automatic pick shows its reasons, and on my turn "Suggestions" gives the best player of each group that the team still needs. Suggestions are in the simulation only, not on the night.
- A cap that is almost used: Rétro 2027 has 388M of players for 390M of room (10 teams at 39M), so one or two automatic teams end 1M or 2M over. That is the league's numbers, not a fault.

## The captains' picks (owner, 2026-12-27)
"It's a very low risk situation, so security will be minimal." The captains send their picks; trades stay with the admins.
- **One address, https://draft.ldhml.com/** (`DRAFT_URL`, the same Worker): a box for the **4-digit code** ("like Kahoot"), and one button per published draft for its big screen (`#ecran-<league>`, for the TVs). `#1234` is the code in a link. Only `/api/public/` answers on this address. The long links (`/draft/#<key>`) work on every address of the tools.
- **The code** (`drafts.code`, one per draft) opens the captains' view of its draft (`POST /api/public/draft/code` gives the `captain_key`). The admin bar shows it; a click copies the link and the code. "Nouveau code" also changes the key, so every captain must come in again; the big screens go on. The phone keeps the drafts it opened ("Continuer : …"). The code is never on a public page.
- **The captain** chooses their team once, then "Soumettre" shows on every free player, and in the player's window, only while their team is on the clock. A question shows the team after this pick, with the warnings (never a block). Until it is presented they can send another player, or "Reprendre".
- **Nothing is picked** by a submission: `sub_*` on the row of the draft, one at a time. It counts only while that pick is on the clock, for that team, with that player free: a trade, another pick or an undo makes it void. Only the admins and that team see it (`&t=<team>` in the question of the page); the big screen and the other teams never do.
- **The clock stops** when a pick comes in, and goes on where it was when the pick is taken back or refused (`sub_ran`; a clock that an admin had stopped stays stopped).
- **The admin** gets a card at the top of the page: "Présenter" (one click: the normal `pick`), or "Refuser" (`refuse`; the captain is told). An admin can always pick by hand.
- **The off switch:** Plus → "Fermer les choix des capitaines" (`captain_picks`). The captains' page stays, read only; it says to tell the pick to the host. What was already sent can still be presented.
- **On ldhml.com:** a draft with "Grand écran public" on (`drafts.public`) has a button on the home page and the live page of its league (`askDraft` in `site/js/3-live.js`: one question per page to `GET /api/public/drafts`; no answer, no button). It also fills the list of draft.ldhml.com. Take it off when it is not useful any more.
- **Known and accepted:** anybody with the code can choose any team and send a pick for it. The admin checks with the captain before "Présenter".
- **"Mode présentateur"** (owner, 2026-12-27), a button on the admin draft page: `#/<section>/<league>/draft/presenter`, for the phone of the person on the stage. An admin account, the same data and the same steps as the full page (`hostPage` in `admin/draft.js`, classes `dr-h…`), it covers the whole screen: the team on the clock with its logo and its captain, the round and the pick, the pick they sent (name, salary, numbers to read aloud, warnings), and **one big button** at the bottom: "Présenter", then "Prochain choix". No pick came in, or another one: "Choisir un joueur" (a search), then the same button. "Refuser" and "Annuler ce choix" are small, above it. A trade on the screens shows with its "Continuer". Making a trade, and what is rare, stays on the full page. The button does nothing for 0.7 s after the page changed, so a double tap never skips a pick; the phone's screen stays on. **The top bar is the clock and its buttons only** (owner, 2026-12-28: any text there breaks it on a small phone); no "Ensuite", and no button to leave: the browser's Back does it.

## When something goes wrong
The rule (owner, 2026-12-25): "we need to be able to react to any weird situation that happens during the draft and not be hamstrung by the tool". A new feature of the draft must keep this true, and a new case goes in this table and in `test-draft.mjs`.

| Situation | What to do | API |
|---|---|---|
| Wrong player confirmed just now | "Annuler ce choix" | `undo` |
| Wrong player on an older pick | "Modifier" in Historique, or touch the pick in Rondes: choose the right player. The team of a pick does not change here: that is a trade. The clock and the team on the clock do not move. If the player was traded since, the right one takes their place on the new team | `fix` |
| A pick to take back later in the draft | Undo it: that turn is then the current one. "Passer ce tour" to fill it later | `undo`, `pass` |
| A team picks out of turn, or a turn was passed | Touch the pick, "Choisir maintenant" | `pick` + `pick_id` |
| The order is wrong, or a pick is missing or too many | Before the draft: Rondes. After "Démarrer" **the order is locked**: make a trade. No pick made yet: Plus → "Retour à la préparation" | `trade`, `status` |
| Players left after the last round | "+ Ajouter une ronde" (only when every pick is made) | `round-add` |
| A late player, or one missing from the list | Joueurs → "+ Ajouter" (known people are recognized) | `import/players` |
| A wrong salary, sex or position | Touch the player, "Modifier ou retirer ce joueur" | `import/players` |
| A player does not come any more | The same, "Retirer de la ligue" (drafted: undo the pick first) | `leave` |
| A player goes to a team without a pick | The same, "Placer dans une équipe sans choix" | `place` |
| A trade, before the draft or during it | Rondes: touch the pick, "Échanger ce choix". Équipes: open the team, "Échanger" on a player or a pick. Or "Échange" in the bar, Plus → "Faire un échange". Players, coming picks, or both; any pick, not only the next one. Announced on the pages | `trade` |
| People missed the trade | Historique → "Annoncer de nouveau" | `announce` |
| A trade was wrong | Historique → "Annuler" on the trade. If something of it moved since: make the opposite trade | `trade-undo` |
| A trade is just made: when does the draft go on? | When you click. The trade stays on the screens and the clock is stopped. "Reprendre" (the time that was left) or "Repartir" (a full clock), in the window or in the bar | `continue` |
| A team needs more time | "+1 min" (also when the time is over, or paused) | `clock` (`add`) |
| The clock is a problem | Pause and restart in the bar; Plus → "Affichage, horloge et liens": the seconds, or no clock at all | `clock`, `options` |
| The captains' picks cause trouble | Plus → "Fermer les choix des capitaines": you enter the picks as before | `options` (`captain_picks`) |
| Somebody has the code who should not | Plus → "Affichage, horloge et liens" → "Nouveau code" | `code` |
| The computer or browser of the admin fails | Open the page on another device: everything is on the server. Two admins can work at the same time | |
| No internet | Write the picks on paper and enter them after. The big screen keeps its last state | |
| Ended too early | Plus → "Rouvrir" | `status` |
| A rehearsal, or start again | Plus → "Recommencer à zéro" (all picks and trades; captains, players and order stay). The server resets a finished draft only with `done: true` | `reset` |

Not covered in one step: a trade between three teams (make two trades).

## Rules
- **A pick writes the roster at once** (`rosters`). There is no "publish the result" step, so nothing can be lost.
- **Never a block** (rule 15 of `tools/CLAUDE.md`): out of time or against a rule is shown, never refused.
- **The rules of a team** (owner, 2026-12-25): the cap, and the men and women per team (`season_leagues.team_m`, `team_f`). A pick, a trade, a correction or a player placed by hand that breaks one opens a warning in its dialog, for each team it touches, and the button reads "Confirmer quand même". Three checks: over the cap, one man or woman too many, not enough picks left for the missing ones. A goalie counts as neither. A player with no known sex is not counted. Code: `LDDraftCore.after`.
- **A goalie's numbers are games, wins, losses, goals against per game and shutouts** (owner, 2026-12-26): never a save percentage, the shots are not recorded well.
- **Players and goalies, nothing else** (owner, 2026-12-25): no forward, no defence, anywhere. A file that says "Attaque" or "Défense" gives a player.
- **One history** (owner, 2026-12-25): picks, passed turns and trades in one list, newest first, on every page (`LDDraftCore.events`). Trades made one after the other are announced one after the other (7 seconds each while another waits).
- **On a team without a pick:** `league_players.hold` says why: `captain` or `protected` (shown "Capitaine" and "Protégé", or C and P where there is little room), NULL = by hand. Out of the pool, in the payroll. It is a fact about the team: off the team, it is cleared (every path: removal, move, import, pick), and the API never gives it for a player with no team (owner, 2026-12-28). It should be on the roster row, not on the sign-up: `docs/open-items.md`.
- **A trade during the draft holds everything** (owner, 2026-12-26: "give us control over it"): it stays on every draft page and the clock is stopped until an admin goes on (`continue`; `announce_trade` with no `announce_at` = on hold). **The clock never goes on or starts again by itself after a trade**, nor after a trade taken back that changes the team on the clock. Closing the window does not go on: the buttons stay in the bar. A pick, a pass, an undo or "Prochain choix" ends the hold too, so nothing is ever stuck.
- **Before the draft, and with "Annoncer de nouveau"**, a trade is announced for 12 seconds (`announce_at`) and the clock does not change. It then stays in the trades list.
- **A trade** (`draft_trades`) moves drafted players and picks not used yet, between two teams, in one step. Undo works while everything it moved is still in place (else `draft_trade_moved`). `draft_picks.orig_team` keeps the first owner of a pick. A pick keeps the team that drafted the player.
- **The order is locked once the draft has started** (owner, 2026-12-26: "we can only do trades"): no new order, no pick added, removed, moved or given to another team by hand. The server refuses (`draft_locked`) and the page does not show the controls. A correction of a made pick changes the player only.
- **Trades are open before the draft too** (owner, 2026-12-26: captains use picks and players as bargaining chips). When the order is made again, a traded pick stays with its new team: `order` keeps the row of a pick that is in the new order too (by its `id`, else by its round and first owner). The confirmation says how many traded picks are not in the new order. A trade whose pick was removed can still be undone. The player list cannot be emptied while a trade exists (`draft_has_trades`).
- A player taken off a team on the Équipes page during the draft goes back to the pool, and the pick opens again.
- Every step writes an `audit` row. An archived season is read only.
- A team in a draft cannot be deleted (`team_in_use`). A season goes with its draft only when no player is on a team.
- The Repêchage page opens the season that has a draft (not done, or done for a season to come), not the live one: `other` in `GET /drafts`. Once per visit.

## Public page and captains' view: `/draft/#<key>`
- No sign-in. The big screen: by its random key, and at `#ecran-<league>` when an admin has published it. The captains' view: by the 4-digit code (it gives the key). Read only, except that a captain can send a pick ("The captains' picks" above).
- **Public page (the big screen): one scene, mockup B** (owner, 2026-12-27: "FREAKING AMAZING", "don't mess anything up"). **Do not move its parts.** The logo of the team in the diamond of the draft night, the name on the band with the blue and pink lines, the round and the last events on the left, every team with its players and payroll on the right, the next ten turns at the bottom. **No top bar.** Around the clock: men, women, goalies, players, payroll and next pick of the team on the clock, and its players in one line. The same frame before the start, during, and for a trade; then the final board. No list of the best players or goalies.
- **The diamond and the band are the real shapes of the logo "Méga Draft"** (owner, 2026-12-27: the first one, drawn by hand, looked like "an amateurish version of the real logo"). `DIA` in `draft.js` holds the paths of the vector file, in its own units (the lines with their cut ends, the silver wedges, the blue gradient). The band (`.dn-band` in `draft.css`) has the step of the logo's lines at each end; `--k` is one unit of the logo, so both keep the same line width. Another logo next year: take the shapes from its vector file again. **A trade** fills the scene too (owner, 2026-12-27: "all at the top, not very balanced"): the two diamonds touch, the band covers their lower points, and everything is centred in the height.
- **Movements** (owner, 2026-12-27): only on the big screen and only when something changes: nothing drifts or floats by itself (owner: "distracting"). The turns slide, the next team flies into the diamond, the band opens, the name comes in, a changed payroll lights up. Browser animations in `draft.js` (`put`, `slide`, `fly`, `enter`), no library; only the changed parts of the page are replaced. The button ✦ at the bottom right stops them (kept in that browser); the buttons there show only while the mouse moves. An element slides when it has `data-m` (its identity).
- **Captains' view:** every player with salary, NBHPA rank and last season's numbers; filters (men, women, goalies, salary range, search), every team at a glance (payroll, room under the cap, men and women against the rule, picks to come) with its roster, the history, trades, and "Mon équipe" (cap left, next turn). Before the start: the players and the teams only (next section).
- **Before the start: nothing of the draft itself** (owner, 2026-12-28: "none of the draft orders and numbers are available until we launch the draft"). The server sends no order, no pick number and no trade while the draft is in preparation (`publicDraft` in `src/drafts.js`), neither to the captains' view nor to the big screen, because the order can still change. The captains' view shows the players and the teams (no history tab, no coming picks). The big screen shows the logo of the night on its background (`seasons.draft_logo`, `draft_bg`; sent as `art`) with the logos of the teams in no order (`splash()` in `draft.js`); without a logo, the plain page. The admin sees everything. A trade made before the start is in the history once the draft is live; it is not announced by itself ("Annoncer de nouveau" does it).
- Never sent to either page: birth dates, emails, NBHPA numbers, admin names, the other key. A test checks it.
- **A change shows at once** (owner, 2026-12-27). The admin page tells the big screen in the same browser (`BroadcastChannel` "ldhml-draft"), also in a tab behind it. On another computer, polling of our own server (never NBHPA): live 1 s on a big screen, 3 s on a phone or in the captains' view; 10 s before and after; nothing while the page is hidden. The clock buttons of the admin work on the page first (`clock()` in `admin/draft.js`), then the server follows in the order of the clicks. The Worker runs beside the database (`placement` in `wrangler.jsonc`) and `stateOf` asks everything in one `batch`: do not add questions one after the other. `&rev=` answers "same" when nothing changed.
- Layout: from 900 px wide, the big screen fills the window without scrolling (sizes in `--u`). Below, one column.
- **Captains' view** (owner, 2026-12-27), classes `dc-`. On a phone the players come first: two lines stay at the top (who is on the clock; my team with what is left under the cap and its men, women and goalies), a search on the whole line with its own button to clear it and one filter button, a row with Tous / Hommes / Femmes / Gardiens (the same on a computer: never beside the search), and four tabs at the bottom (Joueurs, Mon équipe, Équipes, Historique). On a computer the same parts are three columns, each with its own scroll: my team; the players or the history (two tabs); the other teams with the turns to come. **The history** (owner, 2026-12-27, after the simulation: "it goes by quite fast, which is fine, so we need a clear history"): every pick and trade by round, the last one first, one badge per team to keep one team; my picks are marked and a pink line says how many picks came since my last one (the same number is on the tab). In the simulation each automatic pick says why. A captain chooses their team once; the browser keeps it. The bar of my team turns pink when it is their turn. **The top bar stays thin** (owner, 2026-12-27: a tall one "takes away from the usability"): 42 px on a phone, 52 px on a computer, one line with the team on the clock.
- **One player in full** (owner, 2026-12-27): in the captains' view, the icon at the end of a row (or a tap on the row) opens a window with the season in every league, the playoffs, then every game (date, opponent, result, goals and assists; a goalie: goals against, never shots), and a link to the player's page on the stats site. The games as a goalie are a list of their own. The icon shows only for a player with stats (`more` in the public answer). The clock always stays visible above the window; on a phone the window comes from the bottom, and Back closes it. The numbers come from `dist-tools/data/player-stats.json` (`playerStats` in `site/people.mjs`, written by `build.mjs`): the public stats of the snapshot with our ids, asked once, at the first window. A few season lines count more or fewer games than the score sheets: the window says so. "Saisons passées" (older seasons) shows in the simulation only. A person of the tools with an NBHPA no. and no link to the stats yet is found by that number (never sent).

## Import
Admin page `#/<section>/<league>/import` (button on Repêchage and Équipes). The page explains the file and gives an Excel template (`LDFile.xlsx`; texts `g_*` in `import.js`): **keep the page, the template and the reader (`COLS`) in step**; the tests read the template back. Four steps: file, lists, approval, done. Nothing is saved before the approval.

- **The league's file is the truth** (owner). Its name, sex, birth, position, salary and team replace ours. An empty cell (or a salary of 0) changes nothing. The NBHPA no. only fills a blank.
- **Import the same list again and again.** Nobody is added twice. Nobody is taken out: the page lists who is signed up but not in the file.
- **Matching:** NBHPA no. first, then the exact name (accents, case and order of the words do not matter), then similar names, which the admin must approve. The candidates are the tools' people and the people of the stats site (`dist-tools/data/people.json`, made by the build).
- No salary in the file: the one of the ratings list, else of last season (a checkbox).
- **A second try adds nobody twice:** a new person whose exact name we already have is that person, unless the admin said it is somebody else (`namesake`).
- A drafted player never moves team by import.
- The file is read in the browser. It is never uploaded; only the approved rows are sent.

### Files it reads (`tools/public/shared/playerfile.js`)
`.xlsx`, `.csv`, or cells pasted from Excel or Google Sheets.
- **Lists with a header row.** A name column (NOM, JOUEUR, JOUEUSE, GARDIEN...) and at least one of: NBHPA, SALAIRE, POSITION, SEXE, NAISSANCE, PRENOM, EQUIPE. Several lists side by side or one under the other are fine. A title above a list is its name (a team, or "Remplaçants").
- **Answers of a Google Form.** Recognized by "Horodateur" (or "Timestamp"). The last answer of a person counts. Emails, phones and free comments are not read. The answers are grouped by the "league" question; only the lists that name this league are chosen, and the admin can change it.

### The league's own files stay the format (owner, 2026-12-25)
"I want to make sure they maintain compatibility with their existing tools in case something goes wrong." The admins keep their Excel files as they are: we read them, and we write the same layouts back. Do not ask for another format. The real files of Automne 2026 were read with this code (kept in `private/`, git-ignored; **never in git**).

| Their file | What we do with it |
|---|---|
| **Évaluation**, sheet "Liste de joueurs" (`NOM, COTE, SALAIRE, # NBHPA, POSITION, DATE DE NAISSANCE, SEXE, STATUT`; "NOM - G" = goalie, a person can have two rows) | Import → use "Liste des cotes" (chosen by itself): `POST /import/ratings`, table `ratings` (rating and salary per position). Signs nobody up. Their other sheets look the salary up in it by name; so do the tools |
| **Inscription**, one tab per league (`3A 3B 4B D3 DR4 Vintage`): numbered team blocks, HOMMES / FEMMES / GARDIEN | Import in that league, with "Placer les joueurs dans leurs équipes". "LISTE EXPANSION" and a second version of a team beside the first ("MANIACS (2)") are not chosen by default. Deposits are not read |
| **Inscription**, "RÉTRO LISTE", "DRAFT LISTE" (women, men, goalies side by side) | Import in that league: the draft pool. "AGENTS LIBRE" is not chosen by default |
| The same workbook for Hiver 2027: the tabs have new names (`D3C LISTE` = Draft, `D4R LISTE` = Draft Rétro, `D3R LISTE` = Draft Récré, a new league; `3 30+` = Vintage) | The page opens the right list from the title inside the sheet ("LIGUE DRAFT RÉTRO - SAISON…"). In `D3C LISTE`, the lists under the totals are last season's players who have not signed up: a second list "(2)", not chosen. The team tabs `D3C` and `DR4` still hold last season's teams: do not import them in the new season |
| **Alignement** (game sheets to print) | Not needed: the names come from Inscription |

**Back to Excel:** the import page gives both layouts (`LDFile.evaluation`, `LDFile.teamSheet`; `GET /export/ratings`, `/export/teams`). A test reads them back.

### The template
`NO NBHPA | PRENOM | NOM | SEXE | NAISSANCE | POSITION | SALAIRE | EQUIPE | CAPITAINE`, one file (or sheet) per league. POSITION is "Joueur" or "Gardien". EQUIPE and CAPITAINE (`x`) only for the players already on a team: the others go to the pool. A LIGUE column is not read (only the league question of a form is).

## Next seasons (owner, 2026-12-25; not built)
This season is a reset: nobody is protected, each captain is on their own team.
- **Protected players:** the captains flag the players they protect. Those players are not in the draft, but their salary counts. The data is ready (`hold = 'protected'`, an admin can set it now); the captains' page to flag them is not built.
- **Special order rules:** in some cases a team acts as an **expansion team** and gets pre-emptive picks to catch up. The rules are to be written with the owner. For now an admin can insert those picks by hand.

## Files
| File | Role |
|---|---|
| `tools/migrations/0015_draft.sql` | `drafts`, `draft_picks`, `draft_trades`, `features` |
| `tools/migrations/0022_draft_submit.sql` | the code, the captains' picks, the public switch |
| `tools/migrations/0016_draft_hold.sql` | `league_players.hold` (captain, protected), the announced trade |
| `tools/migrations/0017_team_balance.sql` | men and women per team; no more forward / defence |
| `tools/migrations/0018_ratings.sql` | `ratings`: the league's evaluation list |
| `tools/src/drafts.js` | the draft API and the public answer |
| `tools/src/import.js` | writes an approved import, in one transaction |
| `tools/src/features.js` | the switches of the unused parts |
| `tools/public/admin/draft.js`, `draft.css`, `import.js` | admin pages |
| `tools/public/draft/` | public page and captains' view |
| `tools/public/shared/draft-core.js`, `playerfile.js` | helpers of both areas; the file reader |
| `tools/test/test-draft.mjs` | all of it (part of `npm test`) |

## Not done
- Player ratings ("cotes", table `ratings`) are not shown on the draft pages; the salary is.
- No page where the captains flag their protected players (next seasons).
- Captains cannot send a trade: they tell an admin (owner, 2026-12-27). They can send a pick since 2026-12-27.
- No sign-up form of our own: Google Forms, then import.
