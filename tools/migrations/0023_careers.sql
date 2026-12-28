-- The careers (owner, 2026-12-28): one summary line per player, league and finished season, playoffs included; never a game.
-- Our leagues only. No season_id on purpose (docs/decisions.md): most of these seasons are older than the tools. Not personal data:
-- public numbers under an NBHPA person number, no name. A person of ours gets their career by their number (people.nid).
CREATE TABLE stat_lists (                               -- one league in one NBHPA season (the playoffs are a season of their own there)
  nb_season   INTEGER NOT NULL,
  nb_category INTEGER NOT NULL,                         -- the NBHPA number of the league: the same in every season
  playoffs    INTEGER NOT NULL DEFAULT 0 CHECK (playoffs IN (0, 1)),
  season_name TEXT    NOT NULL,                         -- "Automne 2025", also for its playoffs
  seq         INTEGER NOT NULL,                         -- the order of the seasons, as seasons.seq (202503)
  name        TEXT    NOT NULL,                         -- the league as NBHPA names it
  sk_gp INTEGER NOT NULL, sk_p INTEGER NOT NULL,        -- the average of the league: every player, also those with no number
  gk_gp INTEGER NOT NULL, gk_ga INTEGER NOT NULL,
  read_at     INTEGER NOT NULL,
  PRIMARY KEY (nb_season, nb_category)
);
CREATE TABLE stat_lines (
  nid TEXT NOT NULL,                                    -- the NBHPA person number
  nb_season INTEGER NOT NULL, nb_category INTEGER NOT NULL,
  pos TEXT NOT NULL CHECK (pos IN ('s', 'g')),
  gp INTEGER NOT NULL, g INTEGER, a INTEGER, p INTEGER, pim INTEGER,        -- a player (pim in seconds, as NBHPA gives it)
  w INTEGER, l INTEGER, t INTEGER, ga INTEGER, so INTEGER,                  -- a goalie
  PRIMARY KEY (nid, nb_season, nb_category, pos)
) WITHOUT ROWID;
-- The NBHPA number of each of our leagues.
CREATE TABLE league_nbhpa (league TEXT PRIMARY KEY, nb_category INTEGER NOT NULL UNIQUE);
INSERT INTO league_nbhpa (league, nb_category) VALUES ('retro', 6796), ('vintage', 3661), ('draft', 2433), ('3v3-a', 1896), ('3v3-b', 1909), ('4v4-b', 1913);
INSERT INTO league_nbhpa (league, nb_category) SELECT slug, 8281 FROM leagues WHERE slug = 'draft-recre';
