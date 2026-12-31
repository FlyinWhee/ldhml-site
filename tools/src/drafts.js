// The draft night (owner, 2026-12-25). Read docs/draft.md first.
//   admin   /api/admin/drafts...        set up (order, clock, links), then run it: pick, next, undo, pass, trade (slots, players)
//                                       and correct anything at any time: fix, slot, slot-add, round-add, place, leave, reset
//   public  /api/public/draft?k=<key>   the big screen, or the captains' view; ?league=<slug>: the big screen of a published draft
//           /api/public/drafts          the published drafts (draft.ldhml.com, and the league pages of ldhml.com)
//           /api/public/draft/code      4 digits -> the key of the captains' view;  /submit: a captain sends their pick
// A pick writes the roster at once. The pool = the league's sign-ups with no team. Light for the admins: for an admin, over the cap or out of
// time is shown, never refused; one man, woman or goalie too many is refused to everybody. A captain cannot send a pick that breaks any rule. Every change answers with the whole new state, and raises "rev".
import { json, fail, readJson, now } from './http.js';
import { isArchived } from './seasons.js';
import { freezePast } from './lineups.js';
import { copyTeams } from './carry.js';
import { leagueIn } from './leagues.js';
import { imageOk } from './images.js';
import { dropInscription, ensureInscriptions } from './payments.js';
import '../public/shared/draft-core.js';   // the rules of a team, the same code as the pages (it sets globalThis.LDDraftCore)

const K = globalThis.LDDraftCore;

const MAX_SLOTS = 600;
const newKey = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_');
/** A 4-digit code that no other draft has. */
async function newCode(DB) {
  for (;;) { const c = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); if (!await DB.prepare('SELECT 1 FROM drafts WHERE code = ?').bind(c).first()) return c; }
}

/** The people of the stats site with their season lines (dist-tools/data/people.json, from the build): site_id -> row. */
const statsCache = new WeakMap();
async function statsPeople(env, url) {
  if (statsCache.has(env.ASSETS)) return statsCache.get(env.ASSETS);
  const r = await env.ASSETS.fetch(new Request(new URL('/data/people.json', url.origin)));
  const d = r.ok ? await r.json() : { seasonName: '', people: [] };
  const out = { season: d.seasonName, by: new Map(d.people.map((p) => [p.id, p])), byNid: new Map(d.people.filter((p) => p.nid).map((p) => [p.nid, p])) };
  if (r.ok) statsCache.set(env.ASSETS, out);
  return out;
}
/** A person's line of last season at a position: in this league, else in the league where they played the most. */
function lineOf(p, slug, pos) {
  if (!p) return null;
  const all = Object.entries(p.st || {}).filter(([, x]) => x[pos]).map(([league, x]) => ({ league, teams: x.teams, ...x[pos] }));
  return all.find((x) => x.league === slug) || all.sort((a, b) => b.gp - a.gp)[0] || null;
}

/** The team each player was on last season: in this league, else in this section, else any. { league, abb, name, logo, season, lg: the league's name when it is another one }.
 * A team that still exists shows its logo of now. */
function teamsBefore(rows, data, slug, sec, teams) {
  const out = new Map(), of = (l) => data.leagues.find((x) => x.slug === l), rank = (l) => (l === slug ? 0 : (of(l) || {}).section === sec ? 1 : 2);
  for (const { person_id, ...x } of [...rows].sort((a, b) => rank(a.league) - rank(b.league))) {
    if (out.has(person_id)) continue;
    const now = x.league === slug && teams.find((t) => t.abb === x.abb || t.name === x.name);
    out.set(person_id, { ...x, logo: (now && now.logo) || x.logo, lg: x.league === slug ? null : (of(x.league) || { short: x.league }).short });
  }
  return out;
}

/** Everything a draft page needs. salary: false leaves the salary of each player and the cap out of the answer. What a team costs
 * so far (teams[].pay) is always there: the big screen shows it (owner, 2026-12-25). */
export async function stateOf(env, url, data, d0, { salary = true, got = {}, who = 'admin', team = 0 } = {}) {
  // One trip to the database for everything (2026-12-27: one question at a time took 1 to 3 seconds). d0 may be old: the row is read again.
  const DB = env.DB, sid = d0.season_id, slug = d0.league, base = { slug, name: slug, short: slug, theme: 'default', section: 'draft' }, sec = (data.leagues.find((l) => l.slug === slug) || base).section;
  const [lg0, st, all] = await Promise.all([leagueIn(env, data, sid, slug), statsPeople(env, url), DB.batch([
    DB.prepare('SELECT * FROM drafts WHERE id = ?').bind(d0.id),
    DB.prepare('SELECT id, name, status, draft_logo, draft_bg, seq FROM seasons WHERE id = ?').bind(sid),
    DB.prepare('SELECT salary_cap, team_m, team_f, max_trades FROM season_leagues WHERE season_id = ? AND league = ?').bind(sid, slug),
    DB.prepare('SELECT id, name, abb, logo FROM teams WHERE season_id = ? AND league = ? ORDER BY name COLLATE NOCASE').bind(sid, slug),
    DB.prepare('SELECT k.id, k.no, k.round, k.team_id, k.orig_team, k.person_id, k.picked_at, k.passed_at FROM draft_picks k WHERE k.draft_id = ? ORDER BY k.no, k.id').bind(d0.id),
    DB.prepare(`SELECT u.person_id, u.pos, u.hold, p.name, p.sex, p.site_id, p.nid, sp.salary_s, sp.salary_g, r.team_id
      FROM league_players u JOIN people p ON p.id = u.person_id
      LEFT JOIN section_players sp ON sp.season_id = u.season_id AND sp.section = ? AND sp.person_id = u.person_id
      LEFT JOIN rosters r ON r.season_id = u.season_id AND r.league = u.league AND r.person_id = u.person_id AND r.removed_at IS NULL
      WHERE u.season_id = ? AND u.league = ? ORDER BY p.name COLLATE NOCASE`).bind(sec, sid, slug),
    DB.prepare('SELECT id, team_a, team_b, detail, created_at FROM draft_trades WHERE draft_id = ? ORDER BY id').bind(d0.id),
    // the team of last season, from our own rosters (the stats also count the teams where a player replaced somebody): for the presenter only
    ...(who === 'admin' ? [DB.prepare(`SELECT r.person_id, r.league, t.abb, t.name, t.logo, y.name AS season FROM seasons y JOIN rosters r ON r.season_id = y.id AND r.removed_at IS NULL JOIN teams t ON t.id = r.team_id
      JOIN league_players u ON u.person_id = r.person_id AND u.season_id = ?1 AND u.league = ?2
      WHERE y.id = (SELECT b.id FROM seasons b WHERE b.seq IS NOT NULL AND b.status <> 'upcoming' AND b.id <> ?1 AND b.seq < COALESCE((SELECT seq FROM seasons WHERE id = ?1), 999999) ORDER BY b.seq DESC LIMIT 1) ORDER BY r.id`).bind(sid, slug)] : [])])]);
  const [[d], [{ draft_logo, draft_bg, seq, ...season }], [rule = {}], teams, picks, rows, trades, before = []] = all.map((r) => r.results), lg = lg0 || base, cap = rule.salary_cap, was = teamsBefore(before, data, slug, sec, teams);
  got.row = d;
  season.practice = !seq;   // a season with no order number is a practice one: every page of its draft says so (owner, 2026-12-31)
  const players = rows.map((r) => {
    const sp = (r.site_id ? st.by.get(r.site_id) : r.nid ? st.byNid.get(String(r.nid)) : null) || null;   // not linked yet: the NBHPA no. (it is never sent)
    const o = { id: r.person_id, name: r.name, sex: r.sex, pos: r.pos, team_id: r.team_id, hold: r.team_id ? r.hold : null, site_id: r.site_id || (sp && sp.id) || null, rank: (sp && sp.rank && sp.rank[r.pos]) || null, more: !!(sp && Object.keys(sp.st || {}).length), last: lineOf(sp, d.league, r.pos) };
    if (salary) o.salary = (r.pos === 'g' ? r.salary_g : r.salary_s) ?? null;
    if (who === 'admin') o.was = was.get(r.person_id) || null;
    return o;
  });
  for (const t of teams) {
    const pays = rows.filter((r) => r.team_id === t.id).map((r) => (r.pos === 'g' ? r.salary_g : r.salary_s) ?? null), known = pays.filter((v) => v !== null);
    t.pay = { total: Math.round(known.reduce((a, v) => a + v, 0) * 100) / 100, missing: pays.length - known.length };
  }
  // a pick keeps its name even when the player left the league after the draft
  const known = new Set(players.map((p) => p.id)), gone = picks.filter((k) => k.person_id && !known.has(k.person_id)).map((k) => k.person_id);
  for (const id of gone) { const p = await DB.prepare('SELECT id, name, sex FROM people WHERE id = ?').bind(id).first(); if (p) players.push({ ...p, pos: 's', team_id: null, left: true, last: null }); }
  const next = picks.find((k) => !k.person_id && !k.passed_at);
  // no pick left can get a player: the draft is at its end, on every page (owner, 2026-12-28)
  const cur = next && d.status === 'live' && !K.goesOn({ rules: { m: rule.team_m, f: rule.team_f }, teams, players, picks: picks.map((k) => ({ team_id: k.team_id, person_id: k.person_id, passed: !!k.passed_at })) }) ? null : next;
  // the pick a captain sent: for the admins and that team only, never for the big screen
  const sent = d.status === 'live' && d.sub_person && cur && !d.reveal_pick && cur.id === d.sub_pick && cur.team_id === d.sub_team && players.some((p) => p.id === d.sub_person && !p.team_id && !p.left) ? { pick: cur.id, team_id: cur.team_id, person_id: d.sub_person, at: d.sub_at } : null;
  const extra = who === 'screen' ? {} : { picks_on: !!d.captain_picks, sub: who === 'admin' || (sent && sent.team_id === team) ? sent : null, ...(who === 'admin' ? { public: !!d.public } : {}) };
  return {
    draft: { id: d.id, status: d.status, pick_seconds: d.pick_seconds, show_salary: !!d.show_salary, rev: d.rev, reveal: d.reveal_pick, clock_at: d.clock_at, clock_left: d.clock_left, announce: d.announce_trade ? { trade: d.announce_trade, at: d.announce_at, hold: !d.announce_at } : null, current: cur ? cur.id : null, ...extra },
    art: { logo: draft_logo, bg: draft_bg }, now: now(), season, stats_season: st.season, cap: salary ? cap ?? null : null, rules: { m: rule.team_m ?? null, f: rule.team_f ?? null }, salary, ...(who === 'admin' ? { max_trades: rule.max_trades ?? null } : {}),
    league: { slug: lg.slug, name: lg.name, short: lg.short, theme: lg.theme, logo: lg.logo }, teams, players,
    picks: picks.map((k) => ({ id: k.id, no: k.no, round: k.round, team_id: k.team_id, orig_team: k.orig_team, person_id: k.person_id, passed: !!k.passed_at, at: k.picked_at || k.passed_at || null })),
    trades: trades.map((x) => ({ id: x.id, a: x.team_a, b: x.team_b, at: x.created_at, ...JSON.parse(x.detail) }))
  };
}

const KEY = /^[A-Za-z0-9_-]{24}$/;
/** GET /api/public/drafts: the drafts an admin has published, one per league (the newest). No key and no code. Never the draft of a practice season. */
export async function publicDrafts(env, seasonData) {
  const { results } = await env.DB.prepare(`SELECT d.league, d.season_id, d.status, s.name AS season FROM drafts d JOIN seasons s ON s.id = d.season_id
    WHERE d.public = 1 AND s.status <> 'archived' AND s.seq IS NOT NULL AND d.id = (SELECT MAX(x.id) FROM drafts x JOIN seasons y ON y.id = x.season_id WHERE x.league = d.league AND x.public = 1 AND y.status <> 'archived' AND y.seq IS NOT NULL) ORDER BY d.id`).all();
  const data = results.length ? await seasonData() : null, art = await env.DB.prepare("SELECT draft_logo AS logo, draft_bg AS bg FROM seasons WHERE draft_logo IS NOT NULL AND status <> 'archived' ORDER BY id DESC LIMIT 1").first();
  return json({ art: art || null, drafts: await Promise.all(results.map(async (d) => { const l = data && await leagueIn(env, data, d.season_id, d.league); return { league: d.league, name: l ? l.name : d.league, logo: l ? l.logo : null, season: d.season, status: d.status }; })) }, 200, { 'Access-Control-Allow-Origin': '*' });
}
/** POST /api/public/draft/code { code }: opens the captains' view of one draft. No limit on the tries, on purpose (docs/decisions.md). */
export async function draftCode(req, env) {
  const b = await readJson(req) || {}, code = String(b.code || '').replace(/\D/g, '');
  const d = /^\d{4}$/.test(code) && await env.DB.prepare("SELECT d.captain_key AS key FROM drafts d JOIN seasons s ON s.id = d.season_id WHERE d.code = ? AND s.status <> 'archived'").bind(code).first();
  return d ? json({ key: d.key }) : fail(404, 'draft_code');
}
/** What gives a sent pick back. The clock goes on where it was, when the pick had stopped it. */
const unsend = (d) => {
  const run = d.sub_ran && d.pick_seconds && !d.clock_at && !d.reveal_pick && !(d.announce_trade && !d.announce_at);
  return ['sub_person = NULL, sub_ran = 0' + (run ? ', clock_at = ?, clock_left = NULL' : ''), run ? [now() - (d.pick_seconds - (d.clock_left ?? d.pick_seconds))] : []];
};
/** POST /api/public/draft/submit { k, team_id, pick_id, person_id }: a captain sends the pick of the team on the clock, once: only the
 * presenter gives it back (owner, 2026-12-28). Nothing is picked: an admin presents it. The clock stops while it waits (owner, 2026-12-27). */
export async function submitPick(req, env, url, seasonData) {
  const DB = env.DB, b = await readJson(req) || {}, k = String(b.k || ''), pid = Number(b.person_id) || 0;
  const d = KEY.test(k) && await DB.prepare('SELECT d.*, s.status AS season FROM drafts d JOIN seasons s ON s.id = d.season_id WHERE d.captain_key = ?').bind(k).first();
  if (!d) return fail(404, 'draft');
  if (!d.captain_picks || d.season === 'archived') return fail(409, 'sub_off');
  const cur = d.status === 'live' && !d.reveal_pick && await DB.prepare('SELECT id, no, team_id FROM draft_picks WHERE draft_id = ? AND person_id IS NULL AND passed_at IS NULL ORDER BY no, id LIMIT 1').bind(d.id).first();
  if (!cur || cur.id !== Number(b.pick_id) || cur.team_id !== Number(b.team_id)) return fail(409, 'sub_turn');
  const had = d.sub_person && d.sub_pick === cur.id && d.sub_team === cur.team_id;
  const free = (id) => DB.prepare(`SELECT 1 FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = ?3
      AND NOT EXISTS (SELECT 1 FROM rosters r WHERE r.season_id = ?1 AND r.league = ?2 AND r.person_id = ?3 AND r.removed_at IS NULL)`).bind(d.season_id, d.league, id).first();
  // a sent pick stays (the same one again is fine: the answer was lost on the way), unless its player is not there any more
  if (had && await free(d.sub_person)) return d.sub_person === pid ? json({ ok: true }) : fail(409, 'sub_sent');
  if (!await free(pid)) return fail(409, 'sub_taken');
  // a captain cannot make an invalid team (owner, 2026-12-28): over the cap, too many men or women, or no way to end well. An admin still can, with a warning.
  if (K.breaks(await stateOf(env, url, await seasonData(), d), pid, cur.team_id, cur.id).length) return fail(409, 'sub_rules');
  const set = 'sub_pick = ?, sub_team = ?, sub_person = ?, sub_at = ?, sub_ran = ?' + (d.clock_at ? ', clock_left = ?, clock_at = NULL' : '');
  const v = [cur.id, cur.team_id, pid, now(), d.clock_at || (had && d.sub_ran) ? 1 : 0, ...(d.clock_at ? [Math.max(0, d.pick_seconds - (now() - d.clock_at))] : [])];
  // only when nothing changed since we read it (an admin may have gone on)
  const r = await DB.prepare(`UPDATE drafts SET rev = rev + 1, ${set} WHERE id = ? AND rev = ?`).bind(...v, d.id, d.rev).run();
  if (!r.meta.changes) return fail(409, 'sub_turn');
  await DB.prepare("INSERT INTO audit (at, actor_kind, action, target, detail) VALUES (?, 'captain', ?, ?, ?)").bind(now(), 'draft.submit', 'draft:' + d.id, JSON.stringify({ no: cur.no, team: cur.team_id, person: pid })).run();
  return json({ ok: true });
}

/** A change that would give a team one man, woman or goalie too many (owner, 2026-12-28: "that's just not an option"): the answer to send, or null.
 * moves: { person: team or null }. */
async function overFull(DB, d, moves) {
  const [rule, all, teams] = (await DB.batch([DB.prepare('SELECT team_m AS m, team_f AS f FROM season_leagues WHERE season_id = ? AND league = ?').bind(d.season_id, d.league),
    DB.prepare(`SELECT u.person_id AS id, u.pos, p.sex, r.team_id FROM league_players u JOIN people p ON p.id = u.person_id
      LEFT JOIN rosters r ON r.season_id = u.season_id AND r.league = u.league AND r.person_id = u.person_id AND r.removed_at IS NULL WHERE u.season_id = ? AND u.league = ?`).bind(d.season_id, d.league),
    DB.prepare('SELECT id, name FROM teams WHERE season_id = ? AND league = ?').bind(d.season_id, d.league)])).map((r) => r.results);
  const x = K.tooMany({ rules: rule[0] || {}, players: all, teams }, moves)[0];
  return x ? fail(409, 'draft_full', { team: x.team.name }) : null;
}

/** GET /api/public/draft?k=<key>[&t=<team>][&rev=<n>], or ?league=<slug>: the big screen or the captains' view. Nothing new since rev: a short answer. */
export async function publicDraft(env, url, seasonData) {
  const k = String(url.searchParams.get('k') || ''), lg = String(url.searchParams.get('league') || ''), DB = env.DB;
  if (!lg && !KEY.test(k)) return fail(404, 'draft');
  const d = lg ? await DB.prepare("SELECT d.* FROM drafts d JOIN seasons s ON s.id = d.season_id WHERE d.league = ? AND d.public = 1 AND s.status <> 'archived' AND s.seq IS NOT NULL ORDER BY d.id DESC LIMIT 1").bind(lg).first()
    : await DB.prepare('SELECT * FROM drafts WHERE screen_key = ? OR captain_key = ?').bind(k, k).first();
  if (!d) return fail(404, 'draft');
  if (url.searchParams.get('rev') === String(d.rev)) return json({ same: true, now: now() });
  const captain = !lg && d.captain_key === k, data = await seasonData();
  if (!data) return fail(500, 'server');
  const s = await stateOf(env, url, data, d, { salary: captain || !!d.show_salary, who: captain ? 'captain' : 'screen', team: Number(url.searchParams.get('t')) || 0 });
  // Before the start: the players and the teams, nothing of the draft itself (owner, 2026-12-28). The order can still change, so it stays in the admin.
  if (s.draft.status === 'setup') { s.picks = []; s.trades = []; s.draft.current = s.draft.announce = null; }
  return json({ view: captain ? 'captain' : 'screen', ...s });
}

/** A player taken off a team (Équipes page) while the draft runs: their slot opens again. Called by roster-api.js. */
export const reopenSlot = (DB, rosterId) => DB.batch([
  DB.prepare("UPDATE drafts SET rev = rev + 1, reveal_pick = NULL WHERE status = 'live' AND id IN (SELECT draft_id FROM draft_picks WHERE roster_id = ?)").bind(rosterId),
  DB.prepare("UPDATE draft_picks SET person_id = NULL, roster_id = NULL, picked_at = NULL, picked_by = NULL WHERE roster_id = ? AND draft_id IN (SELECT id FROM drafts WHERE status = 'live')").bind(rosterId)]);
/** Full delete of a person: their slot stays used, with no name. */
export const forgetPerson = (DB, id) => DB.prepare('UPDATE draft_picks SET person_id = NULL, roster_id = NULL, passed_at = COALESCE(picked_at, passed_at, 1) WHERE person_id = ?').bind(id);
/** Delete the draft of a season (the season goes). */
export const dropDrafts = (DB, seasonId) => [
  DB.prepare('DELETE FROM draft_trades WHERE draft_id IN (SELECT id FROM drafts WHERE season_id = ?)').bind(seasonId),
  DB.prepare('DELETE FROM draft_picks WHERE draft_id IN (SELECT id FROM drafts WHERE season_id = ?)').bind(seasonId),
  DB.prepare('DELETE FROM drafts WHERE season_id = ?').bind(seasonId)];

export async function draftApi({ req, env, url, path, m, admin, audit, seasonData }) {
  if (!/^\/(drafts|teams\/copy)(\/|$)/.test(path)) return null;
  const DB = env.DB, data = await seasonData();
  if (!data) return fail(500, 'server');
  const leagueOf = (slug) => data.leagues.find((l) => l.slug === slug && l.section === 'draft');
  const draft = (id) => DB.prepare('SELECT * FROM drafts WHERE id = ?').bind(id).first();
  let row = null;   // the draft of this request
  const keysOf = (d) => ({ screen: d.screen_key, captain: d.captain_key, code: d.code });
  const answer = async (id) => { const got = {}, state = await stateOf(env, url, data, row || await draft(id), { got }); return json({ ok: true, state, keys: keysOf(got.row) }); };

  // The teams of another season, to start a new one (names, codes, logos; the NBHPA link is per season, so it stays empty).
  if (m === 'POST' && path === '/teams/copy') {
    const b = await readJson(req) || {}, to = Number(b.season_id) || 0, from = Number(b.from_season) || 0;
    if (!to || !from || to === from || !data.leagues.some((l) => l.slug === b.league) || !await DB.prepare('SELECT 1 FROM seasons WHERE id = ?').bind(to).first()) return fail(400, 'season');
    if (await isArchived(DB, to)) return fail(409, 'season_archived');
    const added = await copyTeams(DB, { from, to, league: b.league }, admin.id);   // with the league's settings (carry.js)
    await audit('team.copy', 'season:' + to, { from, league: b.league, added });
    return json({ ok: true, added });
  }

  if (m === 'GET' && path === '/drafts') {
    const d = await DB.prepare('SELECT * FROM drafts WHERE season_id = ? AND league = ?').bind(Number(url.searchParams.get('season')) || 0, url.searchParams.get('league') || '').first();
    if (!d) {   // no draft in this season: say which season has one that is not done, or that is done for a season to come (the page goes there)
      const o = await DB.prepare("SELECT d.season_id FROM drafts d JOIN seasons s ON s.id = d.season_id WHERE d.league = ? AND (d.status <> 'done' OR s.status = 'upcoming') AND s.status <> 'archived' ORDER BY d.status = 'done', d.season_id DESC LIMIT 1").bind(url.searchParams.get('league') || '').first('season_id');
      return json({ state: null, other: o || null });
    }
    if (url.searchParams.get('rev') === String(d.rev)) return json({ same: true });
    return json({ state: await stateOf(env, url, data, d), keys: keysOf(d) });
  }
  if (m === 'POST' && path === '/drafts') {
    const b = await readJson(req) || {}, sid = Number(b.season_id) || 0;
    if (!leagueOf(b.league) || !await DB.prepare('SELECT 1 FROM seasons WHERE id = ?').bind(sid).first()) return fail(400, 'draft');
    if (await isArchived(DB, sid)) return fail(409, 'season_archived');
    const r = await DB.prepare('INSERT OR IGNORE INTO drafts (season_id, league, pick_seconds, show_salary, screen_key, captain_key, code, created_at, created_by) VALUES (?, ?, NULL, 1, ?, ?, ?, ?, ?)')
      .bind(sid, b.league, newKey(), newKey(), await newCode(DB), now(), admin.id).run();
    const id = await DB.prepare('SELECT id FROM drafts WHERE season_id = ? AND league = ?').bind(sid, b.league).first('id');
    if (r.meta.changes) await audit('draft.create', 'draft:' + id, { season: sid, league: b.league });
    return answer(id);
  }

  const x = path.match(/^\/drafts\/(\d+)(?:\/([a-z-]+))?$/);
  if (m !== 'POST' || !x) return null;
  const no = Number(x[1]), act = x[2] || 'options', [{ results: [d] }, { results: [season] }, { results: picks }] = await DB.batch([DB.prepare('SELECT * FROM drafts WHERE id = ?').bind(no),
    DB.prepare('SELECT s.status FROM seasons s JOIN drafts d ON d.season_id = s.id WHERE d.id = ?').bind(no), DB.prepare('SELECT * FROM draft_picks WHERE draft_id = ? ORDER BY no, id').bind(no)]);
  if (!d) return fail(404, 'draft');
  row = d;
  if (season.status === 'archived') return fail(409, 'season_archived');
  const b = await readJson(req, 65536) || {}, id = d.id;
  const used = (k) => !!(k.person_id || k.passed_at), current = picks.find((k) => !used(k)) || null;
  const slot = () => (b.pick_id ? picks.find((k) => k.id === Number(b.pick_id)) : null);
  const teamOk = async (t) => !!await DB.prepare('SELECT 1 FROM teams WHERE id = ? AND season_id = ? AND league = ?').bind(Number(t) || 0, d.season_id, d.league).first();
  const bump = (set = '', ...v) => DB.prepare(`UPDATE drafts SET rev = rev + 1${set ? ', ' + set : ''} WHERE id = ?`).bind(...v, id);
  // A trade made during the draft holds everything (owner, 2026-12-26): it stays on the screens and the clock is stopped until an admin
  // clicks to go on ("continue"). announce_trade with no announce_at = on hold. A step of the draft (pick, next, pass, undo) ends the hold too.
  const held = !!d.announce_trade && !d.announce_at, UNHOLD = 'announce_trade = CASE WHEN announce_at IS NULL THEN NULL ELSE announce_trade END';
  const CLOCK = 'reveal_pick = NULL, clock_at = ?, clock_left = NULL, ' + UNHOLD;   // the team on the clock, with a full clock
  const left = () => (d.clock_at ? Math.max(0, d.pick_seconds - (now() - d.clock_at)) : d.clock_left);   // seconds left; null: a full clock that has not started

  const waiting = !!(d.sub_person && current && d.sub_pick === current.id && d.sub_team === current.team_id);   // a captain's pick waits for an admin

  // Once the draft has started, its order is locked (owner, 2026-12-26): only a trade changes who has a pick. Another round only
  // when every pick is made and players are left. "Retour à la préparation" (no pick made yet) and "Recommencer à zéro" open the order again.
  if (d.status !== 'setup' && (['order', 'slot', 'slot-add', 'slot-del'].includes(act) || (act === 'round-add' && (d.status === 'done' || current)))) return fail(409, 'draft_locked');

  if (act === 'options') {
    // only what is sent changes
    const flag = (k) => (k in b ? (b[k] ? 1 : 0) : d[k]), f = [flag('show_salary'), flag('captain_picks'), flag('public')];
    const sec = !('pick_seconds' in b) ? d.pick_seconds : b.pick_seconds === null || b.pick_seconds === '' ? null : Number(b.pick_seconds);
    if (sec !== null && !(Number.isInteger(sec) && sec >= 10 && sec <= 3600)) return fail(400, 'draft_clock');
    const on = sec && !d.pick_seconds && d.status === 'live' && !d.reveal_pick && !held;   // a clock switched on during the draft: the team on the clock gets a full one
    // the trade limit is a rule of the league (Réglages): the same value, one more place to change it (owner, 2026-12-31)
    const lim = !('max_trades' in b) ? undefined : b.max_trades === null || b.max_trades === '' ? null : Number(b.max_trades);
    if (lim != null && !(Number.isInteger(lim) && lim >= 0 && lim <= 99)) return fail(400, 'draft_trade_max');
    const was = lim === undefined ? null : await DB.prepare('SELECT max_trades FROM season_leagues WHERE season_id = ? AND league = ?').bind(d.season_id, d.league).first();
    if (lim !== undefined && ((was && was.max_trades) ?? null) !== lim) {
      await DB.prepare('INSERT INTO season_leagues (season_id, league, max_trades, updated_at, updated_by) VALUES (?, ?, ?, ?, ?) ON CONFLICT (season_id, league) DO UPDATE SET max_trades = excluded.max_trades, updated_at = excluded.updated_at, updated_by = excluded.updated_by').bind(d.season_id, d.league, lim, now(), admin.id).run();
      await audit('rules.set', 'season:' + d.season_id, { league: d.league, max_trades: lim });
    }
    await bump('pick_seconds = ?, show_salary = ?, captain_picks = ?, public = ?' + (on ? ', clock_at = ?, clock_left = NULL' : ''), sec, ...f, ...(on ? [now()] : [])).run();
    await audit('draft.options', 'draft:' + id, { pick_seconds: sec, show_salary: !!f[0], captain_picks: !!f[1], public: !!f[2] });
    return answer(id);
  }
  // The logo and the background of the draft night: one pair per season, for all its drafts (owner, 2026-12-27).
  if (act === 'art') {
    const v = [b.logo || null, b.bg || null];
    for (const y of v) if (y && !await imageOk(DB, y)) return fail(400, 'image');
    await DB.batch([DB.prepare('UPDATE seasons SET draft_logo = ?, draft_bg = ? WHERE id = ?').bind(...v, d.season_id), DB.prepare('UPDATE drafts SET rev = rev + 1 WHERE season_id = ?').bind(d.season_id)]);
    await audit('draft.art', 'season:' + d.season_id, { logo: v[0], bg: v[1] });
    return answer(id);
  }
  // The whole order at once (made on the page, or read from a file).
  if (act === 'order') {
    if (picks.some(used)) return fail(409, 'draft_started');
    const list = Array.isArray(b.picks) ? b.picks : null;
    if (!list || list.length > MAX_SLOTS || !list.every((k) => Number.isInteger(k.round) && k.round >= 1 && k.round <= 99 && Number.isInteger(k.team_id))) return fail(400, 'draft_order');
    const ids = new Set((await DB.prepare('SELECT id FROM teams WHERE season_id = ? AND league = ?').bind(d.season_id, d.league).all()).results.map((t) => t.id));
    if (!list.every((k) => ids.has(k.team_id))) return fail(400, 'draft_order');
    const rows = list.map((k, i) => ({ r: k.round, t: k.team_id, id: Number(k.id) || 0, i })).sort((p, q) => p.r - q.r || p.i - q.i).map((k, i) => ({ no: i + 1, r: k.r, t: k.t, id: k.id, k: null }));
    // A pick that is in the new order too stays the same row, with the team that got it in a trade (trades are possible before the
    // draft; owner, 2026-12-26): the one the page names (id), else the pick of that round that this team had first.
    const free = new Set(picks), take = (w, k) => { if (k) { w.k = k.id; free.delete(k); } };
    for (const w of rows) if (w.id) take(w, [...free].find((k) => k.id === w.id));
    for (const w of rows) if (!w.k) take(w, [...free].find((k) => k.round === w.r && (k.orig_team || k.team_id) === w.t));
    await DB.batch([DB.prepare('DELETE FROM draft_picks WHERE draft_id = ? AND id IN (SELECT value FROM json_each(?))').bind(id, JSON.stringify([...free].map((k) => k.id))),
      DB.prepare(`UPDATE draft_picks SET no = j.value ->> 'no', round = j.value ->> 'r' FROM json_each(?) j WHERE draft_picks.id = j.value ->> 'k'`).bind(JSON.stringify(rows.filter((w) => w.k))),
      DB.prepare(`INSERT INTO draft_picks (draft_id, no, round, team_id) SELECT ?, j.value ->> 'no', j.value ->> 'r', j.value ->> 't' FROM json_each(?) j`).bind(id, JSON.stringify(rows.filter((w) => !w.k))), bump()]);
    await audit('draft.order', 'draft:' + id, { slots: rows.length });
    return answer(id);
  }
  if (act === 'status') {
    if (!['setup', 'live', 'done'].includes(b.status)) return fail(400, 'draft');
    if (b.status === d.status) return answer(id);   // a page that did not see the start yet: a second "Démarrer" must not lose the pick a captain sent
    if (b.status === 'live' && !picks.length) return fail(409, 'draft_no_order');
    if (b.status === 'setup' && picks.some(used)) return fail(409, 'draft_started');
    await bump('status = ?, sub_person = NULL, ' + CLOCK, b.status, b.status === 'live' ? now() : null).run();
    await audit('draft.' + b.status, 'draft:' + id);
    return answer(id);
  }
  if (act === 'code') {   // a new code for the captains: who came in with the old one needs the new one. The big screens go on.
    await bump('code = ?, captain_key = ?', await newCode(DB), newKey()).run();
    await audit('draft.code', 'draft:' + id);
    return answer(id);
  }
  if (act === 'delete') {
    if (picks.some((k) => k.person_id)) return fail(409, 'draft_started');
    await DB.batch([DB.prepare('DELETE FROM draft_trades WHERE draft_id = ?').bind(id), DB.prepare('DELETE FROM draft_picks WHERE draft_id = ?').bind(id), DB.prepare('DELETE FROM drafts WHERE id = ?').bind(id)]);
    await audit('draft.delete', 'draft:' + id);
    return json({ ok: true, state: null });
  }
  // ---- the slots, one by one, while preparing: another team, one more, one less ----
  if (act === 'slot') {
    const k = slot();
    if (!k || k.person_id || !await teamOk(b.team_id)) return fail(400, 'draft_slot');   // a pick already made: "fix"
    const to = Number(b.team_id), first = k.orig_team || k.team_id;
    // a correction; a pick that was traded keeps its first owner
    await DB.batch([DB.prepare('UPDATE draft_picks SET team_id = ?, orig_team = ? WHERE id = ?').bind(to, !k.orig_team || first === to ? null : first, k.id), bump()]);
    await audit('draft.slot', 'draft:' + id, { no: k.no, from: k.team_id, to });
    return answer(id);
  }
  // The clock starts again when the team on the clock is not the same any more.
  const bumpFor = (clock) => (clock && d.status === 'live' && !d.reveal_pick ? bump(CLOCK, now()) : bump());
  if (act === 'slot-add') {   // before another slot, or at the end of a round (a new last round when it does not exist)
    const at = b.before ? picks.find((k) => k.id === Number(b.before)) : null, round = at ? at.round : Number(b.round);
    if (b.before && !at) return fail(400, 'draft_slot');
    if (!Number.isInteger(round) || round < 1 || round > 99 || picks.length >= MAX_SLOTS || !await teamOk(b.team_id)) return fail(400, 'draft_slot');
    const no = at ? at.no : picks.filter((k) => k.round <= round).reduce((a, k) => Math.max(a, k.no), 0) + 1;
    await DB.batch([DB.prepare('UPDATE draft_picks SET no = no + 1 WHERE draft_id = ? AND no >= ?').bind(id, no),
      DB.prepare('INSERT INTO draft_picks (draft_id, no, round, team_id) VALUES (?, ?, ?, ?)').bind(id, no, round, Number(b.team_id)), bump()]);
    await audit('draft.slot-add', 'draft:' + id, { no, round, team: Number(b.team_id) });
    return answer(id);
  }
  if (act === 'slot-del') {
    const k = slot();
    if (!k || k.person_id) return fail(400, 'draft_slot');
    await DB.batch([DB.prepare('DELETE FROM draft_picks WHERE id = ?').bind(k.id), DB.prepare('UPDATE draft_picks SET no = no - 1 WHERE draft_id = ? AND no > ?').bind(id, k.no), bump()]);
    await audit('draft.slot-del', 'draft:' + id, { no: k.no });
    return answer(id);
  }

  if (act === 'round-add') {   // one more round, in the order the page sends
    const list = Array.isArray(b.teams) ? b.teams.map(Number) : [], round = picks.reduce((a, k) => Math.max(a, k.round), 0) + 1, last = picks.reduce((a, k) => Math.max(a, k.no), 0);
    const ids = new Set((await DB.prepare('SELECT id FROM teams WHERE season_id = ? AND league = ?').bind(d.season_id, d.league).all()).results.map((t) => t.id));
    if (!list.length || round > 99 || picks.length + list.length > MAX_SLOTS || !list.every((t) => ids.has(t))) return fail(400, 'draft_order');
    await DB.batch([DB.prepare("INSERT INTO draft_picks (draft_id, no, round, team_id) SELECT ?, j.key + ?, ?, j.value FROM json_each(?) j").bind(id, last + 1, round, JSON.stringify(list)), bumpFor(!current)]);
    await audit('draft.round-add', 'draft:' + id, { round, slots: list.length });
    return answer(id);
  }
  // ---- the players, at any time ----
  // On a team without a pick: the captain (on their own team from the start), a protected player, or anybody placed by hand.
  // team_id null: off the team, back to the pool. A player taken with a pick goes through that pick ("fix", "undo").
  if (act === 'place') {
    const pid = Number(b.person_id) || 0, to = b.team_id == null ? null : Number(b.team_id), hold = to !== null && ['captain', 'protected'].includes(b.hold) ? b.hold : null;
    if (!await DB.prepare('SELECT 1 FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid).first()) return fail(400, 'draft_not_in_pool');
    if (to !== null && !await teamOk(to)) return fail(400, 'draft_slot');
    const r = await DB.prepare('SELECT id, team_id FROM rosters WHERE season_id = ? AND league = ? AND person_id = ? AND removed_at IS NULL').bind(d.season_id, d.league, pid).first();
    if (r && picks.some((k) => k.roster_id === r.id)) return fail(409, 'draft_is_pick');
    const at = now(), stmts = [], move = !r || r.team_id !== to;
    for (const x2 of new Set([r && r.team_id, to])) if (x2 && move) await freezePast(DB, x2);
    if (r && move) stmts.push(DB.prepare('UPDATE rosters SET removed_at = ?, removed_by = ? WHERE id = ?').bind(at, admin.id, r.id));
    if (to !== null && move) stmts.push(DB.prepare(`INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by)
      SELECT season_id, league, ?, person_id, pos, ?, ? FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?`).bind(to, at, admin.id, d.season_id, d.league, pid));
    stmts.push(DB.prepare('UPDATE league_players SET hold = ? WHERE season_id = ? AND league = ? AND person_id = ?').bind(hold, d.season_id, d.league, pid), bump());
    try { await DB.batch(stmts); } catch { return fail(409, 'draft_slot_used'); }
    await audit('draft.place', 'draft:' + id, { person: pid, from: r ? r.team_id : null, to, hold });
    return answer(id);
  }
  // Out of the league (did not come, or a mistake). On a team: off the team first.
  if (act === 'leave') {
    const pid = Number(b.person_id) || 0, on = await DB.prepare('SELECT t.name FROM rosters r JOIN teams t ON t.id = r.team_id WHERE r.season_id = ? AND r.league = ? AND r.person_id = ? AND r.removed_at IS NULL').bind(d.season_id, d.league, pid).first();
    if (on) return fail(409, 'already_on_roster', { team: on.name });
    const [gone] = await DB.batch([DB.prepare('DELETE FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid), bump()]);
    if (!gone.meta.changes) return fail(400, 'draft_not_in_pool');
    await dropInscription(DB, { season_id: d.season_id, league: d.league, person_id: pid });   // nothing owed, unless money was received
    await audit('signup.delete', 'person:' + pid, { season: d.season_id, league: d.league, draft: id });
    return answer(id);
  }
  // The players of another season of this league, with their last salary: a quick start, or a mock draft (owner, 2026-12-25). All of
  // them go to the pool; who is signed up already stays as they are. The league's file, imported after, still replaces it all.
  if (act === 'players-copy') {
    const from = Number(b.from_season) || 0, sec = (leagueOf(d.league) || {}).section;
    if (!from || from === d.season_id || !sec) return fail(400, 'season');
    const { results: who } = await DB.prepare(`SELECT person_id AS p, MIN(pos) AS pos FROM (SELECT person_id, pos FROM league_players WHERE season_id = ?1 AND league = ?2
        UNION SELECT r.person_id, r.pos FROM rosters r WHERE r.season_id = ?1 AND r.league = ?2 AND r.removed_at IS NULL AND NOT EXISTS (SELECT 1 FROM league_players u WHERE u.season_id = ?1 AND u.league = ?2 AND u.person_id = r.person_id)) x
      WHERE NOT EXISTS (SELECT 1 FROM league_players n WHERE n.season_id = ?3 AND n.league = ?2 AND n.person_id = x.person_id) GROUP BY person_id`).bind(from, d.league, d.season_id).all();
    if (!who.length) return fail(409, 'draft_no_players');
    const at = now(), J = JSON.stringify(who), owe = await ensureInscriptions(DB, { season_id: d.season_id, league: d.league, person_ids: who.map((w) => w.p) }, admin.id);
    await DB.batch([
      DB.prepare(`INSERT INTO section_players (season_id, section, person_id, salary_s, salary_g, created_at, created_by)
        SELECT ?, ?, j.value ->> 'p', o.salary_s, o.salary_g, ?, ? FROM json_each(?) j LEFT JOIN section_players o ON o.season_id = ? AND o.section = ? AND o.person_id = j.value ->> 'p' WHERE true
        ON CONFLICT (season_id, section, person_id) DO UPDATE SET salary_s = COALESCE(salary_s, excluded.salary_s), salary_g = COALESCE(salary_g, excluded.salary_g)`).bind(d.season_id, sec, at, admin.id, J, from, sec),
      DB.prepare(`INSERT INTO league_players (season_id, league, person_id, pos, created_at, created_by) SELECT ?, ?, j.value ->> 'p', j.value ->> 'pos', ?, ? FROM json_each(?) j`).bind(d.season_id, d.league, at, admin.id, J),
      ...(owe ? [owe] : []), bump()]);
    await audit('draft.players-copy', 'draft:' + id, { from, added: who.length });
    return json({ ...(await (await answer(id)).json()), added: who.length });
  }
  // Empty the player list, for example after a mock draft with last season's players. Only while preparing a season to come, with no
  // pick made: everybody leaves the league (the captains too). The people themselves, and money received, stay.
  if (act === 'players-clear') {
    if (d.status !== 'setup' || picks.some(used)) return fail(409, 'draft_started');
    if (await DB.prepare('SELECT 1 FROM draft_trades WHERE draft_id = ?').bind(id).first()) return fail(409, 'draft_has_trades');
    if (await DB.prepare('SELECT status FROM seasons WHERE id = ?').bind(d.season_id).first('status') !== 'upcoming') return fail(409, 'draft_not_upcoming');
    const sec = (leagueOf(d.league) || {}).section || '', at3 = [d.season_id, d.league];
    const n = await DB.prepare('SELECT COUNT(*) AS n FROM league_players WHERE season_id = ? AND league = ?').bind(...at3).first('n');
    await DB.batch([
      // the section list (salaries): only the people of this league who play in no other league of the section
      DB.prepare(`DELETE FROM section_players WHERE season_id = ?1 AND section = ?2 AND person_id IN (SELECT person_id FROM league_players WHERE season_id = ?1 AND league = ?3)
        AND person_id NOT IN (SELECT person_id FROM league_players WHERE season_id = ?1 AND league <> ?3 AND league IN (SELECT value FROM json_each(?4)))`)
        .bind(d.season_id, sec, d.league, JSON.stringify(data.leagues.filter((l) => l.section === sec).map((l) => l.slug))),
      DB.prepare('DELETE FROM rosters WHERE season_id = ? AND league = ?').bind(...at3),
      DB.prepare('DELETE FROM league_players WHERE season_id = ? AND league = ?').bind(...at3),
      DB.prepare('DELETE FROM inscriptions WHERE season_id = ? AND league = ? AND NOT EXISTS (SELECT 1 FROM payments y WHERE y.inscription_id = inscriptions.id)').bind(...at3),
      bump()]);
    await audit('draft.players-clear', 'draft:' + id, { players: n });
    return answer(id);
  }
  // Start over, for example after a rehearsal: every pick and trade is taken back, the drafted players return to the pool, the
  // order is as before the trades. The captains and the players placed by hand stay on (or return to) their team.
  if (act === 'reset') {
    if (d.status === 'done' && b.done !== true) return fail(409, 'draft_not_live');   // a finished draft: only when the page says so, after its own warning
    const picked = new Set(picks.filter((k) => k.person_id).map((k) => k.person_id)), home = new Map();
    for (const x2 of (await DB.prepare('SELECT team_a, team_b, detail FROM draft_trades WHERE draft_id = ? ORDER BY id').bind(id).all()).results) {
      const o = JSON.parse(x2.detail);
      for (const [list, t] of [[o.a_players, x2.team_a], [o.b_players, x2.team_b]]) for (const pid of list) if (!picked.has(pid) && !home.has(pid)) home.set(pid, t);
    }
    await DB.batch([
      DB.prepare('DELETE FROM rosters WHERE season_id = ? AND league = ? AND added_at >= ? AND person_id IN (SELECT value FROM json_each(?))').bind(d.season_id, d.league, d.created_at, JSON.stringify([...picked])),
      DB.prepare(`UPDATE rosters SET team_id = j.value ->> 't' FROM json_each(?) j WHERE rosters.season_id = ? AND rosters.league = ? AND rosters.removed_at IS NULL AND rosters.person_id = j.value ->> 'p'`).bind(JSON.stringify([...home].map(([p, t]) => ({ p, t }))), d.season_id, d.league),
      DB.prepare('UPDATE draft_picks SET person_id = NULL, roster_id = NULL, picked_at = NULL, picked_by = NULL, passed_at = NULL, team_id = COALESCE(orig_team, team_id), orig_team = NULL WHERE draft_id = ?').bind(id),
      DB.prepare('DELETE FROM draft_trades WHERE draft_id = ?').bind(id),
      bump("status = 'setup', reveal_pick = NULL, clock_at = NULL, clock_left = NULL, announce_trade = NULL, announce_at = NULL, sub_person = NULL")]);
    await audit('draft.reset', 'draft:' + id, { picks: picked.size });
    return answer(id);
  }

  // ---- trades: while preparing and while it runs (owner, 2026-12-26: captains trade picks before the night) ----
  // ---- the rest: the draft runs ----
  if (d.status !== 'live' && !(d.status === 'setup' && ['trade', 'trade-undo', 'announce'].includes(act))) return fail(409, 'draft_not_live');
  // A trade: players (drafted, or on the team before) and open slots, both ways, in one transaction. The rosters change at once;
  // a pick keeps the team that drafted the player. trade-undo puts everything back when nothing moved since.
  if (act === 'trade' || act === 'trade-undo') {
    let a, bb, det, old = null;
    if (act === 'trade') {
      const list = (v) => [...new Set((Array.isArray(v) ? v : []).map(Number))];
      a = Number(b.a); bb = Number(b.b); det = { a_players: list(b.a_players), b_players: list(b.b_players), a_slots: list(b.a_slots), b_slots: list(b.b_slots) };
      if (a === bb || !await teamOk(a) || !await teamOk(bb) || !Object.values(det).some((v) => v.length) || Object.values(det).some((v) => v.length > 60)) return fail(400, 'draft_trade');
      // the most trades of a team in this league (owner, 2026-12-31); a trade taken back does not count any more
      const lim = await DB.prepare(`SELECT l.max_trades AS n, (SELECT COUNT(*) FROM draft_trades x WHERE x.draft_id = ?1 AND ?2 IN (x.team_a, x.team_b)) AS a, (SELECT COUNT(*) FROM draft_trades x WHERE x.draft_id = ?1 AND ?3 IN (x.team_a, x.team_b)) AS b
        FROM season_leagues l WHERE l.season_id = ?4 AND l.league = ?5`).bind(id, a, bb, d.season_id, d.league).first();
      if (lim && lim.n !== null && Math.max(lim.a, lim.b) >= lim.n) return fail(409, 'draft_trade_limit');
      // as many things on each side, so every team ends with the same number of players; and never a captain (owner, 2026-12-28)
      if (!K.balanced(det)) return fail(409, 'draft_trade_balance');
      if (await DB.prepare(`SELECT 1 FROM league_players u JOIN rosters r ON r.season_id = u.season_id AND r.league = u.league AND r.person_id = u.person_id AND r.removed_at IS NULL
        WHERE u.season_id = ? AND u.league = ? AND u.hold = 'captain' AND u.person_id IN (SELECT value FROM json_each(?))`).bind(d.season_id, d.league, JSON.stringify([...det.a_players, ...det.b_players])).first()) return fail(409, 'draft_trade_captain');
      // one man, woman or goalie too many: refused, unless the full admin page asks for it (steps: true), for a trade between several teams made in steps
      if (b.steps !== true) { const mv = {}; det.a_players.forEach((p) => { mv[p] = bb; }); det.b_players.forEach((p) => { mv[p] = a; }); const no = await overFull(DB, d, mv); if (no) return no; }
    } else {
      old = await DB.prepare('SELECT * FROM draft_trades WHERE id = ? AND draft_id = ?').bind(Number(b.trade_id) || 0, id).first();
      if (!old) return fail(404, 'draft_trade');
      const o = JSON.parse(old.detail);
      a = old.team_b; bb = old.team_a; det = { a_players: o.a_players, b_players: o.b_players, a_slots: o.a_slots, b_slots: o.b_slots };   // the same things, back from where they went
    }
    const { results: on } = await DB.prepare(`SELECT r.id, r.person_id, r.team_id FROM rosters r WHERE r.season_id = ? AND r.league = ? AND r.removed_at IS NULL AND r.team_id IN (?, ?)`).bind(d.season_id, d.league, a, bb).all();
    const at = now(), moves = [], slots = [];
    for (const [side, from, to] of [['a', a, bb], ['b', bb, a]]) {
      for (const pid of det[side + '_players']) { const r = on.find((x2) => x2.person_id === pid && x2.team_id === from); if (!r) return fail(409, 'draft_trade_moved'); moves.push({ r: r.id, p: pid, t: to }); }
      for (const kid of det[side + '_slots']) { if (old && !picks.some((x2) => x2.id === kid)) continue;   // the pick was removed from the order since
        const k = picks.find((x2) => x2.id === kid && x2.team_id === from && !used(x2)); if (!k) return fail(409, 'draft_trade_moved'); const first = k.orig_team || k.team_id; slots.push({ k: kid, t: to, o: first === to ? null : first }); }
    }
    for (const x2 of [a, bb]) await freezePast(DB, x2);
    const J = JSON.stringify(moves), stmts = [];
    if (moves.length) stmts.push(
      DB.prepare(`UPDATE rosters SET removed_at = ?, removed_by = ? WHERE id IN (SELECT j.value ->> 'r' FROM json_each(?) j)`).bind(at, admin.id, J),
      DB.prepare(`INSERT INTO rosters (season_id, league, team_id, person_id, pos, jersey, added_at, added_by) SELECT r.season_id, r.league, j.value ->> 't', r.person_id, r.pos, r.jersey, ?, ? FROM json_each(?) j JOIN rosters r ON r.id = j.value ->> 'r'`).bind(at, admin.id, J),
      // the pick follows the player's new roster row, so undoing the pick still takes them off their team
      DB.prepare(`UPDATE draft_picks SET roster_id = (SELECT n.id FROM rosters n WHERE n.season_id = ? AND n.league = ? AND n.person_id = draft_picks.person_id AND n.removed_at IS NULL)
        WHERE draft_id = ? AND roster_id IN (SELECT j.value ->> 'r' FROM json_each(?) j)`).bind(d.season_id, d.league, id, J));
    if (slots.length) stmts.push(DB.prepare(`UPDATE draft_picks SET team_id = j.value ->> 't', orig_team = j.value ->> 'o' FROM json_each(?) j WHERE draft_picks.id = j.value ->> 'k'`).bind(JSON.stringify(slots)));
    stmts.push(old ? DB.prepare('DELETE FROM draft_trades WHERE id = ?').bind(old.id)
      : DB.prepare('INSERT INTO draft_trades (draft_id, team_a, team_b, detail, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)').bind(id, a, bb, JSON.stringify(det), at, admin.id));
    // The clock never goes on, and never starts again, by itself after a trade (owner, 2026-12-26). A new trade stops it. A trade taken
    // back stops it when the pick on the clock changes hands. An admin starts it again.
    const live = d.status === 'live', stop = live && d.pick_seconds && !d.reveal_pick && current && (!old || slots.some((k) => k.k === current.id));
    // the draft pages show it: until "continue" during the draft, for a while before it; an undone trade is not announced any more
    const tell = old ? 'announce_trade = NULL, announce_at = NULL' : 'announce_trade = (SELECT MAX(t.id) FROM draft_trades t WHERE t.draft_id = drafts.id), announce_at = ?', told = old ? [] : [live ? null : at];
    stmts.push(stop ? bump('clock_at = NULL, clock_left = ?, ' + tell, left(), ...told) : bump(tell, ...told));
    await DB.batch(stmts);
    await audit(old ? 'draft.trade-undo' : 'draft.trade', 'draft:' + id, { a: old ? old.team_a : a, b: old ? old.team_b : bb, ...det });
    return answer(id);
  }
  // The trade on the screens is over: the draft goes on. clock: 'full' (the time starts again) or what was left. Two admins: the second click changes nothing.
  if (act === 'continue') {
    if (!held) return answer(id);
    const go = d.pick_seconds && !d.reveal_pick && current, was = left();
    if (go && waiting) await bump('announce_trade = NULL, clock_left = ?, sub_ran = 1', b.clock === 'full' ? null : was).run();   // a pick waits: the clock stays stopped
    else await (go ? bump('announce_trade = NULL, clock_at = ?, clock_left = NULL', now() - (b.clock === 'full' || was === null ? 0 : d.pick_seconds - was)) : bump('announce_trade = NULL')).run();
    return answer(id);
  }
  if (act === 'announce') {   // show a trade again on the draft pages, for a while; the clock does not change
    if (!await DB.prepare('SELECT 1 FROM draft_trades WHERE id = ? AND draft_id = ?').bind(Number(b.trade_id) || 0, id).first()) return fail(404, 'draft_trade');
    await bump('announce_trade = ?, announce_at = ?', Number(b.trade_id), now()).run();
    return answer(id);
  }
  // Pick a player for the current slot (or for an open slot by its id). The player goes on the team at once.
  if (act === 'pick') {
    const k = slot() || current, pid = Number(b.person_id) || 0;
    if (!k || k.person_id) return fail(409, 'draft_slot_used');
    const u = await DB.prepare('SELECT pos FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid).first();
    if (!u) return fail(400, 'draft_not_in_pool');
    const on = await DB.prepare('SELECT t.name FROM rosters r JOIN teams t ON t.id = r.team_id WHERE r.season_id = ? AND r.league = ? AND r.person_id = ? AND r.removed_at IS NULL').bind(d.season_id, d.league, pid).first();
    if (on) return fail(409, 'already_on_roster', { team: on.name });
    const no = await overFull(DB, d, { [pid]: k.team_id }); if (no) return no;
    await freezePast(DB, k.team_id);
    const at = now();
    // one transaction; two admins at the same time: the second one changes nothing (the slot, or the roster index, refuses it)
    let res;
    try {
      res = await DB.batch([
        DB.prepare('UPDATE draft_picks SET person_id = ?, picked_at = ?, picked_by = ?, passed_at = NULL WHERE id = ? AND person_id IS NULL').bind(pid, at, admin.id, k.id),
        DB.prepare(`INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by)
          SELECT ?, ?, team_id, person_id, ?, ?, ? FROM draft_picks WHERE id = ? AND person_id = ? AND roster_id IS NULL`).bind(d.season_id, d.league, u.pos, at, admin.id, k.id, pid),
        DB.prepare(`UPDATE draft_picks SET roster_id = (SELECT r.id FROM rosters r WHERE r.season_id = ? AND r.league = ? AND r.person_id = ? AND r.removed_at IS NULL) WHERE id = ? AND person_id = ?`).bind(d.season_id, d.league, pid, k.id, pid),
        DB.prepare('UPDATE league_players SET hold = NULL WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid),
        bump('reveal_pick = ?, clock_at = NULL, clock_left = NULL, sub_person = CASE WHEN sub_pick = ? THEN NULL ELSE sub_person END, ' + UNHOLD, k.id, k.id)]);
    } catch { return fail(409, 'draft_slot_used'); }
    if (!res[0].meta.changes) return fail(409, 'draft_slot_used');
    await audit('draft.pick', 'draft:' + id, { no: k.no, team: k.team_id, person: pid });
    return answer(id);
  }
  // Correct a pick already made: another player (the wrong name was typed). The team never changes here (a trade does that). Nothing else moves: not the
  // clock, not the team on the clock. A player who was traded since: the right one takes their place, on the new team too.
  if (act === 'fix') {
    const k = slot();
    if (!k || !k.person_id) return fail(400, 'draft_slot');
    const pid = Number(b.person_id) || k.person_id, to = k.team_id, was = k.person_id;
    const u = await DB.prepare('SELECT pos FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid).first();
    if (!u) return fail(400, 'draft_not_in_pool');
    const r = await DB.prepare('SELECT id, team_id FROM rosters WHERE id = ? AND removed_at IS NULL').bind(k.roster_id || 0).first();
    const on = await DB.prepare('SELECT t.name FROM rosters r JOIN teams t ON t.id = r.team_id WHERE r.season_id = ? AND r.league = ? AND r.person_id = ? AND r.removed_at IS NULL AND r.id <> ?').bind(d.season_id, d.league, pid, r ? r.id : 0).first();
    if (on) return fail(409, 'already_on_roster', { team: on.name });
    const at = now(), dest = r && r.team_id !== k.team_id ? r.team_id : to;
    if (pid !== was) { const no = await overFull(DB, d, { [was]: null, [pid]: dest }); if (no) return no; }
    for (const x2 of new Set([dest, r && r.team_id])) if (x2) await freezePast(DB, x2);
    const stmts = [r ? DB.prepare('UPDATE rosters SET jersey = CASE WHEN person_id = ?1 THEN jersey END, person_id = ?1, pos = ?2, team_id = ?3 WHERE id = ?4').bind(pid, u.pos, dest, r.id)
      : DB.prepare('INSERT INTO rosters (season_id, league, team_id, person_id, pos, added_at, added_by) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(d.season_id, d.league, dest, pid, u.pos, at, admin.id),
    DB.prepare(`UPDATE draft_picks SET person_id = ?1, team_id = ?2, orig_team = NULLIF(orig_team, ?2), picked_by = ?3,
      roster_id = (SELECT n.id FROM rosters n WHERE n.season_id = ?4 AND n.league = ?5 AND n.person_id = ?1 AND n.removed_at IS NULL) WHERE id = ?6`).bind(pid, to, admin.id, d.season_id, d.league, k.id),
    DB.prepare('UPDATE league_players SET hold = NULL WHERE season_id = ? AND league = ? AND person_id = ?').bind(d.season_id, d.league, pid)];
    if (pid !== was) for (const x2 of (await DB.prepare('SELECT id, detail FROM draft_trades WHERE draft_id = ?').bind(id).all()).results) {
      const o = JSON.parse(x2.detail); if (!o.a_players.includes(was) && !o.b_players.includes(was)) continue;
      for (const side of ['a_players', 'b_players']) o[side] = o[side].map((v) => (v === was ? pid : v));
      stmts.push(DB.prepare('UPDATE draft_trades SET detail = ? WHERE id = ?').bind(JSON.stringify(o), x2.id));
    }
    try { await DB.batch([...stmts, bump()]); } catch { return fail(409, 'draft_slot_used'); }
    await audit('draft.fix', 'draft:' + id, { no: k.no, team: [k.team_id, to], person: [was, pid] });
    return answer(id);
  }
  if (act === 'refuse') {   // the pick a captain sent goes back to them
    if (!d.sub_person) return answer(id);
    const [set, v] = unsend(d);
    await bump(set, ...v).run();
    await audit('draft.refuse', 'draft:' + id, { team: d.sub_team, person: d.sub_person });
    return answer(id);
  }
  if (act === 'next') { await bump(CLOCK + (waiting ? ', sub_ran = 1' : ''), waiting ? null : now()).run(); return answer(id); }   // from the pick on screen to the next team
  if (act === 'pass') {
    if (!current) return fail(409, 'draft_slot_used');
    await DB.batch([DB.prepare('UPDATE draft_picks SET passed_at = ? WHERE id = ? AND person_id IS NULL').bind(now(), current.id), bump('sub_person = NULL, ' + CLOCK, now())]);
    await audit('draft.pass', 'draft:' + id, { no: current.no, team: current.team_id });
    return answer(id);
  }
  // Undo a slot (the last one by default): the player goes back to the pool, the slot opens again.
  if (act === 'undo') {
    const when = (k) => k.picked_at || k.passed_at || 0;
    const k = slot() || picks.filter(used).sort((p, q) => when(q) - when(p) || q.no - p.no)[0];
    if (!k || !used(k)) return fail(409, 'draft_nothing');
    await DB.batch([DB.prepare('DELETE FROM rosters WHERE id = ? AND removed_at IS NULL').bind(k.roster_id || 0),
      DB.prepare('UPDATE draft_picks SET person_id = NULL, roster_id = NULL, picked_at = NULL, picked_by = NULL, passed_at = NULL WHERE id = ?').bind(k.id), bump('sub_person = NULL, ' + CLOCK, now())]);
    await audit('draft.undo', 'draft:' + id, { no: k.no, team: k.team_id, person: k.person_id });
    return answer(id);
  }
  if (act === 'clock') {
    if (!d.pick_seconds || d.reveal_pick) return fail(409, 'draft_clock');
    if (b.do === 'pause' && d.clock_at) await bump('clock_left = ?, clock_at = NULL', left()).run();
    else if (b.do === 'resume' && !d.clock_at) await bump('clock_at = ?, clock_left = NULL', now() - (d.pick_seconds - (d.clock_left ?? d.pick_seconds))).run();
    else if (b.do === 'reset') await bump('clock_at = ?, clock_left = NULL', now()).run();
    else if (b.do === 'add') {   // one more minute, running or paused; from zero when the time is over
      const more = Math.min(3600, (left() ?? d.pick_seconds) + 60);
      await (d.clock_at ? bump('clock_at = ?', now() - d.pick_seconds + more) : bump('clock_left = ?', more)).run();
    }
    return answer(id);
  }
  return null;
}
