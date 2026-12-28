/* LDHML admin: the careers (owner, 2026-12-28): one summary line per player, league and finished season, kept in our database (src/careers.js).
 *   window.LDCareers(x) -> { load(), seasonCell(s), numberCell(l, cls), table(rows) }. x: see the call in admin.js.
 * Saisons: "Garder" reads the season and its playoffs in this browser (LDRefresh.readLines, two requests per league, a pause between them;
 * the Worker never reads NBHPA), then saves them at once. Ligues: the NBHPA number of each league. A player's page: their career, each line
 * beside the average of the same games, and their value in each league (shared/value.js says how it is made). Class prefix: cr-. */
window.LDCareers = function (x) {
  'use strict';
  var S = x.S, t = x.t, esc = x.esc, run = null, open = {};   // open: the seasons opened in a career
  x.strings({
    fr: { crCol: 'Carrières', crNo: 'No NBHPA', crKeep: 'Garder', crKeepL: 'Garder les statistiques de {s}', crKept: '✓ {n} ligues', crKept1: '✓ 1 ligue', crAt: 'Lues le {d}. Cliquez pour les relire.', crPoMiss: 'séries à lire',
      crAsk: '{s} : la saison et ses séries sont-elles terminées ?\n\nLa page va lire les statistiques de chaque ligue sur NBHPA (environ une minute), puis garder une ligne par joueur. Laissez cette page ouverte.',
      crRun: 'Lecture {i} de {n}…', crDone: 'Statistiques gardées : {n} listes.', crSkip: 'Rien de nouveau pour : {l}.', crStop: 'NBHPA demande de ralentir. Réessayez dans quelques minutes. Rien n’a changé.', crFail: 'NBHPA ne répond pas. Rien n’a changé.',
      crH: 'Carrière dans nos ligues', crNone: 'Aucune saison trouvée pour ce joueur.', crNoNid: 'Il faut le no NBHPA de ce joueur pour voir sa carrière.', crSeason: 'Saison', crLgs: '{n} ligues', crSeasons: '{n} saisons', crGP: 'PJ', crG: 'B', crA: 'P', crP: 'PTS', crPim: 'PUN', crPg: 'PTS/PJ', crAvg: 'Moy. ligue', crVs: 'Comparé',
      crW: 'V', crL: 'D', crT: 'N', crGa: 'BC', crSo: 'BL', crGaa: 'MOY', crTot: 'Total', crPo: 'dont {n} PJ en séries', crV: 'Valeur', crVas: 'gardien', crVp: '100 = un joueur moyen', crHow: 'Comment la valeur est calculée', crGoal: 'Comme gardien', crSk: 'Comme joueur', crNote: '« Moy. ligue » : ce qu’un joueur moyen a fait dans les mêmes matchs (même ligue, même saison). « Comparé » : + = mieux que la moyenne. Les séries comptent comme la saison.',
      e_career_season: 'Cette saison doit avoir un ordre et un no NBHPA, et être commencée.', e_career_lists: 'Les statistiques reçues ne sont pas complètes. Rien n’a changé.', e_career_empty: 'NBHPA n’a rien de plus que ce que nous avons déjà. Rien n’a changé.', e_nb_no: 'Le no NBHPA est un nombre entier.', e_nb_used: 'Une autre ligue a déjà ce no NBHPA.' },
    en: { crCol: 'Careers', crNo: 'NBHPA no.', crKeep: 'Keep', crKeepL: 'Keep the stats of {s}', crKept: '✓ {n} leagues', crKept1: '✓ 1 league', crAt: 'Read on {d}. Click to read them again.', crPoMiss: 'playoffs to read',
      crAsk: '{s}: are the season and its playoffs finished?\n\nThe page will read the stats of each league at NBHPA (about one minute), then keep one line per player. Leave this page open.',
      crRun: 'Reading {i} of {n}…', crDone: 'Stats kept: {n} lists.', crSkip: 'Nothing new for: {l}.', crStop: 'NBHPA asks us to slow down. Try again in a few minutes. Nothing changed.', crFail: 'NBHPA does not answer. Nothing changed.',
      crH: 'Career in our leagues', crNone: 'No season found for this player.', crNoNid: 'This player’s NBHPA no. is needed to see their career.', crSeason: 'Season', crLgs: '{n} leagues', crSeasons: '{n} seasons', crGP: 'GP', crG: 'G', crA: 'A', crP: 'PTS', crPim: 'PIM', crPg: 'PTS/GP', crAvg: 'League avg', crVs: 'Compared',
      crW: 'W', crL: 'L', crT: 'T', crGa: 'GA', crSo: 'SO', crGaa: 'GAA', crTot: 'Total', crPo: '{n} GP in the playoffs', crV: 'Value', crVas: 'goalie', crVp: '100 = an average player', crHow: 'How the value is calculated', crGoal: 'As a goalie', crSk: 'As a player', crNote: '“League avg”: what an average player did in the same games (same league, same season). “Compared”: + = better than the average. The playoffs count as the season.',
      e_career_season: 'This season needs an order and an NBHPA no., and must have started.', e_career_lists: 'The stats received are not complete. Nothing changed.', e_career_empty: 'NBHPA has nothing more than what we already have. Nothing changed.', e_nb_no: 'The NBHPA no. is a whole number.', e_nb_used: 'Another league already has this NBHPA no.' }
  });
  var EMPTY = x.P.EMPTY, day = function (at) { return new Date(at * 1000).toLocaleDateString(x.lang() === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'long', year: 'numeric' }); };
  var load = function () { return x.api('/careers').then(function (r) { S.careers = r.ok ? r.data : null; }); };

  function numberCell(l, cls) {
    var no = ((S.careers && S.careers.numbers) || {})[l.slug];
    return x.P.cell('n:' + l.slug, no ? esc(no) : EMPTY, { type: 'num', label: t('crNo') + ', ' + l.short, value: no, save: function (v) { return x.api('/league-nb', 'POST', { league: l.slug, nb_category: v }); } }, 'num ' + (cls || ''));
  }
  function seasonCell(s) {
    var k = S.careers && S.careers.kept, a = k && k[s.nbhpa_season_id], out = EMPTY;
    if (run && run.id === s.id) out = '<span class="cr-run" role="status">' + esc(t('crRun', run)) + '</span>';
    else if (k && s.nbhpa_season_id && s.seq && s.status !== 'upcoming') out = '<button type="button" class="' + (a ? 'lnk ta-linkbtn' : 'wk-b') + '" data-cr-keep="' + s.id + '"' + (run ? ' disabled' : '') + ' title="' + esc(a ? t('crAt', { d: day(a.at) }) : t('crKeepL', { s: s.name })) + '">' + esc(a ? t(a.leagues.length === 1 ? 'crKept1' : 'crKept', { n: a.leagues.length }) : t('crKeep')) + '</button>' +
      (a && s.nbhpa_playoff_season_id && !k[s.nbhpa_playoff_season_id] ? ' <span class="wk-warn">' + esc(t('crPoMiss')) + '</span>' : '');
    return '<td class="wk-hp cr-c">' + out + '</td>';
  }

  /* ---------- a season that ends: read it once, keep it ---------- */
  async function keep(s) {
    var delay = window.LDHML_REFRESH_DELAY != null ? window.LDHML_REFRESH_DELAY : 1500, sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    var nos = Object.keys(S.careers.numbers).map(function (k) { return S.careers.numbers[k]; }), todo = [], lists = [], paint = function () { if (!x.P.hold()) x.render(); };
    [s.nbhpa_season_id, s.nbhpa_playoff_season_id].filter(Boolean).forEach(function (nb) { nos.forEach(function (c) { todo.push([nb, c]); }); });
    var io = { get: window.LDRefreshGet({}, function () {}), sleep: sleep, delay: delay }, msg = '', bad = true;
    try {
      for (var i = 0; i < todo.length; i++) {
        run = { id: s.id, i: i + 1, n: todo.length }; paint(); if (i) await sleep(delay);
        var r = await window.LDRefresh.readLines(todo[i][0], todo[i][1], S.data.leagueId, io);
        if (r.players.length || r.goalies.length) lists.push({ nb_season: todo[i][0], nb_category: todo[i][1], players: r.players, goalies: r.goalies });
      }
      var p = await x.api('/careers', 'POST', { season_id: s.id, lists: lists }); bad = !p.ok;
      msg = p.ok ? t('crDone', { n: p.data.lists }) + (p.data.kept.length ? ' ' + t('crSkip', { l: p.data.kept.filter(function (k, i, z) { return z.indexOf(k) === i; }).map(function (k) { return (x.leagueOf(k) || { short: k }).short; }).join(', ') }) : '') : x.errMsg(p);
    } catch (e) { msg = t(e.code === 'rate' ? 'crStop' : 'crFail'); }
    run = null; x.P.toast(msg, null, bad); x.refresh();
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest && e.target.closest('[data-cr-x]');
    if (o) { var k = o.getAttribute('data-cr-x'); open[k] = !open[k]; o.setAttribute('aria-expanded', String(open[k])); [].forEach.call(document.querySelectorAll('[data-cr-in="' + k + '"]'), function (r) { r.hidden = !open[k]; }); return; }
    var b = e.target.closest && e.target.closest('[data-cr-keep]'); if (!b || run) return;
    var s = S.seasons.filter(function (y) { return y.id === Number(b.getAttribute('data-cr-keep')); })[0];
    if (s && window.confirm(t('crAsk', { s: s.name }))) keep(s);
  });

  /* ---------- the career of one player ---------- */
  var dec = function (v) { return v == null || !isFinite(v) ? '—' : v.toFixed(2).replace('.', x.lang() === 'fr' ? ',' : '.'); };
  function one(rows, g) {
    var cols = g ? [['crGP', 'gp'], ['crW', 'w'], ['crL', 'l'], ['crT', 't', 1], ['crGa', 'ga', 1], ['crSo', 'so', 1]] : [['crGP', 'gp'], ['crG', 'g', 1], ['crA', 'a', 1], ['crP', 'p'], ['crPim', 'pim', 1]], main = g ? 'ga' : 'p';
    var cls = function (c) { return ' class="num' + (c[2] ? ' wk-hp' : '') + '"'; };
    var tr = function (head, r, c) {
      var d = r.exp ? Math.round((g ? r.exp - r[main] : r[main] - r.exp) / r.exp * 100) : null;
      return '<tr' + (c || '') + '><td>' + head + '</td>' + cols.map(function (y) { return '<td' + cls(y) + '>' + (y[1] === 'pim' ? Math.round(r.pim / 60) : r[y[1]]) + '</td>'; }).join('') + '<td class="num"><b>' + dec(r[main] / r.gp) + '</b></td><td class="num wk-hp">' + dec(r.exp / r.gp) + '</td><td class="num ' + (d == null ? '' : d >= 0 ? 'cr-up' : 'cr-dn') + '">' + (d == null ? '—' : (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + (x.lang() === 'fr' ? ' %' : '%')) + '</td></tr>';
    };
    var sum = function (l) { return l.reduce(function (a, r) { cols.forEach(function (y) { a[y[1]] = (a[y[1]] || 0) + r[y[1]]; }); a.exp += r.exp; a.po += r.po; return a; }, { exp: 0, po: 0 }); }, po = function (r) { return r.po ? '<small>' + esc(t('crPo', { n: r.po })) + '</small>' : ''; };
    var lg = function (r) { var l = r.league && x.leagueOf(r.league); return l ? x.leagueOnly(l, false) : '<span class="cr-lg">' + esc(r.name) + '</span>'; }, seasons = [];
    rows.forEach(function (r) { var o = seasons[seasons.length - 1]; if (!o || o[0].seq !== r.seq) seasons.push([r]); else o.push(r); });
    return '<div class="tbl-wrap"><table class="tbl wk-t cr-t"><thead><tr><th>' + esc(t('crSeason')) + '</th>' + cols.map(function (y) { return '<th' + cls(y) + '>' + esc(t(y[0])) + '</th>'; }).join('') + '<th class="num">' + esc(t(g ? 'crGaa' : 'crPg')) + '</th><th class="num wk-hp">' + esc(t('crAvg')) + '</th><th class="num">' + esc(t('crVs')) + '</th></tr></thead><tbody>' +
      seasons.map(function (l) {   // one line per season; its leagues open under it (a season in one league: the league is on the line)
        var a = sum(l), k = (g ? 'g' : 's') + l[0].seq, on = !!open[k];
        if (l.length === 1) return tr('<b class="cr-s">' + esc(l[0].season) + '</b> ' + lg(l[0]) + po(a), a);
        return tr('<button type="button" class="cr-s cr-x" data-cr-x="' + k + '" aria-expanded="' + on + '">' + esc(l[0].season) + '</button> <span class="cr-n">' + esc(t('crLgs', { n: l.length })) + '</span>' + po(a), a) + l.map(function (r) { return tr(lg(r) + po(r), r, ' class="cr-in" data-cr-in="' + k + '"' + (on ? '' : ' hidden')); }).join('');
      }).join('') + (seasons.length > 1 ? '</tbody><tfoot>' + tr(esc(t('crTot')) + ' <span class="cr-n">' + esc(t('crSeasons', { n: seasons.length })) + '</span>', sum(rows)) + '</tfoot>' : '</tbody>') + '</table></div>';
  }
  /* What the player is worth in each league of the section, 100 = an average player (valueOf in src/careers.js); a click says how it is made. */
  function valueLine(rows, vals, inSec) {
    var gp = { s: 0, g: 0 }; rows.forEach(function (r) { gp[r.pos] += r.gp; }); var main = gp.g > gp.s ? 'g' : 's';
    var l = ((vals && vals.list) || []).filter(function (v) { return inSec(v.league) && x.leagueOf(v.league); }).sort(function (a, b) { return (b.pos === main) - (a.pos === main); }); if (!l.length) return '';
    return '<div class="cr-v"><h3 class="ta-h3">' + esc(t('crV')) + ' <small>' + esc(t('crVp')) + '</small></h3><ul>' + l.map(function (v) { return '<li>' + x.leagueOnly(x.leagueOf(v.league), false) + '<b>' + v.v + '</b>' + (v.pos !== main ? '<small>' + esc(v.pos === 'g' ? t('crVas') : t('crSk').toLowerCase()) + '</small>' : '') + '</li>'; }).join('') + '</ul>' +
      '<details><summary>' + esc(t('crHow')) + '</summary>' + window.LDValue.how({ lang: x.lang(), rule: vals.rule, seasons: vals.seasons, side: null, league: '' }) + '</details></div>';
  }
  function table(rows, hasNo, vals, inSec) {
    var sk = rows.filter(function (r) { return r.pos === 's'; }), gk = rows.filter(function (r) { return r.pos === 'g'; }), gp = function (l) { return l.reduce(function (a, r) { return a + r.gp; }, 0); };
    var parts = [[sk, false], [gk, true]].filter(function (y) { return y[0].length; }).sort(function (a, b) { return gp(b[0]) - gp(a[0]); }), two = parts.length > 1;
    return '<section class="ta-panel cr-p"><h2 class="ta-ph">' + esc(t('crH')) + '</h2>' + valueLine(rows, vals, inSec) + (parts.length ? parts.map(function (y) { return (two ? '<h3 class="ta-h3">' + esc(t(y[1] ? 'crGoal' : 'crSk')) + '</h3>' : '') + one(y[0], y[1]); }).join('') + '<p class="note">' + esc(t('crNote')) + '</p>' : '<p class="note">' + esc(t(hasNo ? 'crNone' : 'crNoNid')) + '</p>') + '</section>';
  }
  return { load: load, numberCell: numberCell, seasonCell: seasonCell, table: table };
};
