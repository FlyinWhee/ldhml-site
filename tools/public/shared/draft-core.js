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
    var o = { m: 0, f: 1, g: 2 };
    return s.players.filter(function (p) { return p.team_id === id; }).sort(function (a, b) { return (b.hold === 'captain') - (a.hold === 'captain') || o[group(a)] - o[group(b)] || bySalary(a, b); });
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
  var pct = function (x) { return x.sa ? x.sv / x.sa : null; };
  root.LDDraftCore = { one: one, team: team, player: player, pick: pick, current: current, used: used, upcoming: upcoming, made: made, pool: pool, group: group, count: count, byName: byName, bySalary: bySalary,
    roster: roster, payroll: payroll, points: points, clock: clock, mmss: mmss, turnIn: turnIn, trade: trade, pct: pct };
})(typeof window !== 'undefined' ? window : globalThis);
