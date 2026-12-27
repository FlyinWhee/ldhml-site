-- The captains send their picks (owner, 2026-12-27; docs/draft.md "The captains' picks"). One address for everybody, draft.ldhml.com:
-- the big screens, and a 4-digit code that opens the captains' view of one draft (like Kahoot). Low risk on purpose: an admin presents each pick.
ALTER TABLE drafts ADD COLUMN code TEXT;                                  -- 4 digits, one per draft
ALTER TABLE drafts ADD COLUMN captain_picks INTEGER NOT NULL DEFAULT 1;   -- 0 = the captains' view is read only
ALTER TABLE drafts ADD COLUMN public INTEGER NOT NULL DEFAULT 0;          -- 1 = the big screen is listed on draft.ldhml.com and linked from the league on ldhml.com
-- The pick that a captain sent and an admin has not presented yet. It counts only while that slot is on the clock, for that team, and the
-- player is free: anything else that happens (a trade, another pick) makes it void by itself.
ALTER TABLE drafts ADD COLUMN sub_pick   INTEGER;                         -- draft_picks.id
ALTER TABLE drafts ADD COLUMN sub_team   INTEGER;
ALTER TABLE drafts ADD COLUMN sub_person INTEGER;                         -- NULL = nothing sent
ALTER TABLE drafts ADD COLUMN sub_at     INTEGER;
ALTER TABLE drafts ADD COLUMN sub_ran    INTEGER NOT NULL DEFAULT 0;      -- 1 = the clock was running when it came: it goes on if the pick is taken back
UPDATE drafts SET code = CAST(1000 + (abs(random()) % 900) * 10 + id % 10 AS TEXT);
CREATE UNIQUE INDEX drafts_code ON drafts (code);
-- The salaries are ratings to balance the teams: everybody at the draft sees them (owner, 2026-12-27).
UPDATE drafts SET show_salary = 1;
