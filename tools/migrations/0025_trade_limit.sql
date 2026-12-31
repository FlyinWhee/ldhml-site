-- The most trades a team can take part in during a draft (owner, 2026-12-31: Rétro, one). NULL = no limit. A rule of the league and the season,
-- like the cap: it is copied to the next season. One trade counts one for each of its two teams, however many players and picks it moves.
ALTER TABLE season_leagues ADD COLUMN max_trades INTEGER;
