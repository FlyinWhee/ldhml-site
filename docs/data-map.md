# The data map

**Made by `node docs/data-map/build.mjs` from `docs/data-map/model.mjs`: never edit this file.** The drawn version: open `docs/data-map/page.html` in a browser.

**One person, one season, one team: one line.** Almost everything in the admin hangs on one table, **Lineup place** (`rosters`). One line there says: this person is on this team, at this position, with this number. A team belongs to one season. A person belongs to no season, so their history follows them.

- **Blue stays forever.** People, ratings, past stats. One copy, used by every season.
- **Pink belongs to a season.** A new season starts empty. Changing it never touches an old one.
- **Orange is the draft.** Three tables. When a pick is made, the draft writes a normal pink line.

## How each feature uses the data, newest first

**The public site shows our data** (2026-12-29)
- Changes to the model: No change: it uses the tables that are there.
- Reads: Season, League rules, Team, Lineup place, Person, Sign-up, Past season of a league, Past stats of a person
- Writes: nothing
- The page asks for the lineups of its season each time it opens. It gets names, positions and captains, never a salary or a birth date.

**Mettre sur le site, and Données du site public** (2026-12-29)
- Changes to the model: No change: it uses the tables that are there.
- Reads: Season, League rules, Team, Lineup place, Person, NBHPA league number, Champion, Draft
- Writes: Season, Team, Person
- The season becomes "current", our teams get their NBHPA number, and the people of our lineups get their id of the site. The rest goes to files of the site, not to the database.

**Past seasons of a player** (2026-12-28)
- Changes to the model: Three new tables. They are joined by the NBHPA person number, not by our person, because most of these seasons are older than our tools.
- Reads: Person, Season
- Writes: Past season of a league, Past stats of a person, NBHPA league number
- One line of totals per person, league and season. The site, the admin and the draft simulation read it.

**Our own pictures** (2026-12-27)
- Changes to the model: One new table. A team, a league or a season keeps the address of its picture.
- Reads: nothing
- Writes: Picture, Team, League rules, League made in the admin, Season
- The same picture can serve many times. A picture that nothing uses is deleted after a day.

**The draft** (2026-12-25)
- Changes to the model: Three new tables, and one mark on the sign-up (captain or protected). The pool and the result use the tables that were already there.
- Reads: Season, League rules, Team, Person, Sign-up, Season salary
- Writes: Draft, Slot, Trade, Lineup place, Sign-up, Season salary, League rules
- A pick fills the slot and writes the lineup place. A trade moves both. The trades of a team are counted from the list of trades, against the limit in the league rules. The page of the presenter reads the lineups of last season, to say which team a player comes from. The simulation of the captains only reads.

**Load the league’s files** (2026-12-25)
- Changes to the model: One new table: the rating list, for all seasons.
- Reads: Season, Team, Draft
- Writes: Person, Sign-up, Season salary, Rating, Lineup place
- The file finds the person by the NBHPA number, then by the name. The file wins over NBHPA.

**A new season from the last one** (2026-12-25)
- Changes to the model: Seasons have an order, and a team knows the team it continues.
- Reads: Season, Team, Lineup place, Person, Captain account
- Writes: Team, League rules, Lineup place, Sign-up, Season salary, Captain access
- It copies lines to the new season. The old season stays as it was.

**Champions** (2026-12-17)
- Changes to the model: One new table.
- Reads: Season, Team
- Writes: Champion
- One team per league and season, picked by an admin.

**Payments** (2026-11-21)
- Changes to the model: Three new tables.
- Reads: Season, League rules, Team, Lineup place, Person, Sign-up
- Writes: League price, Fee owed, Payment
- A sign-up creates a fee. The fee keeps its own amount, so a new price never changes an old one.

**Schedule and game lineups** (2026-10-17)
- Changes to the model: Two new tables, and the shirt number on the lineup place.
- Reads: Season, League rules, Team, Person, Lineup place, Season salary, Replacement request, Replacement line
- Writes: Game, Lineup of a past game
- The lineup of a night is not stored: it is the lineup places, minus the absent, plus the replacements. A past game keeps a copy only when the lineup changes after it.

**Seasons, leagues and their rules** (2026-10-16)
- Changes to the model: Three tables. The last one came on 26 December, so a new league needs no developer.
- Reads: Champion, Draft, Game, Fee owed, Sign-up, Lineup place, Team
- Writes: Season, League rules, League made in the admin
- The first six leagues are not in the database: they come from `leagues.json`.

**Teams, players and salaries** (2026-10-16)
- Changes to the model: The core of the model.
- Reads: Season, Game, Captain account
- Writes: Person, Team, Lineup place, Sign-up, Season salary, League rules
- A player who changes team gets a new lineup place. The old one gets its "removed" date.

**Replacements** (2026-10-16)
- Changes to the model: Two new tables.
- Reads: Season, League rules, Team, Lineup place, Person, Season salary, Game, Captain account
- Writes: Replacement request, Replacement line
- The salary cap and the ages are checked with the season salary and the league rules. The result is kept with the request.

**Captain accounts** (2026-10-16)
- Changes to the model: Two tables: the account stays, the access is per season and team.
- Reads: Season, League rules, Team, Lineup place, Person, Sign-up, Season salary
- Writes: Captain account, Captain access
- The captain mark on a sign-up does not open an account. An admin gives the access.

**Sign-in, journal, hidden parts** (2026-10-16)
- Changes to the model: Five tables that support the rest.
- Reads: nothing
- Writes: Admin, Sign-in code, Open session, Journal, Switch
- Every change in the admin writes a line in the journal.

## What could change next

| What | Effect on the model | Waits for |
|---|---|---|
| The captain belongs to the team, not to the sign-up | One mark (captain or protected) moves from **Sign-up** to **Lineup place**. No new table. | Your yes, and the end of the drafts of 3 January 2027. |
| A page that says what is complete and what is missing, per league | No change expected: it only reads. | The end of the drafts. |
| Make a practice season from a real one | Probably none: the same tables, copied to the practice season. To confirm in the plan. | The end of the drafts, then a plan. |
| Prices and payments | No change expected: the tables are there. The amounts must be corrected. | The real prices from the league. |
| Pages of the past seasons on the site | Not decided: a frozen copy in files, or the database. | A proposal from Claude, then your choice. |
| Protected players named by the captains, and the rules of an expansion team | The mark exists. The rules may need new fields. | The rules, written with you first. |

## What changed, newest first

| Date | What | Tables |
|---|---|---|
| 2026-12-31 (0025) | The most trades a team can make in the draft, a rule of the league and the season. Empty = no limit. | League rules |
| 2026-12-29 (0024) | A team of a coming season can be marked "to confirm". | Team |
| 2026-12-28 (0023) | Past seasons: one line of totals per person, league and season. The NBHPA number of each league. | Past season of a league, Past stats of a person, NBHPA league number |
| 2026-12-27 (0022) | A captain can send a pick, with a 4-digit code. An admin presents it. | Draft |
| 2026-12-27 (0021) | Our own pictures: logos of teams and leagues, and the look of the draft night. | Picture, Season |
| 2026-12-26 (0020) | A new league can start in the admin. A league can have another name, colour and logo from a season on. | League made in the admin, League rules |
| 2026-12-25 (0019) | Seasons have an order. A team knows which team of the last season it continues. | Season, Team |
| 2026-12-25 (0018) | The rating list of the league, kept for all seasons. | Rating |
| 2026-12-25 (0017) | The number of men and women per team. | League rules, Sign-up |
| 2026-12-25 (0016) | Captains and protected players are marked on the sign-up. The screens announce a trade. | Sign-up, Draft |
| 2026-12-25 (0015) | The draft: the draft, its slots, its trades. The parts of the admin that can be hidden. | Draft, Slot, Trade, Switch, Sign-up |
| 2026-12-17 (0014) | The champion of each league and season, picked by an admin. | Champion |
| 2026-11-25 (0013) | The NBHPA number of the playoffs, on the season. | Season |
| 2026-11-22 (0012) | A default price. No new table. | Fee owed |
| 2026-11-21 (0011) | Payments: the price of a league, what a person owes, what they paid. | League price, Fee owed, Payment |
| 2026-11-20 (0010) | Shirt numbers. A copy of the lineup of a past game, so a later change never rewrites it. | Lineup place, Replacement request, Replacement line, Lineup of a past game |
| 2026-10-17 (0009) | Sign-ups made simple: signed up or not. No waiting list. | Sign-up, League rules |
| 2026-10-17 (0008) | Sign-ups: who plays in a league for a season. | Sign-up, League rules |
| 2026-10-17 (0007) | Our own schedule. Team logos. | Game, Replacement request, Team |
| 2026-10-16 (0006) | A league can be off for a season. | League rules |
| 2026-10-16 (0005) | A captain can hide an old request. | Replacement request |
| 2026-10-16 (0004) | A guest can be a replacement. | Replacement line |
| 2026-10-16 (0003) | Replacement requests. | Replacement request, Replacement line, League rules |
| 2026-10-16 (0002) | People, teams, lineups, salaries, league rules. | Person, Season salary, Team, Lineup place, League rules, Captain access |
| 2026-10-16 (0001) | Seasons, admins, captains, sign-in, the journal. | Season, Admin, Captain account, Captain access, Sign-in code, Open session, Journal |

## The season: who plays where

Read the top row from left to right: a season has teams, a team has lineup places, each place is one person. The tables under it add the rules, the sign-ups and the salaries.

```mermaid
erDiagram
  seasons ||--o{ teams : "has"
  teams ||--o{ rosters : "has"
  people ||--o{ rosters : "fills"
  seasons ||--o{ season_leagues : "sets"
  seasons ||--o{ champions : "has"
  seasons ||--o{ league_players : "signs up"
  seasons ||--o{ section_players : "has"
  people ||--o{ league_players : "is signed up"
  people ||--o{ section_players : "has a salary"
  seasons["Season (seasons)"] {
    data name
    data status_next_current_archived
    data order_202701
    data NBHPA_season_playoff_numbers
    data draft_night_logo_background
  }
  teams["Team (teams)"] {
    link season
    data league_code
    data name_short_code_logo
    data NBHPA_team_number
    data the_team_it_continues
    data to_confirm_or_not
  }
  rosters["Lineup place (rosters)"] {
    link team
    link person
    link season_and_the_league_code
    data position_shirt_number
    data date_added_date_removed
  }
  people["Person (people)"] {
    data name_sex
    data birth_month_and_year
    data our_id_on_the_site_L0001
    data NBHPA_person_number
  }
  season_leagues["League rules (season_leagues)"] {
    link season
    data league_code
    data name_colour_logo_this_season
    data salary_cap_notes
    data men_and_women_per_team
    data most_trades_per_team
    data on_or_off_minimum_ages
  }
  champions["Champion (champions)"] {
    link season
    data league_code
    data NBHPA_team_number_name
  }
  league_players["Sign-up (league_players)"] {
    link season
    link person
    data league_code
    data position
    data captain_or_protected
  }
  section_players["Season salary (section_players)"] {
    link season
    link person
    data section_draft_or_teams
    data salary_as_a_player
    data salary_as_a_goalie
  }
```

The public site reads the top row live, plus the captain from the sign-up. It never gets the salary, the birth date or the sex.

## The draft: from the pool to the lineup

There is no table for the pool. The pool is every **sign-up** of the league with no **lineup place** yet. That is why a season is ready to play when its draft ends: there is nothing to copy.

```mermaid
erDiagram
  seasons ||--o{ league_players : "signs up"
  seasons ||--o{ drafts : "has"
  drafts ||--o{ draft_trades : "has"
  drafts ||--o{ draft_picks : "in order"
  league_players ||..o| draft_picks : "chosen from"
  teams ||--o{ draft_picks : "picks in"
  teams ||--o{ rosters : "has"
  draft_picks ||..o| rosters : "a pick writes"
  people ||--o{ league_players : "has"
  people ||--o{ rosters : "has"
  people ||--o{ ratings : "has"
  people ||--o{ section_players : "has"
  seasons["Season (seasons)"] {
    data name
    data status_next_current_archived
    data order_202701
    data NBHPA_season_playoff_numbers
    data draft_night_logo_background
  }
  drafts["Draft (drafts)"] {
    link season
    data league_code
    data status_setup_live_done
    data the_clock
    data private_links_4_digit_code
    data what_the_big_screen_shows
    data pick_sent_by_a_captain
  }
  draft_trades["Trade (draft_trades)"] {
    link draft
    link team_A_team_B
    data players_and_slots_moved
  }
  draft_picks["Slot (draft_picks)"] {
    link draft
    link team_that_picks_now
    link team_that_had_it_first
    link person_picked
    link lineup_place_it_made
    data order_round_time_passed
  }
  league_players["Sign-up (league_players)"] {
    link season
    link person
    data league_code
    data position
    data captain_or_protected
  }
  teams["Team (teams)"] {
    link season
    data league_code
    data name_short_code_logo
    data NBHPA_team_number
    data the_team_it_continues
    data to_confirm_or_not
  }
  rosters["Lineup place (rosters)"] {
    link team
    link person
    link season_and_the_league_code
    data position_shirt_number
    data date_added_date_removed
  }
  ratings["Rating (ratings)"] {
    link person
    data position
    data rating_H10B
    data suggested_salary
  }
  people["Person (people)"] {
    data name_sex
    data birth_month_and_year
    data our_id_on_the_site_L0001
    data NBHPA_person_number
  }
  section_players["Season salary (section_players)"] {
    link season
    link person
    data section_draft_or_teams
    data salary_as_a_player
    data salary_as_a_goalie
  }
```

There is one draft per league and season. A slot remembers its first team when it is traded. Undo removes the pick and the lineup place.

## Game nights, captains and payments

These parts belong to the ongoing season too. The admin can show or hide each of them (Gestion).

```mermaid
erDiagram
  games ||--o{ replacements : "has"
  replacements ||--o{ replacement_lines : "has"
  people ||--o{ replacement_lines : "absent"
  people ||--o{ replacement_lines : "replaces"
  teams ||--o{ replacements : "asks"
  teams ||--o{ games : "has"
  games ||--o{ game_rosters : "keeps"
  teams ||--o{ game_rosters : "has"
  teams ||--o{ captain_access : "opens"
  captains ||--o{ captain_access : "gets"
  league_prices ||..o{ inscriptions : "amount"
  inscriptions ||--o{ payments : "is paid by"
  games["Game (games)"] {
    link season_and_the_league_code
    link away_team_home_team
    data date_time_venue
    data cancelled_changed_by_hand
    data NBHPA_game_number
  }
  replacements["Replacement request (replacements)"] {
    link game_and_a_copy_of_its_date
    link team_season_league_code
    data status_note
    data result_of_the_checks
    data who_decided_and_when
  }
  replacement_lines["Replacement line (replacement_lines)"] {
    link request
    link absent_person
    link replacement_or_a_guest
    data both_salaries_that_day
    data shirt_number_that_night
  }
  people["Person (people)"] {
    data name_sex
    data birth_month_and_year
    data our_id_on_the_site_L0001
    data NBHPA_person_number
  }
  game_rosters["Lineup of a past game (game_rosters)"] {
    link game
    link team
    link person
    data position_shirt_number
  }
  teams["Team (teams)"] {
    link season
    data league_code
    data name_short_code_logo
    data NBHPA_team_number
    data the_team_it_continues
    data to_confirm_or_not
  }
  captain_access["Captain access (captain_access)"] {
    link captain
    link season_and_the_league_code
    link team
    data date_taken_back
  }
  captains["Captain account (captains)"] {
    data email_name
    data our_id_on_the_site
    data last_sign_in_closed_or_not
  }
  league_prices["League price (league_prices)"] {
    data league_code
    data price_of_a_season
    data price_of_a_longer_plan
  }
  inscriptions["Fee owed (inscriptions)"] {
    link person
    link first_season
    data league_code
    data number_of_seasons
    data amount_note
  }
  payments["Payment (payments)"] {
    link fee
    data amount_method_note
    data date
  }
```

A salary is copied into the replacement line on the day of the request. A later change of salary never rewrites an old decision.

## Past seasons: joined by the NBHPA number

Most past seasons are older than our tools, so they are not in our seasons table. A person finds their past stats through their NBHPA person number. No number means no past stats.

```mermaid
erDiagram
  league_nbhpa ||..o{ stat_lists : "has"
  stat_lists ||..o{ stat_lines : "has"
  people ||..o{ stat_lines : "number"
  league_nbhpa["NBHPA league number (league_nbhpa)"] {
    data league_code
    data NBHPA_league_number
  }
  stat_lists["Past season of a league (stat_lists)"] {
    data NBHPA_season_number
    data NBHPA_league_number
    data season_name_league_order
    data playoffs_or_not
    data league_averages_date_read
  }
  stat_lines["Past stats of a person (stat_lines)"] {
    data NBHPA_person_number
    link past_season_of_a_league
    data position
    data games_goals_assists
    data wins_goals_against
  }
  people["Person (people)"] {
    data name_sex
    data birth_month_and_year
    data our_id_on_the_site_L0001
    data NBHPA_person_number
  }
```

These are totals per season, never single games.

A dotted line: joined by a number or a code; the database does not check it.

## Easy to get wrong

- **A league is only a code:** `retro`, `4v4-b`. Every pink table carries it. Its name, colour and logo can change from one season to the next; the code never changes.
- **The captain is marked on the sign-up:** not on the team and not on the lineup place. A captain **account** (to sign in) is another table.
- **The salary is per section, not per league:** A person who plays in two draft leagues has one draft salary for the season.
- **A rating is not a salary:** The rating is the league’s list, kept for all seasons. It suggests a salary for somebody who has none. The season salary is the one that counts.
- **Leaving a team keeps the line:** The lineup place gets a "removed" date. So we know who was there before.
- **One person has three numbers:** our database number (private), our id on the site (`L0001`), and the NBHPA person number. The last one brings the stats, past and current.
- **A season reaches the site in two steps:** Its status is "current" and it has an NBHPA season number. A season being prepared is never given out, so a draft stays private.

## Where each piece of information lives

| What | Where | Who changes it |
|---|---|---|
| Teams, lineups, captains, salaries, drafts | The tools database (the drawings above) | The admins. The public site reads the teams, lineups and captains live. |
| Our ids of people (`L0001`) | `registry/people.json` | Automatic, with "Données du site public" and "Mettre sur le site". An id is never changed or reused. |
| The season and the leagues the site shows | `leagues.json` | "Mettre sur le site" |
| Stats, games and standings of the season | NBHPA. We keep a copy in `data/`, so a page opens fast | NBHPA, read live by the browser. The copy: "Données du site public". |
| Stats of past seasons | The tools database (past seasons) | "Garder", in Saisons |
| An old season of the site | `data/archive/<NBHPA season number>/` | "Mettre sur le site", when the next season takes its place |

## Every table

Not listed: the columns that say who made or changed a line, and when. "→" is a link to another table.

### Season (`seasons`)
Pink. Last change: 2026-12-27.

| Holds | Columns |
|---|---|
| name | `name`, `key` |
| status: next, current, archived | `status` |
| order (202701) | `seq` |
| NBHPA season, playoff numbers | `nbhpa_season_id`, `nbhpa_playoff_season_id` |
| draft night logo, background | `draft_logo`, `draft_bg` |

### League rules (`season_leagues`)
Pink. Last change: 2026-12-31.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| league code | `league` |
| name, colour, logo this season | `name`, `short`, `theme`, `logo` |
| salary cap, notes | `salary_cap`, `notes` |
| men and women per team | `team_m`, `team_f` |
| most trades per team | `max_trades` |
| on or off, minimum ages | `enabled`, `min_age_m`, `min_age_f`, `min_age_g`, `age_on` |

### Champion (`champions`)
Pink. Last change: 2026-12-17.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| league code | `league` |
| NBHPA team number, name | `team_id`, `team_abb`, `team_name` |

### Team (`teams`)
Pink. Last change: 2026-12-29.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| league code | `league` |
| name, short code, logo | `name`, `abb`, `logo` |
| NBHPA team number | `nbhpa_team_id` |
| the team it continues | `prev_team` |
| to confirm, or not | `to_confirm` |

### Lineup place (`rosters`)
Pink. Last change: 2026-11-20.

| Holds | Columns |
|---|---|
| → team | `team_id` |
| → person | `person_id` |
| → season, and the league code | `season_id`, `league` |
| position, shirt number | `pos`, `jersey` |
| date added, date removed | `added_at`, `removed_at` |

### Person (`people`)
Blue. Last change: 2026-10-16.

| Holds | Columns |
|---|---|
| name, sex | `name`, `sex` |
| birth month and year | `birth_month`, `birth_year` |
| our id on the site (L0001) | `site_id` |
| NBHPA person number | `nid` |

### Sign-up (`league_players`)
Pink. Last change: 2026-12-25.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| → person | `person_id` |
| league code | `league` |
| position | `pos` |
| captain or protected | `hold` |

### Season salary (`section_players`)
Pink. Last change: 2026-10-16.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| → person | `person_id` |
| section (draft or teams) | `section` |
| salary as a player | `salary_s` |
| salary as a goalie | `salary_g` |

### Rating (`ratings`)
Blue. Last change: 2026-12-25.

| Holds | Columns |
|---|---|
| → person | `person_id` |
| position | `pos` |
| rating (H10B) | `cote` |
| suggested salary | `salary` |

### Draft (`drafts`)
Orange. Last change: 2026-12-27.

| Holds | Columns |
|---|---|
| → season | `season_id` |
| league code | `league` |
| status: setup, live, done | `status` |
| the clock | `pick_seconds`, `clock_at`, `clock_left` |
| private links, 4-digit code | `code`, `screen_key`, `captain_key`, `captain_picks`, `public` |
| what the big screen shows | `reveal_pick`, `announce_trade`, `announce_at`, `show_salary`, `rev` |
| pick sent by a captain | `sub_pick`, `sub_team`, `sub_person`, `sub_at`, `sub_ran` |

### Slot (`draft_picks`)
Orange. Last change: 2026-12-25.

| Holds | Columns |
|---|---|
| → draft | `draft_id` |
| → team that picks now | `team_id` |
| → team that had it first | `orig_team` |
| → person picked | `person_id` |
| → lineup place it made | `roster_id` |
| order, round, time, passed | `no`, `round`, `picked_at`, `passed_at` |

### Trade (`draft_trades`)
Orange. Last change: 2026-12-25.

| Holds | Columns |
|---|---|
| → draft | `draft_id` |
| → team A, team B | `team_a`, `team_b` |
| players and slots moved | `detail` |

### Game (`games`)
Pink. Last change: 2026-10-17.

| Holds | Columns |
|---|---|
| → season, and the league code | `season_id`, `league` |
| → away team, home team | `away_team`, `home_team` |
| date, time, venue | `date`, `time`, `venue`, `court` |
| cancelled, changed by hand | `cancelled`, `edited` |
| NBHPA game number | `nbhpa_game_id` |

### Replacement request (`replacements`)
Pink. Last change: 2026-11-20.

| Holds | Columns |
|---|---|
| → game, and a copy of its date | `game_ref`, `game_id`, `game_date`, `game_time`, `game_label` |
| → team, season, league code | `team_id`, `season_id`, `league` |
| status, note | `status`, `note`, `auto`, `cancelled_at`, `captain_hidden_at` |
| result of the checks | `result`, `checks` |
| who decided, and when | `decided_by`, `decided_at`, `decision_note` |

### Replacement line (`replacement_lines`)
Pink. Last change: 2026-11-20.

| Holds | Columns |
|---|---|
| → request | `replacement_id` |
| → absent person | `absent_id`, `absent_pos` |
| → replacement, or a guest | `sub_id`, `sub_pos`, `guest_name`, `guest_sex`, `guest_age`, `guest_nid` |
| both salaries that day | `absent_salary`, `sub_salary` |
| shirt number that night | `sub_jersey` |

### Lineup of a past game (`game_rosters`)
Pink. Last change: 2026-11-20.

| Holds | Columns |
|---|---|
| → game | `game_ref` |
| → team | `team_id` |
| → person | `person_id` |
| position, shirt number | `pos`, `jersey` |

### Captain access (`captain_access`)
Pink. Last change: 2026-10-16.

| Holds | Columns |
|---|---|
| → captain | `captain_id` |
| → season, and the league code | `season_id`, `league` |
| → team | `team_ref`, `team_id`, `team_abb`, `team_name` |
| date taken back | `revoked_at` |

### Captain account (`captains`)
Blue. Last change: 2026-10-16.

| Holds | Columns |
|---|---|
| email, name | `email`, `name` |
| our id on the site | `person_id` |
| last sign-in, closed or not | `last_login_at`, `disabled_at` |

### League price (`league_prices`)
Blue. Last change: 2026-11-21.

| Holds | Columns |
|---|---|
| league code | `league` |
| price of a season | `season_price` |
| price of a longer plan | `plan_on`, `plan_price`, `plan_seasons` |

### Fee owed (`inscriptions`)
Pink. Last change: 2026-11-22.

| Holds | Columns |
|---|---|
| → person | `person_id` |
| → first season | `season_id` |
| league code | `league` |
| number of seasons | `seasons` |
| amount, note | `amount`, `note` |

### Payment (`payments`)
Pink. Last change: 2026-11-21.

| Holds | Columns |
|---|---|
| → fee | `inscription_id` |
| amount, method, note | `amount`, `method`, `note` |
| date | `created_at` |

### NBHPA league number (`league_nbhpa`)
Blue. Last change: 2026-12-28.

| Holds | Columns |
|---|---|
| league code | `league` |
| NBHPA league number | `nb_category` |

### Past season of a league (`stat_lists`)
Blue. Last change: 2026-12-28.

| Holds | Columns |
|---|---|
| NBHPA season number | `nb_season` |
| NBHPA league number | `nb_category` |
| season name, league, order | `season_name`, `name`, `seq` |
| playoffs, or not | `playoffs` |
| league averages, date read | `sk_gp`, `sk_p`, `gk_gp`, `gk_ga`, `read_at` |

### Past stats of a person (`stat_lines`)
Blue. Last change: 2026-12-28.

| Holds | Columns |
|---|---|
| NBHPA person number | `nid` |
| → past season of a league | `nb_season`, `nb_category` |
| position | `pos` |
| games, goals, assists… | `gp`, `g`, `a`, `p`, `pim` |
| wins, goals against… | `w`, `l`, `t`, `ga`, `so` |

### League made in the admin (`leagues`)
Blue. Last change: 2026-12-26. Only the leagues made in the admin. The first six come from `leagues.json`.

| Holds | Columns |
|---|---|
| league code, section | `slug`, `section` |
| name, colour, logo | `name`, `short`, `theme`, `logo` |
| the season it starts | `first_seq` |

### Picture (`images`)
Blue. Last change: 2026-12-27. Our logos and backgrounds. Teams, leagues and seasons point to them.

| Holds | Columns |
|---|---|
| the picture, and a small one | `mime`, `data`, `small` |

### Admin (`admins`)
Blue. Last change: 2026-10-16. Who can enter the admin.

| Holds | Columns |
|---|---|
| email, name | `email`, `name` |
| last sign-in, closed or not | `last_login_at`, `disabled_at` |

### Sign-in code (`login_codes`)
Blue. Last change: 2026-10-16. The code sent by email.

| Holds | Columns |
|---|---|
| who asked (scrambled) | `kind`, `email_h`, `user_id`, `ip_h` |
| the code (scrambled), its end | `code_h`, `attempts`, `expires_at`, `used_at` |

### Open session (`sessions`)
Blue. Last change: 2026-10-16. Who is signed in now.

| Holds | Columns |
|---|---|
| who is signed in, until when | `token_h`, `kind`, `user_id`, `expires_at` |

### Journal (`audit`)
Blue. Last change: 2026-10-16. Who did what, and when. Every change is in it.

| Holds | Columns |
|---|---|
| when, who | `at`, `actor_kind`, `actor_id` |
| what was done, on what | `action`, `target`, `detail` |

### Switch (`features`)
Blue. Last change: 2026-12-25. The parts of the admin that are shown or hidden.

| Holds | Columns |
|---|---|
| part of the admin, on or off | `key`, `enabled` |
