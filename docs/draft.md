# The draft night

Built 2026-12-25 (owner: "the strict requirement is making the draft possible"). Admin page to run it, a public page for the
projector and the phones, and a captains' view. The result is the team rosters.

## How to use it (admin)
League page of a draft league → **Repêchage**. The page is a list of steps; each one shows if it is ready.

1. **Season.** Pick or create the season to prepare ("Hiver 2027"). It does not have to exist in NBHPA. The current season stays the current one.
2. **Teams.** Copy the teams of a past season, or add them on the Équipes page.
3. **Players.** Import the sign-ups (below). Do it again each time people sign up. The **pool** is everybody signed up in the league with no team. A protected player is put on their team before the draft, on the Équipes page: they are then out of the pool.
4. **Order.** Order of round 1, number of rounds, then reversed every other round (snake) or the same order each round. Or import the whole order from a file.
5. **Options.** Clock per pick (or none), salaries on the public page (off by default).
6. **Links.** One for the public page, one for the captains' view.
7. **Start.** Choose a player, confirm. The public page shows the pick. "Prochain choix" shows the next team.

During the draft: undo a pick, pass a turn (it can be used later), pause the clock, add or remove a pick, **trade**.
At the end: "Terminer". The rosters are normal rosters: change them on the Équipes page. "Rouvrir" puts the draft back live. The list downloads as CSV.

## Rules
- **A pick writes the roster at once** (`rosters`). There is no "publish the result" step, so nothing can be lost.
- **Never a block** (rule 15 of `tools/CLAUDE.md`): over the cap or out of time is shown, never refused.
- **A trade** (`draft_trades`) moves drafted players and picks not used yet, between two teams, in one step. Undo works while everything it moved is still in place (else `draft_trade_moved`). `draft_picks.orig_team` keeps the first owner of a pick. A pick keeps the team that drafted the player.
- A player taken off a team on the Équipes page during the draft goes back to the pool, and the pick opens again.
- Every step writes an `audit` row. An archived season is read only.
- A team in a draft cannot be deleted (`team_in_use`). A season goes with its draft only when no player is on a team.
- The Repêchage page opens the season that has a draft (not done, or done for a season to come), not the live one: `other` in `GET /drafts`. Once per visit.

## Public page and captains' view: `/draft/#<key>`
- Read only, by **private link** (two random keys per draft). Anyone with the link can open it. "Nouveaux liens" stops the old ones. No link on the public site, no sign-in.
- **Public page:** the team on the clock, the pick, the next turns, the last picks, trades, a panel that turns (best available, goalies, teams), then the final board. Names, sex, position, last season's numbers. Salaries only when the option is on.
- **Captains' view:** every player with salary, NBHPA rank and last season's numbers; filters (group, position, salary range, search), teams with their payroll, picks, trades, and "Mon équipe" (cap left, next turn). Useful before the draft too.
- Never sent to either page: birth dates, emails, NBHPA numbers, admin names, the other key. A test checks it.
- **Polling of our own server** (never NBHPA): live 3 s on a big screen, 5 s on a phone or in the captains' view; 15 s before and after; nothing while the page is hidden. `&rev=` answers "same" when nothing changed.
- Layout: from 900 px wide, the big screen fills the window without scrolling (sizes in `--u`). Below, one column.

## Import
Admin page `#/<section>/<league>/import` (button on Repêchage and Équipes). Four steps: file, lists, approval, done. Nothing is saved before the approval.

- **The league's file is the truth** (owner). Its name, sex, birth, position, salary and team replace ours. An empty cell (or a salary of 0) changes nothing. The NBHPA no. only fills a blank.
- **Import the same list again and again.** Nobody is added twice. Nobody is taken out: the page lists who is signed up but not in the file.
- **Matching:** NBHPA no. first, then the exact name (accents, case and order of the words do not matter), then similar names, which the admin must approve. The candidates are the tools' people and the people of the stats site (`dist-tools/data/people.json`, made by the build).
- No salary in the file: last season's salary is kept (a checkbox).
- A drafted player never moves team by import.
- The file is read in the browser. It is never uploaded; only the approved rows are sent.

### Files it reads (`tools/public/shared/playerfile.js`)
`.xlsx`, `.csv`, or cells pasted from Excel or Google Sheets.
- **Lists with a header row.** A name column (NOM, JOUEUR, JOUEUSE, GARDIEN...) and at least one of: NBHPA, SALAIRE, POSITION, SEXE, NAISSANCE, PRENOM, EQUIPE. Several lists side by side or one under the other are fine. A title above a list is its name (a team, or "Remplaçants").
- **Answers of a Google Form.** Recognized by "Horodateur" (or "Timestamp"). The last answer of a person counts. Emails, phones and free comments are not read. The answers are grouped by the "league" question; only the lists that name this league are chosen, and the admin can change it.

Both were tested with **invented data only**. The first real file must be checked by the owner on the approval step.

### Suggested file (when the league restructures its files; not needed for the draft)
One sheet, one row per player, one header row, no merged cells, no totals: `NO NBHPA | PRENOM | NOM | SEXE | NAISSANCE | POSITION | SALAIRE`, one file (or sheet) per league. A LIGUE column is not read (only the league question of a form is). An EQUIPE column counts only when **every** row has a team; partly filled, it is ignored.

## Files
| File | Role |
|---|---|
| `tools/migrations/0015_draft.sql` | `drafts`, `draft_picks`, `draft_trades`, `features`, `league_players.role` |
| `tools/src/drafts.js` | the draft API and the public answer |
| `tools/src/import.js` | writes an approved import, in one transaction |
| `tools/src/features.js` | the switches of the unused parts |
| `tools/public/admin/draft.js`, `draft.css`, `import.js` | admin pages |
| `tools/public/draft/` | public page and captains' view |
| `tools/public/shared/draft-core.js`, `playerfile.js` | helpers of both areas; the file reader |
| `tools/test/test-draft.mjs` | all of it (part of `npm test`) |

## Not done
- Player ratings ("cotes") are not stored; the salary is.
- No screen for protected players: use the Équipes page.
- No sign-up form of our own: Google Forms, then import.
