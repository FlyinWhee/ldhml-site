-- A team of a coming season that is not sure yet (owner, 2026-12-29): the league marks it by a colour in its Excel file
-- (green: it is back; yellow: to confirm; red: it does not come back, and then it is simply not in the season).
ALTER TABLE teams ADD COLUMN to_confirm INTEGER NOT NULL DEFAULT 0 CHECK (to_confirm IN (0, 1));
