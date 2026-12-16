# Redesign handoff: Dek Mixte branding, navigation, phone first (December 2026)

Read this file before you change any view for the redesign. It holds the owner's intent, the decisions, the brand rules
and a spec for each page. A working prototype is in `prototype/`. It is a **reference**, not code to copy.

**Built on 2026-12-15** for the whole site (see "The Dek Mixte redesign" in `docs/decisions.md`). What follows is the original handoff.

Status: design approved for **phone**. The desktop layout is **not** approved yet (see "Open questions").
Scope of the prototype: the `retro` league, with the cache of 2026-12-07.

## 1. Files in this folder

| File | What it is |
|---|---|
| `prototype/index.html` | The clickable wireframe. One file, data inside, plain JS. Open it in a browser. On a window wider than 700 px it shows a phone frame (390 × 844). |
| `prototype/src.html` | The same file without the data (`__DATA__` placeholder). Easier to read. |
| `prototype/img/` | Wordmark (cut from the banner, low resolution) and the Retro logo. |
| `references/banner-semaine-3.png` | The new league banner. **This is the brand source.** |
| `references/nhl-score-ribbon.png` | NHL.com score ribbon. The model for the ribbon. |
| `references/sportdek-score-cards.png` | Sportdek score cards. Considered, not chosen for the ribbon. |

How to use the prototype:
- The **Notes** button (bottom left) opens a panel. For each page it lists the problems on the current site and what the prototype does instead.
- The same panel has a **simulated date**. All stats and blocks use only the games before that date. Use it to see the home page on a normal day, on game night and on the day after.
- `localStorage` key `ldhml-proto` keeps the chosen player, the date and the filters.

The owner also has a design canvas on claude.ai with static mockups (home pages, calendar, ribbon variants, navigation).
You cannot open it. Everything you need from it is in this file and in the prototype.

### Repo rules the prototype does not follow (do not copy these parts)

The prototype is a quick reference. It breaks some hard rules of `CLAUDE.md`. The real site must keep them:
- **Player links:** the prototype links players with the NBHPA `player_id`. The site must use **our id** (`L0001`) through `pLink` / `U()` (rule 7).
- **Strings:** the prototype hard-codes French text. Every visible string goes through `STR` (fr and en) (rule 8).
- **Team look:** the prototype draws its own team chips and colours. Use the helpers in `shared/look.js` (rule 7, `docs/presentation.md`).
- **Links:** content links use class `lnk`, never `more` (rule 9).
- **Scope:** the prototype adds all teams together for a substitute. Keep "main team" as the default (D13).
- **Live data:** the prototype reads only the cache. The site must stay 100 % functional with live data (`site/js/3-live.js`), and keep the polling rates (rule 3).

## 2. The owner's intent (in his words, short)

- "Bring the branding of the banner to the site": the pink and cyan colours, the slanted stripes, the tone.
- The banner's grungy, smoky colour bands "scream AI generated and no one likes it". Keep the idea, make it clean.
- "Get what matters in front of players. Anticipate how they use it. Show them what they want first."
- "A strong focus on usability and information density. Especially for mobile."
- Calendar: "most league websites have a very easy way to browse the calendar based on the current date; ours is more convoluted."
- Ribbon: "NHL is compact and legible." The compact ribbon is "perfect".
- Player identity on the home page: show who is selected, but **not** as a big title. No social-media wording ("Pour toi" was rejected; "Salut [name]" and "Ton vestiaire" too).

These do not change the rules in `docs/presentation.md` (data nerds, show data in full, every piece of data links to its page). The redesign makes the same data shorter and easier to reach.

## 3. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | **Phone first.** Design each page for a 390 px screen, then widen. | Players check the site at the rink and on game night. |
| D2 | **Score ribbon** at the top of every league page, above the header, NHL style (`references/nhl-score-ribbon.png`). | Shows "now" on every page. Replaces the "En direct" tab. |
| D3 | **5 tabs** at the bottom on a phone: Accueil, Calendrier, Classement, Stats, Moi. | Today 6 tabs, and 3 stats pages are hidden under "Plus". "En direct" is empty 6 days out of 7. |
| D4 | **One Stats page** with 3 segments: Meneurs, Patineurs, Gardiens. | Replaces the Joueurs, Gardiens and Meneurs pages. |
| D5 | **Équipes merges into Classement.** The standings are the team list. A row opens the team page. | The team cards repeated the standings. |
| D6 | **"C'est moi"**: a visitor picks their own player once. Stored in `localStorage` only. No account. | Personal home page without accounts (owner rule, see `docs/open-items.md` and the PWA plan). |
| D7 | **Home page order depends on the moment** (see 6.3). | "Show them what they want first." |
| D8 | **Calendar is browsed by game night**, not by status. | One night a week. The old filter (À venir / Résultats / Tous) is removed. |
| D9 | **Tables keep every column on a phone**: sticky first column + side scroll. | Today the Joueurs and Gardiens tables show no stat column on a phone. |
| D10 | **Remove repeated explanation paragraphs.** One short line under the table, or an info link. | The "Statistiques affichées" paragraph appears on 5 pages (~150 px each). |
| D11 | **Brand motifs are flat and sharp**: slanted bars, hard edges, no texture, no glow, no gradient wash. | Owner: the AI-looking grunge must go. |
| D12 | **League switcher in the header** (a real button with the league logo). English and theme go to the footer. | The floating buttons at the bottom of each page are removed. |
| D13 | **Keep the existing scope rule** (`docs/decisions.md`, "Default scope main team"): main team by default, `SUB:` list, toggle for all teams. | The prototype adds all teams together **only to stay simple**. Do not copy that. |
| D14 | The **match page** is a preview before the game and a box score after it (same route). | One place for "this game". |

## 4. Brand system

Source: `references/banner-semaine-3.png`. Colours and type are from the prototype (`prototype/src.html`, first `<style>`).

Tokens (dark, the brand look):

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0A0B14` | Page |
| `--bg2` | `#0F1124` | Boxes, tables |
| `--card` | `#12142A` | Cards, controls |
| `--line` / `--line2` | `#1F2240` / `#2A2E52` | Borders |
| `--ink` / `--mut` / `--dim` | `#E8EAF4` / `#9AA0BD` / `#7A7FA3` | Text |
| `--pink` | `#FF2D87` (text on dark: `#FF5CA8`) | Main accent, active tab, playoff marks |
| `--cyan` | `#22C3F3` (text on dark: `#7FDBFF`) | Second accent, "next" marks |
| silver | `#D5D8E6` | Slanted surface tags |
| `--gold` | `#D9B51E` | "My team / me" highlight only |
| `--led` | `#FF8A3D` | LED numbers (scores, stat tiles) |

Type: **Saira** italic 800–900, uppercase, for titles and big numbers; **Inter** for text; **Doto** (dot matrix) for LED numbers.

Motifs. Use each one only where it is listed:

| Motif | Banner source | How (CSS idea) | Where |
|---|---|---|---|
| Corner stripes | Diagonal bundles in the corners | 3–4 flat bars (pink, white, cyan, grey), `transform: rotate(-38deg)`, parent `overflow:hidden` | Header top-right; the closing band |
| Slanted divider | Speed lines | 3 bars `skewX(-40deg)`: pink (flex 3), white (60 px), cyan (flex 2) | Under the header |
| Brush bar behind a title | Pink stroke behind "SEMAINE 3" | `::before` block, 42 % of the height, at the bottom, `skewX(-22deg)` | Page titles (pink), section titles (cyan) |
| Double neon frame | Glowing match frames | `border:1px solid pink` + `box-shadow: inset 0 0 0 3px card, inset 0 0 0 4px cyan` | **One** featured card per page (next game, match scoreboard) |
| Slanted tags | "RÉTRO" / "VINTAGE" chips, "SURFACE 1" silver pill | Inline block, `skewX(-16deg)`, Saira italic | League tag, "Ce soir", "Final", surface |
| Wide letter spacing | "D E M I - F I N A L E S" | Saira italic 800, `letter-spacing: .3em` | Small kickers only |
| Closing band | "LA COURSE AU CHAMPIONNAT" | Big title with brush bar + league full name, corner stripes | End of each page. Text: "La course aux séries" in the season, "La course au championnat" in the playoffs |

Do not: textures, smoke, glows, gradient washes, emoji, more than one neon frame per screen.

Themes: today `site/themes.mjs` has one theme per league (Retro: indigo/magenta, calm). The banner is the
**LDHML Dek Mixte** brand (it shows Rétro 4x4 and Vintage 3x3). See open question Q1 before you change themes.

## 5. Information architecture

| Prototype route | Today (`site/js/2-views.js`) | Change |
|---|---|---|
| `#accueil` | home | New order and personal block (6.3) |
| `#calendrier`, `#calendrier-<date>` | schedule | Browse by night (6.4) |
| `#classement` | standings + teams | Merged (D5) |
| `#stats`, `#stats-patineurs`, `#stats-gardiens` | leaders, players, goalies | One page, 3 segments (D4) |
| `#equipe-<ABB>` | team | Compact header, 3 segments (6.6) |
| `#joueur-<id>` | player | "C'est moi" button (6.7) |
| `#match-<id>` | game | Preview or box score (6.8) |
| `#series` | playoffs | Short until bracket data exists (6.9) |
| `#moi` | — | Goes to the chosen player's page, or to the picker |
| live | live | Removed as a tab. Live games show in the ribbon and at the top of the home page. Keep the live engine (`site/js/3-live.js`). |

Prototype route names are examples. Keep the site's existing route names where they exist, so old links still work.

## 6. Page specs (phone)

Measurements are targets, not hard rules.

### 6.1 Score ribbon (every league page)
- Height ~62 px. Dark (`#06070E`). Horizontal scroll with snap.
- A **day cell** (40 px: day, date, month) starts each game night. The next night has a cyan cell.
- **Game cell** ~85 px, content-sized: status line (`FINAL` or time, then `S1`/`S2` in grey), then 2 lines: colour square (11 px), team code, score. **No gap** between code and score (grid `11px 30px auto`).
- Final: winner white bold, loser grey. Upcoming: record (`6-3-0`) where the score goes. Live: red dot, period and clock (not drawn in the prototype; use the live engine).
- Content: last night played, next night, and the night after. The view scrolls so the next night is near the left on load.
- "My team" game: gold bottom line, and first in its night.
- A calendar icon at the right end opens the calendar on the same night. A game cell opens the match page.

### 6.2 Header
- Corner stripes top-right, wordmark (~34 px high on phone), league switcher button (logo + "Rétro 4x4" + chevron), search icon. Slanted divider under it.
- No avatar on phone (the "Moi" tab has it). On desktop: nav links + avatar.
- Search opens a full-screen list: players (with team chips, subs shown as "aussi TRA") and teams.

### 6.3 Home (`#accueil`)
Order:
1. **Game night (today is a game date):** "Ce soir" with tonight's games first. Live games first when live.
2. **Player strip** (if a player is chosen): one line ~32 px: team chip, **full name** bold, `#number` grey; the week ("SEM. 10") small at the right. A tap opens the player page. **No big title, no greeting.**
3. **Next game card** (neon frame, ~150 px): label "Ton prochain match · dans 2 jours"; time large + date; 2 team lines (chip, name, record · rank); one small grey line "Surface 1 · Aménagement Belgam · Visiteur" and "Aperçu ›". **The whole card is the link** to the match page. One **icon** button (calendar +) top right for the agenda (.ics). No "dernier duel" line here.
4. **Ta saison**: 4 LED tiles (PJ B A PTS; goalie: PJ V %ARR BC/PJ), ranks in the league, team rank + record + last 5, last game line (links to the box score).
5. **Dernière soirée** (not on game night): results, 2 lines per game (~56 px). Today ~180 px per game.
6. **Classement** (top 5 + my team if lower) and **Meneurs** (points, top 5, me highlighted).
7. Closing band.
- **No player chosen:** a "Qui es-tu ?" card with a name search; each result has "C'est moi →". It sits where block 2–4 go.
- Day after a game night: results come before the standings (this is the normal order above).

### 6.4 Calendar (`#calendrier`)
- Title, then a **strip of every game night** of the season (~74 × 62 px each: round label "SEM. 9" / "SÉRIES 1", date, game count). Snap scroll; the selected night is centred. Previous/next arrows. Selected = pink; next night = cyan outline; playoff nights = pink bottom line.
- **Team chips** (Toutes, ★ my team first, then the others). With a team chosen, nights without that team are dimmed and only its games show.
- Night header: round tag, "Prochaine soirée" label, "Aujourd'hui" link, the full date, "5 matchs · 72 buts · Centre Pro-Hockey de Joliette".
- Games of the night: one row per game, 2 lines (time + surface in a 76 px column; 2 team lines with score or record). My team's game has a gold-tinted background.
- Agenda button (.ics) for the chosen team or the league.

### 6.5 Classement (`#classement`)
- One table, all columns: Équipe (sticky: rank, chip, name) · PJ V D N · **PTS** · BP BC · DIF (green/red) · Forme (last 5 as V/D/N squares).
- Tap a header to sort. Tap a team to open its page. My team row gold-tinted.
- One line under the table: "V = 2 pts, N = 1 pt."

### 6.6 Team page (`#equipe-<ABB>`)
- Header: big chip, name (title style), "2e · 6-3-0 · 12 pts · DIF +30", last 5, "★ Ton équipe", "Prochain : mer. 18 nov. 20h15 →".
- Segments: **Matchs** (every game: date, vs/@, opponent, V/D square, score, or the time if upcoming) · **Formation** (regulars table PJ B A PTS, then subs from other teams, then goalies) · **Meneurs** (top points, goals, assists).

### 6.7 Player page (`#joueur-<id>`)
- Kicker "Patineur · #14", name (title style), team chip + name, sub teams.
- **"C'est moi"** button (toggle; "★ C'est moi" when chosen).
- 4 LED tiles, ranks (points, goals, assists, pts/match).
- Women: one line "Ses buts valent 2 au pointage de l'équipe."
- Game log table (Date, Adv., Rés., B A PTS; goalie: Tirs Arr. BC). Each row opens the box score. Sub games show the team in brackets.

### 6.8 Match page (`#match-<id>`)
- Neon scoreboard card: tag (`Final` or time), "date · time · Surface 1 — Aménagement Belgam", then 2 team lines (visitor first) with LED scores. The losing score is dim.
- **After the game:** period table (P1 P2 P3 T Tirs) in its own table, never inside the team names. Goals by period: time, team chip, scorer, a **×2** tag for a goal by a woman, assists. Box score with a segment to switch teams (skaters B A PTS, then the goalie line saves/shots and %).
- **Before the game:** "Aperçu": both teams' rank, record and form; earlier games between them (or "Premier duel de la saison"); 3 players to watch per team.

### 6.9 Séries (`#series`)
- Until the bracket is in the data: the playoff nights, listed like the calendar. No table of zeros, no long text.

## 7. Findings on the current site (phone, 390 px, 2026-12-15)

- Home page 4,555 px tall (5.4 screens). Results hero ~180 px per game; standings start on screen 3. Nothing personal.
- Joueurs (3,934 px) and Gardiens: **only #, name and team are visible**; every stat column is off screen.
- Meneurs 5,093 px: one big dark card per category.
- Team page 4,090 px, very large hero. Stats toggle paragraph repeated.
- Match header: period scores run into the team names ("GHOSTBUSTERS 0 3 4").
- Séries: long text, table of zeros, repeats the calendar.
- 6 bottom tabs; Joueurs / Gardiens / Meneurs under "Plus"; "En direct" usually empty.
- English / Thème / league buttons float at the bottom of each page.

## 8. Open questions (ask the owner; do not guess)

- **Q1 Themes.** Does the Dek Mixte look replace the Retro and Vintage themes only (the draft section, which the banner shows), or every league? What happens to the light theme?
- **Q2 Desktop.** The desktop layout "has a lot more to rework". Do phone first; propose desktop later.
- **Q3 Playoff line.** How many teams make the playoffs, and how are seeds set? (The semi-finals were seeds 1, 2, 3 and 6.) Needed for a line in the standings and for the bracket.
- **Q4 Locker rooms.** The banner shows "Local ch. 3". Is the locker room in the NBHPA data? If not, leave it out.
- **Q5 Logo files.** The wordmark in `prototype/img/` is cut from the banner (low resolution). Get a vector logo from the league.
- **Q6 Agenda.** .ics per team: build it at build time from the cache, or in the browser from live data?

## 9. Suggested order of work

Push each step to a branch first (preview at `/preview/<branch>/`). Run `npm test` and look at a 390 px window after each step.

1. **Brand tokens and motifs** in `site/style.css` / `site/themes.mjs` (after Q1). No layout change yet.
2. **Tables** (D9, D10): sticky first column, all columns, remove the repeated paragraphs. Biggest gain for the least work.
3. **Navigation** (D3, D4, D5, D12): 5 tabs, one Stats page, Équipes into Classement, league switcher in the header. Keep old routes working (redirect).
4. **Score ribbon** (6.1), using the cache first and the live engine for live games.
5. **Calendar by night** (6.4).
6. **"C'est moi"** and the **home page** order (D6, D7, 6.3).
7. **Team, player and match pages** (6.6–6.8).
8. Update `docs/frontend.md`, `docs/presentation.md`, `docs/decisions.md` and the tests as you go.
