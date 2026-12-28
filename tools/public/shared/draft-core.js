/* The draft, seen from any page (the admin's draft page, the big screen, the captains' view): small helpers over the state that
 * the Worker sends (tools/src/drafts.js, stateOf). No DOM. Read docs/draft.md. */
(function (root) {
  'use strict';
  var one = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };
  var team = function (s, id) { return one(s.teams, id) || { id: id, name: '?', abb: '?' }; };
  var player = function (s, id) { return id ? one(s.players, id) : null; };
  var pick = function (s, id) { return id ? one(s.picks, id) : null; };
  var current = function (s) { return pick(s, s.draft.current); };
  var used = function (k) { return !!(k.person_id || k.passed); };
  /* The slots still to come after the current one, in order. */
  var upcoming = function (s) { return s.picks.filter(function (k) { return !used(k) && k.id !== s.draft.current; }); };
  var made = function (s) { return s.picks.filter(function (k) { return k.person_id; }); };
  var pool = function (s) { return s.players.filter(function (p) { return !p.team_id && !p.left; }); };
  /* m, f, g: the three groups of a league list (men, women, goalies), in the admins' order. */
  var group = function (p) { return p.pos === 'g' ? 'g' : p.sex === 'f' ? 'f' : 'm'; };
  var count = function (list) { var n = { m: 0, f: 0, g: 0 }; list.forEach(function (p) { n[group(p)]++; }); return n; };
  var byName = function (a, b) { return a.name.localeCompare(b.name, 'fr'); };
  var bySalary = function (a, b) { return (b.salary == null ? -1 : b.salary) - (a.salary == null ? -1 : a.salary) || byName(a, b); };
  var roster = function (s, id) {
    var o = { m: 0, f: 1, g: 2 }, h = function (p) { return p.hold === 'captain' ? 0 : p.hold === 'protected' ? 1 : 2; };   // the captain (the owner of the team) first, then the protected players
    return s.players.filter(function (p) { return p.team_id === id; }).sort(function (a, b) { return h(a) - h(b) || o[group(a)] - o[group(b)] || bySalary(a, b); });
  };
  /* What a team's players cost, and how many have no salary yet. */
  var payroll = function (list) { var t = 0, no = 0; list.forEach(function (p) { if (p.salary == null) no++; else t += p.salary; }); return { total: Math.round(t * 100) / 100, missing: no }; };
  var points = function (p) { return p.last && p.pos !== 'g' ? p.last.p : -1; };
  /* Seconds left on the clock (negative: over time), or null without a clock. got: Date.now() when the state arrived. */
  var clock = function (s, got) {
    var d = s.draft; if (!d.pick_seconds || d.status !== 'live' || d.reveal || !d.current) return null;
    if (!d.clock_at) return d.clock_left == null ? d.pick_seconds : d.clock_left;
    return Math.round(d.pick_seconds - (s.now - d.clock_at) - (Date.now() - got) / 1000);
  };
  var mmss = function (n) { var a = Math.abs(n); return (n < 0 ? '+' : '') + Math.floor(a / 60) + ':' + ('0' + a % 60).slice(-2); };
  /* Slots of a team before its next turn: 0 = now, null = none left. */
  var turnIn = function (s, id) { var c = current(s); if (!c) return null; if (c.team_id === id) return 0; var u = upcoming(s); for (var i = 0; i < u.length; i++) if (u[i].team_id === id) return i + 1; return null; };
  /* What each side of a trade gives: [{ team, to, players: [player], slots: [slot] }, …] (side a, then side b). */
  var trade = function (s, x) {
    var f = function (from, to, ps, ks) { return { team: team(s, from), to: team(s, to), players: ps.map(function (id) { return player(s, id) || { id: id, name: '?' }; }), slots: ks.map(function (id) { return pick(s, id); }).filter(Boolean) }; };
    return [f(x.a, x.b, x.a_players, x.a_slots), f(x.b, x.a, x.b_players, x.b_slots)];
  };
  /* What happened, newest first: the picks, the passed turns and the trades in one list (owner, 2026-12-25), so a few actions in
   * a row stay clear. { trade } or { pick }. The same second: the later pick first, a trade after the pick it follows. */
  var events = function (s) {
    var out = s.picks.filter(used).map(function (k) { return { at: k.at || 0, no: k.no, pick: k }; }).concat(s.trades.map(function (x) { return { at: x.at || 0, no: 1e6 + x.id, trade: x }; }));
    return out.sort(function (a, b) { return b.at - a.at || b.no - a.no; });
  };
  /* The league's rules on a list of players: [{ k: 'cap', total, over }, { k: 'm' | 'f', n, max }, { k: 'short', m, f, left }]. The make-up of
   * a team (s.rules) does not count the goalies, nor a player whose sex we do not know. left = the picks the team still has (null: not known). */
  var issues = function (s, list, left) {
    var out = [], r = s.rules || {}, pay = payroll(list).total, need = {};
    if (s.cap != null && pay > s.cap) out.push({ k: 'cap', total: pay, over: Math.round((pay - s.cap) * 100) / 100 });
    ['m', 'f'].forEach(function (g) {
      var n = list.filter(function (p) { return p.pos !== 'g' && p.sex === g; }).length;
      if (r[g] != null && n > r[g]) out.push({ k: g, n: n, max: r[g] });
      need[g] = r[g] == null ? 0 : Math.max(0, r[g] - n);
    });
    if (left != null && need.m + need.f > left) out.push({ k: 'short', m: need.m, f: need.f, left: left });
    return out;
  };
  /* The same rules after a change that is not made yet. moves: { person: team or null }, slots: { pick: new team }, usedId: the pick it uses.
   * Answers one line per team that changes and breaks a rule: [{ team, issues }]. */
  var after = function (s, moves, slots, usedId) {
    var ids = {}, has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); }, open = s.picks.filter(function (k) { return !used(k) && k.id !== usedId; });
    s.players.forEach(function (p) { if (has(moves, p.id) && moves[p.id] !== p.team_id) { if (p.team_id) ids[p.team_id] = 1; if (moves[p.id]) ids[moves[p.id]] = 1; } });
    s.picks.forEach(function (k) { if (has(slots, k.id)) { ids[k.team_id] = 1; ids[slots[k.id]] = 1; } });
    return Object.keys(ids).map(Number).map(function (id) {
      var list = s.players.filter(function (p) { return (has(moves, p.id) ? moves[p.id] : p.team_id) === id; }), left = open.filter(function (k) { return (has(slots, k.id) ? slots[k.id] : k.team_id) === id; }).length;
      return { team: team(s, id), issues: issues(s, list, s.picks.length ? left : null) };
    }).filter(function (x) { return x.issues.length; });
  };
  var gaa = function (x) { return x.gp ? x.ga / x.gp : null; };   // goals against per game; never a save percentage: the shots are not recorded well (owner, 2026-12-26)
  /* The NBHPA level as a number, lower is stronger: H8 = 8, W7+ = 6.5. Only on the scale of the group (H or W). */
  var level = function (p) { var m = /^([A-Z])(\d+)(\+?)$/.exec(p.rank || ''); return m && m[1] === (p.sex === 'f' ? 'W' : 'H') ? Number(m[2]) - (m[3] ? .5 : 0) : null; };
  root.LDDraftCore = { level: level, one: one, team: team, player: player, pick: pick, current: current, used: used, upcoming: upcoming, made: made, pool: pool, group: group, count: count, byName: byName, bySalary: bySalary,
    roster: roster, payroll: payroll, points: points, clock: clock, mmss: mmss, turnIn: turnIn, trade: trade, events: events, issues: issues, after: after, gaa: gaa };
})(typeof window !== 'undefined' ? window : globalThis);
