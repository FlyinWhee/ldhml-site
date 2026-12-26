-- The league's evaluation list ("Évaluation", sheet "Liste de joueurs"): the rating (cote) and the salary of everybody the league
-- ever rated, at each position (owner, 2026-12-25). Not per season: the league keeps one list and corrects it
-- (docs/decisions.md). A sign-up takes its salary here when the file has none; section_players keeps the salary of a season.
CREATE TABLE ratings (
  person_id  INTEGER NOT NULL REFERENCES people(id),
  pos        TEXT    NOT NULL CHECK (pos IN ('s', 'g')),
  cote       TEXT,                                      -- "H10B", "W6C" (the league's scale)
  salary     REAL,                                      -- in millions
  updated_at INTEGER NOT NULL,
  updated_by INTEGER REFERENCES admins(id),
  PRIMARY KEY (person_id, pos)
);
