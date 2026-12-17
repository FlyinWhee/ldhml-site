-- Champions (owner, 2026-12-17): NBHPA gives no playoff winner, so an admin picks it (Configuration > Champions).
-- One per league and season. team_id is the team of the stats site (the snapshot /data/season.json), so no tools team,
-- roster or player is needed. The pick is written into leagues.json ("champions") by a commit on GitHub (src/champions.js).
CREATE TABLE champions (
  season_id  INTEGER NOT NULL REFERENCES seasons(id),
  league     TEXT    NOT NULL,
  team_id    TEXT    NOT NULL,
  team_abb   TEXT    NOT NULL DEFAULT '',
  team_name  TEXT    NOT NULL DEFAULT '',
  set_at     INTEGER NOT NULL,
  set_by     INTEGER REFERENCES admins(id),
  PRIMARY KEY (season_id, league)
);
