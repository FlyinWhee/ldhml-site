# Front end

Read `presentation.md` first: it says how every league, team, person and number must look and link.

No framework. Plain ES5-style JavaScript (`var`, `function`) in one shared scope, HTML built as strings, `innerHTML` render.
Keep this style: do not add `import`, `class`, a bundler or a library. Files are concatenated by `build.mjs`.

## Files and roles
- `1-core.js`: `D`, helpers (`esc`, `norm`, date formatters), `STR` (fr/en texts) and `COLS` (table column labels), `lang`/`t()`/`L()`, `buildModel()`, team colors, `LIVE` state and `eff/boxOf/liveOf/startMs/todayStr`, the game nights (`NIGHTS`, `nightsNow()`, `nightTag()`), the visitor's player (`ME`, `isMe`, `myTeam`), small components (`GLYPH`, link helpers `pLink(id, fallback, cls)` for people, `abbLinks` for team abbreviations, `crest(abb)` for team badges (built by `LDLook.crest` in `shared/look.js`; a logo that fails to load is removed)), sortable table engine (`ui`, `numCol`, `whoCol`).
- `2-views.js`: view functions, page frame (`renderRibbon`, `renderChrome`, `markNav`), `VIEWS` map, `parseRoute`, `render`, search panel, calendar files (`icsText`), tooltips, event delegation (bottom of file).
- `3-live.js`: see `live-engine.md`.

## Page frame (redesign, December 2026)
- **Ribbon** (`#ribbon`, `renderRibbon`): above the header on every league page. It holds **every night** of the season and the playoffs and opens on the last night and the next one. Touch screens swipe it; with a mouse, an arrow at each end moves it (`data-rib`, `moveRibbon`, `ribbonEnds`; hidden when everything fits). Any strip that scrolls sideways needs a way to move it with a mouse. A day cell opens the night, a game cell opens the game. The visitor's game comes first, with a gold line. It uses the data already on the page: **no extra request**. It is written again only when its html changes.
- **Header** (`LDLook.headBar`, `LDLook.switcher` in `shared/look.js`, the same on the hub pages): wordmark, league menu (`details.lgsw`), links (900 px and up), search button. It must fit a 360 px wide phone.
- **Live games stand out in red** (`--live`): while a game is live, the ribbon has a red "En direct" cell fixed at its left (every page, phone too), the live games come first in the ribbon, the menu item "En direct" has a red dot, and the home page has a red row and a button. All lead to `#live` or to the game.
- **Tabs** (`#tabbar`, under 900 px): Accueil, En direct, Calendrier, Séries (only while the league has playoffs), Classement, Stats, Moi. `menuKeys()` gives the same list to the tabs and to the desktop links.
- **Closing band** (`#cband`) and **footer** (the language button, and one line only when live data is not available). No disclaimer and no league links there (owner, 2026-12-15): the league menu has the links. There are no floating buttons.

## Views (`VIEWS` in 2-views.js)
`home, me, playoffs, standings, schedule, players, goalies, leaders, live, team, player, game`. A view returns an HTML string.
- `#schedule` opens the next night; `#schedule-YYYY-MM-DD` a given night. `#players`, `#goalies`, `#leaders` are the three segments of one Stats page. `#teams` (old links) opens the standings, which are the team list. `#me` is the page of the visitor's player, or the picker.
- `render(keepScroll)` writes `#main` and the ribbon, marks the menus, sets `document.title`, resets the scroll unless `keepScroll`. Lists that scroll sideways have `data-keepx="<id>"`: they keep their place on a redraw.
- **"C'est moi"** (`ME`, `localStorage ldhml-me` = `{ id, name, at }`): the visitor links a player once, **only on the "Moi" page** (`data-me`); their own page has the unlink button, other player pages have none. Without a player, the home page shows a small banner to "Moi" that closes for good (`ldhml-me-hide`). The home page, the ribbon, the calendar and the tables then mark that person and the team in gold. It is our person id, so it works in every league. Nothing is sent. The home card "Ta saison" (`mySeasonHtml`) shows the season numbers and, when the person played in the playoffs, the playoff numbers too, each with its label (owner, 2026-12-17): two wide cells side by side, four small numbers each, on every screen.
- **Home** (`viewHome`): short on purpose. The visitor's player (next game, season in short: key numbers, team, last game), then two nights at most (`homeNights`, the order follows the moment; after the season, its last two nights under the champion card). A live game is a row with a button to the live page; the season block hides while a game is live. **No standings, no leaders there**: do not add them back; they have their own menu items. Desktop: two columns, one screen.
- **Total, season or playoffs** (`compBar`, `ui.comp.v`): one switch at the top of the team, player and Stats pages. Team and player pages offer "Total | Saison | Séries" (`ownMode()`), with the record or the games played in each button, and **start on the total** as soon as a playoff game is played. The Stats pages offer "Saison | Séries" only (`poMode()`) and start on the season. `ui.comp.v` is empty until the visitor chooses; a choice of "Total" shows the season on the Stats pages. The sums are made by `addLines`, `poPart` (same substitute rule as the season) and `linesOf` (ranks) in `1-core.js`. The whole page follows it. **Never put playoff tables under season tables.** The choice stays while the visitor moves between pages (not saved). Links with `data-comp="po"` open the playoff numbers (from `#playoffs`).
- **Champion** (`championCard`, `D.champion`; owner, 2026-12-17): picked in the tools, NBHPA does not give it. A card at the top of the home and playoffs pages (the whole card opens the team page), a chip on that team's page, a line on the section page's league card, and on the entry page (ldhml.com) the champion replaces "saison terminée" on the league row once the league has no game left (`champLine` in `site/hub/hub.js`; plain text, the row is one link). Accent colour, not gold (gold is the visitor's own).
- **Team page** (`viewTeam`): every number is for games with that team. Switch "Réguliers / Remplaçants" with the number of people (`ui.team.group`): regulars = main team is this one. Columns that are empty for the list are hidden (`skaterCols({ rows })`).
- **Player page** (`viewPlayer`): wide screens have two columns (`.pcols`): the person in short at the left, the game log at the right. In "Total", playoff games carry their label in the log, and a small table shows season + playoffs = total. No points chart: do not add it back (owner: "pointless").
- **Substitute games** (`scopeBar`, `SCOPE`): an on/off switch "Inclure les matchs comme remplaçant" on the Stats and player pages. On a player page it applies to the season, the playoffs and the total. Not on the team page, not on the Stats pages of the playoffs.
- **Game rows** (`gameRow`): the one list form of a game (home, calendar, playoffs, live). The whole row opens the game.
- **Team page**: three panes (`ui.team.tab`), all in the page. Phones show one; 1100 px and up shows the three side by side. The box score works the same way (`ui.game.side`).
- **Calendar files** (`data-ics="all | team-<id> | game-<id>"`): made in the browser from the games on the page. The event id is stable (`game-<id>@ldhml.com`).

## Rules for editing views
- Escape everything with `esc()`. Data comes from a third party.
- Names and teams: always through the link helpers so they stay links.
- People: `p.id` is our id (`L0001`). A box row holds an NBHPA `player_id`: use `pLink(row[0])` or `U(row[0])`. Never build `#player-` from a box row directly.
- Texts: add a key to **both** `fr` and `en` in `STR` (and `COLS` for table headers). The UI test visits every page in French; check English by hand (`localStorage ldhml-lang=en` or the EN button).
- Numbers that line up: `font-variant-numeric: tabular-nums` (already on `.num`).
- A game's state in a view: use `eff(g)`, `liveOf(g.id)`, `boxOf(g.id)`. Never test `played(g)` alone for "final".
- Do not call `render()` from inside a view. Event handlers at the end of 2-views.js use delegation on `document` (`click`, `input`, `change`, `keydown`, `toggle`, tooltips); new interactive elements use `data-*` attributes and a branch in that handler. Setting `ui.*` then calling `render(true)` is the pattern.
- Use class `lnk` for in-content links. `more` is reserved (fixed mobile menu).

## Live UI pieces
- `liveCard(g)` (live page): the whole top is an `<a>` to the game page (`.lv-head`). Footer link text is `liveBox` when live, else `openGame`; second link is the official feed (`feedLink`, external, `rel` safe).
- **The playoffs** (`#playoffs`, `viewPlayoffs`; model `PO` and `allGames` in `1-core.js`): see `docs/data-formats.md` (`playoffs.json`). The desktop links show "Séries" only when the league has playoff games. A playoff game carries the label (`poTag(g)`, `.potag`); a night of playoff games only says it once, in its header (`allPo`). Home, calendar, ribbon and live page use `allGames`. The team page has the playoff record and a playoff roster (`poFor`); the player page has "Saison et séries" and the playoff game log. Season standings, leaders and season stats never count a playoff game.
- `viewLive()` splits games into `open` (live/upcoming tonight) and `done` (finished tonight) with `<details class="lv-done" id="lvdone">` below. Its `toggle` event writes `LIVE.doneOpen`.
- `liveOnIce(g, lv)`: goalies and penalty box; returns `''` when there is nothing to show (no empty "penalty box" heading).
- Live badge `.livebadge`, red border `.lv.is-live`, `.gboard:has(.livebadge)`, nav dot `.navdot`.
- `#boxload` pill: "Loading N game(s)" while box scores are fetched.

## Styles (`site/style.css`)
One file for hub and leagues, **dark only** (owner, December 2026). Tokens are CSS variables on `:root`. Every colour comes from a token.
Brand: flat and sharp shapes. Brush bar behind titles (`.ph`, `.sec-h h2`: the bar is the background of the inner `<span>`, so each line has its own), slanted tags, one double neon frame (`.neon`) per screen, pink / white / cyan stripes. No glow, no texture, no gradient wash.
**Gold (`--gold`) means "you"**: the visitor's player and team. Do not use it for anything else.
Fonts: Saira italic (titles), Inter (text). Scores use the SVG digits of `led()`.

### Accents (`site/themes.mjs`)
One small table: per league `acc`/`acct` (accent, and the same for text) and `acc2`/`acc2t`. The owner may go to one accent for every league later: give every line the same values. `themeCss()` colours a page (`:root[data-league]`), `cardCss()` a block (`[data-t]`).
The tools do **not** use this file: they keep the old layout in `tools/site-classic.css`, with the same colours and fonts (Dek Mixte, dark only). A new colour or font here goes there by hand.
Team colors: `shared/look.js` (`LDLook`), the same on every page. Every league has a fixed table (`COLORS` there, one colour per team picked from its logo; owner, 2026-12-17). A team not in the table gets a stable colour made from its code: add new teams (new season, new league) to the table, and keep the colours of one league apart.

## Entry page and section pages (`site/hub/`)
Separate, small: `hub.html` (shell), `hub.css`, `hub.js` (own `STR` fr/en, same storage keys `ldhml-lang`, `ldhml-me` as league pages so the choice is shared).
One app, two kinds (`H.kind`): `root` (cards per section, no API request) and `section` (cards per league, `#players` with filters (name, sex, role, rank range (`rFrom` = strongest bound, `rTo` = weakest; `LDRanks`), league; state in `ui`, buttons `data-f`, selects `data-fsel`, `data-fclear`; the rank filter uses the rank of the chosen role, or of every position the person played), with ONE set of controls: inline on desktop (`.fpanel`/`.fp-grp` are `display: contents`), a side panel on phones (600 px and under: `FPANEL`, `data-fpanel` / `data-fpanel-close`, Escape, `html.fp-open` stops the page scroll, footer "Show N players"), and sortable columns (`SORT`, `data-psort`: name, skater / goalie rating with the shared rank scale (strongest first; N/C weakest; no rating always last), number of leagues; kept when filters change or clear), `#player-<id>`; reads the standings of its leagues on load, in sequence, stops after failures). The header, the league menu and the closing band come from `LDLook`. The two pages of a section (leagues, players) are links in the header on a wide screen (`.hnav`) and a segment at the top of the page on a phone (`.hseg`). `LDHML_NOW` (string, test only) fakes the date.

## Sections in league pages
The league menu lists **every league of every section, grouped by section, and nothing else** (owner, 2026-12-17: "just show all leagues"; `menu` from build.mjs). The footer has LDHML.com (the entry page) and the language. After the key numbers, the player page has `crossLinks(pp)`: the section profile, the other leagues of the section, the profile in the other section (`.pxl`). Ratings: `pp.rank.s` / `pp.rank.g`; both are shown with labels when both exist.

## Search
Global search (`#gs` in the full-screen panel `#ov`, opened by `data-search`): index of teams and people (`buildSearch`, rebuilt when the model changes). Accent-insensitive (`norm`). Arrow keys and Enter work; Escape clears and closes it.

## Accessibility
`#main` has `tabindex=-1`, `aria-current` on nav, focus styles through `--acc2`, `aria-pressed` on toggles. Keep them when you change markup.
