-- Why a player is on a team without a pick (owner, 2026-12-25): the captain is on their own team from the start; a protected
-- player (next seasons) stays with their team. Both are out of the pool and count in the payroll. NULL = drafted, or placed by hand.
ALTER TABLE league_players ADD COLUMN hold TEXT CHECK (hold IN ('captain', 'protected'));
-- The trade announced on the draft pages (the big screen, phones, captains), and when. "Announce again" sets the time again.
ALTER TABLE drafts ADD COLUMN announce_trade INTEGER;
ALTER TABLE drafts ADD COLUMN announce_at INTEGER;
