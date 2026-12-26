-- Leagues in the tools (owner, 2026-12-26): a league gets a new name, or a new league starts, from the admin and with no deploy.
-- The six first leagues still come from leagues.json (the public site is built from it). A league made in the admin is a row here.
-- Its code (slug) never changes: every table uses it. The name, the colour and the logo can change with a season (below).
CREATE TABLE leagues (
  slug       TEXT    PRIMARY KEY,
  section    TEXT    NOT NULL,                          -- a section of leagues.json: 'draft' | 'teams'
  name       TEXT    NOT NULL,
  short      TEXT    NOT NULL,
  theme      TEXT    NOT NULL,                          -- a colour of site/themes.mjs
  logo       TEXT,                                      -- a logo of assets/logos
  first_seq  INTEGER,                                   -- the order of its first season: it does not show in the seasons before. NULL = it shows in all
  created_at INTEGER NOT NULL,
  created_by INTEGER REFERENCES admins(id)
);
-- The name of a league from a season on (any league). NULL = as in the season before. The seasons before keep their name.
ALTER TABLE season_leagues ADD COLUMN name  TEXT;
ALTER TABLE season_leagues ADD COLUMN short TEXT;
ALTER TABLE season_leagues ADD COLUMN theme TEXT;
ALTER TABLE season_leagues ADD COLUMN logo  TEXT;
