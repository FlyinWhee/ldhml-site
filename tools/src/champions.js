// Champions (owner, 2026-12-17): NBHPA gives no playoff winner, so an admin picks it (Configuration > Champions).
// One per league and season, for the season of the stats site (the snapshot /data/season.json). Saved here (D1, audited),
// then written into leagues.json ("champions": { slug: team id }) by one commit on GitHub (src/publish.js), so the stats
// site shows it with no request of its own. The team ids are those of the stats site: no tools team, roster or player needed.
//   GET  /api/admin/champions   { seasonId, seasonName, season, configured, champions: { slug: row }, published }
//   POST /api/admin/champions   { league, team_id | '' }  ->  { ok, commit, url, reason }
import { json, fail, readJson, now } from './http.js';
import { writeLeagues, withChampions, championsFor, seasonOfNb, siteConfig } from './publish.js';

export async function championsApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (path !== '/champions' || (m !== 'GET' && m !== 'POST')) return null;
  const snap = await seasonData(env, url);
  if (!snap) return fail(503, 'snapshot');
  const season = await seasonOfNb(env, snap.seasonId);
  const rows = season ? (await env.DB.prepare('SELECT league, team_id, team_abb, team_name, set_at FROM champions WHERE season_id = ?').bind(season.id).all()).results : [];
  const configured = !!env.GITHUB_TOKEN;
  if (m === 'GET') {
    const cfg = await siteConfig(env);
    return json({ seasonId: snap.seasonId, seasonName: snap.seasonName, season: season || null, configured, champions: Object.fromEntries(rows.map((r) => [r.league, r])),
      published: cfg && cfg.seasonId === snap.seasonId ? cfg.champions || {} : null });
  }
  if (!season) return fail(409, 'champ_season', { no: snap.seasonId, name: snap.seasonName });
  const b = await readJson(req) || {};
  const lg = (snap.leagues || []).find((l) => l.slug === b.league);
  if (!lg) return fail(400, 'league');
  const tid = b.team_id == null || b.team_id === '' ? null : String(b.team_id);
  const team = tid ? (lg.teams || []).find((t) => String(t.id) === tid) : null;
  if (tid && !team) return fail(400, 'team');
  const was = rows.find((r) => r.league === lg.slug) || null;
  if (team) await env.DB.prepare(`INSERT INTO champions (season_id, league, team_id, team_abb, team_name, set_at, set_by) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (season_id, league) DO UPDATE SET team_id = excluded.team_id, team_abb = excluded.team_abb, team_name = excluded.team_name, set_at = excluded.set_at, set_by = excluded.set_by`)
    .bind(season.id, lg.slug, tid, team.abb || '', team.name || '', now(), admin.id).run();
  else await env.DB.prepare('DELETE FROM champions WHERE season_id = ? AND league = ?').bind(season.id, lg.slug).run();
  await audit('champion.set', 'season:' + season.id, { league: lg.slug, team_id: tid, team: team ? team.name : null, was: was ? was.team_name : null });
  if (!configured) return json({ ok: true, commit: null, reason: 'not_configured' });
  const map = await championsFor(env, snap.seasonId);
  const msg = 'Champion ' + lg.short + ': ' + (team ? team.name : 'none') + ' (' + season.name + ')\n\nFrom the LDHML tools (admin, Configuration > Champions).';
  const w = await writeLeagues(env, (text, cfg) => cfg.seasonId === snap.seasonId ? withChampions(text, map) : null, msg);
  if (w.error) return json({ ok: true, commit: null, reason: w.error });
  return json({ ok: true, commit: w.commit, url: w.url, reason: w.commit ? undefined : 'same' });
}
