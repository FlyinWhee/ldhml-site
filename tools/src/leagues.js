// The leagues (owner, 2026-12-26: "creating new leagues should be fairly simple", "or at the very least rename/rebrand").
// The first six come from the snapshot (leagues.json); a league made in the admin is a row of the table `leagues`.
// The name, short name, colour and logo go with the season: a change counts from that season on, the seasons before keep theirs.
//   GET  /api/admin/seasons               also sends `leagues`: { season id: [league as it is in that season] }  (leaguesBySeason)
//   POST /api/admin/leagues               { season_id, section, name, short, theme, logo }  -> a new league, from this season on
//   POST /api/admin/leagues/:slug         { season_id, name?, short?, theme?, logo? }  -> its look from this season on ('' = as before)
//   POST /api/admin/leagues/:slug/delete  only a league made here, with nothing in it
import { json, fail, readJson, cleanText, now } from './http.js';
import { imageOk } from './images.js';

const LOOK = ['name', 'short', 'theme', 'logo'];
const RESERVED = ['players', 'teams', 'new'];   // words of the admin addresses, after the section
const slugOf = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);

const snap = new WeakMap();   // the text of the snapshot, read once: it only changes with a deploy
/** The snapshot of the stats site (/data/season.json, built by build.mjs) with the leagues made in the admin. null = no snapshot. */
export async function seasonData(env, url) {
  const looks = env.DB.prepare('SELECT slug, section, name, short, theme, logo, first_seq FROM leagues ORDER BY created_at, slug').all();
  if (!snap.has(env.ASSETS)) { const r = await env.ASSETS.fetch(new Request(new URL('/data/season.json', url.origin))); if (!r.ok) { await looks; return null; } snap.set(env.ASSETS, await r.text()); }
  const data = JSON.parse(snap.get(env.ASSETS)), { results } = await looks;
  for (const l of results) {
    const sec = data.sections.find((s) => s.key === l.section);
    if (sec && !data.leagues.some((x) => x.slug === l.slug)) data.leagues.push({ ...l, path: l.slug, sectionPath: sec.path, own: true, teams: [], games: [] });
  }
  return data;
}

/** Every league as it is in each season: { season id: [{ slug, section, path, sectionPath, name, short, theme, logo, own, aka }] }.
 * aka = every short name it ever had (the league's files keep the old one for a while). */
export async function leaguesBySeason(env, data) {
  const [{ results: seasons }, { results: looks }] = await env.DB.batch([env.DB.prepare('SELECT id, seq FROM seasons'), env.DB.prepare(`SELECT l.season_id, l.league, l.name, l.short, l.theme, l.logo, s.seq FROM season_leagues l JOIN seasons s ON s.id = l.season_id
    WHERE COALESCE(l.name, l.short, l.theme, l.logo) IS NOT NULL ORDER BY s.seq DESC`)]);
  return Object.fromEntries(seasons.map((s) => [s.id, data.leagues.filter((l) => !(l.first_seq && s.seq && s.seq < l.first_seq)).map((l) => {
    const mine = looks.filter((x) => x.league === l.slug), from = [...mine.filter((x) => x.season_id === s.id), ...mine.filter((x) => x.season_id !== s.id && s.seq && x.seq && x.seq < s.seq)];
    const o = { slug: l.slug, section: l.section, path: l.path, sectionPath: l.sectionPath, own: !!l.own, aka: [...new Set([l.short, ...mine.map((x) => x.short)].filter(Boolean))] };
    for (const k of LOOK) o[k] = (from.find((x) => x[k] !== null) || l)[k] ?? null;
    return o;
  })]));
}
/** One league as it is in one season (null = not a league of ours). */
export const leagueIn = async (env, data, seasonId, slug) => ((await leaguesBySeason(env, data))[seasonId] || data.leagues).find((l) => l.slug === slug) || data.leagues.find((l) => l.slug === slug) || null;

export async function leaguesApi({ req, env, path, m, admin, audit, seasonData: snapshot }) {
  const x = /^\/leagues(?:\/([a-z0-9-]+)(\/delete)?)?$/.exec(path), DB = env.DB;
  if (!x || m !== 'POST') return null;
  const data = await snapshot();
  if (!data) return fail(503, 'snapshot');
  const looks = data.looks || { themes: [], logos: [] }, slug = x[1], at = now();
  if (x[2]) {
    const l = data.leagues.find((y) => y.slug === slug);
    if (!l) return fail(404, 'league');
    if (!l.own) return fail(409, 'league_site');
    const used = await DB.prepare(`SELECT (SELECT COUNT(*) FROM teams WHERE league = ?1) + (SELECT COUNT(*) FROM league_players WHERE league = ?1) + (SELECT COUNT(*) FROM rosters WHERE league = ?1)
      + (SELECT COUNT(*) FROM games WHERE league = ?1) + (SELECT COUNT(*) FROM inscriptions WHERE league = ?1) + (SELECT COUNT(*) FROM champions WHERE league = ?1) AS n`).bind(slug).first('n');
    if (used) return fail(409, 'league_used');
    await DB.batch([...['draft_trades', 'draft_picks'].map((t) => DB.prepare(`DELETE FROM ${t} WHERE draft_id IN (SELECT id FROM drafts WHERE league = ?)`).bind(slug)),
      ...['drafts', 'league_prices', 'season_leagues', 'league_nbhpa'].map((t) => DB.prepare(`DELETE FROM ${t} WHERE league = ?`).bind(slug)), DB.prepare('DELETE FROM leagues WHERE slug = ?').bind(slug)]);
    await audit('league.delete', 'league:' + slug, { name: l.name });
    return json({ ok: true });
  }
  const b = await readJson(req) || {}, s = await DB.prepare('SELECT id, name, seq, status FROM seasons WHERE id = ?').bind(Number(b.season_id) || 0).first();
  if (!s) return fail(400, 'season');
  if (s.status === 'archived') return fail(409, 'season_archived');
  const all = await leaguesBySeason(env, data), here = all[s.id], fold = (v) => slugOf(v || '');
  const cur = slug ? here.find((l) => l.slug === slug) : null;
  if (slug && !cur) return fail(404, 'league');
  const v = {};   // undefined = not sent, null = as before
  for (const k of LOOK) if (b[k] !== undefined) v[k] = b[k] === null || b[k] === '' ? null : cleanText(b[k], { name: 60, short: 24, theme: 20, logo: 40 }[k]) || NaN;
  if (Object.values(v).some((y) => typeof y === 'number') || (v.theme && !looks.themes.includes(v.theme)) || (v.logo && !looks.logos.includes(v.logo) && !await imageOk(DB, v.logo))) return fail(400, 'league_look');
  if ([v.short, v.name].some((y) => y && here.some((l) => l.slug !== slug && [l.short, l.name].some((z) => fold(z) === fold(y))))) return fail(409, 'league_exists');
  if (!slug) {
    const short = v.short || v.name, name = v.name || v.short, sec = data.sections.find((y) => y.key === b.section);
    if (!name || !fold(short) || !sec || short.length > 24) return fail(400, 'league_look');
    const taken = new Set([...RESERVED, ...data.leagues.flatMap((l) => [l.slug, l.path])]), base = fold(short);
    let key = base; for (let n = 2; taken.has(key); n++) key = base + '-' + n;
    await DB.prepare('INSERT INTO leagues (slug, section, name, short, theme, logo, first_seq, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(key, sec.key, name, short, v.theme || 'default', v.logo || null, s.seq, at, admin.id).run();
    await audit('league.create', 'league:' + key, { season: s.id, section: sec.key, name, short });
    return json({ ok: true, slug: key }, 201);
  }
  // Only what differs from the season before is kept here, so a name given back to the old one leaves nothing behind.
  const { results: [row = {}] } = await DB.prepare('SELECT name, short, theme, logo FROM season_leagues WHERE season_id = ? AND league = ?').bind(s.id, slug).all();
  const { results: prev } = await DB.prepare(`SELECT l.name, l.short, l.theme, l.logo FROM season_leagues l JOIN seasons y ON y.id = l.season_id WHERE l.league = ? AND y.seq < ? ORDER BY y.seq DESC`).bind(slug, s.seq || 0).all();
  const base = data.leagues.find((l) => l.slug === slug), before = (k) => (prev.find((p) => p[k] !== null) || base)[k] ?? null;
  const next = LOOK.map((k) => (v[k] === undefined ? row[k] ?? null : v[k] === before(k) ? null : v[k]));
  await DB.batch([DB.prepare(`INSERT INTO season_leagues (season_id, league, name, short, theme, logo, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (season_id, league) DO UPDATE SET name = excluded.name, short = excluded.short, theme = excluded.theme, logo = excluded.logo, updated_at = excluded.updated_at, updated_by = excluded.updated_by`).bind(s.id, slug, ...next, at, admin.id),
  DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ? AND league = ?').bind(s.id, slug)]);   // an open draft page takes the new name
  await audit('league.look', 'season:' + s.id, { league: slug, was: { name: cur.name, short: cur.short }, name: next[0] ?? before('name'), short: next[1] ?? before('short') });
  return json({ ok: true });
}
