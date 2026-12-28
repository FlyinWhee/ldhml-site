/* The simulation of a draft (docs/draft.md), a page of its own: one captain plays every role, alone, on their own device. #<4 digits>: the
 * captains' code; #<key>: the captains' key. It asks /api/public/sim once for the players and the teams, then plays with engine.js.
 * Nothing goes to the server, and nothing of the real draft shows here: no order, no pick, no trade (owner, 2026-12-28).
 * The page began as a copy of ../draft/draft.js, on purpose: the two never share code, so a change of one never breaks the other. To remove
 * the simulation: see tools/sim/CLAUDE.md. */
(function () {
  'use strict';
  var K = window.LDDraftCore, L = window.LDLook, M = window.LDDraftSim, main = document.getElementById('main');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STR = {
    fr: { loading: 'Chargement…', 
      round: 'Ronde', pick: 'Choix', onClock: 'Au tour de', theyHave: 'Déjà dans l’équipe', selects: 'choisit',
      m: 'Hommes', f: 'Femmes', g: 'Gardiens', m1: 'Homme', f1: 'Femme', g1: 'Gardien', s1: 'Joueur', next: 'À venir', last: 'Derniers événements', teams: 'Équipes', trade: 'Échange', gives: 'donne', nothing: 'rien', via: 'de {t}', passed: 'passe son tour', noneYet: 'Rien pour l’instant.', slot: 'R{r} · choix {n}',
      GP: 'PJ', G: 'B', A2: 'P', P: 'PTS', W: 'V', Lo: 'D', GAA: 'MOY', SO: 'BL', rank: 'Rang', lastS: 'Statistiques {s}', rookie: 'Pas de statistiques {s}', done: 'Repêchage terminé', allMade: 'Tous les choix sont faits', full: 'Plein écran', moving: 'Animations', sal: 'Salaire',
      pool: 'Joueurs', picks: 'Historique', search: 'Chercher un joueur', all: 'Tous', min: 'Salaire min', max: 'max', sort: 'Trier', by_salary: 'Salaire', by_name: 'Nom', by_pts: 'Points', by_rank: 'Rang', showTaken: 'Montrer aussi les joueurs déjà choisis', none: 'Aucun joueur avec ces filtres.', reset: 'Effacer les filtres', clear: 'Effacer la recherche', count: '{n} joueurs', myTeam: 'Mon équipe', choose: 'Choisir…', payroll: 'Masse salariale', cap: 'plafond {c}', left: 'reste {v}', overBy: 'dépasse de {v}', yourTurn: 'C’est à vous !', inN: 'Votre tour dans {n} choix', inS: 'Dans {n} choix', noMore: 'Aucun autre choix', noSal: '{n} sans salaire', mine: 'Mes prochains choix', room: 'Reste', toCome: 'Choix à venir', h_captain: 'Capitaine', h_protected: 'Protégé', teamsPay: 'Équipes : joueurs et masse', avail: 'Joueurs disponibles', and: 'et', mass: 'Masse', nextS: 'Prochain', mS: 'H', fS: 'F', gS: 'G', filters: 'Filtres', noStats: 'Pas de stats', soonS: 'Bientôt', roomV: 'Reste {v}', ofCap: '{v} sur {c}', myPlayers: 'Mes joueurs', now: 'maintenant', tapT: 'toucher pour voir les joueurs', nextP: 'prochain choix {n}', overS: 'de trop', h_all: 'Toutes', h_since: '{n} choix depuis le vôtre', h_before: 'Avant le premier choix',
      infoOf: 'Statistiques de {n}', close: 'Fermer', T: 'N', PIM: 'PUN', perG: 'PTS/PJ', po: 'Séries', byGame: 'Match par match', league: 'Ligue', date: 'Date', opp: 'Adversaire', res: 'Résultat', total: 'Total', GA: 'BC', fullP: 'Page complète du joueur', noInfo: 'Les statistiques ne se chargent pas. Fermez, puis réessayez.', ranked: 'rang {r}', withT: 'avec {t}', gap: 'La ligue compte {gp} matchs de saison. Nous avons la feuille de {n}.',
      codeP: 'Entrez le code à 4 chiffres donné par la ligue.', codeL: 'Code à 4 chiffres', enter: 'Entrer', codeBad: 'Ce code ne fonctionne pas. Vérifiez-le auprès d’un administrateur de la ligue.', net: 'Pas de connexion. Réessayez.', 
      submit: 'Choisir', submitL: 'Choisir {n}', submitThis: 'Choisir ce joueur', send: 'Choisir', cancel: 'Annuler', chooseNow: 'Touchez « Choisir » à côté d’un joueur.',
      afterP: 'Après ce choix', w_cap: 'Masse salariale de {total}M : {over}M de trop.', w_m: '{n} hommes, la règle est {max}.', w_f: '{n} femmes, la règle est {max}.', w_short: 'Il manque encore {what}, mais il reste seulement {left} choix.', w_g: '{n} gardiens, la règle est {max}.', w_ng: '{n} gardien(s)', w_finish: 'Il resterait {room}M pour {left} choix. Les joueurs les moins chers coûtent {min}M.', notOk: 'Impossible', isFull: 'Complet', askNo: 'Ce choix ne respecte pas les règles de la ligue. Choisissez un autre joueur.', w_nm: '{n} homme(s)', w_nf: '{n} femme(s)',
      s_t: 'Simulation', s_goOn: 'Continuer la simulation', s_p: 'Jouez le repêchage de la ligue sur votre appareil, avec les vrais joueurs et salaires. Rien n’est envoyé à la ligue, et personne d’autre ne le voit. Recommencez autant de fois que vous voulez.', s_one: 'Je choisis pour mon équipe', s_oneP: 'Comme le soir du repêchage : après votre choix, ceux des autres équipes passent sur le grand écran. Votre liste de joueurs revient à votre tour.', s_all: 'Je choisis pour toutes les équipes', s_allP: 'Vous jouez tous les capitaines à la main, un choix après l’autre.', s_both: 'Vous pouvez changer d’idée pendant la simulation.', s_m_one: 'Autres : auto', s_m_all: 'Autres : à la main', s_mL: 'Les autres équipes : automatiques ou à la main', s_facts: '{t} équipes · {p} joueurs à repêcher · {r} rondes', s_snake: 'L’ordre des équipes est tiré au hasard à chaque nouvelle simulation, en serpentin (une ronde sur deux à l’envers).', s_order: 'L’ordre des équipes est tiré au hasard à chaque nouvelle simulation. Le sens des rondes est celui de la ligue.', s_noCap: 'La ligue n’a pas encore fixé de plafond salarial.', s_team: 'Choisissez d’abord votre équipe.',
      s_even: 'Chaque équipe donne autant qu’elle reçoit : {a} contre {b} pour l’instant.', s_none: 'Rien n’est envoyé à la ligue', s_undo: 'Annuler', s_trade: 'Échange', s_auto: 'Choix auto', s_skip: 'À mon tour', s_end: 'Finir', s_next: 'Suivant', s_screen: 'Grand écran', s_back: 'Joueurs', s_new: 'Recommencer', s_exit: 'Quitter', s_began: 'Le vrai repêchage a commencé.', s_join: 'Y aller', s_closed: 'La simulation sert à s’exercer avant le repêchage. Elle est fermée, parce que le vrai repêchage a commencé.', s_real: 'Page du repêchage', s_took: 'Choix {n} · {t} : {p}', s_askP: 'Simulation : le choix est fait tout de suite, sur votre appareil seulement.', s_over: 'Simulation terminée. « Grand écran » montre toutes les équipes.', s_tP: 'Dans la simulation, l’autre équipe accepte toujours. Autant d’un côté que de l’autre, jamais un capitaine.', s_do: 'Faire l’échange', s_noGive: 'Rien à échanger.', s_first: 'Le premier choix arrive.',
      s_sug: 'Suggestions', s_sugP: 'Le meilleur choix par groupe, selon le salaire, les statistiques et le plafond', y_rare: 'Il en reste {n} à {m} ou plus', y_top: 'Plus haut salaire libre', y_pts: '{v} PTS/PJ', y_gaa: 'MOY {v}', y_deal: 'Mieux que la moyenne à {m}', y_none: 'Pas de stats', y_few: 'Seulement {i} PJ', y_room: 'Laisse {m} par choix', s_no: 'n° {n}', by_place: 'Rang stats', by_n_val: 'Valeur', val: 'Valeur', y_val: 'Valeur {i}', by_n_pts: 'Points par match', by_n_gaa: 'Moyenne (gardiens)', by_n_win: '% de victoires (gardiens)', by_n_gp: 'Matchs joués', n_win: '% V', n_one: '{s} : toutes les ligues LDHML ensemble, séries comprises.', n_old: 'dernière saison jouée : {s}', olds: 'Saisons passées', how: 'Comment la valeur est calculée', howB: 'Comment c’est calculé ?', v_vs: '100 = un joueur moyen', v_on: 'sur {n}', v_few: 'Il faut au moins {min} matchs pour avoir une valeur et un rang.', v_avg: 'Moy. ligue', v_k: 'Compte', v_all: 'Avec ces poids, plus {n} matchs moyens', v_po: 'dont {n} PJ en séries', v_none: 'Rien dans nos ligues pendant ces saisons.', s_place: 'Chaque joueur a une valeur (100 = un joueur moyen) et un rang dans son groupe («\u00a0Femme n°\u00a03\u00a0»), selon ses statistiques dans nos ligues. Ils ne changent rien aux salaires.' },
    en: { loading: 'Loading…', 
      round: 'Round', pick: 'Pick', onClock: 'On the clock', theyHave: 'Already on the team', selects: 'selects',
      m: 'Men', f: 'Women', g: 'Goalies', m1: 'Man', f1: 'Woman', g1: 'Goalie', s1: 'Player', next: 'Coming up', last: 'Latest events', teams: 'Teams', trade: 'Trade', gives: 'gives', nothing: 'nothing', via: 'from {t}', passed: 'passes', noneYet: 'Nothing yet.', slot: 'R{r} · pick {n}',
      GP: 'GP', G: 'G', A2: 'A', P: 'PTS', W: 'W', Lo: 'L', GAA: 'GAA', SO: 'SO', rank: 'Rank', lastS: '{s} stats', rookie: 'No stats for {s}', done: 'Draft complete', allMade: 'Every pick is made', full: 'Full screen', moving: 'Animations', sal: 'Salary',
      pool: 'Players', picks: 'History', search: 'Search a player', all: 'All', min: 'Salary min', max: 'max', sort: 'Sort', by_salary: 'Salary', by_name: 'Name', by_pts: 'Points', by_rank: 'Rank', showTaken: 'Also show the players already picked', none: 'No player with these filters.', reset: 'Clear the filters', clear: 'Clear the search', count: '{n} players', myTeam: 'My team', choose: 'Choose…', payroll: 'Payroll', cap: 'cap {c}', left: '{v} left', overBy: '{v} over', yourTurn: 'It is your turn!', inN: 'Your turn in {n} picks', inS: 'In {n} picks', noMore: 'No more picks', noSal: '{n} with no salary', mine: 'My next picks', room: 'Room left', toCome: 'Picks to come', h_captain: 'Captain', h_protected: 'Protected', teamsPay: 'Teams: players and payroll', avail: 'Players available', and: 'and', mass: 'Payroll', nextS: 'Next pick', mS: 'M', fS: 'W', gS: 'G', filters: 'Filters', noStats: 'No stats', soonS: 'Soon', roomV: '{v} left', ofCap: '{v} of {c}', myPlayers: 'My players', now: 'now', tapT: 'tap to see the players', nextP: 'next pick {n}', overS: 'over', h_all: 'All', h_since: '{n} since your pick', h_before: 'Before the first pick',
      infoOf: 'Stats of {n}', close: 'Close', T: 'T', PIM: 'PIM', perG: 'PTS/GP', po: 'Playoffs', byGame: 'Game by game', league: 'League', date: 'Date', opp: 'Opponent', res: 'Result', total: 'Total', GA: 'GA', fullP: 'Full page of the player', noInfo: 'The stats do not load. Close, then try again.', ranked: 'rank {r}', withT: 'with {t}', gap: 'The league counts {gp} season games. We have the score sheet of {n}.',
      codeP: 'Enter the 4-digit code from the league.', codeL: '4-digit code', enter: 'Enter', codeBad: 'This code does not work. Check it with a league admin.', net: 'No connection. Try again.', 
      submit: 'Pick', submitL: 'Pick {n}', submitThis: 'Pick this player', send: 'Pick', cancel: 'Cancel', chooseNow: 'Tap “Pick” beside a player.',
      afterP: 'After this pick', w_cap: 'Payroll of {total}M: {over}M too much.', w_m: '{n} men, the rule is {max}.', w_f: '{n} women, the rule is {max}.', w_short: 'Still missing {what}, but only {left} pick(s) left.', w_g: '{n} goalies, the rule is {max}.', w_ng: '{n} goalie(s)', w_finish: '{room}M would be left for {left} pick(s). The cheapest players cost {min}M.', notOk: 'Not possible', isFull: 'Full', askNo: 'This pick breaks the rules of the league. Choose another player.', w_nm: '{n} man/men', w_nf: '{n} woman/women',
      s_t: 'Simulation', s_goOn: 'Continue the simulation', s_p: 'Play the draft of the league on your device, with the real players and salaries. Nothing is sent to the league, and nobody else sees it. Start again as often as you like.', s_one: 'I pick for my team', s_oneP: 'As on draft night: after your pick, those of the other teams go by on the big screen. Your list of players comes back on your turn.', s_all: 'I pick for every team', s_allP: 'You play every captain by hand, one pick after the other.', s_both: 'You can change this during the simulation.', s_m_one: 'Others: auto', s_m_all: 'Others: by hand', s_mL: 'The other teams: automatic or by hand', s_facts: '{t} teams · {p} players to draft · {r} rounds', s_snake: 'The order of the teams is drawn at random for each new simulation, as a snake (every other round in reverse).', s_order: 'The order of the teams is drawn at random for each new simulation. The direction of the rounds is the one of the league.', s_noCap: 'The league has not set a salary cap yet.', s_team: 'Choose your team first.',
      s_even: 'Each team gives as many as it gets: {a} for {b} so far.', s_none: 'Nothing is sent to the league', s_undo: 'Undo', s_trade: 'Trade', s_auto: 'Auto pick', s_skip: 'To my turn', s_end: 'Finish', s_next: 'Next', s_screen: 'Big screen', s_back: 'Players', s_new: 'Start again', s_exit: 'Leave', s_began: 'The real draft has started.', s_join: 'Go there', s_closed: 'The simulation is for practice before the draft. It is closed, because the real draft has started.', s_real: 'Draft page', s_took: 'Pick {n} · {t}: {p}', s_askP: 'Simulation: the pick is made at once, on your device only.', s_over: 'Simulation complete. “Big screen” shows every team.', s_tP: 'In the simulation, the other team always accepts. As many on each side, never a captain.', s_do: 'Make the trade', s_noGive: 'Nothing to trade.', s_first: 'The first pick is coming.',
      s_sug: 'Suggestions', s_sugP: 'The best pick of each group, by salary, stats and cap', y_rare: '{n} left at {m} or more', y_top: 'Highest salary left', y_pts: '{v} PTS/GP', y_gaa: 'GAA {v}', y_deal: 'Better than the average at {m}', y_none: 'No stats', y_few: 'Only {i} GP', y_room: 'Leaves {m} per pick', s_no: 'no. {n}', by_place: 'Stats rank', by_n_val: 'Value', val: 'Value', y_val: 'Value {i}', by_n_pts: 'Points per game', by_n_gaa: 'Average (goalies)', by_n_win: 'Win % (goalies)', by_n_gp: 'Games played', n_win: 'W %', n_one: '{s}: every LDHML league together, playoffs included.', n_old: 'last season played: {s}', olds: 'Past seasons', how: 'How the value is calculated', howB: 'How is it calculated?', v_vs: '100 = an average player', v_on: 'of {n}', v_few: 'It takes at least {min} games to have a value and a rank.', v_avg: 'League avg', v_k: 'Counts', v_all: 'With these weights, plus {n} average games', v_po: '{n} GP in the playoffs', v_none: 'Nothing in our leagues in these seasons.', s_place: 'Each player has a value (100 = an average player) and a rank in their group (“Woman no. 3”), from their stats in our leagues. They do not change the salaries.' }
  };
  var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* storage can be blocked */ } return null; };
  var lang = store('ldhml-lang') === 'en' ? 'en' : 'fr';
  var t = function (k, v) { var s = STR[lang][k] || STR.fr[k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n] == null ? '' : v[n]); }); return s; };
  var key = location.hash.slice(1), s = null, flash = null, queue = [], flashEnd = 0;
  var valid = /^[A-Za-z0-9_-]{24}$/.test(key), home = null, began = false;   // home: no key yet, the code { err, busy, val }; began: the real draft has started
  var realUrl = function () { return '/draft/' + (valid ? '#' + key : ''); };
  var V = { tab: 'pool', q: '', grp: '', min: '', max: '', sort: 'salary', taken: false, more: false, team: 0, hist: 0, open: {} };
  var money = function (v) { return v == null ? '—' : (Math.round(v * 100) / 100) + 'M'; };
  var avg = function (x) { return x == null ? '—' : x.toFixed(2); };
  var crest = function (tm, size) { return L.crest({ abb: tm.abb, logo: tm.logo }, s.league.slug, size || ''); };
  var tc = function (tm) { return ' style="--tc:' + L.colorVar(s.league.slug, tm.abb) + '"'; };
  var kind = function (p) { return p.pos === 'g' ? t('g1') : [t('s1'), p.sex ? t(p.sex + '1') : ''].filter(Boolean).join(' · '); };   // players and goalies, nothing else (owner)
  /* "3/4": how many the team has, against the league's rule when there is one. */
  var ofRule = function (n, g) { return n[g] + (s.rules[g] != null ? '/' + s.rules[g] : ''); };
  var broken = function (n, g) { return s.rules[g] != null && n[g] > s.rules[g]; };
  var small = function () { return window.innerWidth < 900; };

  /* ---------- shared pieces ---------- */
  /* The captain is the owner of the team (owner, 2026-12-25): flagged everywhere. full: the word, else its first letter. */
  var tag = function (p, full) { var w = p.hold && t('h_' + p.hold); return w ? ' <u class="dn-h dn-h-' + p.hold + '" title="' + esc(w) + '">' + esc(full ? w : w.charAt(0)) + '</u>' : ''; };
  /* What a team costs so far: on every page, also when the salary of each player is hidden. */
  var paid = function (tm) { return tm.pay.total || !tm.pay.missing ? money(tm.pay.total) : '—'; };
  var logo = function (cls) { return s.league.logo ? L.logoSpan('mk' + (cls || ''), s.league.logo, true) : ''; };
  var firstOf = function (tm) { return s.picks.filter(function (k) { return k.team_id === tm.id && !K.used(k); }); };
  var give = function (g) { return g.players.map(function (p) { return p.name; }).concat(g.slots.map(function (k) { return t('slot', { r: k.round, n: k.no }); })); };
  var panel = function (h, body, cls) { return '<section class="dn-pan ' + (cls || '') + '"><h2>' + esc(h) + '</h2>' + body + '</section>'; };
  function rosters() {
    return '<div class="dn-rosters" style="--c:' + (s.teams.length > 5 ? Math.ceil(s.teams.length / 2) : s.teams.length || 1) + '">' + s.teams.map(function (tm) {
      var r = K.roster(s, tm.id);
      return '<article' + tc(tm) + '><h3>' + crest(tm, 'sm') + '<span>' + esc(tm.name) + '</span><i>' + r.length + '</i></h3><ol>' + r.map(function (p) { return '<li><span>' + esc(p.name) + tag(p) + (p.pos === 'g' ? ' <u>G</u>' : '') + '</span>' + (s.salary ? '<em>' + esc(money(p.salary)) + '</em>' : '') + '</li>'; }).join('') + '</ol>' +
        '<p class="dn-pay' + (s.cap != null && tm.pay.total > s.cap ? ' dn-over' : '') + '">' + esc(paid(tm) + (s.cap != null ? ' / ' + money(s.cap) : '')) + '</p></article>';
    }).join('') + '</div>';
  }

  /* ---------- the public page (the big screen) ----------
   * One scene (owner, 2026-12-27, mockup B: "freaking amazing", do not move things): the logo of the team in the diamond of the draft
   * night, the name on the band, panels at the sides, the turns to come at the bottom. No top bar. On a phone the same parts stack. */
  // the diamond has the real lines of the logo "Méga Draft" (from its vector file, in its own units): do not draw them by hand
  var DIA = '<svg viewBox="45 45 989 989" aria-hidden="true"><defs><linearGradient id="dn-g" gradientUnits="userSpaceOnUse" x1="0" y1="155" x2="0" y2="540"><stop offset="0" stop-color="#0faed7"/><stop offset=".12" stop-color="#1183a2"/><stop offset=".26" stop-color="#025870"/><stop offset=".5" stop-color="#084e63"/><stop offset=".75" stop-color="#094051"/><stop offset=".86" stop-color="#0f2c39"/><stop offset="1" stop-color="#09131e"/></linearGradient></defs>' +
    '<path fill="#09131e" d="M587.4 64.8C574.7 52 557.7 45 539.6 45S504.6 52 491.8 64.8L64.9 491.7C52.1 504.5 45.1 521.4 45.1 539.5S52.1 574.6 64.9 587.3L491.8 1014.3C504.6 1027 521.6 1034.1 539.6 1034.1S574.7 1027 587.4 1014.3L1014.4 587.3C1027.1 574.6 1034.2 557.6 1034.2 539.5S1027.1 504.5 1014.4 491.7Z"/>' +
    '<path fill="url(#dn-g)" d="M539.6 113 966.5 539.5 539.6 966.4 112.7 539.5Z"/><path fill="#c4c7c8" d="M539.6 112.6V155.5L152.7 499.5ZM112.7 539.5 539.6 924.8V966.4Z"/><path fill="#91908c" d="M539.6 112.6V155.5L928.3 501.3ZM966.5 539.5 539.6 924.8V966.4Z"/>' +
    '<path fill="#ee287b" d="M93.6 520.4 520.5 93.5C523.4 90.6 527 88.4 530.7 87.1V73C523.3 74.6 516.5 78.4 510.9 83.9L84 510.8C78.5 516.3 74.7 523.2 73.1 530.6H87.1C88.4 526.9 90.6 523.4 93.6 520.4ZM985.7 558.6 558.7 985.6C555.8 988.5 552.3 990.6 548.5 992V1006C555.9 1004.4 562.8 1000.7 568.3 995.1L995.2 568.2C1000.8 562.7 1004.5 555.8 1006.1 548.4H992.1C990.8 552.1 988.7 555.7 985.7 558.6Z"/>' +
    '<path fill="#00aeef" d="M995.2 510.8 568.3 83.9C562.8 78.4 555.9 74.6 548.5 73V87.1C552.2 88.4 555.8 90.5 558.7 93.5L985.7 520.4C988.7 523.4 990.8 526.9 992.1 530.6H1006.1C1004.5 523.2 1000.8 516.3 995.2 510.8ZM84 568.2 510.9 995.1C516.4 1000.7 523.3 1004.4 530.7 1006V992C526.9 990.6 523.4 988.5 520.5 985.6L93.6 558.6C90.7 555.7 88.5 552.2 87.2 548.4H73.1C74.7 555.8 78.5 562.7 84 568.2Z"/></svg>';
  var dia = function (inner) { return '<div class="dn-dia">' + DIA + inner + '</div>'; };
  var bandx = function (kick, name) { return '<div class="dn-band"><p class="dn-k">' + esc(kick) + '</p>' + name + '</div>'; };
  function tiles(p) {
    var x = p.last, cell = function (k, v) { return '<span><b>' + esc(v == null ? '—' : v) + '</b><i>' + esc(t(k)) + '</i></span>'; };
    var line = (!x ? '' : p.pos === 'g' ? cell('GP', x.gp) + cell('W', x.w) + cell('Lo', x.l) + cell('GAA', avg(K.gaa(x))) + cell('SO', x.so) : cell('GP', x.gp) + cell('G', x.g) + cell('A2', x.a) + cell('P', x.p)) + (p.rank ? cell('rank', p.rank) : '') + (p.salary != null ? cell('sal', money(p.salary)) : '');
    return (line ? '<div class="dn-tiles">' + line + '</div>' : '') + '<p class="dn-kind">' + esc(kind(p) + ' · ' + t(x ? 'lastS' : 'rookie', { s: s.stats_season })) + '</p>';
  }
  /* The team on the clock: what it has already, at both sides of the clock and under it. */
  function under(tm) {
    var r = K.roster(s, tm.id), n = K.count(r), nx = K.one(K.upcoming(s).filter(function (k) { return k.team_id === tm.id; }).slice(0, 1).map(function (k) { return { id: 1, no: k.no }; }), 1);
    var mini = function (v, label, bad) { return '<span' + (bad ? ' class="dn-over"' : '') + '><b>' + esc(v) + '</b><i>' + esc(label) + '</i></span>'; };
    return '<div class="dn-under"><div class="dn-mini">' + mini(ofRule(n, 'm'), t('m'), broken(n, 'm')) + mini(ofRule(n, 'f'), t('f'), broken(n, 'f')) + mini(n.g, t(n.g === 1 ? 'g1' : 'g')) + '</div>' +
      '<div class="dn-mini">' + mini(r.length, t(r.length === 1 ? 's1' : 'pool')) + mini(paid(tm), t('mass')) + mini(nx ? nx.no : '—', t('nextS')) + '</div></div>' +
      (r.length ? '<ul class="dn-have" aria-label="' + esc(t('theyHave')) + '">' + r.map(function (p) { return '<li>' + esc(p.name) + tag(p) + (p.pos === 'g' ? ' <u>G</u>' : '') + '</li>'; }).join('') + '</ul>' : '');
  }
  function hero() {
    var d = s.draft, rev = K.pick(s, d.reveal), cur = K.current(s), one = function (v) { return '<p class="dn-name"><strong style="--n:' + Math.max(10, v.length) + '">' + esc(v) + '</strong></p>'; };
    if (flash) {
      var sides = K.trade(s, flash);
      return '<section class="dn-hero dn-is-trade" data-k="t' + flash.id + '"><div class="dn-deal">' + sides.map(function (g) { return dia(crest(g.team, 'lg')); }).join('<b class="dn-x" aria-hidden="true">⇄</b>') + '</div>' +
        bandx(t('trade'), '<div class="dn-gives">' + sides.map(function (g) { return '<div class="dn-give"' + tc(g.team) + '><b>' + esc(g.team.name) + '</b> <i>' + esc(t('gives')) + '</i><ul' + (give(g).length > 4 ? ' class="dn-long"' : '') + '>' + (give(g).length ? give(g) : [t('nothing')]).map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</div>') + '</section>';
    }
    if (rev && rev.person_id) {
      var p = K.player(s, rev.person_id) || { name: '?' }, tm = K.team(s, rev.team_id), i = p.name.indexOf(' ');
      return '<section class="dn-hero dn-is-pick" data-k="p' + rev.id + '"' + tc(tm) + '>' + dia(crest(tm, 'lg')) + bandx(tm.name + ' ' + t('selects'), '<p class="dn-name">' + (i > 0 ? '<small>' + esc(p.name.slice(0, i)) + '</small> ' : '') + '<strong style="--n:' + Math.max(10, p.name.length - i - 1) + '">' + esc(p.name.slice(i + 1)) + '</strong></p>') + '<div class="dn-low">' + tiles(p) + '</div></section>';
    }
    if (cur) {
      var c = K.team(s, cur.team_id);
      return '<section class="dn-hero dn-is-clock" data-k="c' + cur.id + '"' + tc(c) + '>' + dia(crest(c, 'lg')) + bandx(t('onClock') + (cur.orig_team ? ' (' + t('pick') + ' ' + t('via', { t: K.team(s, cur.orig_team).name }) + ')' : ''), one(c.name)) + '<div class="dn-low">' + under(c) + '</div></section>';
    }
    return '<section class="dn-hero dn-is-end" data-k="end">' + dia(logo()) + bandx(s.league.name, one(t('allMade'))) + '</section>';
  }
  /* Every team: its players and payroll. Always there: it does not turn with other panels any more (owner, 2026-12-26). */
  function teamsPanel() {
    return panel(t('teamsPay'), '<ul class="dn-counts dn-rows' + (s.teams.length > 10 ? ' dn-many' : '') + '">' + s.teams.map(function (tm) { return '<li data-v="' + tm.id + '"' + tc(tm) + '>' + crest(tm) + '<span>' + esc(tm.name) + '</span><b>' + K.roster(s, tm.id).length + '</b><em class="dn-tpay">' + esc(paid(tm)) + '</em></li>'; }).join('') + '</ul>', 'dn-tms');
  }
  /* Picks, passed turns and trades together, the newest first, one line each. */
  function eventsPanel(max) {
    var gave = function (g) { return g.slots.map(function (k) { return '#' + k.no; }).concat(g.players.map(function (p) { return p.name; })).join(', ') || t('nothing'); };   // "CAL → #18, #23, Luc Exemple": short, the logo is beside it (owner, 2026-12-27)
    var room = max, out = K.events(s).filter(function (e) { room -= e.trade ? K.trade(s, e.trade).reduce(function (a, g) { return a + ((g.team.abb + gave(g)).length > 24 ? .55 : 0); }, 1.7) : 1; return room >= 0; });   // a trade takes two lines, or more when they are long
    return panel(t('last'), out.length ? '<ol class="dn-rows">' + out.map(function (e) {
      if (e.trade) { return '<li class="dn-ev-x" data-m="x' + e.trade.id + '"><i title="' + esc(t('trade')) + '">⇄</i><div>' + K.trade(s, e.trade).map(function (g) { return '<p title="' + esc(g.team.name + ' ' + t('gives')) + '">' + crest(g.team) + '<span>' + esc(g.team.abb) + ' <small>→</small> ' + esc(gave(g)) + '</span></p>'; }).join('') + '</div></li>'; }
      var p = K.player(s, e.pick.person_id); return '<li data-m="e' + e.pick.id + '"><i>' + e.pick.no + '</i>' + crest(K.team(s, e.pick.team_id)) + '<span>' + esc(p ? p.name : t('passed')) + '</span>' + (p && p.salary != null ? '<em>' + esc(money(p.salary)) + '</em>' : '') + '</li>';
    }).join('') + '</ol>' : '<p class="dn-note">' + esc(t('noneYet')) + '</p>', 'dn-ev');
  }
  function poolPanel() { var n = K.count(K.pool(s)); return '<section class="dn-pan dn-left"><h2>' + esc(t('avail')) + '</h2><p>' + ['m', 'f', 'g'].map(function (g) { return '<span><b>' + n[g] + '</b> ' + esc((n[g] === 1 ? t(g + '1') : t(g)).toLowerCase()) + '</span>'; }).join('') + '</p></section>'; }
  /* The turns to come: a full round of ten teams (owner, 2026-12-26). */
  function comingUp() {
    var list = (s.draft.reveal && K.current(s) ? [K.current(s)] : []).concat(K.upcoming(s)).slice(0, 10); if (!list.length) return '';   // while a pick is shown, the next team is still to come
    return '<section class="dn-next"><h2>' + esc(t('next')) + '</h2><ol class="dn-up">' + list.map(function (k) { var tm = K.team(s, k.team_id); return '<li data-m="u' + k.id + '"' + tc(tm) + '>' + crest(tm) + '<i>' + k.no + (k.orig_team ? '<u class="dn-via" title="' + esc(t('via', { t: K.team(s, k.orig_team).name })) + '">⇄' + crest(K.team(s, k.orig_team)) + '</u>' : '') + '</i><small>' + esc(tm.name) + '</small></li>'; }).join('') + '</ol></section>';
  }
  function screen() {
    var d = s.draft, now = K.pick(s, d.reveal) || K.current(s), rounds = s.picks.reduce(function (a, k) { return Math.max(a, k.round); }, 0), used = s.picks.filter(K.used).length, live = d.status === 'live', of = function (k, v, n) { return '<span>' + esc(t(k)) + ' <b>' + v + '</b><i>/' + n + '</i></span>'; };
    var head = '<div class="dn-pan dn-hd">' + logo() + (live && now ? '<div class="dn-rc">' + of('round', now.round, rounds) + of('pick', now.no, s.picks.length) + '</div>' : '<div class="dn-lg"><b>' + esc(s.league.name) + '</b><span>' + esc(s.season.name) + '</span></div>') + '</div>';
    if (d.status === 'done' && !flash) return tools() + '<div class="dn-final"><header>' + head + '<div class="dn-band"><p class="dn-t">' + esc(t('done')) + '</p></div></header>' + rosters() + (small() && s.trades.length ? eventsPanel(9999) : '') + '</div>';
    return '<div class="dn-scene">' + (live ? '<i class="dn-prog" style="--p:' + (s.picks.length ? used / s.picks.length : 0) + '"></i>' : '') + head + hero() + comingUp() + eventsPanel(small() ? 9999 : 6.4) + teamsPanel() + poolPanel() + (small() ? rosters() : '') + '</div>' + tools();
  }
  var tools = function () { return '<div class="dn-tools"><button type="button" data-a="lang">' + (lang === 'fr' ? 'EN' : 'FR') + '</button>' + (document.documentElement.requestFullscreen && !small() ? '<button type="button" data-a="full" title="' + esc(t('full')) + '" aria-label="' + esc(t('full')) + '">⛶</button>' : '') + (s.view === 'screen' && !small() && main.animate ? '<button type="button" data-a="still" aria-pressed="' + moves() + '" title="' + esc(t('moving')) + '" aria-label="' + esc(t('moving')) + '">✦</button>' : '') + '</div>'; };

  /* ---------- the captains' view ----------
   * On a phone: who is on the clock and my team in one line stay at the top, the players come at once, four tabs at the bottom. On a
   * computer the same parts are three columns: my team, the players, the other teams with what happened (owner, 2026-12-27). */
  var bare = function (v) { return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var active = function () { return V.min !== '' || V.max !== '' || V.taken; };
  function poolList() {
    var q = bare(V.q.trim()), num = function (v) { return v === '' || !isFinite(v.replace(',', '.')) ? null : Number(v.replace(',', '.')); }, lo = num(V.min), hi = num(V.max);
    var list = s.players.filter(function (p) {
      if (p.left || (!V.taken && p.team_id)) return false;
      if (V.grp && K.group(p) !== V.grp) return false;
      if ((lo != null && !(p.salary >= lo)) || (hi != null && (p.salary == null || p.salary > hi))) return false;
      return !q || bare(p.name).indexOf(q) >= 0;
    });
    list.sort(V.sort === 'name' ? K.byName : /^n_/.test(V.sort) ? function (a, b) { var k = V.sort.slice(2), x = numOf(a)[k], y = numOf(b)[k], low = k === 'gaa' ? 1 : -1; return (x == null) - (y == null) || (x - y) * low || K.bySalary(a, b); } : V.sort === 'pts' ? function (a, b) { return K.points(b) - K.points(a) || K.byName(a, b); } : V.sort === 'place' ? function (a, b) { return (placeOf(a) || 1e9) - (placeOf(b) || 1e9) || K.bySalary(a, b); } : V.sort === 'rank' ? function (a, b) { return (K.level(a) || 99) - (K.level(b) || 99) || K.byName(a, b); } : K.bySalary);
    return list;
  }
  /* The rank in the group, "Femme n° 3", and the numbers with the value (engine.js, marks). The careers of the players: D, from the server. */
  var D = { seasons: [], who: {}, rule: { min: 3 }, leagues: {} };
  var placeOf = function (p) { return sim && !sim.start ? (M.marks(real)[p.id] || {}).place : null; };
  var numOf = function (p) { return sim && !sim.start ? (M.marks(real)[p.id] || {}).num || {} : {}; }, pct = function (v) { return Math.round(v * 100) + (lang === 'fr' ? ' %' : '%'); };
  var numTxt = function (p) { var n = numOf(p); return !n.gp ? t('noStats') : [n.val == null ? '' : t('val') + ' ' + n.val, p.pos === 'g' ? t('GAA') + ' ' + avg(n.gaa) : avg(n.pts) + ' ' + t('perG'), n.gp + '\u00a0' + t('GP'), oldTxt(p)].filter(Boolean).join(' · '); };
  var oldTxt = function (p) { var i = numOf(p).at; return i ? t('n_old', { s: D.seasons[i] || '' }) : ''; };   // nothing last season: say how old the numbers are
  var years = function (list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' ' + t('and') + ' ' + list[list.length - 1]; }, allTxt = function () { return D.seasons.length ? t('n_one', { s: years(D.seasons) }) : ''; };
  var howBtn = function () { return D.seasons.length ? '<button type="button" class="dc-lnk" data-a="how">' + esc(t('howB')) + '</button>' : ''; };
  var sexTxt = function (p) { var n = placeOf(p); return (p.pos === 'g' ? t('g1') : p.sex ? t(p.sex + '1') : t('s1')) + (n ? ' ' + t('s_no', { n: n }) : ''); };
  /* A player with stats: the icon at the end of the row, or a tap anywhere on it, opens their stats (owner, 2026-12-27). */
  var hasInfo = function (p) { return p.more || !!D.who[p.id]; };
  var opens = function (p) { return hasInfo(p) ? ' data-a="info" data-v="' + p.id + '"' : ''; };
  var infoBtn = function (p) { return hasInfo(p) ? '<button type="button" class="dc-i" data-a="info" data-v="' + p.id + '" aria-label="' + esc(t('infoOf', { n: p.name })) + '" title="' + esc(t('infoOf', { n: p.name })) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h4v7H4zM10 4h4v16h-4zM16 9h4v11h-4z"/></svg></button>' : ''; };
  var toTop = function () { window.scrollTo(0, 0); };
  var mineTm = function () { return K.one(s.teams, V.team); };
  var canSend = function () { var tm = mineTm(); return !!(sim && !sim.start && s.view === 'captain' && tm && myTurn(tm)); };
  /* The rules of the league that this player would break in my team, now. The captain cannot send them (owner, 2026-12-28: "they shouldn't be able to create an invalid team").
   * No player fits: on the night the presenter decides, so here a pick over the cap is allowed. */
  var stops = function (p) {
    var tm = mineTm(), cur = K.current(s); if (!tm || !cur) return [];
    var bad = function (q) { return K.breaks(s, q.id, tm.id, cur.id); };
    if (s.fitsAt !== cur.id) { s.fitsAt = cur.id; s.fits = K.pool(s).some(function (q) { return !bad(q).length; }); s.some = K.pool(s).some(function (q) { return !K.full(s, q.id, tm.id); }); }   // once per step: s is new at each one
    return s.fits || (s.some && K.full(s, p.id, tm.id)) ? bad(p) : [];
  };
  var subBtn = function (p) { var x = p.team_id ? [] : stops(p), no = !x.length ? '' : t(K.full(s, p.id, V.team) ? 'isFull' : 'notOk'); return p.team_id ? '' : '<button type="button" class="dc-go' + (no ? ' dc-nogo' : '') + '" data-a="ask" data-v="' + p.id + '" aria-label="' + esc(no ? p.name + ' : ' + no : t('submitL', { n: p.name })) + '">' + esc(no || t('submit')) + '</button>'; };
  function poolRows() {
    var list = poolList(), wide = !small(), go = canSend();
    if (!list.length) return '<p class="dn-note dc-pad">' + esc(t('none')) + '</p>';
    var th = function (k, label, cls) { return '<th class="' + (cls || '') + '"' + (V.sort === k ? ' aria-sort="descending"' : '') + '>' + (k ? '<button type="button" data-a="sort" data-v="' + k + '">' + esc(label) + '</button>' : esc(label)) + '</th>'; }, td = function (v) { return '<td class="num' + (v == null ? ' dn-nil' : '') + '">' + esc(v == null ? '—' : v) + '</td>'; };
    if (wide) return '<table class="dc-tbl ds-tbl"><thead><tr>' + th('salary', t('sal')) + th('place', t('by_place')) + th('n_val', t('val'), 'num') + th('n_gp', t('GP'), 'num') + th('n_pts', t('perG'), 'num') + th('n_gaa', t('GAA'), 'num') + th('n_win', t('n_win'), 'num') + (go ? '<td></td>' : '') + '<td></td></tr></thead><tbody>' + list.map(function (p) {
      var n = numOf(p), tm = p.team_id && K.team(s, p.team_id), f = function (v) { return td(v == null ? null : avg(v)); };
      return '<tr' + (tm ? ' class="dn-taken"' : '') + opens(p) + '><td class="dc-sal">' + esc(money(p.salary)) + '</td><th scope="row">' + esc(p.name) + ' <small>' + [sexTxt(p), oldTxt(p), tm ? tm.name : ''].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join(' · ') + '</small></th><td class="num ds-val">' + esc(n.val == null ? '—' : n.val) + '</td>' + td(n.gp) + f(n.pts) + f(n.gaa) + td(n.win == null ? null : pct(n.win)) + (go ? '<td class="dc-gc">' + subBtn(p) + '</td>' : '') + '<td class="dc-ic">' + infoBtn(p) + '</td></tr>';
    }).join('') + '</tbody></table><p class="dn-note dc-pad">' + esc(allTxt()) + ' ' + howBtn() + '</p>';
    return '<ul class="dc-pl">' + list.map(function (p) {
      var tm = p.team_id && K.team(s, p.team_id);
      return '<li' + (tm ? ' class="dn-taken"' : '') + opens(p) + '><span class="dc-sal">' + esc(money(p.salary)) + '</span><div><b>' + esc(p.name) + '</b><small>' + esc((tm ? tm.name + ' · ' : '') + sexTxt(p)) + '<br>' + esc(numTxt(p)) + '</small></div>' + (go ? '<p>' + subBtn(p) + '</p>' : '') + infoBtn(p) + '</li>';
    }).join('') + '</ul><p class="dn-note dc-pad">' + esc(t('count', { n: list.length })) + ' · ' + esc(allTxt()) + ' ' + howBtn() + '</p>';
  }
  function poolView() {
    var chip = function (v, label) { return '<button type="button" data-a="grp" data-v="' + v + '" aria-pressed="' + (V.grp === v) + '">' + esc(label) + '</button>'; }, opt = function (v, cur, label) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    return '<div class="dc-flt"><div class="dc-f1"><div class="dc-q"><input type="search" data-f="q" value="' + esc(V.q) + '" placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '" autocomplete="off" enterkeyhint="search"><button type="button" data-a="clear" aria-label="' + esc(t('clear')) + '" title="' + esc(t('clear')) + '">✕</button></div>' +
      '<button type="button" data-a="more" aria-expanded="' + V.more + '" aria-label="' + esc(t('filters')) + '"' + (active() ? ' class="dc-act"' : '') + '>' + (small() ? '' : esc(t('filters')) + ' ') + '<span aria-hidden="true">⚙</span></button></div><div class="dc-seg">' + chip('', t('all')) + chip('m', t('m')) + chip('f', t('f')) + chip('g', t('g')) + '</div>' +
      (V.more ? '<div class="dc-f2"><label>' + esc(t('sort')) + ' <select data-f="sort">' + ['salary', 'rank', 'place', 'n_val', 'n_pts', 'n_gaa', 'n_win', 'n_gp', 'name'].map(function (k) { return opt(k, V.sort, t('by_' + k)); }).join('') + '</select></label><label>' + esc(t('sal')) + ' <span><input inputmode="decimal" data-f="min" value="' + esc(V.min) + '" placeholder="min" aria-label="' + esc(t('min')) + '"> – <input inputmode="decimal" data-f="max" value="' + esc(V.max) + '" placeholder="max" aria-label="' + esc(t('sal') + ' ' + t('max')) + '"></span></label>' +
        '<label class="dc-chk"><input type="checkbox" data-f="taken"' + (V.taken ? ' checked' : '') + '> ' + esc(t('showTaken')) + '</label><button type="button" class="dc-lnk" data-a="reset">' + esc(t('reset')) + '</button></div>' : '') + '</div>' + simSug() + '<div data-pool>' + poolRows() + '</div>';
  }
  /* What a team has: { list, n (men, women, goalies), pay, room (null: no cap), next: its picks to come }. */
  function sums(tm) { var r = K.roster(s, tm.id), pay = K.payroll(r); return { list: r, n: K.count(r), pay: pay, room: s.cap == null ? null : Math.round((s.cap - pay.total) * 100) / 100, next: firstOf(tm) }; }
  var hfg = function (n) { return ['m', 'f', 'g'].map(function (g) { return (g !== 'g' && broken(n, g) ? '<b class="dn-over">' : '<span>') + esc(t(g + 'S') + ' ' + (g === 'g' ? n.g : ofRule(n, g))) + (g !== 'g' && broken(n, g) ? '</b>' : '</span>'); }).join(' · '); };
  var rosterRows = function (x) { return '<ul class="dc-pl dc-ros">' + x.list.map(function (p) { return '<li' + opens(p) + '><span class="dc-sal">' + esc(money(p.salary)) + '</span><div><b>' + esc(p.name) + '</b>' + tag(p, true) + '<small>' + esc(sexTxt(p)) + '</small></div>' + infoBtn(p) + '</li>'; }).join('') + '</ul>'; };
  var pickTeam = function () { return sim.mode === 'all' ? '' : '<label class="dc-team">' + esc(t('myTeam')) + ' <select data-f="team"><option value="0">' + esc(t('choose')) + '</option>' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (x.id === V.team ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>'; };
  var turnTxt = function (tm) { var n = K.turnIn(s, tm.id); return s.draft.status !== 'live' ? tm.name : n === 0 ? t('yourTurn') : n == null ? t('noMore') : t(small() ? 'inS' : 'inN', { n: n }); };
  var myTurn = function (tm) { return s.draft.status === 'live' && !s.draft.reveal && K.turnIn(s, tm.id) === 0; };
  /* My team in one line (phone), under the header. */
  function myLine() {
    var tm = K.one(s.teams, V.team); if (!tm) return '<div class="dc-me">' + pickTeam() + '</div>';
    var x = sums(tm); return '<button type="button" class="dc-me' + (myTurn(tm) ? ' dc-hot' : '') + '" data-a="tab" data-v="mine">' + crest(tm, 'sm') + '<b>' + esc(turnTxt(tm)) + '</b><span>' + (x.room == null ? esc(money(x.pay.total)) : '<b' + (x.room < 0 ? ' class="dn-over"' : '') + '>' + esc(x.room < 0 ? t('overBy', { v: money(-x.room) }) : t('roomV', { v: money(x.room) })) + '</b>') + ' · ' + hfg(x.n) + '</span></button>';
  }
  function myTeam() {
    var tm = K.one(s.teams, V.team); if (!tm) return '<div class="dc-pad">' + pickTeam() + '</div>';
    var x = sums(tm), cur = K.current(s), cell = function (g) { return '<span' + (g !== 'g' && broken(x.n, g) ? ' class="dn-over"' : '') + '><b>' + esc(g === 'g' ? x.n.g : ofRule(x.n, g)) + '</b>' + esc(g === 'g' && x.n.g === 1 ? t('g1') : t(g)) + '</span>'; };
    return (small() || s.draft.status !== 'live' ? '' : '<p class="dc-turn' + (myTurn(tm) ? ' dc-hot' : '') + '">' + esc(turnTxt(tm)) + '</p>') +
      '<div class="dc-big"' + tc(tm) + '>' + crest(tm, 'lg') + '<div><h2>' + esc(tm.name) + '</h2>' + (s.cap ? '<i class="dc-bar" style="--p:' + Math.min(1, x.pay.total / s.cap) + '"></i>' : '') + '<p>' + esc(s.cap == null ? t('payroll') + ' ' + money(x.pay.total) : t('ofCap', { v: money(x.pay.total), c: money(s.cap) })) + (x.room == null ? '' : ' · <b' + (x.room < 0 ? ' class="dn-over"' : '') + '>' + esc(x.room < 0 ? t('overBy', { v: money(-x.room) }) : t('left', { v: money(x.room) })) + '</b>') + (x.pay.missing ? ' · ' + esc(t('noSal', { n: x.pay.missing })) : '') + '</p></div></div>' +
      '<div class="dc-three">' + cell('m') + cell('f') + cell('g') + '</div><h2 class="dc-h">' + esc(t('myPlayers')) + '</h2>' + (x.list.length ? rosterRows(x) : '<p class="dn-note dc-pad">' + esc(t('noneYet')) + '</p>') +
      (x.next.length ? '<h2 class="dc-h">' + esc(t('mine')) + '</h2><ul class="dc-chips">' + x.next.map(function (k) { var on = cur && k.id === cur.id; return '<li' + (on ? ' class="dc-now"' : '') + '>R' + k.round + ' · ' + k.no + (k.orig_team ? ' <small>' + esc(t('via', { t: K.team(s, k.orig_team).abb })) + '</small>' : '') + (on && !s.draft.reveal && s.draft.status === 'live' ? ' · ' + esc(t('now')) : '') + '</li>'; }).join('') + '</ul>' : '') + '<div class="dc-pad dc-ch">' + pickTeam() + '</div>';
  }
  /* Every team at a glance (owner, 2026-12-25): what is left under the cap, who is missing, its next pick; a tap shows its players and picks. */
  function teamsView() {
    return '<h2 class="dc-h">' + esc(t('teams')) + ' <small>' + esc([s.cap != null ? t('cap', { c: money(s.cap) }) : '', t('tapT')].filter(Boolean).join(' · ')) + '</small></h2><div class="dc-teams">' + s.teams.map(function (tm) {
      var x = sums(tm);
      return '<details data-team="' + tm.id + '"' + tc(tm) + (V.open[tm.id] ? ' open' : '') + '><summary>' + crest(tm) + '<div><b>' + esc(tm.name) + '</b><small>' + hfg(x.n) + (x.next[0] ? ' · ' + esc(t('nextP', { n: x.next[0].no })) : '') + '</small></div><p' + (x.room != null && x.room < 0 ? ' class="dn-over"' : '') + '><b>' + esc(money(x.room == null ? x.pay.total : Math.abs(x.room))) + '</b><small>' + esc(x.room == null ? t('mass') : x.room < 0 ? t('overS') : t('room')).toLowerCase() + '</small></p></summary>' +
        rosterRows(x) + '<p class="dn-note dc-pad">' + esc(t('payroll') + ' : ' + money(x.pay.total)) + (x.next.length ? '<br>' + esc(t('toCome') + ' : ') + x.next.map(function (k) { return 'R' + k.round + '&nbsp;·&nbsp;' + k.no; }).join(', ') : '') + '</p></details>';
    }).join('') + '</div>';
  }
  /* The turns to come, under the teams. */
  function upNext() {
    var up = K.upcoming(s); return up.length ? '<h2 class="dc-h">' + esc(t('next')) + '</h2><ol class="dc-chips dc-upc">' + up.slice(0, small() ? 10 : 6).map(function (k) { var tm = K.team(s, k.team_id); return '<li><i>' + k.no + '</i>' + crest(tm, 'sm') + esc(tm.name) + '</li>'; }).join('') + '</ol>' : '';
  }
  /* The history (owner, 2026-12-27: "an easy way to see what happened in the other rounds"): every pick and trade, the last one first, by
   * round. A tap on a badge keeps one team. My picks are marked, with a line over the last one: what is above it is new since my turn. */
  var newer = function () { if (!V.team || s.draft.status !== 'live' || sim.mode === 'all') return 0; var l = K.events(s).filter(function (e) { return e.pick; }), i = l.findIndex(function (e) { return e.pick.team_id === V.team; }); return i < 0 ? l.length : i; };
  function histView() {
    var ev = K.events(s), one = K.one(s.teams, V.hist), fresh = newer(), said = !!one || !fresh, last = null, why = {}; sim.acts.forEach(function (x) { if (x[0] === 'p' && x[3]) why[x[1]] = x[3]; });
    var chip = function (id, label, name) { return '<button type="button" data-a="hist" data-v="' + id + '" aria-pressed="' + ((one ? one.id : 0) === id) + '"' + (name ? ' aria-label="' + esc(name) + '" title="' + esc(name) + '"' : '') + '>' + label + '</button>'; };
    var row = function (e) {
      if (e.trade) { var g = K.trade(s, e.trade), v = function (z) { return '<b>' + esc(z.team.name) + '</b> ' + esc(t('gives') + ' : ' + (give(z).join(', ') || t('nothing'))); }; return '<li class="dc-hx"><i aria-hidden="true">⇄</i>' + crest(g[0].team) + '<div><b>' + esc(t('trade')) + '</b><small>' + v(g[0]) + '<br>' + v(g[1]) + '</small></div>' + crest(g[1].team) + '</li>'; }
      var k = e.pick, tm = K.team(s, k.team_id), p = K.player(s, k.person_id), my = k.team_id === V.team && sim.mode !== 'all';
      return '<li' + tc(tm) + (my ? ' class="dc-hm"' : '') + (p ? opens(p) : '') + '><i>' + k.no + '</i>' + crest(tm) + '<div><b>' + esc(p ? p.name : t('passed')) + '</b><small>' + esc([tm.name, p && sexTxt(p), p && why[p.id] && whyTxt(why[p.id], p, small() ? 1 : 2)].filter(Boolean).join(' · ')) + '</small></div>' + (p ? '<em>' + esc(money(p.salary)) + '</em>' + infoBtn(p) : '') + '</li>';
    };
    var out = '', all = ev.filter(function (e) { return !one || (e.trade ? e.trade.a === one.id || e.trade.b === one.id : e.pick.team_id === one.id); });
    all.forEach(function (e, i) {
      var r = e.pick ? e.pick.round : (all.slice(i).filter(function (x) { return x.pick; })[0] || { pick: { round: 0 } }).pick.round;   // a trade is in the round of the pick before it
      if (r !== last) { out += (last == null ? '' : '</ol>') + '<h3>' + esc(r ? t('round') + ' ' + r : t('h_before')) + '</h3><ol class="dc-hi">'; last = r; }
      if (!said && e.pick && e.pick.team_id === V.team) { said = true; out += '<li class="dc-hn">▲ ' + esc(t('h_since', { n: fresh })) + '</li>'; }
      out += row(e);
    });
    return '<div class="dc-hf" role="group" aria-label="' + esc(t('teams')) + '">' + chip(0, esc(t('h_all'))) + s.teams.map(function (tm) { return chip(tm.id, crest(tm, 'sm'), tm.name); }).join('') + '</div>' + (out ? '<div class="dc-hist">' + out + '</ol></div>' : '<p class="dn-note dc-pad">' + esc(t('noneYet')) + '</p>');
  }
  /* The name of the history tab, with the number of picks made since my last one. */
  var histTab = function () { var n = newer(); return esc(t('picks')) + (n ? ' <em>' + n + '</em>' : ''); };
  function captain() {
    var d = s.draft, cur = K.current(s), rev = K.pick(s, d.reveal), live = d.status === 'live', k = live && (rev || cur), tm = k && K.team(s, k.team_id), p = rev && K.player(s, rev.person_id), kick = k && t('slot', { r: k.round, n: k.no });
    var top = '<div class="dc-l1">' + (tm ? crest(tm, 'lg') : logo()) + '<p><small>' + esc(!k ? s.league.name + ' · ' + s.season.name : p ? kick + ' · ' + tm.name + ' ' + t('selects') : t('onClock') + ' · ' + kick) + '</small><b>' + esc(!k ? t(d.status === 'done' ? 'done' : live ? 'allMade' : 's_t') : p ? p.name : tm.name) + '</b></p>' + (small() ? '' : tools()) + '</div>';
    var told = !flash ? '' : '<div class="dn-told" role="status"><b>' + esc(t('trade')) + '</b>' + K.trade(s, flash).map(function (x) { return '<span>' + esc(x.team.name + ' ' + t('gives') + ' : ' + (give(x).join(', ') || t('nothing'))) + '</span>'; }).join('') + '</div>';
    if (sim.start) return '<header class="dc-top">' + top + '</header>' + simStart();
    if (!small()) return '<header class="dc-top">' + top + simLine() + '</header>' + told + '<div class="dc-cols"><section class="dc-box dc-my" data-scr="mine">' + myTeam() + '</section><section class="dc-box dc-mid" data-scr="' + (V.tab === 'picks' ? 'picks' : 'pool') + '"><div class="dc-two">' + ['pool', 'picks'].map(function (k) { return '<button type="button" data-a="tab" data-v="' + k + '" aria-pressed="' + ((V.tab === 'picks') === (k === 'picks')) + '">' + (k === 'picks' ? histTab() : esc(t(k))) + '</button>'; }).join('') + '</div>' + (V.tab === 'picks' ? histView() : poolView()) + '</section><section class="dc-box" data-scr="teams">' + teamsView() + upNext() + '</section></div>';
    var TABS = [['pool', '☰', 'pool'], ['mine', '★', 'myTeam'], ['teams', '▦', 'teams'], ['picks', '↺', 'picks']];
    return '<header class="dc-top">' + top + myLine() + simLine() + told + '</header><div class="dc-body" data-scr="' + V.tab + '">' + (V.tab === 'mine' ? myTeam() + tools() : V.tab === 'teams' ? teamsView() + upNext() : V.tab === 'picks' ? histView() : poolView()) + '</div>' +
      '<nav class="dc-tabs">' + TABS.map(function (x) { return '<button type="button" data-a="tab" data-v="' + x[0] + '" aria-pressed="' + (V.tab === x[0]) + '"><i aria-hidden="true">' + x[1] + '</i>' + (x[0] === 'picks' ? histTab() : esc(t(x[2]))) + '</button>'; }).join('') + '</nav>';
  }

  /* ---------- one player in full ----------
   * A window over the captains' view: last season in every league, the playoffs, every game. It is outside of <main>, so a pick that comes in
   * does not close it. On a phone it comes from the bottom and leaves the clock and my turn in sight; the Back button closes it. The data is one
   * file of the build (data/player-stats.json, the public stats with our ids), asked once, when the first window opens. */
  var info = null, STATS = null, sum = function (l, i) { return l.reduce(function (a, x) { return a + (x[i] || 0); }, 0); };
  function statTable(rows, g, total) {   // rows: [label, line, teams]
    var cols = g ? [['GP', 'gp'], ['W', 'w'], ['Lo', 'l'], ['T', 't'], ['GAA', K.gaa], ['SO', 'so']] : [['GP', 'gp'], ['G', 'g'], ['A2', 'a'], ['P', 'p'], ['perG', function (x) { return x.gp ? x.p / x.gp : null; }], ['PIM', function (x) { return Math.round(x.pim / 60); }]];
    var all = total && rows.length > 1 ? rows.reduce(function (a, r) { Object.keys(r[1]).forEach(function (k) { a[k] = (a[k] || 0) + r[1][k]; }); return a; }, {}) : null;
    var tr = function (label, x, cls) { return '<tr' + (cls || '') + '><th scope="row">' + label + '</th>' + cols.map(function (c) { var v = typeof c[1] === 'function' ? c[1](x) : x[c[1]]; return '<td' + (c[0] === 'P' || c[0] === 'GAA' ? ' class="dc-key"' : '') + '>' + esc(c[0] === 'GAA' || c[0] === 'perG' ? avg(v) : v == null ? '—' : v) + '</td>'; }).join('') + '</tr>'; };
    return '<table class="dc-st"><thead><tr><th>' + esc(t('league')) + '</th>' + cols.map(function (c) { return '<th scope="col">' + esc(t(c[0])) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return tr(r[0], r[1]); }).join('') + (all ? tr(esc(t('total')), all, ' class="dc-tot"') : '') + '</tbody></table>';
  }
  /* First in the window: the value, the rank, and the seasons it is made of, each with what it counts for. */
  var dec = function (v) { return v == null || !isFinite(v) ? '—' : v.toFixed(2); }, lgName = function (k) { return D.leagues[k] || k; }, LINES = { s: ['g', 'a', 'p', 'pim'], g: ['w', 'l', 't', 'ga', 'so'] };
  /* The careers of a player at a position: { y: the season, lg, k: what a game counts for, po, exp, gp, …the line }, this league first in each season. */
  var rowsOf = function (p, pos) { return ((D.who[p.id] || {}).rows || []).filter(function (r) { return r[2] === pos; }).map(function (r) { var o = { y: r[0], lg: r[1], k: r[3], po: r[4], exp: r[5], gp: r[6] }; LINES[pos].forEach(function (n, i) { o[n] = r[7 + i]; }); return o; }).sort(function (a, b) { return a.y - b.y || (b.lg === s.league.slug) - (a.lg === s.league.slug) || b.k - a.k; }); };
  var poTxt = function (r) { return r.po ? ' · ' + t('v_po', { n: r.po }) : ''; };
  /* The last row gives the value: the player's number ÷ the average (a goalie: the average ÷ their number). */
  function rankBox(p) {
    var m = M.marks(real)[p.id], g = p.pos === 'g', rows = rowsOf(p, p.pos), key = g ? 'ga' : 'p'; if (!m || !D.seasons.length) return ''; if (!rows.length) return '<p class="dn-note dc-pad">' + esc(t('v_none')) + '</p>';
    var all = real.players.filter(function (q) { return K.group(q) === K.group(p) && placeOf(q); }).length, tr = function (h, gp, a, b, k, c) { return '<tr' + (c || '') + '><th scope="row">' + h + '</th><td>' + gp + '</td><td class="dc-key">' + dec(a) + '</td><td>' + dec(b) + '</td><td>' + k + '</td></tr>'; };
    var tot = rows.reduce(function (a, r) { a.gp += r.gp; a.w += r.k * r.gp; a.x += r.k * r[key]; a.e += r.k * r.exp; return a; }, { gp: 0, w: 0, x: 0, e: 0 });
    return (m.v == null ? '<p class="dn-note dc-pad">' + esc(t('v_few', { min: D.rule.min })) + '</p>' : '<div class="ds-v"><b>' + m.v + '</b><p><strong>' + esc(t('val') + ' · ' + sexTxt(p) + ' ' + t('v_on', { n: all })) + '</strong><small>' + esc(t('v_vs')) + '</small></p></div>') +
      '<table class="dc-st ds-mk"><thead><tr><th></th><th scope="col">' + esc(t('GP')) + '</th><th scope="col">' + esc(t(g ? 'GAA' : 'perG')) + '</th><th scope="col">' + esc(t('v_avg')) + '</th><th scope="col">' + esc(t('v_k')) + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return tr(esc(lgName(r.lg)) + '<small>' + esc(D.seasons[r.y] + poTxt(r)) + '</small>', r.gp, r[key] / r.gp, r.exp / r.gp, esc(pct(r.k))); }).join('') + (m.v != null ? tr(esc(t('v_all', { n: D.rule.add })), tot.gp, (tot.x + D.rule.add * tot.e / tot.w) / (tot.w + D.rule.add), tot.e / tot.w, '', ' class="dc-tot"') : '') + '</tbody></table>' +
      '<details class="ds-how"><summary>' + esc(t('howB')) + '</summary>' + howBody() + '</details>';
  }
  var howBody = function () { return window.LDValue.how({ lang: lang, rule: D.rule, seasons: D.seasons, side: D.side, league: real.league.name, rank: true }); };
  /* The same explanation in a window of its own (the first page and the list open it). */
  function openHow() {
    if (info) return; var from = document.activeElement, box = document.createElement('div'); info = { box: box, id: 0, trade: true };
    box.className = 'dn dc-inf'; box.innerHTML = '<section class="dc-inf-b" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="dc-inf-t"><header><div><h2 id="dc-inf-t">' + esc(t('how')) + '</h2></div><button type="button" data-x aria-label="' + esc(t('close')) + '" title="' + esc(t('close')) + '">✕</button></header><div class="dc-inf-c">' + howBody() + '</div></section>';
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-x]')) { closeInfo(); if (from && from.isConnected) from.focus({ preventScroll: true }); } }); showBox(box, -1);
  }
  /* The seasons before the one of the stats file: goals, assists, wins. */
  function oldBox(p) {
    return (p.pos === 'g' ? ['g', 's'] : ['s', 'g']).map(function (pos) {
      var g = pos === 'g', rows = rowsOf(p, pos).filter(function (r) { return !p.more || D.seasons[r.y] !== real.stats_season; }).map(function (r) { return [esc(lgName(r.lg)) + '<small>' + esc(D.seasons[r.y] + poTxt(r)) + '</small>', r]; });
      return rows.length ? '<h3>' + esc(t('olds') + (p.pos !== pos ? ' · ' + t(g ? 'g1' : 's1') : '')) + '</h3>' + statTable(rows, g, true) : '';
    }).join('');
  }
  function infoBody(p) {
    var top = rankBox(p) + oldBox(p), say = function (k) { return top + '<p class="dn-note dc-pad">' + esc(t(k)) + '</p>'; }; if (!p.more) return top || say('noStats'); if (STATS === 'bad') return say('noInfo'); if (!STATS) return say('loading');
    var w = STATS.who[p.site_id]; if (!w) return top || say('noStats');
    var mine = function (a, b) { return (b[0] === s.league.slug) - (a[0] === s.league.slug); }, lg = function (k) { return STATS.leagues[k] || { name: lgName(k), teams: {}, url: '' }; }, st = w.st.slice().sort(mine), many = {}, out = rankBox(p);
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
    out += oldBox(p);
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
  var warns = function (issues) { return '<ul class="dc-warn" role="alert">' + issues.map(function (x) { var v = Object.assign({}, x); if (x.k === 'short') v.what = ['m', 'f', 'g'].filter(function (g) { return x[g]; }).map(function (g) { return t('w_n' + g, { n: x[g] }); }).join(' + '); return '<li>' + (x.who ? '<b>' + esc(x.who) + '</b> · ' : '') + esc(t('w_' + x.k, v)) + '</li>'; }).join('') + '</ul>'; };
  /* What the window shows under the player: the button to send them, or the question with what the team is after this pick. */
  function askBody(p) {
    var tm = mineTm(), cur = K.current(s); if (!tm || !cur) return '';
    var then = K.roster(s, tm.id).concat([p]), pay = K.payroll(then), bad = K.would(s, p.id, tm.id, cur.id);
    return '<div class="dc-ask"' + tc(tm) + '>' + crest(tm, 'lg') + '<p><small>' + esc(t('afterP')) + '</small><b>' + esc(s.cap == null ? money(pay.total) : t('ofCap', { v: money(pay.total), c: money(s.cap) })) + '</b><span>' + hfg(K.count(then)) + '</span></p></div>' +
      (bad.length ? warns(bad) : '') + '<p class="dn-note dc-pad">' + esc(t(stops(p).length ? 'askNo' : 's_askP')) + '</p>';
  }
  function foot() {
    if (!info || info.trade) return; var p = K.player(s, info.id), can = p && !p.team_id && canSend(), f = info.box.querySelector('footer'), out = '';
    if (info.ask) out = '<button type="button" class="dc-no" data-x>' + esc(t('cancel')) + '</button><button type="button" class="dc-go" data-send' + (can && !stops(p).length ? '' : ' disabled') + '>' + esc(t('send')) + '</button>';
    else if (can) out = '<button type="button" class="dc-go" data-ask>' + esc(t('submitThis')) + '</button>';
    if (f.innerHTML !== out) { f.innerHTML = out; f.hidden = !out; }
  }
  function toAsk(p) { info.ask = true; info.box.querySelector('.dc-inf-c').innerHTML = askBody(p); info.box.firstChild.classList.add('dc-inf-ask'); foot(); info.box.querySelector('[data-send]').focus({ preventScroll: true }); }
  function openInfo(id, asking) {
    var p = K.player(s, id); if (!p || (!hasInfo(p) && !asking) || info) return;
    var tm = p.team_id && K.team(s, p.team_id), from = document.activeElement, box = document.createElement('div'); info = { box: box, id: id, from: from && from.getAttribute('data-a') === 'info' };
    box.className = 'dn dc-inf'; box.innerHTML = '<section class="dc-inf-b" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="dc-inf-t"><header>' + (tm ? crest(tm) : '') + '<div><h2 id="dc-inf-t">' + esc(p.name) + '</h2><p>' + esc([sexTxt(p), p.rank ? t('ranked', { r: p.rank }) : '', p.salary != null ? money(p.salary) : '', tm ? tm.name : ''].filter(Boolean).join(' · ')) + '</p></div><button type="button" data-x aria-label="' + esc(t('close')) + '" title="' + esc(t('close')) + '">✕</button></header><div class="dc-inf-c">' + (asking ? '' : infoBody(p)) + '</div><footer hidden></footer></section>';
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('[data-x]')) closeInfo();
      else if (e.target.closest('[data-ask]')) toAsk(p);
      else if (e.target.closest('[data-send]')) { closeInfo(); V.q = ''; simPick(p.id); } });
    showBox(box, id); if (asking) { toAsk(p); return; } foot();
    if (!p.more || (STATS && STATS !== 'bad')) return;
    STATS = null; var fill = function () { if (info && info.box === box) box.querySelector('.dc-inf-c').innerHTML = infoBody(p); };
    fill(); getStats(fill);
  }
  function getStats(then) { fetch('/data/player-stats.json').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (d) { STATS = d; then(); }).catch(function () { STATS = 'bad'; then(); }); }
  function showBox(box, id) { document.body.appendChild(box); main.inert = bar.inert = !small();   // on a phone the window covers the page: nothing to switch off, and nothing to switch on again
    box.firstChild.focus({ preventScroll: true }); history.pushState({ info: id }, ''); }
  function closeInfo(back) {
    if (!info) return; var i = info; info = null; i.box.remove(); main.inert = bar.inert = false;
    if (i.from) { var b = main.querySelector('button[data-a="info"][data-v="' + i.id + '"]'); if (b) b.focus({ preventScroll: true }); }
    if (!back && history.state && history.state.info) history.back();
    simNext();
  }
  window.addEventListener('popstate', function () { closeInfo(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeInfo(); });

  /* ---------- the simulation (owner, 2026-12-27) ----------
   * engine.js makes the state (s) from what the server gave (real) and the steps; the pages above draw it. The band at the top is always there. */
  var sim = null, real = null, simT = 0, bar = document.createElement('div');   // sim: { start } or { mode, team, order, acts }, with view, show, ret (the page only)
  bar.className = 'dn ds-bar'; bar.hidden = true; document.body.insertBefore(bar, main);
  var myKey = function () { return 'ldhml-sim-team-' + real.draft.id; };
  var simKey = function () { return 'ldhml-draft-sim-' + real.draft.id; };
  var simSaved = function () {   // the one of this device, when its teams are still there
    try { var x = JSON.parse(store(simKey())), ok = function (id) { return !!K.one(real.teams, id); }; return x && x.order.length && x.order.every(function (k) { return ok(k[1]); }) && (x.mode === 'all' || ok(x.team)) ? { mode: x.mode, team: x.team, order: x.order, acts: x.acts } : null; } catch (e) { return null; }
  };
  /* Which page shows is not a choice, it follows the draft (owner, 2026-12-28: "a very fun draft day style experience"): my turn = the players; anything
   * else = the big screen, one pick after the other, then the teams at the end. look: the captain went to the players while the others pick (until
   * their turn); back: the same after the last pick. */
  function simSync() {
    if (sim.start) { s = real; return; }
    s = M.build(real, sim, sim.show); var over = s.draft.status === 'done', my = M.mine(s, sim); if (my) sim.look = false;
    s.view = sim.view = (over ? sim.back : (my && !flash) || sim.look) ? 'captain' : 'screen';
    var c = K.current(s); V.team = sim.mode === 'one' ? sim.team : c && !s.draft.reveal ? c.team_id : V.team;
  }
  var turnedAt = 0;   // when the page changed: the second tap of a double tap does not skip the pick that has just come
  function simDraw() { var was = sim.view; store(simKey(), JSON.stringify({ mode: sim.mode, team: sim.team, order: sim.order, acts: sim.acts })); simSync(); if (was !== sim.view && sim.view === 'captain' && M.mine(s, sim)) V.tab = 'pool'; draw(); if (was !== sim.view) { toTop(); turnedAt = Date.now(); } simNext(); }
  function simStart() {
    var saved = simSaved(), o = M.order(real), tm = mineTm(), go = function (v) { return '<li><button type="button" data-a="sim-go" data-v="' + v + '"' + (v === 'one' && !tm ? ' disabled' : '') + '><b>' + esc(t('s_' + v)) + '</b><small>' + esc(t(v === 'one' && !tm ? 's_team' : 's_' + v + 'P')) + '</small></button></li>'; };
    return '<section class="dc-who ds-start"><h1>' + esc(t('s_t')) + '</h1><p>' + esc(t('s_p')) + '</p>' + (saved ? '<p><button type="button" class="dc-go" data-a="sim-on">' + esc(t('s_goOn')) + '</button></p>' : '') + '<div>' + pickTeam() + '</div><ul>' + go('one') + go('all') + '</ul>' +
      '<p class="dn-note">' + esc(t('s_both')) + '</p><p class="dn-note"><b>' + esc(t('s_facts', { t: real.teams.length, p: K.pool(real).length, r: o.reduce(function (a, k) { return Math.max(a, k[0]); }, 0) })) + '</b><br>' + esc(t(M.snake(real) ? 's_snake' : 's_order')) + (real.cap == null ? '<br>' + esc(t('s_noCap')) : '') + '</p>' + (D.seasons.length ? '<p class="dn-note">' + esc(t('s_place')) + ' ' + howBtn() + '</p>' : '') + '</section>';
  }
  /* Why a player is a good pick, in words: the keys come from engine.js (ranked); a simulation kept on the device can have an old key: left out. */
  var whyTxt = function (list, p, max) { return (list || []).filter(function (y) { return STR.fr['y_' + y[0]]; }).slice(0, max || 9).map(function (y) { return t('y_' + y[0], { v: avg(y[1]), i: y[1], m: money(y[1]), n: y[2] }); }).join(' · '); };
  /* What I could pick, on my turn: one player per group that the team needs. Closed with one tap. */
  function simSug() {
    if (sim.start || !M.mine(s, sim)) return ''; var l = M.suggest(s); if (!l.length) return '';
    return '<details class="ds-sug" data-sug' + (V.noSug ? '' : ' open') + '><summary title="' + esc(t('s_sugP')) + '">✦ ' + esc(t('s_sug')) + '</summary><ul class="dc-pl">' + l.map(function (x) { return '<li' + opens(x.p) + '><span class="dc-sal">' + esc(money(x.p.salary)) + '</span><div><b>' + esc(x.p.name) + '</b><small>' + esc(sexTxt(x.p) + ' · ' + whyTxt(x.why, x.p, small() ? 2 : 9)) + '</small></div><p>' + subBtn(x.p) + '</p>' + infoBtn(x.p) + '</li>'; }).join('') + '</ul></details>';
  }
  /* The line under the header: what to do on my turn, else the last pick and why. */
  function simLine() {
    var k = K.made(s).slice(-1)[0], p = k && K.player(s, k.person_id), txt = s.draft.status === 'done' ? t('s_over') : M.mine(s, sim) ? t('chooseNow') : k ? t('s_took', { n: k.no, t: K.team(s, k.team_id).abb, p: p ? p.name : '?' }) : t('s_first');
    var last = sim.acts[sim.acts.length - 1], why = p && last && last[0] === 'p' && s.draft.status !== 'done' && !M.mine(s, sim) ? [money(p.salary), whyTxt(last[3], p, 2)].filter(Boolean).join(' · ') : '';
    return '<div class="dc-sent dc-todo ds-line"><p>' + esc(txt) + (why ? '<small>' + esc(why) + '</small>' : '') + '</p>' + (s.draft.status === 'done' ? '' : '<button type="button" data-a="sim-mode" title="' + esc(t('s_mL')) + '">' + esc(t('s_m_' + sim.mode)) + ' <span aria-hidden="true">⇅</span></button>') + '</div>';
  }
  function simBar() {
    html.classList.toggle('dc-simon', !!sim); bar.hidden = !sim; if (!sim) return;
    var b = function (k, icon, label, dis, cls) { return '<button type="button" data-s="' + k + '"' + (cls ? ' class="' + cls + '"' : '') + (dis ? ' disabled' : '') + '><i aria-hidden="true">' + icon + '</i>' + esc(t(label)) + '</button>'; }, out = '';
    if (!sim.start) {
      var over = s.draft.status === 'done', my = M.mine(s, sim), scr = sim.view === 'screen', undo = b('undo', '↶', 's_undo', !M.canUndo(sim)), view = b('view', scr ? '☰' : '▣', scr ? 's_back' : 's_screen');
      var skip = b('skip', '»', sim.mode === 'all' || K.turnIn(s, sim.team) != null ? 's_skip' : 's_end');
      out = '<div class="ds-act">' + undo + (over ? view : my && !scr ? b('trade', '⇄', 's_trade') + b('auto', '✦', 's_auto') : scr ? view + b('next', '›', 's_next') + skip : b('trade', '⇄', 's_trade') + view + skip) + '</div>';
    }
    out = '<p class="ds-t"><b>' + esc(t('s_t')) + '</b><span>' + esc(t(began ? 's_began' : 's_none')) + '</span></p>' + (began ? '<a class="ds-join" href="' + esc(realUrl()) + '">' + esc(t('s_join')) + '</a>' : '') + out + '<div class="ds-end">' + (sim.start ? '' : '<button type="button" data-s="new">' + esc(t('s_new')) + '</button>') + (began ? '' : '<a href="' + esc(realUrl()) + '">' + esc(t('s_exit')) + '</a>') + '</div>';
    bar.className = 'dn ds-bar' + (began ? ' ds-began' : '') + (sim.start ? ' ds-first' : '');
    if (bar.was !== out) { var f = document.activeElement, k = f && bar.contains(f) && f.getAttribute('data-s'); bar.innerHTML = bar.was = out; if (k && (f = bar.querySelector('[data-s="' + k + '"]'))) f.focus(); }
    html.style.setProperty('--sb', bar.offsetHeight + 'px');
  }
  /* The page plays by itself: a pick stays on the big screen a few seconds, then the next team is on the clock, then its pick, until my turn. It
   * waits while a window is open. "Suivant" or a tap on the big screen: at once. */
  var PACE = { pick: 3600, clock: 1200, pickS: 2600, clockS: 800, list: 900, trade: 6000 };   // S: no movement, so the name is there at once
  function simNext() {
    clearTimeout(simT); if (!sim || sim.start || info || flash || s.draft.status === 'done') return;
    var shown = !!s.draft.reveal, slow = enters() ? '' : 'S'; if (!shown && M.mine(s, sim)) return;
    simT = setTimeout(function () { if (document.hidden) simNext(); else simStep(); }, sim.view !== 'screen' ? PACE.list : PACE[(shown ? 'pick' : 'clock') + slow]);
  }
  function simStep() {
    if (flash) { showTrade(); simDraw(); } else if (s.draft.reveal) { sim.show = false; simDraw(); } else if (!M.mine(s, sim)) simAuto(1);
  }
  function simAct(a) { sim.acts.push(a); sim.show = !sim.look; simDraw(); }
  function simAuto(byPage) { var x = M.choose(s); if (x) simAct(['p', x.p.id, byPage, x.why]); }
  function simPick(id) { if (M.mine(s, sim)) simAct(['p', id, 0]); }
  function simSkip() { for (sim.show = false, simSync(); s.draft.status !== 'done' && !M.mine(s, sim); simSync()) { var x = M.choose(s); sim.acts.push(['p', x.p.id, 1, x.why]); } simDraw(); }
  /* A trade between any two teams: a tick on what each one gives. */
  function simTrade() {
    if (info || s.draft.status === 'done') return; var side = { a: mineTm() ? V.team : s.teams[0].id }, on = {}, box = document.createElement('div'); clearTimeout(simT); if (s.draft.reveal) { sim.show = false; simSync(); draw(); }
    side.b = s.teams.filter(function (x) { return x.id !== side.a; })[0].id; info = { box: box, id: 0, trade: true }; box.className = 'dn dc-inf';
    box.innerHTML = '<section class="dc-inf-b" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="dc-inf-t"><header><div><h2 id="dc-inf-t">' + esc(t('s_trade')) + '</h2><p>' + esc(t('s_tP')) + '</p></div><button type="button" data-x aria-label="' + esc(t('close')) + '">✕</button></header><div class="dc-inf-c"></div><footer><button type="button" class="dc-no" data-x>' + esc(t('cancel')) + '</button><button type="button" class="dc-go" data-do>' + esc(t('s_do')) + '</button></footer></section>';
    var has = function (z) { var tm = side[z]; return { p: K.tradable(s, tm), k: s.picks.filter(function (k) { return k.team_id === tm && !K.used(k); }) }; }, ids = function (z, w) { return has(z)[w].map(function (x) { return x.id; }).filter(function (id) { return on[w + id]; }); };
    var col = function (z) {
      var h = has(z), row = function (k, a, b) { return '<label><input type="checkbox" data-on="' + k + '"' + (on[k] ? ' checked' : '') + '> <span>' + esc(a) + '</span><em>' + esc(b) + '</em></label>'; };
      return '<div class="ds-col"><select data-side="' + z + '" aria-label="' + esc(t('teams')) + '">' + s.teams.map(function (x) { return '<option value="' + x.id + '"' + (x.id === side[z] ? ' selected' : '') + (x.id === side[z === 'a' ? 'b' : 'a'] ? ' disabled' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select><p class="dn-note">' + esc(t('gives')) + '</p>' +
        h.p.map(function (p) { return row('p' + p.id, p.name, money(p.salary)); }).join('') + h.k.map(function (k) { return row('k' + k.id, t('slot', { r: k.round, n: k.no }), ''); }).join('') + (h.p.length + h.k.length ? '' : '<p class="dn-note">' + esc(t('s_noGive')) + '</p>') + '</div>';
    };
    var fill = function () {
      var c = box.querySelector('.dc-inf-c'), y = c.scrollTop, moves = {}, slots = {}; ids('a', 'p').forEach(function (id) { moves[id] = side.b; }); ids('b', 'p').forEach(function (id) { moves[id] = side.a; }); ids('a', 'k').forEach(function (id) { slots[id] = side.b; }); ids('b', 'k').forEach(function (id) { slots[id] = side.a; });
      var x = { a_players: ids('a', 'p'), b_players: ids('b', 'p'), a_slots: ids('a', 'k'), b_slots: ids('b', 'k') }, n = K.sizes(x), any = n[0] + n[1], bad = any ? K.after(s, moves, slots, null).reduce(function (a, x) { return a.concat(x.issues.map(function (i) { return Object.assign({ who: x.team.name }, i); })); }, []) : [], f = document.activeElement, fk = f && box.contains(f) && (f.getAttribute('data-on') || f.getAttribute('data-side'));
      c.innerHTML = '<div class="ds-cols">' + col('a') + col('b') + '</div>' + (any && n[0] !== n[1] ? '<p class="dc-pad" role="status"><b>' + esc(t('s_even', { a: n[0], b: n[1] })) + '</b></p>' : '') + (bad.length ? warns(bad) : ''); c.scrollTop = y; box.querySelector('[data-do]').disabled = !K.balanced(x) || K.tooMany(s, moves).length > 0; if (fk && (f = c.querySelector('[data-on="' + fk + '"],[data-side="' + fk + '"]'))) f.focus();
    };
    box.addEventListener('change', function (e) { var k = e.target.getAttribute('data-on'), z = e.target.getAttribute('data-side'); if (k) on[k] = e.target.checked; else if (z) { side[z] = Number(e.target.value); on = {}; } fill(); });
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.closest('[data-x]')) closeInfo();
      else if (e.target.closest('[data-do]')) { var a = ['t', side.a, side.b, ids('a', 'p'), ids('b', 'p'), ids('a', 'k'), ids('b', 'k')]; closeInfo(); sim.acts.push(a); sim.show = false; simSync(); queue = [sim.acts.length]; showTrade(); simDraw(); }
    });
    fill(); showBox(box, -1);
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-s]'), a = b && b.getAttribute('data-s'); if (!b || !sim || info) return;
    if (a === 'new') { clearTimeout(simT); clearTimeout(flashEnd); flash = null; sim = { start: true, view: 'captain' }; V.team = Number(store(myKey())) || 0; simSync(); draw(); toTop(); }
    else if (a === 'trade') simTrade();
    else if (a === 'auto') simAuto(0);
    else if (a === 'next') simStep();
    else if (a === 'skip') { clearTimeout(flashEnd); flash = null; simSkip(); }
    else if (a === 'undo') { clearTimeout(flashEnd); flash = null; if (M.undo(sim)) { sim.show = sim.back = false; simDraw(); } }
    else if (a === 'view') { if (s.draft.status === 'done') sim.back = !sim.back; else sim.look = !sim.look; sim.show = false; simDraw(); }
  });

  /* ---------- no key: the captains' code. The real draft has started: the way to it ---------- */
  var kept = function (v) { return '<div class="dh-in"><h1 class="dh-t">' + esc(t('s_t')) + '</h1><section>' + v + '</section><div class="dn-tools"><button type="button" data-a="lang">' + (lang === 'fr' ? 'EN' : 'FR') + '</button></div></div>'; };
  function homePage() {
    document.title = t('s_t') + ' | LDHML'; main.className = 'dn dn-captain dh';
    main.innerHTML = kept(home.closed ? '<p>' + esc(t('s_closed')) + '</p><a class="dh-b" href="' + esc(realUrl()) + '">' + esc(t('s_real')) + '</a>' :
      '<p>' + esc(t('codeP')) + '</p><form data-code><input data-c inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]*" aria-label="' + esc(t('codeL')) + '" value="' + esc(home.val || '') + '"><button class="dc-go"' + (home.busy ? ' disabled' : '') + '>' + esc(t('enter')) + '</button></form>' + (home.err ? '<p class="dn-msg dc-err" role="alert">' + esc(t(home.err)) + '</p>' : ''));
  }
  function goHome(o) { home = o; s = sim = null; draw(); }
  function enterCode(v) {
    if (home.busy) return; home.val = v; home.busy = true; home.err = ''; draw();
    fetch('/api/public/draft/code', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: v }) }).then(function (r) { return r.status === 404 ? {} : r.ok ? r.json() : Promise.reject(); }).then(function (d) {
      if (d.key) { location.hash = d.key; return; }   // the page starts again with the key
      home.busy = false; home.err = 'codeBad'; home.val = ''; draw(); main.querySelector('[data-c]').focus();
    }).catch(function () { home.busy = false; home.err = 'net'; draw(); });
  }

  /* ---------- drawing and data ---------- */
  var onScr = '';
  // the search line sticks right under the bar: its height can change at any time (the fonts, the clock, the phone turns), so it is watched
  function barH() { var hd = main.querySelector('.dc-top'); if (hd) main.style.setProperty('--top', hd.offsetHeight + 'px'); }
  var barRo = window.ResizeObserver ? new ResizeObserver(barH) : null;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   // the page keeps its place itself: the browser must not move it when a window closes
  function draw() {
    main.setAttribute('data-ready', '1');   // shared/guard.js: the page started
    document.documentElement.lang = lang; simBar();
    if (home) { homePage(); return; }
    if (!s) { main.className = 'dn'; main.innerHTML = '<p class="dn-msg">' + esc(t(lost ? 'net' : 'loading')) + '</p>'; return; }
    document.title = t('s_t') + ' | ' + s.league.name;
    var f = document.activeElement, fk = f && main.contains(f) && f.getAttribute('data-f'), at = fk && f.tagName === 'INPUT' && f.type !== 'checkbox' ? f.selectionStart : null, hk = (main.querySelector('.dn-hero') || document.body).getAttribute('data-k');
    main.className = 'dn dn-' + s.view + ' dn-st-' + s.draft.status + (moves() ? ' dn-move' : '');
    var at2 = {}; [].forEach.call(main.querySelectorAll('[data-scr]'), function (n) { at2[n.getAttribute('data-scr')] = n.scrollTop; });   // each column keeps its place
    var page = (s.view === 'captain' ? captain() : screen()), was = moves() && main.querySelector('.dn-scene') ? places() : null;
    if (s.view === 'captain') putList(page); else put(page);
    var bd = main.querySelector('.dc-body'), now = bd ? bd.getAttribute('data-scr') : ''; barH(); if (barRo) { barRo.disconnect(); var hd = main.querySelector('.dc-top'); if (hd) barRo.observe(hd); }
    if (now !== onScr) { onScr = now; if (bd) toTop(); }   // another part of the page starts at its top; the same part keeps its place
    [].forEach.call(main.querySelectorAll('[data-scr]'), function (n) { var y = at2[n.getAttribute('data-scr')] || 0; if (n.scrollTop !== y) n.scrollTop = y; });
    var h = main.querySelector('.dn-hero'); if (was) slide(was); if (enters() && h && h.getAttribute('data-k') !== hk) enter(h, was || {});   // a new moment comes in with a movement; a refresh of the same one does not
    if (fk) { var n = main.querySelector('[data-f="' + fk + '"]'); if (n) { n.focus({ preventScroll: true }); if (at != null && n.setSelectionRange) n.setSelectionRange(at, at); } }
    foot();
  }
  /* ---------- the movements of the big screen (owner, 2026-12-27) ----------
   * Short, and only when something changes. Nothing depends on them: with no animation the page is the same. They play even when the
   * computer asks for less motion (Windows with its effects off, as on many projector laptops): it is a show; the button ✦ stops them. */
  var EASE = 'cubic-bezier(.2, .8, .2, 1)', BACK = 'cubic-bezier(.3, 1.35, .5, 1)';
  var moves = function () { return !!s && s.view === 'screen' && !small() && !!main.animate && store('ldhml-sim-still') !== '1'; };
  /* On a phone (the simulation only): a new moment comes in with a movement too, but nothing flies or slides, and a phone that asks for less motion has none. */
  var enters = function () { return moves() || (!!s && s.view === 'screen' && small() && !!main.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)); };
  var play = function (el, from, ms, delay, ease) { return el && el.animate(from, { duration: ms, delay: delay || 0, easing: ease || EASE, fill: 'backwards' }); };
  /* On a phone the box of the list stays the same one, so a pick that comes in does not stop a finger that scrolls. */
  function putList(page) {
    var a = main.querySelector('.dc-body'), box = document.createElement('div'), b; box.innerHTML = page; b = box.querySelector('.dc-body');
    if (!a || !b || a.getAttribute('data-scr') !== b.getAttribute('data-scr')) { main.innerHTML = page; return; }
    [].slice.call(main.children).forEach(function (n) { if (n !== a) main.removeChild(n); });
    while (box.firstChild !== b) main.insertBefore(box.firstChild, a);
    while (b.nextSibling) main.appendChild(b.nextSibling);
    a.innerHTML = b.innerHTML;
  }
  /* Only the parts that changed are replaced, so the others keep their pictures and their movement. */
  function put(html) {
    var box = document.createElement('div'); box.innerHTML = html;
    var a = main.querySelector('.dn-scene'), b = box.querySelector('.dn-scene'), src = function (x) { return [].map.call(x.children, function (n) { return n.outerHTML; }); }, next = b && src(b), same = a && b && a.className === b.className && a.children.length === b.children.length && main.children.length === box.children.length;
    if (!same) { main.innerHTML = ''; while (box.firstChild) main.appendChild(box.firstChild); }
    else [].slice.call(b.children).forEach(function (n, i) { if (a.src[i] !== next[i]) a.replaceChild(n, a.children[i]); });
    if (same) main.replaceChild(box.querySelector('.dn-tools'), main.querySelector('.dn-tools')); else a = main.querySelector('.dn-scene');
    if (a && next) a.src = next;
  }
  function places() { var o = {}; [].forEach.call(main.querySelectorAll('[data-m]'), function (n) { o[n.getAttribute('data-m')] = { r: n.getBoundingClientRect(), n: n }; }); [].forEach.call(main.querySelectorAll('[data-v]'), function (n) { o['v' + n.getAttribute('data-v')] = n.textContent; }); return o; }
  function slide(was) {
    var fresh = 0;
    [].forEach.call(main.querySelectorAll('[data-m]'), function (n) {
      var k = n.getAttribute('data-m'), o = was[k], r = n.getBoundingClientRect(); if (!r.width) return;
      if (!o) { if (k !== 'mega') play(n, [{ opacity: 0, transform: k[0] === 'u' ? 'translateX(60%)' : k[0] === 't' ? 'translateY(40%) scale(.6)' : 'translateX(-30%)' }, { opacity: 1, transform: 'none' }], 600, 150 + 60 * fresh++); return; }
      var dx = o.r.left - r.left, dy = o.r.top - r.top, z = o.r.width / r.width; if (Math.abs(dx) + Math.abs(dy) < 2 || !o.r.width) return;
      n.animate([{ transformOrigin: '0 0', transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + z + ')' }, { transformOrigin: '0 0', transform: 'none' }], { duration: k === 'mega' || k[0] === 't' ? 1100 : 700, easing: EASE });
    });
    [].forEach.call(main.querySelectorAll('[data-v]'), function (n) { var o = was['v' + n.getAttribute('data-v')]; if (o && o !== n.textContent) play(n, [{ backgroundColor: 'rgba(255, 154, 61, .75)' }, { backgroundColor: 'rgba(255, 154, 61, 0)' }], 2200, 500, 'ease-out'); });   // its players or its payroll changed
  }
  /* The tile of the next team flies from the row into the diamond. */
  function fly(was, hero) {
    var cur = K.current(s), o = cur && !s.draft.reveal && was['u' + cur.id], to = hero.querySelector('.dn-dia .crest'), img = o && o.n.querySelector('.crest'); if (!img || !to || !o.r.width) return false;
    var g = img.cloneNode(true), b = to.getBoundingClientRect(), w = b.width; g.className += ' dn-ghost'; g.style.width = w + 'px'; g.style.height = b.height + 'px'; g.style.left = b.left + 'px'; g.style.top = b.top + 'px'; document.body.appendChild(g);
    var z = Math.max(.12, o.r.height / b.height), dx = o.r.left + o.r.height / 2 - b.left - w / 2, dy = o.r.top + o.r.height / 2 - b.top - b.height / 2, end = function () { g.remove(); };
    var x = g.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + z + ')' }, { transform: 'translate(' + dx * .35 + 'px, ' + dy * .3 + 'px) scale(' + (z + .55) / 1.6 + ')', offset: .5 }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.5, 0, .2, 1)' }); x.onfinish = end; x.oncancel = end; setTimeout(end, 1500);
    play(to, [{ opacity: 0 }, { opacity: 0, offset: .97 }, { opacity: 1 }], 750, 0, 'linear');
    return true;
  }
  function enter(h, was) {
    var q = function (x) { return h.querySelector(x); }, all = function (x) { return [].slice.call(h.querySelectorAll(x)); }, C = 'translate(-50%, -50%)', trade = h.classList.contains('dn-is-trade'), flown = !trade && fly(was, h), t0 = flown ? 500 : 250;
    all('.dn-dia').forEach(function (n, i) { play(n, trade ? [{ opacity: 0, transform: 'translateX(' + (i ? 60 : -60) + '%)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], trade ? 800 : 500, 0, trade ? EASE : BACK); });
    if (!flown) all('.dn-dia .crest').forEach(function (n) { play(n, [{ opacity: 0, transform: C + ' scale(.3) rotate(-10deg)' }, { opacity: 1, transform: C }], 700, trade ? 350 : 150, BACK); });
    play(q('.dn-x'), [{ opacity: 0, transform: 'rotate(-180deg) scale(.2)' }, { opacity: 1, transform: 'none' }], 700, 500, BACK);
    play(q('.dn-band'), [{ clipPath: 'inset(-20% 50%)' }, { clipPath: 'inset(-20% 0)' }], 550, t0);
    play(q('.dn-k'), [{ opacity: 0, transform: 'translateY(60%)' }, { opacity: 1, transform: 'none' }], 450, t0 + 250);
    play(q('.dn-name small'), [{ opacity: 0, transform: 'translateX(-25%) skewX(10deg)' }, { opacity: 1, transform: 'none' }], 600, t0 + 400);
    play(q('.dn-name strong'), [{ opacity: 0, transform: 'translateX(18%) skewX(-14deg)' }, { opacity: 1, transform: 'none' }], 700, t0 + (h.classList.contains('dn-is-pick') ? 700 : 350));
    all('.dn-tiles span, .dn-mini span, .dn-clock, .dn-have li, .dn-kind, .dn-give li').forEach(function (n, i) { play(n, [{ opacity: 0, transform: 'translateY(50%)' }, { opacity: 1, transform: 'none' }], 450, t0 + (h.classList.contains('dn-is-pick') ? 1150 : 650) + 60 * i); });
  }
  /* A trade on the page, a few seconds. */
  function showTrade() {
    clearTimeout(flashEnd); flash = null;
    while (queue.length && !flash) flash = K.one(s.trades, queue.shift());
    if (flash) flashEnd = setTimeout(function () { showTrade(); simDraw(); }, PACE.trade);
  }
  /* Asked once: the players and the teams. Then one short question a minute: did the real draft start? */
  var logos = document.createElement('div');   // never on the page: the logos are loaded before the big screen needs them
  var lost = false, asked = 0, get = function (more) { return fetch('/api/public/sim?k=' + encodeURIComponent(key) + more).then(function (r) { if (r.status === 404) return { gone: true }; if (!r.ok) throw new Error('http'); return r.json(); }); };
  function load() {
    get('').then(function (d) {
      lost = false; if (d.gone) { valid = false; goHome({ err: 'codeBad' }); return; } if (d.closed) { goHome({ closed: true }); return; }
      real = d.state; if (d.who) D = d; M.use(D); asked = Date.now(); logos.innerHTML = real.teams.map(function (tm) { return L.crest({ abb: tm.abb, logo: tm.logo }, real.league.slug, 'lg'); }).join(''); V.team = Number(store(myKey())) || 0; if (!K.one(real.teams, V.team)) V.team = 0;
      sim = simSaved() || { start: true, view: 'captain' }; simSync(); draw(); toTop(); simNext();
    }).catch(function () { lost = true; draw(); setTimeout(load, 5000); });
  }
  function check() { if (!real || began || document.hidden || Date.now() - asked < 60000) return; asked = Date.now(); get('&check=1').then(function (d) { if (d.closed) { began = true; draw(); } }).catch(function () { /* the simulation needs no connection */ }); }
  setInterval(check, 5000); document.addEventListener('visibilitychange', check);

  /* The buttons of the big screen show when the mouse moves, then go: they never stay over a pick. */
  var idle = null, html = document.documentElement, seenMouse = function () { html.classList.add('dn-mouse'); clearTimeout(idle); idle = setTimeout(function () { html.classList.remove('dn-mouse'); }, 3000); };
  document.addEventListener('pointermove', seenMouse); document.addEventListener('pointerdown', seenMouse);

  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) { if (sim && !sim.start && !info && s.view === 'screen' && e.target.closest('.dn-scene') && Date.now() - turnedAt > 600) simStep(); return; } var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'lang') { lang = lang === 'fr' ? 'en' : 'fr'; store('ldhml-lang', lang); draw(); }
    else if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
    else if (a === 'tab') { V.tab = v; draw(); toTop(); }
    else if (a === 'hist') { V.hist = V.hist === Number(v) ? 0 : Number(v); draw(); if (small()) toTop(); else main.querySelector('.dc-mid').scrollTop = 0; }
    else if (a === 'still') { store('ldhml-sim-still', moves() ? '1' : '0'); draw(); }
    else if (a === 'clear') { var qi = main.querySelector('[data-f="q"]'); V.q = qi.value = ''; main.querySelector('[data-pool]').innerHTML = poolRows(); qi.focus(); }
    else if (a === 'more') { V.more = !V.more; draw(); }
    else if (a === 'sort') { V.sort = v; draw(); }
    else if (a === 'info') openInfo(Number(v));
    else if (a === 'ask') openInfo(Number(v), true);
    else if (a === 'how') openHow();
    else if (a === 'sim-on') { sim = simSaved() || sim; simDraw(); toTop(); }
    else if (a === 'sim-go') { sim = { mode: v, team: V.team, order: M.order(real), acts: [] }; V.tab = 'pool'; simDraw(); toTop(); }
    else if (a === 'sim-mode') { sim.mode = sim.mode === 'one' ? 'all' : 'one'; if (!sim.team) sim.team = V.team; simDraw(); }   // the other captains: automatic, or by hand (owner, 2026-12-27)
    else if (a === 'grp') { V.grp = v; draw(); if (small()) toTop(); }
    else if (a === 'reset') { V.q = V.grp = V.min = V.max = ''; V.taken = false; draw(); }
  });
  var setTeam = function (id) { if (!sim.start) { if (id) { sim.team = id; simDraw(); } return; } V.team = id; store(myKey(), String(id)); draw(); };
  main.addEventListener('submit', function (e) { e.preventDefault(); var v = main.querySelector('[data-c]').value.replace(/\D/g, ''); if (v.length === 4) enterCode(v); });
  var field = function (e) {
    var x = e.target, k = x.getAttribute('data-f'); if (e.type === 'change' && x.tagName === 'INPUT' && x.type !== 'checkbox') return;   // already done at each letter; to draw the list again when the field loses the focus loses the tap on a player
     if (e.type === 'input' && x.hasAttribute('data-c') && /^\d{4}$/.test(x.value)) { enterCode(x.value); return; } if (!k) return;
    if (k === 'team') { setTeam(Number(x.value)); return; }
    V[k] = x.type === 'checkbox' ? x.checked : x.value;
    var box = main.querySelector('[data-pool]'); if (box) { box.innerHTML = poolRows(); if (small()) toTop(); }
  };
  main.addEventListener('toggle', function (e) { var id = e.target.getAttribute && e.target.getAttribute('data-team'); if (e.target.hasAttribute && e.target.hasAttribute('data-sug')) V.noSug = !e.target.open; if (id) V.open[id] = e.target.open; }, true);
  main.addEventListener('input', field); main.addEventListener('change', field);
  document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
  window.addEventListener('hashchange', function () { location.reload(); });
  var wasSmall = small(); window.addEventListener('resize', function () { if (small() !== wasSmall) { wasSmall = small(); draw(); } else barH(); });
  if (valid) { draw(); load(); } else { goHome({ err: key && !/^\d{4}$/.test(key) ? 'codeBad' : '' }); if (/^\d{4}$/.test(key)) enterCode(key); }
})();
