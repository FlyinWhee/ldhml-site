// The map of our data model (owner, 2026-12-29: "maintained and referred to as needed ... I need to make sure I stay on top of it").
// THE ONE PLACE TO EDIT. build.mjs makes ../data-map.md and page.html from it; tools/test/test-data-map.mjs compares it with the migrations
// and fails when a table, a column, a link or a migration is missing here. Plain words: the reader is not a developer.

/** What a colour means: [title, one sentence]. */
export const KINDS = {
  keep: ['Blue stays forever', 'People, ratings, past stats. One copy, used by every season.'],
  season: ['Pink belongs to a season', 'A new season starts empty. Changing it never touches an old one.'],
  draft: ['Orange is the draft', 'Three tables. When a pick is made, the draft writes a normal pink line.']
};

/** table: [name in plain words, kind, fields]. A field: [text, its columns]. "> " in front: a link to another table.
 *  Not listed: who made or changed a line, and when (HOUSE in the test). */
export const TABLES = {
  seasons: ['Season', 'season', [['name', 'name,key'], ['status: next, current, archived', 'status'], ['order (202701)', 'seq'], ['NBHPA season, playoff numbers', 'nbhpa_season_id,nbhpa_playoff_season_id'], ['draft night logo, background', 'draft_logo,draft_bg']]],
  season_leagues: ['League rules', 'season', [['> season', 'season_id'], ['league code', 'league'], ['name, colour, logo this season', 'name,short,theme,logo'], ['salary cap, notes', 'salary_cap,notes'], ['men and women per team', 'team_m,team_f'], ['most trades per team', 'max_trades'], ['on or off, minimum ages', 'enabled,min_age_m,min_age_f,min_age_g,age_on']]],
  champions: ['Champion', 'season', [['> season', 'season_id'], ['league code', 'league'], ['NBHPA team number, name', 'team_id,team_abb,team_name']]],
  teams: ['Team', 'season', [['> season', 'season_id'], ['league code', 'league'], ['name, short code, logo', 'name,abb,logo'], ['NBHPA team number', 'nbhpa_team_id'], ['the team it continues', 'prev_team'], ['to confirm, or not', 'to_confirm']]],
  rosters: ['Lineup place', 'season', [['> team', 'team_id'], ['> person', 'person_id'], ['> season, and the league code', 'season_id,league'], ['position, shirt number', 'pos,jersey'], ['date added, date removed', 'added_at,removed_at']]],
  people: ['Person', 'keep', [['name, sex', 'name,sex'], ['birth month and year', 'birth_month,birth_year'], ['our id on the site (L0001)', 'site_id'], ['NBHPA person number', 'nid']]],
  league_players: ['Sign-up', 'season', [['> season', 'season_id'], ['> person', 'person_id'], ['league code', 'league'], ['position', 'pos'], ['captain or protected', 'hold']]],
  section_players: ['Season salary', 'season', [['> season', 'season_id'], ['> person', 'person_id'], ['section (draft or teams)', 'section'], ['salary as a player', 'salary_s'], ['salary as a goalie', 'salary_g']]],
  ratings: ['Rating', 'keep', [['> person', 'person_id'], ['position', 'pos'], ['rating (H10B)', 'cote'], ['suggested salary', 'salary']]],
  drafts: ['Draft', 'draft', [['> season', 'season_id'], ['league code', 'league'], ['status: setup, live, done', 'status'], ['the clock', 'pick_seconds,clock_at,clock_left'], ['private links, 4-digit code', 'code,screen_key,captain_key,captain_picks,public'], ['what the big screen shows', 'reveal_pick,announce_trade,announce_at,show_salary,rev'], ['pick sent by a captain', 'sub_pick,sub_team,sub_person,sub_at,sub_ran']]],
  draft_picks: ['Slot', 'draft', [['> draft', 'draft_id'], ['> team that picks now', 'team_id'], ['> team that had it first', 'orig_team'], ['> person picked', 'person_id'], ['> lineup place it made', 'roster_id'], ['order, round, time, passed', 'no,round,picked_at,passed_at']]],
  draft_trades: ['Trade', 'draft', [['> draft', 'draft_id'], ['> team A, team B', 'team_a,team_b'], ['players and slots moved', 'detail']]],
  games: ['Game', 'season', [['> season, and the league code', 'season_id,league'], ['> away team, home team', 'away_team,home_team'], ['date, time, venue', 'date,time,venue,court'], ['cancelled, changed by hand', 'cancelled,edited'], ['NBHPA game number', 'nbhpa_game_id']]],
  replacements: ['Replacement request', 'season', [['> game, and a copy of its date', 'game_ref,game_id,game_date,game_time,game_label'], ['> team, season, league code', 'team_id,season_id,league'], ['status, note', 'status,note,auto,cancelled_at,captain_hidden_at'], ['result of the checks', 'result,checks'], ['who decided, and when', 'decided_by,decided_at,decision_note']]],
  replacement_lines: ['Replacement line', 'season', [['> request', 'replacement_id'], ['> absent person', 'absent_id,absent_pos'], ['> replacement, or a guest', 'sub_id,sub_pos,guest_name,guest_sex,guest_age,guest_nid'], ['both salaries that day', 'absent_salary,sub_salary'], ['shirt number that night', 'sub_jersey']]],
  game_rosters: ['Lineup of a past game', 'season', [['> game', 'game_ref'], ['> team', 'team_id'], ['> person', 'person_id'], ['position, shirt number', 'pos,jersey']]],
  captain_access: ['Captain access', 'season', [['> captain', 'captain_id'], ['> season, and the league code', 'season_id,league'], ['> team', 'team_ref,team_id,team_abb,team_name'], ['date taken back', 'revoked_at']]],
  captains: ['Captain account', 'keep', [['email, name', 'email,name'], ['our id on the site', 'person_id'], ['last sign-in, closed or not', 'last_login_at,disabled_at']]],
  league_prices: ['League price', 'keep', [['league code', 'league'], ['price of a season', 'season_price'], ['price of a longer plan', 'plan_on,plan_price,plan_seasons']]],
  inscriptions: ['Fee owed', 'season', [['> person', 'person_id'], ['> first season', 'season_id'], ['league code', 'league'], ['number of seasons', 'seasons'], ['amount, note', 'amount,note']]],
  payments: ['Payment', 'season', [['> fee', 'inscription_id'], ['amount, method, note', 'amount,method,note'], ['date', 'created_at']]],
  league_nbhpa: ['NBHPA league number', 'keep', [['league code', 'league'], ['NBHPA league number', 'nb_category']]],
  stat_lists: ['Past season of a league', 'keep', [['NBHPA season number', 'nb_season'], ['NBHPA league number', 'nb_category'], ['season name, league, order', 'season_name,name,seq'], ['playoffs, or not', 'playoffs'], ['league averages, date read', 'sk_gp,sk_p,gk_gp,gk_ga,read_at']]],
  stat_lines: ['Past stats of a person', 'keep', [['NBHPA person number', 'nid'], ['> past season of a league', 'nb_season,nb_category'], ['position', 'pos'], ['games, goals, assists…', 'gp,g,a,p,pim'], ['wins, goals against…', 'w,l,t,ga,so']]],
  // in no drawing (SUPPORT)
  leagues: ['League made in the admin', 'keep', [['league code, section', 'slug,section'], ['name, colour, logo', 'name,short,theme,logo'], ['the season it starts', 'first_seq']]],
  images: ['Picture', 'keep', [['the picture, and a small one', 'mime,data,small']]],
  admins: ['Admin', 'keep', [['email, name', 'email,name'], ['last sign-in, closed or not', 'last_login_at,disabled_at']]],
  login_codes: ['Sign-in code', 'keep', [['who asked (scrambled)', 'kind,email_h,user_id,ip_h'], ['the code (scrambled), its end', 'code_h,attempts,expires_at,used_at']]],
  sessions: ['Open session', 'keep', [['who is signed in, until when', 'token_h,kind,user_id,expires_at']]],
  audit: ['Journal', 'keep', [['when, who', 'at,actor_kind,actor_id'], ['what was done, on what', 'action,target,detail']]],
  features: ['Switch', 'keep', [['part of the admin, on or off', 'key,enabled']]]
};
export const SUPPORT = { leagues: 'Only the leagues made in the admin. The first six come from `leagues.json`.', images: 'Our logos and backgrounds. Teams, leagues and seasons point to them.', admins: 'Who can enter the admin.', login_codes: 'The code sent by email.', sessions: 'Who is signed in now.', audit: 'Who did what, and when. Every change is in it.', features: 'The parts of the admin that are shown or hidden.' };

/** The drawings. at: table -> [column 0 to 3, y]. links: [the one, side.offset, the many, side.offset, label, middle, dashed, '11' = one to one].
 *  dashed: joined by a number or a code; the database does not check it. */
export const DRAWINGS = {
  season: { title: 'The season: who plays where', h: 640,
    text: 'Read the top row from left to right: a season has teams, a team has lineup places, each place is one person. The tables under it add the rules, the sign-ups and the salaries.',
    note: 'The public site reads the top row live, plus the captain from the sign-up. It never gets the salary, the birth date or the sex.',
    at: { seasons: [0, 0], teams: [1, 0], rosters: [2, 0], people: [3, 0], season_leagues: [0, 235], champions: [0, 480], league_players: [2, 235], section_players: [2, 455] },
    links: [['seasons', 'r.30', 'teams', 'l.30', 'has'], ['teams', 'r.30', 'rosters', 'l.30', 'has'], ['people', 'l.30', 'rosters', 'r.30', 'fills'], ['seasons', 'b.130', 'season_leagues', 't.130', 'sets'], ['seasons', 'l.100', 'champions', 'l.60', '', -18], ['seasons', 'r.110', 'league_players', 'l.60', 'signs up', 285], ['seasons', 'r.130', 'section_players', 'l.60', '', 298], ['people', 'b.100', 'league_players', 'r.60', 'is signed up'], ['people', 'b.160', 'section_players', 'r.60', 'has a salary']] },
  draft: { title: 'The draft: from the pool to the lineup', h: 660,
    text: 'There is no table for the pool. The pool is every **sign-up** of the league with no **lineup place** yet. That is why a season is ready to play when its draft ends: there is nothing to copy.',
    note: 'There is one draft per league and season. A slot remembers its first team when it is traded. Undo removes the pick and the lineup place.',
    at: { seasons: [0, 0], drafts: [0, 235], draft_trades: [0, 500], draft_picks: [1, 235], league_players: [2, 0], teams: [2, 235], rosters: [2, 480], ratings: [3, 0], people: [3, 235], section_players: [3, 480] },
    links: [['seasons', 'r.30', 'league_players', 'l.30', 'signs up'], ['seasons', 'b.130', 'drafts', 't.130', 'has'], ['drafts', 'b.130', 'draft_trades', 't.130', 'has'], ['drafts', 'r.70', 'draft_picks', 'l.70', 'in order'], ['league_players', 'l.110', 'draft_picks', 't.130', 'chosen from', 0, 1, '11'], ['teams', 'l.70', 'draft_picks', 'r.70', 'picks in'], ['teams', 'b.130', 'rosters', 't.130', 'has'], ['draft_picks', 'b.130', 'rosters', 'l.90', 'a pick writes', 0, 1, '11'], ['people', 'l.40', 'league_players', 'r.60', '', 925], ['people', 'l.100', 'rosters', 'r.60', '', 925], ['people', 't.130', 'ratings', 'b.130', 'has'], ['people', 'b.130', 'section_players', 't.130', 'has']] },
  nights: { title: 'Game nights, captains and payments', h: 612,
    text: 'These parts belong to the ongoing season too. The admin can show or hide each of them (Gestion).',
    note: 'A salary is copied into the replacement line on the day of the request. A later change of salary never rewrites an old decision.',
    at: { games: [0, 0], replacements: [1, 0], replacement_lines: [2, 0], people: [3, 0], game_rosters: [0, 235], teams: [1, 235], captain_access: [2, 235], captains: [3, 235], league_prices: [1, 460], inscriptions: [2, 430], payments: [3, 430] },
    links: [['games', 'r.40', 'replacements', 'l.40', 'has'], ['replacements', 'r.40', 'replacement_lines', 'l.40', 'has'], ['people', 'l.40', 'replacement_lines', 'r.40', 'absent'], ['people', 'l.80', 'replacement_lines', 'r.80', 'replaces'], ['teams', 't.130', 'replacements', 'b.130', 'asks'], ['teams', 'l.40', 'games', 'r.110', '', 285], ['games', 'b.130', 'game_rosters', 't.130', 'keeps'], ['teams', 'l.90', 'game_rosters', 'r.90', ''], ['teams', 'r.60', 'captain_access', 'l.60', 'opens'], ['captains', 'l.60', 'captain_access', 'r.60', 'gets'], ['league_prices', 'r.50', 'inscriptions', 'l.80', 'amount', 0, 1], ['inscriptions', 'r.60', 'payments', 'l.60', 'is paid by']] },
  past: { title: 'Past seasons: joined by the NBHPA number', h: 175,
    text: 'Most past seasons are older than our tools, so they are not in our seasons table. A person finds their past stats through their NBHPA person number. No number means no past stats.',
    note: 'These are totals per season, never single games.',
    at: { league_nbhpa: [0, 0], stat_lists: [1, 0], stat_lines: [2, 0], people: [3, 0] },
    links: [['league_nbhpa', 'r.60', 'stat_lists', 'l.60', 'has', 0, 1], ['stat_lists', 'r.60', 'stat_lines', 'l.60', 'has', 0, 1], ['people', 'l.110', 'stat_lines', 'r.110', 'number', 0, 1]] }
};

/** What is easy to get wrong. */
export const TRAPS = [
  ['A league is only a code', '`retro`, `4v4-b`. Every pink table carries it. Its name, colour and logo can change from one season to the next; the code never changes.'],
  ['The captain is marked on the sign-up', 'not on the team and not on the lineup place. A captain **account** (to sign in) is another table.'],
  ['The salary is per section, not per league', 'A person who plays in two draft leagues has one draft salary for the season.'],
  ['A rating is not a salary', 'The rating is the league’s list, kept for all seasons. It suggests a salary for somebody who has none. The season salary is the one that counts.'],
  ['Leaving a team keeps the line', 'The lineup place gets a "removed" date. So we know who was there before.'],
  ['One person has three numbers', 'our database number (private), our id on the site (`L0001`), and the NBHPA person number. The last one brings the stats, past and current.'],
  ['A season reaches the site in two steps', 'Its status is "current" and it has an NBHPA season number. A season being prepared is never given out, so a draft stays private.']
];

/** Where each piece of information lives, in and out of the database: [what, where, who changes it]. */
export const PLACES = [
  ['Teams, lineups, captains, salaries, drafts', 'The tools database (the drawings above)', 'The admins. The public site reads the teams, lineups and captains live.'],
  ['Our ids of people (`L0001`)', '`registry/people.json`', 'Automatic, with "Données du site public" and "Mettre sur le site". An id is never changed or reused.'],
  ['The season and the leagues the site shows', '`leagues.json`', '"Mettre sur le site"'],
  ['Stats, games and standings of the season', 'NBHPA. We keep a copy in `data/`, so a page opens fast', 'NBHPA, read live by the browser. The copy: "Données du site public".'],
  ['Stats of past seasons', 'The tools database (past seasons)', '"Garder", in Saisons'],
  ['An old season of the site', '`data/archive/<NBHPA season number>/`', '"Mettre sur le site", when the next season takes its place']
];

/** One line per change of the database: [migration, date, what it means, the tables it made or changed]. */
export const CHANGES = [
  ['0025', '2026-12-31', 'The most trades a team can make in the draft, a rule of the league and the season. Empty = no limit.', 'season_leagues'],
  ['0024', '2026-12-29', 'A team of a coming season can be marked "to confirm".', 'teams'],
  ['0023', '2026-12-28', 'Past seasons: one line of totals per person, league and season. The NBHPA number of each league.', 'stat_lists,stat_lines,league_nbhpa'],
  ['0022', '2026-12-27', 'A captain can send a pick, with a 4-digit code. An admin presents it.', 'drafts'],
  ['0021', '2026-12-27', 'Our own pictures: logos of teams and leagues, and the look of the draft night.', 'images,seasons'],
  ['0020', '2026-12-26', 'A new league can start in the admin. A league can have another name, colour and logo from a season on.', 'leagues,season_leagues'],
  ['0019', '2026-12-25', 'Seasons have an order. A team knows which team of the last season it continues.', 'seasons,teams'],
  ['0018', '2026-12-25', 'The rating list of the league, kept for all seasons.', 'ratings'],
  ['0017', '2026-12-25', 'The number of men and women per team.', 'season_leagues,league_players'],
  ['0016', '2026-12-25', 'Captains and protected players are marked on the sign-up. The screens announce a trade.', 'league_players,drafts'],
  ['0015', '2026-12-25', 'The draft: the draft, its slots, its trades. The parts of the admin that can be hidden.', 'drafts,draft_picks,draft_trades,features,league_players'],
  ['0014', '2026-12-17', 'The champion of each league and season, picked by an admin.', 'champions'],
  ['0013', '2026-11-25', 'The NBHPA number of the playoffs, on the season.', 'seasons'],
  ['0012', '2026-11-22', 'A default price. No new table.', 'inscriptions'],
  ['0011', '2026-11-21', 'Payments: the price of a league, what a person owes, what they paid.', 'league_prices,inscriptions,payments'],
  ['0010', '2026-11-20', 'Shirt numbers. A copy of the lineup of a past game, so a later change never rewrites it.', 'rosters,replacements,replacement_lines,game_rosters'],
  ['0009', '2026-10-17', 'Sign-ups made simple: signed up or not. No waiting list.', 'league_players,season_leagues'],
  ['0008', '2026-10-17', 'Sign-ups: who plays in a league for a season.', 'league_players,season_leagues'],
  ['0007', '2026-10-17', 'Our own schedule. Team logos.', 'games,replacements,teams'],
  ['0006', '2026-10-16', 'A league can be off for a season.', 'season_leagues'],
  ['0005', '2026-10-16', 'A captain can hide an old request.', 'replacements'],
  ['0004', '2026-10-16', 'A guest can be a replacement.', 'replacement_lines'],
  ['0003', '2026-10-16', 'Replacement requests.', 'replacements,replacement_lines,season_leagues'],
  ['0002', '2026-10-16', 'People, teams, lineups, salaries, league rules.', 'people,section_players,teams,rosters,season_leagues,captain_access'],
  ['0001', '2026-10-16', 'Seasons, admins, captains, sign-in, the journal.', 'seasons,admins,captains,captain_access,login_codes,sessions,audit']
];

/** How each feature uses the data, newest first (owner, 2026-12-29: "it should be clearly stated how we're changing it and using it for new features").
 *  [name, date, { reads, writes: tables; model: what it changed in the model, in plain words, or '' for nothing; since: its migrations; src: its files in tools/src; how }] */
export const FEATURES = [
  ['The public site shows our data', '2026-12-29', { reads: 'seasons,season_leagues,teams,rosters,people,league_players,stat_lists,stat_lines', writes: '', model: '', since: '', src: 'site-api.js',
    how: 'The page asks for the lineups of its season each time it opens. It gets names, positions and captains, never a salary or a birth date.' }],
  ['Mettre sur le site, and Données du site public', '2026-12-29', { reads: 'seasons,season_leagues,teams,rosters,people,league_nbhpa,champions,drafts', writes: 'seasons,teams,people', model: '', since: '', src: 'site-season.js,publish.js',
    how: 'The season becomes "current", our teams get their NBHPA number, and the people of our lineups get their id of the site. The rest goes to files of the site, not to the database.' }],
  ['Past seasons of a player', '2026-12-28', { reads: 'people,seasons', writes: 'stat_lists,stat_lines,league_nbhpa', model: 'Three new tables. They are joined by the NBHPA person number, not by our person, because most of these seasons are older than our tools.', since: '0023', src: 'careers.js',
    how: 'One line of totals per person, league and season. The site, the admin and the draft simulation read it.' }],
  ['Our own pictures', '2026-12-27', { reads: '', writes: 'images,teams,season_leagues,leagues,seasons', model: 'One new table. A team, a league or a season keeps the address of its picture.', since: '0021', src: 'images.js',
    how: 'The same picture can serve many times. A picture that nothing uses is deleted after a day.' }],
  ['The draft', '2026-12-25', { reads: 'seasons,season_leagues,teams,people,league_players,section_players', writes: 'drafts,draft_picks,draft_trades,rosters,league_players,section_players,season_leagues', model: 'Three new tables, and one mark on the sign-up (captain or protected). The pool and the result use the tables that were already there.', since: '0015,0016,0017,0022,0025', src: 'drafts.js,sim.js',
    how: 'A pick fills the slot and writes the lineup place. A trade moves both. The trades of a team are counted from the list of trades, against the limit in the league rules. The page of the presenter reads the lineups of last season, to say which team a player comes from. The simulation of the captains only reads.' }],
  ['Load the league’s files', '2026-12-25', { reads: 'seasons,teams,drafts', writes: 'people,league_players,section_players,ratings,rosters', model: 'One new table: the rating list, for all seasons.', since: '0018', src: 'import.js',
    how: 'The file finds the person by the NBHPA number, then by the name. The file wins over NBHPA.' }],
  ['A new season from the last one', '2026-12-25', { reads: 'seasons,teams,rosters,people,captains', writes: 'teams,season_leagues,rosters,league_players,section_players,captain_access', model: 'Seasons have an order, and a team knows the team it continues.', since: '0019', src: 'carry.js',
    how: 'It copies lines to the new season. The old season stays as it was.' }],
  ['Champions', '2026-12-17', { reads: 'seasons,teams', writes: 'champions', model: 'One new table.', since: '0014', src: 'champions.js', how: 'One team per league and season, picked by an admin.' }],
  ['Payments', '2026-11-21', { reads: 'seasons,season_leagues,teams,rosters,people,league_players', writes: 'league_prices,inscriptions,payments', model: 'Three new tables.', since: '0011,0012', src: 'payments.js',
    how: 'A sign-up creates a fee. The fee keeps its own amount, so a new price never changes an old one.' }],
  ['Schedule and game lineups', '2026-10-17', { reads: 'seasons,season_leagues,teams,people,rosters,section_players,replacements,replacement_lines', writes: 'games,game_rosters', model: 'Two new tables, and the shirt number on the lineup place.', since: '0007,0010', src: 'games.js,lineups.js',
    how: 'The lineup of a night is not stored: it is the lineup places, minus the absent, plus the replacements. A past game keeps a copy only when the lineup changes after it.' }],
  ['Seasons, leagues and their rules', '2026-10-16', { reads: 'champions,drafts,games,inscriptions,league_players,rosters,teams', writes: 'seasons,season_leagues,leagues', model: 'Three tables. The last one came on 26 December, so a new league needs no developer.', since: '0001,0006,0013,0020', src: 'admin-api.js,seasons.js,leagues.js',
    how: 'The first six leagues are not in the database: they come from `leagues.json`.' }],
  ['Teams, players and salaries', '2026-10-16', { reads: 'seasons,games,captains', writes: 'people,teams,rosters,league_players,section_players,season_leagues', model: 'The core of the model.', since: '0002,0008,0009,0024', src: 'roster-api.js',
    how: 'A player who changes team gets a new lineup place. The old one gets its "removed" date.' }],
  ['Replacements', '2026-10-16', { reads: 'seasons,season_leagues,teams,rosters,people,section_players,games,captains', writes: 'replacements,replacement_lines', model: 'Two new tables.', since: '0003,0004,0005', src: 'replacements.js',
    how: 'The salary cap and the ages are checked with the season salary and the league rules. The result is kept with the request.' }],
  ['Captain accounts', '2026-10-16', { reads: 'seasons,season_leagues,teams,rosters,people,league_players,section_players', writes: 'captains,captain_access', model: 'Two tables: the account stays, the access is per season and team.', since: '0001,0002', src: 'captain-api.js,admin-api.js',
    how: 'The captain mark on a sign-up does not open an account. An admin gives the access.' }],
  ['Sign-in, journal, hidden parts', '2026-10-16', { reads: '', writes: 'admins,login_codes,sessions,audit,features', model: 'Five tables that support the rest.', since: '0001,0015', src: 'auth.js,admins.js,demo.js,features.js', how: 'Every change in the admin writes a line in the journal.' }]
];

/** What could change the model next: [what, what it does to the model, what it waits for]. The details are in docs/open-items.md. */
export const PLANNED = [
  ['The captain belongs to the team, not to the sign-up', 'One mark (captain or protected) moves from **Sign-up** to **Lineup place**. No new table.', 'Your yes, and the end of the drafts of 3 January 2027.'],
  ['A page that says what is complete and what is missing, per league', 'No change expected: it only reads.', 'The end of the drafts.'],
  ['Make a practice season from a real one', 'Probably none: the same tables, copied to the practice season. To confirm in the plan.', 'The end of the drafts, then a plan.'],
  ['Prices and payments', 'No change expected: the tables are there. The amounts must be corrected.', 'The real prices from the league.'],
  ['Pages of the past seasons on the site', 'Not decided: a frozen copy in files, or the database.', 'A proposal from Claude, then your choice.'],
  ['Protected players named by the captains, and the rules of an expansion team', 'The mark exists. The rules may need new fields.', 'The rules, written with you first.']
];
