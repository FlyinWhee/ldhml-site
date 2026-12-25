-- The draft night (owner, 2026-12-25; docs/draft.md): one draft per league and season, its slots in order, the picks.
-- A pick puts the player on the team at once (rosters), so the season is ready when the draft ends. The pool = the sign-ups
-- of the league with no team (league_players without an active roster row).
CREATE TABLE drafts (
  id           INTEGER PRIMARY KEY,
  season_id    INTEGER NOT NULL REFERENCES seasons(id),
  league       TEXT    NOT NULL,
  status       TEXT    NOT NULL DEFAULT 'setup' CHECK (status IN ('setup', 'live', 'done')),
  pick_seconds INTEGER CHECK (pick_seconds BETWEEN 10 AND 3600),   -- the clock per pick; NULL = no clock. It never blocks a pick.
  show_salary  INTEGER NOT NULL DEFAULT 0 CHECK (show_salary IN (0, 1)),   -- salaries on the big screen
  screen_key   TEXT    NOT NULL UNIQUE,                 -- the private link of the big screen (read only)
  captain_key  TEXT    NOT NULL UNIQUE,                 -- the private link of the captains' view (read only, with salaries)
  reveal_pick  INTEGER,                                 -- the pick shown on the big screen now (draft_picks.id); NULL = the team on the clock
  clock_at     INTEGER,                                 -- when the clock of the current slot started; NULL = not running
  clock_left   INTEGER,                                 -- seconds left while paused
  rev          INTEGER NOT NULL DEFAULT 1,              -- goes up on every change: the pages ask "anything new since rev?"
  created_at   INTEGER NOT NULL,
  created_by   INTEGER REFERENCES admins(id),
  UNIQUE (season_id, league)
);
-- One row per slot, in order (no). The current slot = the first one with no player and not passed.
CREATE TABLE draft_picks (
  id        INTEGER PRIMARY KEY,
  draft_id  INTEGER NOT NULL REFERENCES drafts(id),
  no        INTEGER NOT NULL,
  round     INTEGER NOT NULL,
  team_id   INTEGER NOT NULL REFERENCES teams(id),
  orig_team INTEGER REFERENCES teams(id),               -- a traded slot: the team that had it first
  person_id INTEGER REFERENCES people(id),
  roster_id INTEGER,                                    -- the roster row this pick made (undo deletes it)
  picked_at INTEGER,
  picked_by INTEGER REFERENCES admins(id),
  passed_at INTEGER
);
CREATE INDEX draft_picks_order ON draft_picks (draft_id, no);
-- Where a skater plays: forward, defence, both. From the league's file; shown in the draft.
ALTER TABLE league_players ADD COLUMN role TEXT CHECK (role IN ('A', 'D', 'AD'));
-- Parts of the tools switched on or off (owner, 2026-12-25: hide what is not used yet). Not per season: it is about the tool,
-- not the season's data (docs/decisions.md). Off = hidden from the admin pages; the data and the API do not change.
CREATE TABLE features (
  key        TEXT    PRIMARY KEY,                       -- src/features.js
  enabled    INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  updated_at INTEGER,
  updated_by INTEGER REFERENCES admins(id)
);
INSERT INTO features (key, enabled) VALUES ('subs', 0), ('cal', 0), ('pay', 0), ('captains', 0);
-- A trade during the draft (owner, 2026-12-25): drafted players and slots, both ways, between two teams. detail (JSON) =
-- { a_players, b_players: people ids; a_slots, b_slots: draft_picks ids }: a_ goes from team_a to team_b, b_ the other way.
CREATE TABLE draft_trades (
  id INTEGER PRIMARY KEY,
  draft_id INTEGER NOT NULL REFERENCES drafts(id),
  team_a INTEGER NOT NULL REFERENCES teams(id),
  team_b INTEGER NOT NULL REFERENCES teams(id),
  detail TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  created_by INTEGER REFERENCES admins(id)
);
CREATE INDEX draft_trades_draft ON draft_trades (draft_id);
