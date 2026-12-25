-- The make-up of a team (owner, 2026-12-25): how many men and women a team has, the goalie not counted (for example 4 and 4).
-- NULL = no rule. The draft warns when a pick or a trade breaks it, or the salary cap; it never blocks.
ALTER TABLE season_leagues ADD COLUMN team_m INTEGER;
ALTER TABLE season_leagues ADD COLUMN team_f INTEGER;
-- Ball hockey here has players and goalies, nothing else (owner, 2026-12-25): no forward, no defence.
ALTER TABLE league_players DROP COLUMN role;
