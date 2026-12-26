// Seasons: one season "active" (en cours) at a time; it is the reference for the tools (the admin pages open on it,
// captains work in it) and, through GET /api/public/season, for the public site (npm run season:check).
// An archived season is read only: every write of a season's data is refused (409 season_archived). Its status can
// always be changed back. Read docs/tools.md.

/** The status of a season ('upcoming' | 'active' | 'archived'), or null when it does not exist. */
export const seasonStatus = (DB, id) => DB.prepare('SELECT status FROM seasons WHERE id = ?').bind(Number(id) || 0).first('status');

/** true when the season is archived (read only). */
export const isArchived = async (DB, id) => (await seasonStatus(DB, id)) === 'archived';

/** The live season (en cours), or null. */
export const liveSeason = (DB) => DB.prepare("SELECT id, key, name, nbhpa_season_id, nbhpa_playoff_season_id FROM seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1").first();

/** The playoffs of a season for the stats site (leagues.json "playoffs"), or null: { seasonId, seasonName }. */
export const playoffsOf = (s) => s && s.nbhpa_playoff_season_id ? { seasonId: s.nbhpa_playoff_season_id, seasonName: 'Séries ' + s.name } : null;

/** Statements that archive every other active season (one active season at a time). */
export const archiveOthers = (DB, id) => DB.prepare("UPDATE seasons SET status = 'archived' WHERE status = 'active' AND id <> ?").bind(id);

/* ---------- the order of the seasons (owner, 2026-12-25): seq = year * 100 + a free number in the year (202603 = 2026-03) ---------- */
const IN_YEAR = [[/^(hiver|winter)-/, 1], [/^(printemps|ete|spring|summer)-/, 2], [/^(automne|fall|autumn)-/, 3]];
/** The order read from a season key ("hiver-2027" -> 202701), or null. */
export const seqOfKey = (key) => { const y = /-(20\d\d)$/.exec(key || ''), n = IN_YEAR.find(([re]) => re.test(key || '')); return y && n ? Number(y[1]) * 100 + n[1] : null; };
/** What the form sends: undefined = read it from the name; '' or null = no order (a practice season); false = not valid. */
export const seqOf = (v, key) => { if (v === undefined) return seqOfKey(key); if (v === '' || v === null) return null; const n = Number(v); return Number.isInteger(n) && n >= 200001 && n <= 209999 && n % 100 >= 1 ? n : false; };
/** The season just before another in the order. For a season with no order: the latest one that has an order. */
export const seasonBefore = (DB, s) => DB.prepare('SELECT id, name, seq, status FROM seasons WHERE seq IS NOT NULL AND id <> ? AND seq < ? ORDER BY seq DESC LIMIT 1').bind(s.id, s.seq ?? 999999).first();
