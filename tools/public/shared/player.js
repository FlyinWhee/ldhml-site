/* One player in full, and what one can tell about them (window.LDPlayer): the card with last season in every league, the playoffs and every game
 * (the captains' view and the presenter's page), and the talking points of the presenter. The data is one file of the build
 * (data/player-stats.json, the public stats with our ids), asked once. No state of the draft is kept here. Read docs/draft.md.
 * The simulation has its own copy on purpose (tools/sim/CLAUDE.md). */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: { GP: 'PJ', G: 'B', A2: 'P', P: 'PTS', W: 'V', Lo: 'D', GAA: 'MOY', SO: 'BL', T: 'N', PIM: 'PUN', perG: 'PTS/PJ', po: 'Séries', byGame: 'Match par match', league: 'Ligue', date: 'Date', opp: 'Adversaire', res: 'Résultat', total: 'Total', GA: 'BC', fullP: 'Page complète du joueur', noInfo: 'Les statistiques ne se chargent pas. Fermez, puis réessayez.', withT: 'avec {t}', gap: 'La ligue compte {gp} matchs de saison. Nous avons la feuille de {n}.', noStats: 'Pas de stats', loading: 'Chargement…', g1: 'Gardien', s1: 'Joueur' },
    en: { GP: 'GP', G: 'G', A2: 'A', P: 'PTS', W: 'W', Lo: 'L', GAA: 'GAA', SO: 'SO', T: 'T', PIM: 'PIM', perG: 'PTS/GP', po: 'Playoffs', byGame: 'Game by game', league: 'League', date: 'Date', opp: 'Opponent', res: 'Result', total: 'Total', GA: 'GA', fullP: 'Full page of the player', noInfo: 'The stats do not load. Close, then try again.', withT: 'with {t}', gap: 'The league counts {gp} season games. We have the score sheet of {n}.', noStats: 'No stats', loading: 'Loading…', g1: 'Goalie', s1: 'Player' }
  };
  var lang = 'fr', t = function (k, v) { var s = STR[lang][k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; };
  var STATS = null, busy = null, sum = function (l, i) { return l.reduce(function (a, x) { return a + (x[i] || 0); }, 0); };
  var avg = function (x) { return x == null ? '—' : x.toFixed(2); }, gaa = function (x) { return x.gp ? x.ga / x.gp : null; };
  var ready = function () { return !!STATS && STATS !== 'bad'; };
  /* Asks for the file once; then() runs when it is there, or when it failed (the next call asks again). */
  function load(then) {
    if (ready()) { then(); return; } if (busy) { busy.push(then); return; }
    busy = [then]; STATS = null; var end = function (d) { var l = busy; STATS = d; busy = null; l.forEach(function (f) { f(); }); };
    fetch('/data/player-stats.json').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(end, function () { end('bad'); });
  }
  function statTable(rows, g, total) {   // rows: [label, line, teams]
    var cols = g ? [['GP', 'gp'], ['W', 'w'], ['Lo', 'l'], ['T', 't'], ['GAA', gaa], ['SO', 'so']] : [['GP', 'gp'], ['G', 'g'], ['A2', 'a'], ['P', 'p'], ['perG', function (x) { return x.gp ? x.p / x.gp : null; }], ['PIM', function (x) { return Math.round(x.pim / 60); }]];
    var all = total && rows.length > 1 ? rows.reduce(function (a, r) { Object.keys(r[1]).forEach(function (k) { a[k] = (a[k] || 0) + r[1][k]; }); return a; }, {}) : null;
    var tr = function (label, x, cls) { return '<tr' + (cls || '') + '><th scope="row">' + label + '</th>' + cols.map(function (c) { var v = typeof c[1] === 'function' ? c[1](x) : x[c[1]]; return '<td' + (c[0] === 'P' || c[0] === 'GAA' ? ' class="dc-key"' : '') + '>' + esc(c[0] === 'GAA' || c[0] === 'perG' ? avg(v) : v == null ? '—' : v) + '</td>'; }).join('') + '</tr>'; };
    return '<table class="dc-st"><thead><tr><th>' + esc(t('league')) + '</th>' + cols.map(function (c) { return '<th scope="col">' + esc(t(c[0])) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return tr(r[0], r[1]); }).join('') + (all ? tr(esc(t('total')), all, ' class="dc-tot"') : '') + '</tbody></table>';
  }
  function card(p, slug, l) {
    lang = l;
    if (STATS === 'bad') return '<p class="dn-note dc-pad">' + esc(t('noInfo')) + '</p>'; if (!STATS) return '<p class="dn-note dc-pad">' + esc(t('loading')) + '</p>';
    var w = STATS.who[p.site_id]; if (!w) return '<p class="dn-note dc-pad">' + esc(t('noStats')) + '</p>';
    var mine = function (a, b) { return (b[0] === slug) - (a[0] === slug); }, lg = function (k) { return STATS.leagues[k] || { name: k, teams: {}, url: '' }; }, st = w.st.slice().sort(mine), many = {}, out = '';
    var clubs = {}; w.log.forEach(function (x) { many[x[0]] = 1; (clubs[x[0]] = clubs[x[0]] || {})[x[3]] = 1; }); many = Object.keys(many).length > 1;
    var name = function (k, teams) { return esc(lg(k).name) + (teams.length ? '<small>' + esc(teams.map(function (a) { return lg(k).teams[a] || a; }).join(', ')) + '</small>' : ''); };
    (p.pos === 'g' ? ['g', 's'] : ['s', 'g']).forEach(function (pos) {
      var g = pos === 'g', on = st.filter(function (x) { return x[g ? 3 : 2]; }), head = function (h) { return '<h3>' + esc(h + (p.pos !== pos ? ' · ' + t(g ? 'g1' : 's1') : '')) + '</h3>'; };
      if (on.length) out += head(STATS.season) + statTable(on.map(function (x) { return [name(x[0], x[1]), x[g ? 3 : 2]]; }), g, true);
      var po = {}; w.log.forEach(function (x) { if (x[2] && x[7] === pos) (po[x[0]] = po[x[0]] || []).push(x); });
      var rows = Object.keys(po).map(function (k) { return [k]; }).sort(mine).map(function (k) {
        var l = po[k[0]], win = function (f) { return l.filter(f).length; };
        return [name(k[0], l.map(function (x) { return x[3]; }).filter(function (a, i, z) { return z.indexOf(a) === i; })), g ? { gp: l.length, w: win(function (x) { return x[5] > x[6]; }), l: win(function (x) { return x[5] < x[6]; }), t: win(function (x) { return x[5] === x[6]; }), ga: sum(l, 8), so: win(function (x) { return x[8] === 0; }) } : { gp: l.length, g: sum(l, 8), a: sum(l, 9), p: sum(l, 8) + sum(l, 9), pim: sum(l, 10) * 60 }];
      });
      if (rows.length) out += head(t('po')) + statTable(rows, g, true);
    });
    if (w.log.length) {
      var day = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'short' }); }, td = function (v, c) { return '<td' + (c ? ' class="' + c + '"' : '') + '>' + v + '</td>'; };
      (p.pos === 'g' ? ['g', 's'] : ['s', 'g']).forEach(function (pos) {   // the games as a goalie are a list of their own
        var sk = pos === 's', gk = !sk, log = w.log.filter(function (x) { return x[7] === pos; }); if (!log.length) return;
        out += '<h3>' + esc(t('byGame') + (p.pos !== pos ? ' · ' + t(gk ? 'g1' : 's1') : '')) + '</h3><table class="dc-st dc-log"><thead><tr><th>' + esc(t('date')) + '</th><th>' + esc(t('opp')) + '</th><th>' + esc(t('res')) + '</th>' + (sk ? '<th>' + esc(t('G')) + '</th><th>' + esc(t('A2')) + '</th><th>' + esc(t('P')) + '</th>' : '') + (gk ? '<th>' + esc(t('GA')) + '</th>' : '') + '</tr></thead><tbody>' + log.map(function (x) {
        var r = x[5] > x[6] ? 'W' : x[5] < x[6] ? 'Lo' : 'T', sub = [many ? lg(x[0]).name : '', Object.keys(clubs[x[0]]).length > 1 ? t('withT', { t: lg(x[0]).teams[x[3]] || x[3] }) : '', x[2] ? t('po') : ''].filter(Boolean).join(' · ');
        return '<tr><th scope="row">' + esc(day(x[1])) + '</th><td class="dc-opp">' + esc(lg(x[0]).teams[x[4]] || x[4]) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</td><td class="dc-r' + r + '"><b>' + esc(t(r)) + '</b> ' + x[5] + '-' + x[6] + '</td>' + (sk ? td(x[8]) + td(x[9]) + td(x[8] + x[9], 'dc-key') : td(x[8], 'dc-key')) + '</tr>';
        }).join('') + '</tbody></table>';
      });
      var gp = st.reduce(function (a, x) { return a + (x[2] ? x[2].gp : 0) + (x[3] ? x[3].gp : 0); }, 0), have = w.log.filter(function (x) { return !x[2]; }).length; if (gp !== have) out += '<p class="dn-note dc-pad">' + esc(t('gap', { gp: gp, n: have })) + '</p>';
    }
    var home = st[0] && lg(st[0][0]); if (home && home.url) out += '<p class="dc-pad"><a class="dc-full" href="' + esc(STATS.site + home.url + '#player-' + p.site_id) + '" target="_blank" rel="noopener noreferrer">' + esc(t('fullP')) + ' ↗</a></p>';
    return out;
  }

  /* What the presenter can say about a player that a team picks (owner, 2026-12-31: "data for the presenter to entertain during the draft"), the best
   * first: [{ k, …values }]. p.was = the team of their last season, from our own rosters. The stats also hold the teams where they replaced somebody:
   * those are never named (owner). Without the stats file, what the rosters say is still there. */
  var plain = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9à-ÿ]/g, ''); };
  var sameTeam = function (a, b) { return !!a && !!b && a.league === b.league && (a.abb === b.abb || plain(a.name) === plain(b.name)); };
  function talk(s, p, tm) {
    var out = [], me = p.was, back = sameTeam(me, { league: s.league.slug, abb: tm.abb, name: tm.name }), x = p.last, w = ready() && x && STATS.who[p.site_id];
    var mates = me ? s.players.filter(function (q) { return q.id !== p.id && q.team_id === tm.id && sameTeam(q.was, me); }) : [];
    if (back) out.push({ k: 'back', team: tm.name });
    if (mates.length) out.push({ k: 'mates', names: mates.slice(0, 2).map(function (q) { return q.name; }), more: Math.max(0, mates.length - 2), team: back ? '' : me.name });
    if (!w) return out;
    var g = p.pos === 'g', lg = x.league, club = function (a) { return ((STATS.leagues[lg] || {}).teams || {})[a] || a; }, log = w.log.filter(function (y) { return y[0] === lg && y[7] === (g ? 'g' : 's'); }), po = log.filter(function (y) { return y[2]; }), wins = log.filter(function (y) { return y[5] > y[6]; });
    var pts = function (y) { return y[8] + y[9]; }, best = g ? wins.slice().sort(function (a, b) { return a[8] - b[8] || b[5] - a[5]; })[0] : log.slice().sort(function (a, b) { return pts(b) - pts(a) || b[8] - a[8]; })[0];
    if (best && (g || pts(best) > 1)) out.push({ k: g ? 'bestG' : 'best', g: best[8], a: best[9], us: best[5], them: best[6], opp: club(best[4]), day: best[1], po: !!best[2] });
    if (po.length) out.push(g ? { k: 'poG', gp: po.length, w: po.filter(function (y) { return y[5] > y[6]; }).length } : { k: 'po', gp: po.length, g: sum(po, 8), a: sum(po, 9) });
    // the rank on their team: the points made with that team, in the season; only when we have the sheet of every game they played
    if (!g && me && me.league === lg && x.p > 0 && log.length - po.length === x.gp) {
      var made = function (v) { return v.log.reduce(function (n, y) { return n + (y[0] === lg && !y[2] && y[3] === me.abb && y[7] === 's' ? pts(y) : 0); }, 0); }, mine = made(w), all = Object.keys(STATS.who).map(function (id) { return made(STATS.who[id]); }), rank = 1 + all.filter(function (n) { return n > mine; }).length;
      if (mine && rank < 4) out.push({ k: 'rank', n: rank, tie: all.filter(function (n) { return n === mine; }).length > 1, team: me.name });
    }
    return out;
  }
  root.LDPlayer = { load: load, ready: ready, card: card, talk: talk, sameTeam: sameTeam };
})(typeof window !== 'undefined' ? window : globalThis);
