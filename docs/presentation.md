# Presentation guide

## The principle
**This site is for data nerds.** Nobody else reads the stats site of a recreational ball hockey league. So:
- Show the data in full. Give the context a stats reader needs: denominators ("12 of 30 games"), thresholds ("min. 2 GP"), the date of the data, and what the source does not record.
- **Every piece of data links to the page that has more detail about it.** A team goes to its team page, a person to their page in that league, a date or a score to the game page, and a league to its home page.
- **The home page guides, the other pages are dense** (owner, 2026-12-15). On the home page every block must answer "what matters now?". If a menu item already shows it, it does not go on the home page.
- **A league, a team or a person looks the same on every page.** The same logo, colors, badge and name, everywhere on the platform (league pages, section pages, entry page, and the tools to come).
- A summary page (section, entry, a future captain tool) always links to the page where the full data is. Example: on a section profile, the league badge opens the person's page in that league.

## What a click opens (the badge rule)
- **A team badge, team name or team chip always opens the team page** (in that team's league). Its meaning never changes with the page.
- **A league badge opens the league in the current context.** On a person (a person's row, a person's profile): that person's page in the league.
  Elsewhere (cards, night lists, the entry page): the league home (or its live or schedule page for a game night).
- The league badge is a **container**: the league part is the context link, the team chips inside are team links. One unit shows "this person, in this league, with these teams" without text labels.
- **A game row is one link to the game** (redesign, December 2026): in a list of games (home, calendar, playoffs, team page, ribbon) the whole row opens the game page, so the team names inside are plain text. The game page has the team links.
- **Gold means "you"**: the player the visitor chose with "C'est moi", and that player's team. Nothing else is gold (Goonies keep their own team gold on their chip).
- Every badge has a `title` that says where it goes ("Marco Normandin : statistiques dans LDHML Retro", the team's full name). Touch screens have no hover: keep the targets at least 26 px high.
- Already inside the league (a league page)? The person's own teams link to the team pages; the other leagues of the person are league badges.

## Identity pieces (use these; do not draw them again)

| Thing | How it looks | Code (league pages) | Code (entry and section pages) |
|---|---|---|---|
| League | Logo (`.mk.lg-logo-<key>`, a CSS class) + short name in Saira italic, in the league accent. Accents: `data-league` on the page, `data-t` on a card or block. | `LDLook.switcher` | `logoMark()`, `leagueRow()`, `.lcard-head` |
| Team code | **The NBHPA code where NBHPA has the team** (owner, 2026-12-31), in the tools too. A team that NBHPA does not have yet gets a provisional code; it takes the NBHPA one when it exists (and its line in the colour table follows). The league files hold no codes. |
| Team colour | `LDLook.teamColor(slug, abb)`: a table per league, from the team logos; a team not in it gets a stable colour from its code (add it to the table). Set with `style="--tc:" + colorVar` (sets `--tc` and the ink `--tx`). | `colorOf(abb)` | `LDLook.colorVar(l.slug, abb)` |
| Team badge (crest) | Team colour with the code; the NBHPA team logo on top once it loads. Only as the large badge of the team page; everywhere else the chip. **In the tools a team can have our own logo** (`img/…`, class `crest-own`): whole, transparent, no square behind it. | `crest(abb, 'lg')` | - |
| Team, full | Chip + full name, both links to the team page (`.tcell`, `a.tl.strong`). | `teamCell(id)` | `chipOf` + `teamName(l, tm)` |
| Team, compact | Code chip in the team colour (`.tchip`), a link where there is a page to open; the full name is in `title`. **With or without a link it looks the same** (owner, 2026-10-19). For dense table cells. | `abbLinks([abb])` | `teamChips(l, [abb])` |
| League badge | `LDLook.leagueBadge(league, o)`: a container in the league theme (`data-t`): logo (or a dot) + short name in the brand gradient, then the team chips of this context. Size `lg` for a block heading. `extra` adds text (game night). | `crossLinks(pp)` | `badgeOf(l, o)`, `personBadge(p, l)` |
| Person | Name, a link (`a.tl`, `strong` in tables). In a league: their page in the league. Across leagues: the section profile. Box rows hold an NBHPA `player_id`: go through `pLink` / `U()`. | `pLink(id)` | `<a class="tl strong" href="<league>/#player-<id>">` |
| A person's teams | **Main team first, in a frame** (`.is-main`, title "Main team"), then `SUB:` (`.also`) and the teams the person subbed for, by games. In a per-team table: the main team row first, a `SUB` tag (`.subtag`) on the other rows. Games per team where known. The order comes from `people[id].teams` (league pages) and `m.teams` (section pages): never re-sort it in a view. | `viewPlayer`, `byTeamHtml`, `teamsHtml` | `.pl-teams` |
| Lineup of a team (owner, 2026-12-29) | **Our lineup says who is a regular**, the captain has a `C` (`.cap`). The others who played are substitutes. A regular with no numbers at NBHPA is listed last, with dashes, never zeros, and the note `noNb`: NBHPA does not list some of our players at all, so never write that they have not played. With no lineup from the tools: the main team is the guess (most games). | `OURT`, `OURP`, `viewTeam` | not yet (the section profile uses the guess) |
| League that no longer runs (past seasons) | The league badge with the LDHML logo (`dek`), silver, no link; `title` says it has no page (owner, 2026-12-29: plain text looked like a missing logo). | `careerHtml` | - |
| Player head | Position and number, name, team links, then the four key numbers (`tiles()`, LED digits), the ranks in the league and the ratings. | `viewPlayer` | `viewPlayer` (hub) |
| Numbers | Tabular figures (`.num`). Column labels are short with the long name in `title` (`COLS` fr/en `[short, long]`). Sortable tables use `dataTable`. The key numbers of a page use LED digits (`led()`). | `COLS`, `dataTable`, `tiles` | `.tbl` |
| Game, date, score | A link to the game page (`#game-<id>`). Lists of games use one form (`gameRow`). Result chips V/D/N link to the opponent (`chip`). | `gameRow`, `chipFor` | `leagueRow` (next night of a league) |

All team visuals come from `shared/look.js` (`LDLook`). It is inlined into every page (and loaded by the tools pages). A new page type uses it; it does not make its own colours or badges. **When a badge or chip looks wrong on one page, fix the component, not the page** (owner, 2026-10-19: the same fix was made page by page several times; one fix in `LDLook` fixes every page). The same goes for the other shared pieces: filters use the `.fbar` / `.fpanel` component of site.css on every page.

## Choosing the form
- A row or a block about one team: chip + full name.
- A dense table cell (many columns, several teams): code chips. The full name is in the tooltip.
- A team in a hero: large badge (`crest-lg`).
- A person: always the name as a link, never only a code or an id.
- A league outside its own pages: a league badge, never plain text only.
- A person in several leagues: one league badge per league, with the person's teams inside.

## Context for the numbers
- Say what a number covers: total, season or playoffs (`compBar`), substitute games or not (`scopeBar`), the snapshot date on pages without live data ("Numbers of 15 October"), the season.
- Say what the source does not record: team goals without a scorer, goals worth 2, missing goalies (see `ambNote`, `unscored`, `logGap`). Never hide a gap; add a note.
- **No save percentage anywhere, and no shots or saves for a goalie** (owner, 2026-12-26): the shots are not recorded well (most games of the draft, 3v3 and 4v4 leagues have no saves at all). A goalie is read by **goals against per game** (`gaa`, "MOY" / "GAA", two decimals, the lowest is the best). The goals against match the final scores. Only the page of a game shows its shots and saves (team shots, box score).
- Show thresholds next to the list ("min. 2 GP").

## Checklist for a new view
1. Every team, person, league, game and date is a link to its most detailed page. **Exception: an editing flow** (owner, 2026-11-20): in the tools' replacement builder and game lineup page, names are plain text (a link there only takes people out of the flow).
2. Teams use `LDLook` (through the helpers above): colour, badge, full name or chip.
3. Leagues show their logo and their accent colour.
4. Numbers are tabular, the labels have a long form in `title`, both in `fr` and `en`.
5. A summary links to the full data.
6. Look at it at desktop width and at 400 px (see `testing.md`), and at 360 px. The site is dark only.
