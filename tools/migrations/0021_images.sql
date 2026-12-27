-- Our own pictures (owner, 2026-12-27: logos better than the small ones of NBHPA, and a simple place to keep and change them).
-- One row per picture. Its id comes from its content, so an address never changes its picture and browsers can keep it for good.
-- No season_id on purpose: a picture belongs to nothing by itself; what uses it is per season (docs/decisions.md):
--   teams.logo, season_leagues.logo, leagues.logo, seasons.draft_logo, seasons.draft_bg = 'img/<id>'.
-- teams.logo without "img/" is still a path of NBHPA. A picture that nothing uses for a day is deleted (src/images.js).
CREATE TABLE images (
  id         TEXT    PRIMARY KEY,                       -- 24 characters of the SHA-256 of the picture
  mime       TEXT    NOT NULL CHECK (mime IN ('image/webp', 'image/png', 'image/jpeg')),
  data       BLOB    NOT NULL,                          -- a logo: 800 px at most; a background: 1920 px wide
  small      BLOB,                                      -- 160 px, for the lists (same type)
  created_at INTEGER NOT NULL,
  created_by INTEGER REFERENCES admins(id)
);
-- The draft night of a season: its logo and its background, for every draft of that season. NULL = the plain pages.
ALTER TABLE seasons ADD COLUMN draft_logo TEXT;
ALTER TABLE seasons ADD COLUMN draft_bg   TEXT;
