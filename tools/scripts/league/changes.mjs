// A list of changes, and how each one is made: always by the admin API of the private copy (copy.mjs), never by hand-written SQL.
// The same words serve a file (compare.mjs writes them) and a sentence of the owner (the skill league-data writes them).
//   { do: 'team', league, name, abb? }                 a team of the season: last season's team when it has the same name, else a new one
//   { do: 'confirm', league, team, maybe }             the team is to confirm (true) or sure (false)
//   { do: 'on', league, team?, player, pos?, sex?, nid?, salary?, captain?, year? }   on a team (or moved there); no team in a draft league = the pool
//   { do: 'off', league, player, out? }                off the team (a draft league: back in the pool; out: out of the league too)
//   { do: 'captain', league, player, on? }             { do: 'number', league, player, value }     the captain mark; the shirt number
//   { do: 'salary', league, player, pos?, value }      the salary, for the whole section of that league
//   { do: 'rating', player, pos, cote, salary }        the league's rating list; it never touches a salary in place
//   { do: 'person', player, name?, sex?, nid?, year? } { do: 'rule', league, salary_cap?, team_m?, … }
//   { do: 'merge', player, same }                     two records of one person: `player` stays, with the numbers and ratings of `same`, which goes. Refused when `same` is on a list or a team
// player: a name as we have it, or { id }, { site, name } (a person of the stats site), { new: true, name } (somebody we do not know).
import '../../public/shared/playerfile.js';
const F = globalThis.LDFile;
export const nameKey = (s) => F.fold(s).split(' ').sort().join(' ');

export function seasonOf(db, key) {
  const s = db.prepare('SELECT * FROM seasons WHERE key = ? OR name = ?').get(key, key); if (!s) throw new Error('no season ' + key);
  return { ...s, before: s.seq ? db.prepare('SELECT * FROM seasons WHERE seq < ? ORDER BY seq DESC LIMIT 1').get(s.seq) || null : null };
}
export const teamIn = (db, season, league, name) => { const all = db.prepare('SELECT * FROM teams WHERE season_id = ? AND league = ?').all(season, league), p = F.order([[name]], all).picks[0]; if (p && p.team) return all.find((t) => t.id === p.team); const k = F.fold(name), long = k ? all.filter((t) => F.fold(t.name).startsWith(k + ' ')) : []; return long.length === 1 ? long[0] : null; };   // "BOOSTÉS" is "Boostés - Vintage" in its league
const need = (x, what) => { if (!x) throw new Error(what); return x; };

export async function make(ops, { db, call, season: key, source, sectionOf }) {
  const S = seasonOf(db, key), names = new Map(), made = new Map(); for (const p of db.prepare('SELECT id, name FROM people').all()) { const k = nameKey(p.name); names.set(k, [...(names.get(k) || []), p]); }
  /** The person of a change: { id }, or what the import needs to make a new one. */
  const who = (p) => {
    if (p && p.id) return need(db.prepare('SELECT id, name, sex FROM people WHERE id = ?').get(p.id), 'no person ' + p.id);
    if (p && (p.site || p.new)) return made.get(nameKey(p.name)) || { site_id: p.site || null, name: p.name, isNew: !!p.new };
    const hit = names.get(nameKey(p)) || []; if (hit.length === 1) return hit[0];
    if (made.has(nameKey(p))) return made.get(nameKey(p));
    const near = [...names.values()].flat().map((c) => [F.likeness(p, c.name), c]).filter((x) => x[0] >= 0.75).sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => `${x[1].name} (${x[1].id})`);
    throw new Error(`${hit.length ? 'several people are' : 'nobody is'} "${p}"${near.length ? ': ' + near.join(', ') : ''}`);
  };
  const known = (p) => need(who(p).id ? who(p) : null, 'not a person of ours yet: ' + JSON.stringify(p));
  const team = (lg, name) => need(teamIn(db, S.id, lg, name), `no team ${name} in ${lg}`);
  const row = (lg, id) => db.prepare('SELECT * FROM rosters WHERE season_id = ? AND league = ? AND person_id = ? AND removed_at IS NULL').get(S.id, lg, id);
  for (const lg of new Set(ops.map((o) => o.league).filter(Boolean))) {
    need(sectionOf(lg), 'no league ' + lg);
    const d = db.prepare('SELECT status FROM drafts WHERE season_id = ? AND league = ?').get(S.id, lg); if (d && d.status === 'live') throw new Error(`the draft of ${lg} is running: nothing is changed there from here`);
  }
  const lastDue = db.prepare('SELECT MAX(id) AS n FROM inscriptions').get().n || 0;
  for (let i = 0; i < ops.length; i++) {
    const o = ops[i], lg = o.league;
    if (o.do === 'team') {
      if (teamIn(db, S.id, lg, o.name)) continue;
      const old = S.before && teamIn(db, S.before.id, lg, o.name);
      if (old) await call(`/seasons/${S.id}/carry`, { from: S.before.id, leagues: [lg], teams: true, team_ids: [old.id] });
      if (!teamIn(db, S.id, lg, o.name)) {
        const used = new Set(db.prepare('SELECT abb FROM teams WHERE season_id = ? AND league = ?').all(S.id, lg).map((t) => t.abb)), w = F.fold(o.name).toUpperCase().split(' ').filter((x) => x !== 'DRAFT'), base = (w.length > 2 ? w.map((x) => x[0]).join('') : w.join('')).slice(0, 3); let abb = o.abb || base, n = 2; while (used.has(abb)) abb = base.slice(0, 2) + n++;
        await call('/teams', { season_id: S.id, league: lg, name: o.name, abb });
      }
    } else if (o.do === 'confirm') await call('/teams/' + team(lg, o.team).id, { patch: true, to_confirm: !!o.maybe });
    else if (o.do === 'on') {
      const group = []; while (i < ops.length && ops[i].do === 'on' && ops[i].league === lg) group.push(ops[i++]); i--;   // one league = one import
      const rows = group.map((x) => { const p = who(x.player), g = (x.pos || 's') === 'g'; return { id: p.id || null, site_id: p.site_id || null, name: p.name, namesake: !!p.isNew, sex: x.sex || null, nid: x.nid || null, pos: x.pos || null, salary: g ? null : x.salary ?? null, salary_g: g ? x.salary ?? null : null, birth_year: x.year || null, list: 'in', team_id: x.team ? team(lg, x.team).id : null, hold: x.captain && x.team ? 'captain' : null }; });
      await call('/import/players', { season_id: S.id, league: lg, source, carry: false, rows });
      group.forEach((x, k) => { if (rows[k].id) return; const p = db.prepare('SELECT id, name, sex FROM people WHERE name = ? ORDER BY id DESC LIMIT 1').get(rows[k].name); made.set(nameKey(rows[k].name), need(p, 'not made: ' + rows[k].name)); });
    } else if (o.do === 'off') {
      const p = known(o.player), r = row(lg, p.id); if (r) await call(`/rosters/${r.id}/remove`, {});
      const u = o.out && db.prepare('SELECT id FROM league_players WHERE season_id = ? AND league = ? AND person_id = ?').get(S.id, lg, p.id); if (u) await call(`/league-players/${u.id}/delete`, {});
    } else if (o.do === 'captain') await call(`/rosters/${need(row(lg, known(o.player).id), 'on no team: ' + JSON.stringify(o.player)).id}/captain`, { on: o.on !== false });
    else if (o.do === 'number') { const p = known(o.player), r = need(row(lg, p.id), 'on no team: ' + p.name); await call('/replacements/jersey', { team_id: r.team_id, person_id: p.id, jersey: o.value }); }
    else if (o.do === 'salary') await call('/section-players', { patch: true, season_id: S.id, section: sectionOf(lg), person_id: known(o.player).id, [o.pos === 'g' ? 'salary_g' : 'salary_s']: o.value });
    else if (o.do === 'rating') {
      const group = []; while (i < ops.length && ops[i].do === 'rating') group.push(ops[i++]); i--;
      const by = new Map(); for (const x of group) { const p = known(x.player), g = x.pos === 'g' ? '_g' : '', r = by.get(p.id) || { id: p.id, name: p.name }; r['cote' + g] = x.cote; r['salary' + g] = x.salary ?? null; by.set(p.id, r); }
      await call('/import/ratings', { source, rows: [...by.values()] });
    } else if (o.do === 'person') await call('/people/' + known(o.player).id, { patch: true, ...(o.name ? { name: o.name } : {}), ...(o.sex ? { sex: o.sex } : {}), ...(o.nid ? { nid: o.nid } : {}), ...(o.year ? { birth_year: o.year, birth_month: null } : {}) });
    else if (o.do === 'merge') {
      const p = known(o.player), q = known(o.same), full = (id) => db.prepare('SELECT * FROM people WHERE id = ?').get(id), a = full(p.id), b = full(q.id); need(a.id !== b.id, 'the same record twice');
      // what would be lost with the record that goes: every table that points to a person, but the ratings
      for (const { name: t } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name <> 'ratings'").all()) for (const k of db.prepare(`PRAGMA foreign_key_list(${t})`).all().filter((x) => x.table === 'people')) need(!db.prepare(`SELECT 1 FROM ${t} WHERE ${k.from} = ?`).get(b.id), `${b.name} (${b.id}) is used in ${t}: keep that record, or move it first`);
      for (const k of ['site_id', 'nid', 'sex', 'birth_year']) need(a[k] === null || b[k] === null || a[k] === b[k], `two different values of ${k}: not the same person?`);
      const rate = (id) => db.prepare('SELECT * FROM ratings WHERE person_id = ?').all(id), mine = new Set(rate(a.id).map((x) => x.pos)), more = rate(b.id).filter((x) => !mine.has(x.pos)), r = { id: a.id, name: a.name };
      for (const x of more) { const g = x.pos === 'g' ? '_g' : ''; r['cote' + g] = x.cote; r['salary' + g] = x.salary; }
      await call(`/people/${b.id}/delete`, {});
      await call('/people/' + a.id, { patch: true, ...Object.fromEntries(['site_id', 'nid', 'sex', 'birth_year', 'birth_month'].filter((k) => a[k] === null && b[k] !== null).map((k) => [k, b[k]])) });
      if (more.length) await call('/import/ratings', { source, rows: [r] });
    }
    else if (o.do === 'rule') { const { do: _, league, ...rules } = o; await call('/rules', { patch: true, season_id: S.id, league, ...rules }); }
    else throw new Error('unknown change: ' + JSON.stringify(o));
  }
  // the prices are not known (owner, 2026-12-29): what a new player owes stays empty, never the 200 $ of a league with no price; the price fills it later
  db.prepare('UPDATE inscriptions SET amount = NULL WHERE id > ? AND NOT EXISTS (SELECT 1 FROM league_prices x WHERE x.league = inscriptions.league)').run(lastDue);
}

/** The fence: only the leagues of the changes may move. Anything else that a change touched stops everything. */
export function outside(rows, ops, sectionOf, seasonId) {
  const ok = new Set(ops.map((o) => o.league).filter(Boolean)), sections = new Set([...ok].map(sectionOf)), people = new Set(['people', 'ratings', 'audit']);
  // a name or a sex changes for every league of the person: only when a change says so
  const said = ops.some((o) => o.do === 'person'), merged = ops.filter((o) => o.do === 'merge').length, gone = rows.filter((r) => r.t === 'people' && r.how === 'gone');
  const global = (gone.length > merged ? gone : []).concat(rows.filter((r) => r.t === 'people' && r.how === 'changed' && !said && r.cols.some((c) => c === 'name' || c === 'sex') && r.old[r.cols.find((c) => c === 'name' || c === 'sex')] !== null));
  return global.concat(rows.filter(({ t, row }) => !people.has(t) && !(row.season_id === seasonId && (row.league ? ok.has(row.league) : t === 'section_players' && sections.has(row.section)))));
}
