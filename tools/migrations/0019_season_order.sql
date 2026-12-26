-- The order of the seasons (owner, 2026-12-25): the year and a free number in the year (202701 = 2027-01). The admin gives it and names
-- the season as they like: the number has no meaning but the order. NULL = no order (a practice season): never "last season", and it
-- uses no season of a payment plan. "Last season" is the one just before in this order, never the last one created.
ALTER TABLE seasons ADD COLUMN seq INTEGER CHECK (seq BETWEEN 200001 AND 209999);
-- the seasons already there: read once from their name (winter 01, spring or summer 02, fall 03)
UPDATE seasons SET seq = CAST(substr(key, -4) AS INTEGER) * 100 + CASE WHEN key LIKE 'hiver-%' THEN 1 WHEN key LIKE 'printemps-%' OR key LIKE 'ete-%' THEN 2 ELSE 3 END
  WHERE key GLOB 'hiver-20[0-9][0-9]' OR key GLOB 'printemps-20[0-9][0-9]' OR key GLOB 'ete-20[0-9][0-9]' OR key GLOB 'automne-20[0-9][0-9]';
CREATE UNIQUE INDEX seasons_seq ON seasons (seq) WHERE seq IS NOT NULL;
-- The team of the season before that this team continues (teams.id; no foreign key: a season can be deleted). A team that
-- changes its name keeps its history. NULL = matched by its code or its name.
ALTER TABLE teams ADD COLUMN prev_team INTEGER;
