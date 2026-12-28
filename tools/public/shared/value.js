/* How the value of a player is made (owner, 2026-12-28: "we need a place that explains how the rank is calculated"): one text for the admin (a
 * player's page) and the simulation. The numbers in it come from the server (VALUE in src/careers.js), so the text is never behind the calculation.
 *   window.LDValue.how({ lang, rule, seasons: [names], side: 3 | 4 | null, league: name or '', rank: true when the page shows ranks }) -> HTML
 * No heading and no style of its own but .vl-how (each page has its own). */
(function (root) {
  'use strict';
  var STR = {
    fr: { idea: '<b>100 = un joueur moyen.</b> 150 = 50 % de mieux, 80 = 20 % de moins.',
      s1: 'On prend tous les points du joueur dans nos ligues, saison et séries.', s2: 'On calcule les points qu’un joueur moyen aurait faits dans les mêmes matchs (même ligue, même saison).', s3: 'Valeur = ses points ÷ ceux du joueur moyen × 100.', s4: '<b>Gardiens :</b> la même chose avec les buts accordés. Moins de buts = une valeur plus haute.',
      w: 'Tous les matchs ne comptent pas autant', wl: 'La ligue', wy: 'La saison', own: 'Cette ligue', ownN: 'Cette ligue ({l})', near: 'Autre ligue avec autant de joueurs', nearN: 'Autre ligue à {n} contre {n}', far: 'Les autres ligues', mul: 'Les deux se multiplient : un match à {a} dans une saison à {b} compte pour {c}.',
      few: '<b>Peu de matchs :</b> chaque joueur reçoit {add} matchs moyens de plus, pour qu’une seule bonne soirée ne donne pas une grosse valeur. Moins de {min} matchs : pas de valeur.', rank: '<b>Le rang</b> (« Femme n° 3 ») est l’ordre des valeurs parmi les hommes, les femmes ou les gardiens de la liste.', avg: 'La moyenne d’une ligue compte tout le monde, hommes et femmes ensemble.', not: '<b>Pas dans le calcul :</b> le salaire, le classement NBHPA, les victoires et les arrêts.', warn: 'Pour un gardien, la valeur est seulement un indice : les buts accordés dépendent aussi de l’équipe.' },
    en: { idea: '<b>100 = an average player.</b> 150 = 50% better, 80 = 20% less.',
      s1: 'We take all the points of the player in our leagues, season and playoffs.', s2: 'We work out the points an average player would have in the same games (same league, same season).', s3: 'Value = their points ÷ those of the average player × 100.', s4: '<b>Goalies:</b> the same with goals against. Fewer goals = a higher value.',
      w: 'Not every game counts the same', wl: 'The league', wy: 'The season', own: 'This league', ownN: 'This league ({l})', near: 'Another league with as many players a side', nearN: 'Another {n}-on-{n} league', far: 'The other leagues', mul: 'The two are multiplied: a game at {a} in a season at {b} counts for {c}.',
      few: '<b>Few games:</b> every player gets {add} average games more, so one good night does not give a big value. Fewer than {min} games: no value.', rank: '<b>The rank</b> (“Woman no. 3”) is the order of the values among the men, the women or the goalies of the list.', avg: 'The average of a league counts everybody, men and women together.', not: '<b>Not in it:</b> the salary, the NBHPA rank, wins and saves.', warn: 'For a goalie the value is only a hint: goals against also depend on the team.' }
  };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var how = function (o) {
    var S = STR[o.lang === 'en' ? 'en' : 'fr'], r = o.rule, t = function (k, v) { return Object.keys(v || {}).reduce(function (a, n) { return a.split('{' + n + '}').join(esc(v[n])); }, S[k]); };
    var pc = function (v) { return Math.round(v * 100) + (o.lang === 'en' ? '%' : ' %'); }, li = function (v) { return '<li>' + v + '</li>'; }, tb = function (h, rows) { return '<table><thead><tr><th colspan="2">' + h + '</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><th scope="row">' + x[0] + '</th><td>' + pc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table>'; };
    return '<div class="vl-how"><p>' + S.idea + '</p><ol>' + li(S.s1) + li(S.s2) + li(S.s3) + '</ol><p>' + S.s4 + '</p><p><b>' + S.w + '</b></p><div class="vl-two">' +
      tb(S.wl, [[o.league ? t('ownN', { l: o.league }) : S.own, r.near[0]], [o.side ? t('nearN', { n: o.side }) : S.near, r.near[1]], [S.far, r.near[2]]]) + tb(S.wy, o.seasons.map(function (y, i) { return [esc(y), r.past[i]]; })) + '</div>' +
      '<p>' + t('mul', { a: pc(r.near[1]), b: pc(r.past[1]), c: pc(r.near[1] * r.past[1]) }) + '</p><ul>' + li(t('few', { add: r.add, min: r.min })) + (o.rank ? li(S.rank) : '') + li(S.avg) + li(S.not) + li(S.warn) + '</ul></div>';
  };
  root.LDValue = { how: how, STR: STR };
})(typeof window !== 'undefined' ? window : globalThis);
