  var D = JSON.parse(document.getElementById('league-data').textContent);
  /* D.league: this league (slug, theme, short name). D.registry: every league. D.base: path to the LDHML home page. */
  var DRAFT_SITE = 'https://draft.ldhml.com/';   // the draft pages of the tools
  LDLook.imgBase = DRAFT_SITE;                    // our own logos (img/...) are served there
  var LG = D.league || { slug: 'retro', theme: 'retro', short: 'Retro', name: 'LDHML Retro' };
  /* People have our own ids ("L0001", see registry/people.json). NBHPA gives a person one nid and sometimes several
   * player_id values (registrations). D.ids from the build: pids { player_id: id }, nids { nid: id },
   * who { id: { lg: [other leagues of this section], xs: [other sections] } }. Box scores hold player_id values: use U(). */
  var IDS = D.ids || { pids: {}, nids: {}, who: {} };
  var PID = {};
  var U = function (id) { return PID[id] || id; };
  var secName = function (s) { return s && s.name ? (s.name[lang] || s.name.fr) : ''; };

  /* ================= helpers ================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };

  /* ================= the visitor's own player ("C'est moi") =================
   * Chosen once, kept in this browser only (no account, nothing is sent). Our person id is the same in every league, so one
   * choice works on every page. { id, name, at: page where it was chosen (from the site root) } */
  var ME = null;
  try { ME = JSON.parse(localStorage.getItem('ldhml-me') || 'null'); if (!ME || !/^[A-Za-z0-9]+$/.test(ME.id || '')) ME = null; } catch (e) { ME = null; }
  function setMe(id) {
    ME = id && people[id] ? { id: id, name: people[id].name, at: (D.section ? D.section.path + '/' : '') + (LG.path || LG.slug) + '/' } : null;
    try { if (ME) localStorage.setItem('ldhml-me', JSON.stringify(ME)); else localStorage.removeItem('ldhml-me'); } catch (e) { /* storage can be blocked */ }
  }
  /* The home page banner about it: closed once, it stays closed on this device. */
  var ME_HIDE = false;
  try { ME_HIDE = localStorage.getItem('ldhml-me-hide') === '1'; } catch (e) { /* storage can be blocked */ }
  function hideMeBanner() { ME_HIDE = true; try { localStorage.setItem('ldhml-me-hide', '1'); } catch (e) { /* ignore */ } }
  var meHere = function () { return ME && people[ME.id] ? people[ME.id] : null; };
  var isMe = function (id) { return !!ME && ME.id === id; };
  /* Their team in this league (code), or ''. */
  var myTeam = function () { var p = meHere(); return p ? p.main || p.teams[0] || '' : ''; };
  var mineG = function (g) { var a = myTeam(), tm = a && TA[a]; return !!tm && (g.away === tm.id || g.home === tm.id); };

  /* ================= language ================= */
  var STR = {
    en: {
      home: 'Home', standings: 'Standings', schedule: 'Schedule', players: 'Players', goalies: 'Goalies', leaders: 'Leaders',
      search: 'Search teams and players', noMatch: 'No team or player found', lang: 'FR',
      game: 'game', games: 'games', rank: 'Rank', team: 'Team', player: 'Player', goalie: 'Goalie', teams: 'Teams',
      final: 'Final', cancelled: 'Cancelled',
      all: 'All', allTeams: 'All teams', women: 'Women', men: 'Men',
      filterPlayers: 'Filter by name', nPlayers: '{n} players', nGoalies: '{n} goalies',
      record: 'Record', pts: 'Points', gf: 'Goals for', ga: 'Goals against', diff: 'Goal difference', gfpg: 'Goals per game',
      alsoPlayed: 'Subbed for', skaterStats: 'Player stats', goalieStats: 'Goalie stats',
      notFound: 'Page not found', notFoundText: 'This page does not exist in the current snapshot.', backHome: 'Back to the home page',
      noPlayers: 'No players match these filters.', noData: 'No data yet.',
      chW: 'W', chL: 'L', chT: 'T', wonOver: 'Won {a}-{b} against {o}', lostTo: 'Lost {a}-{b} to {o}', tiedWith: 'Tied {a}-{b} with {o}',
      min2: 'min. 2 GP', ptsPerGame: 'Points per game', penMin: 'Penalty minutes', gaaFull: 'Goals against per game',
      wins: 'Wins', shutouts: 'Shutouts', points: 'Points', goals: 'Goals', assists: 'Assists',
      boxScore: 'Box score', total: 'Total', gameLog: 'Game log', date: 'Date', opp: 'Opponent', result: 'Result',
      penalties: 'Penalties', noPens: 'No penalties', teamGoal: 'Team goal (scorer not recorded)', shots: 'Shots', officialFeed: 'Official NBHPA live feed', doneGames: 'Finished games ({n})', liveBox: 'Live box score →', boxLoading: 'Loading {n} game(s) from the league…', noBox: 'The box score for this game is not available yet.',
      noGoalie: 'No goalie recorded', seasonTotal: 'Season', timeline: 'Goal timeline',
      logGap: 'The game log lists {n} games. The league’s season totals count {gp}.', dblLegend: 'Number = team score. Ringed dot = goal worth 2.', ambNote: 'A goal by a woman counts for 2. Some goals have no scorer in the league data, so their value is unknown. A score marked + is a minimum.', unscored: '{n} of {total} goals have no scorer in the league data.',
      minor: 'minor', ot: 'OT', per: 'P{n}', noLog: 'No game log yet.',
      surface: 'Court {n}',
      live: 'Live', liveNow: 'LIVE', liveLede: 'Scores, shots and penalties update by themselves while a game is on. You do not need to reload the page.',
      dr_setup: 'Draft {n}', dr_live: 'Draft {n}, live now', dr_done: 'Draft {n}: the result',
      noGameToday: 'No game today. Next game night: {d}.', noGameLeft: 'No game left this season. Last game night: {d}.', inBox: 'In the penalty box', goalieOn: 'Goalie', pregame: 'Starts at {t}',
      recentGoals: 'Latest goals', detailsSoon: 'Goal and penalty details appear here when the league publishes them.',
      liveOffline: 'Showing data from {t}. Live updates are not available right now.', ago: '{n} s ago', agoMin: '{n} min ago', justNow: 'just now',
      subsOn: 'Include games as a substitute', compL: 'Numbers shown', reg: 'Regulars', poAllStats: 'All playoff stats',
      noNbP: 'The NBHPA has no stats for this player in this league this season.', captain: 'Captain', noNb: '“–”: the NBHPA has no stats for this player with this team.', subsNoteOur: 'Not in the team’s lineup. Numbers are for games with this team only.',
      careerH: 'Past seasons', nLeagues: '{n} leagues', oldLeague: '{l}: this league has no page this season', careerAs: { s: 'as a player', g: 'as a goalie' }, careerNote: 'All our leagues, playoffs included. The current season is not counted here.', careerNone: 'No past season in our leagues.', careerWait: 'Loading…', careerOff: 'Past seasons are not available right now.', careerPo: '{n} GP in the playoffs', nSeasons: '{n} seasons', oneSeason: '1 season',
      alsoShort: 'SUB:', subs: 'Substitutes', subsNote: 'Players of other teams who filled in. Numbers are for games with this team only.', byTeam: 'By team', mainTag: 'Main team', teamCol: 'Team',
      shotsLive: 'Shots on goal', assistsLabel: 'Assists:', hubName: 'LDHML home', clockLabel: 'Clock', openGame: 'Open the game page',
      ratingS: 'Player rating', ratingG: 'Goalie rating', alsoIn: 'See also:', sectionProfile: '{s} profile', allLeaguesOf: 'All {s} leagues', inLeague: '{p}: stats in {l}', subTag: 'SUB',
      playoffs: 'Playoffs', poTag: 'Playoffs',
      poRecords: 'Playoff records', poLeaders: 'Playoff leaders',
      poNoStats: 'The playoff stats appear here after the first playoff game.', poStatsNote: 'Playoff numbers come from the box scores: every team, substitute games included.',
      seasonRank: 'Season rank', seasonCol: 'Season', poCol: 'Playoffs', champions: 'Champions', champOf: 'Champions · {s}', totalCol: 'Total', seasonAndPo: 'Season and playoffs', poLog: 'Playoff game log',
      allPlayoffs: 'All playoffs', poNext: 'Next playoff games', poResults: 'Playoff results',
      stats: 'Stats', statsTitle: 'Statistics', me: 'Me', skTab: 'Players', tonightT: 'Tonight', lastNightT: 'Last game night', nextNightT: 'Next game night',
      yourNext: 'Your next game', yourLive: 'Your game', inDays: 'in {n} days', tomorrow: 'tomorrow', yesterday: 'yesterday', daysAgo: '{n} days ago', tonightS: 'tonight', preview: 'Preview', yourSeason: 'Your season', yourPage: 'Your page', lastGame: 'Last game',
      whoTitle: 'Who are you?', whoText: 'Pick your name once. The site then shows your next game and your stats first. No account: the choice stays on this device.', whoPh: 'Your name', thatsMe: 'This is me', welcome: 'Welcome', unlinkMe: 'Unlink this player', meBan: 'Link your player', meBanT: 'Your next game and your stats here.', meHide: 'Do not show this again',
      notHere: '{p} does not play in this league this season.', noNext: 'No upcoming game for {t}.', yourTeam: 'Your team',
      week: 'Week {n}', poWeek: 'Playoffs {n}', nGoals: '{n} goals', todayLink: 'Today', noTeamGame: 'This team has no game that night.', prevNight: 'Previous game night', nextNightA: 'Following game night', nGm: '{n} gm', allShort: 'All',
      icsTeam: 'Calendar: {t}', icsLeague: 'League calendar', icsGame: 'Add to my calendar', ptsRule: 'W = 2 pts, T = 1 pt.',
      nextShort: 'Next', tabGames: 'Games', tabRoster: 'Roster', duel: 'Meeting', firstDuel: 'First meeting of the season', watch: 'Players to watch', period: 'Period {n}', overtime: 'Overtime',
      tagline: 'Your league, your sport, your crew', leagueFull: 'Lanaudière mixed dek hockey league', womanNote: 'Her goals count for 2 on the team score.', tie: '(tied)', seeAll: 'All', womenPts: 'Points · women', noAssist: 'Unassisted',
      teamGoalS: 'Scorer not recorded', close: 'Close', mainNav: 'Main menu', ribbonL: 'Scores and next games', ribPrev: 'Earlier games', ribNext: 'Later games', fullCal: 'Full schedule', switchL: 'Change league', langName: 'Français', langAria: 'Passer au français', scopeShort: 'Main team only: substitute games for other teams are left out.', scopeShortAll: 'Every game in this league, substitute games included.', womanGoal: 'A goal by a woman counts for 2 on the team score, 1 in these stats.', plusSubs: 'Also subbed for: {t}', regSeason: 'regular season', vsS: 'vs', liveAll: 'Follow live'
    },
    fr: {
      home: 'Accueil', standings: 'Classement', schedule: 'Calendrier', players: 'Joueurs', goalies: 'Gardiens', leaders: 'Meneurs',
      search: 'Chercher une équipe ou un joueur', noMatch: 'Aucune équipe ni aucun joueur trouvé', lang: 'EN',
      game: 'match', games: 'matchs', rank: 'Rang', team: 'Équipe', player: 'Joueur', goalie: 'Gardien', teams: 'Équipes',
      final: 'Final', cancelled: 'Annulé',
      all: 'Tous', allTeams: 'Toutes les équipes', women: 'Femmes', men: 'Hommes',
      filterPlayers: 'Filtrer par nom', nPlayers: '{n} joueurs', nGoalies: '{n} gardiens',
      record: 'Fiche', pts: 'Points', gf: 'Buts pour', ga: 'Buts contre', diff: 'Différentiel', gfpg: 'Buts par match',
      alsoPlayed: 'Remplaçant pour', skaterStats: 'Statistiques de joueur', goalieStats: 'Statistiques de gardien',
      notFound: 'Page introuvable', notFoundText: 'Cette page n’existe pas dans les données actuelles.', backHome: 'Retour à l’accueil',
      noPlayers: 'Aucun joueur ne correspond à ces filtres.', noData: 'Aucune donnée pour le moment.',
      chW: 'V', chL: 'D', chT: 'N', wonOver: 'Victoire {a}-{b} contre {o}', lostTo: 'Défaite {a}-{b} contre {o}', tiedWith: 'Nulle {a}-{b} avec {o}',
      min2: '2 MJ min.', ptsPerGame: 'Points par match', penMin: 'Minutes de pénalité', gaaFull: 'Buts contre par match',
      wins: 'Victoires', shutouts: 'Blanchissages', points: 'Points', goals: 'Buts', assists: 'Aides',
      boxScore: 'Feuille de match', total: 'Total', gameLog: 'Journal des matchs', date: 'Date', opp: 'Adversaire', result: 'Résultat',
      penalties: 'Pénalités', noPens: 'Aucune pénalité', teamGoal: 'But d’équipe (marqueur non inscrit)', shots: 'Tirs', officialFeed: 'Flux officiel NBHPA en direct', doneGames: 'Matchs terminés ({n})', liveBox: 'Feuille de match en direct →', boxLoading: 'Chargement de {n} match(s) depuis la ligue…', noBox: 'La feuille de match n’est pas encore disponible.',
      noGoalie: 'Aucun gardien inscrit', seasonTotal: 'Saison', timeline: 'Chronologie des buts',
      logGap: 'Le journal compte {n} matchs. Les totaux de saison de la ligue en comptent {gp}.', dblLegend: 'Chiffre = pointage de l’équipe. Point cerclé = but qui vaut 2.', ambNote: 'Un but marqué par une femme compte pour 2. Certains buts n’ont pas de marqueur dans les données de la ligue, donc leur valeur est inconnue. Un pointage marqué + est un minimum.', unscored: '{n} buts sur {total} n’ont pas de marqueur dans les données de la ligue.',
      minor: 'mineure', ot: 'PROL', per: 'P{n}', noLog: 'Aucun match pour le moment.',
      surface: 'Surface {n}',
      live: 'En direct', liveNow: 'EN DIRECT', liveLede: 'Les pointages, les tirs et les pénalités se mettent à jour tout seuls pendant un match. Pas besoin de recharger la page.',
      dr_setup: 'Repêchage {n}', dr_live: 'Repêchage {n} en direct', dr_done: 'Repêchage {n} : le résultat',
      noGameToday: 'Aucun match aujourd’hui. Prochaine soirée : {d}.', noGameLeft: 'Plus aucun match cette saison. Dernière soirée : {d}.', inBox: 'Au banc des pénalités', goalieOn: 'Gardien', pregame: 'Début à {t}',
      recentGoals: 'Derniers buts', detailsSoon: 'Les détails des buts et des pénalités apparaissent ici dès que la ligue les publie.',
      liveOffline: 'Données du {t}. Les mises à jour en direct ne sont pas disponibles pour le moment.', ago: 'il y a {n} s', agoMin: 'il y a {n} min', justNow: 'à l’instant',
      subsOn: 'Inclure les matchs comme remplaçant', compL: 'Chiffres affichés', reg: 'Réguliers', poAllStats: 'Toutes les stats des séries',
      noNbP: 'La NBHPA n’a pas de statistiques pour ce joueur dans cette ligue cette saison.', captain: 'Capitaine', noNb: '« – » : la NBHPA n’a pas de statistiques pour ce joueur avec cette équipe.', subsNoteOur: 'Hors de l’alignement de l’équipe. Les chiffres comptent seulement les matchs avec cette équipe.',
      careerH: 'Saisons passées', nLeagues: '{n} ligues', oldLeague: '{l} : cette ligue n’a pas de page cette saison', careerAs: { s: 'comme joueur', g: 'comme gardien' }, careerNote: 'Toutes nos ligues, séries comprises. La saison en cours n’est pas comptée ici.', careerNone: 'Aucune saison passée dans nos ligues.', careerWait: 'Chargement…', careerOff: 'Les saisons passées ne sont pas disponibles pour le moment.', careerPo: 'dont {n} MJ en séries', nSeasons: '{n} saisons', oneSeason: '1 saison',
      alsoShort: 'SUB:', subs: 'Remplaçants', subsNote: 'Joueurs d’autres équipes qui ont remplacé. Les chiffres comptent seulement les matchs avec cette équipe.', byTeam: 'Par équipe', mainTag: 'Équipe principale', teamCol: 'Équipe',
      shotsLive: 'Tirs au but', assistsLabel: 'Passes :', hubName: 'Accueil LDHML', clockLabel: 'Horloge', openGame: 'Ouvrir la page du match',
      ratingS: 'Cote de joueur', ratingG: 'Cote de gardien', alsoIn: 'Voir aussi :', sectionProfile: 'Profil {s}', allLeaguesOf: 'Toutes les ligues {s}', inLeague: '{p} : statistiques dans {l}', subTag: 'SUB',
      playoffs: 'Séries', poTag: 'Séries',
      poRecords: 'Fiches des séries', poLeaders: 'Meneurs des séries',
      poNoStats: 'Les statistiques des séries apparaissent ici après le premier match des séries.', poStatsNote: 'Les chiffres des séries viennent des feuilles de match : toutes les équipes, remplacements inclus.',
      seasonRank: 'Rang saison', seasonCol: 'Saison', poCol: 'Séries', champions: 'Champions', champOf: 'Champions · {s}', totalCol: 'Total', seasonAndPo: 'Saison et séries', poLog: 'Journal des séries',
      allPlayoffs: 'Toutes les séries', poNext: 'Prochains matchs des séries', poResults: 'Résultats des séries',
      stats: 'Stats', statsTitle: 'Statistiques', me: 'Moi', skTab: 'Joueurs', tonightT: 'Ce soir', lastNightT: 'Dernière soirée', nextNightT: 'Prochaine soirée',
      yourNext: 'Ton prochain match', yourLive: 'Ton match', inDays: 'dans {n} jours', tomorrow: 'demain', yesterday: 'hier', daysAgo: 'il y a {n} jours', tonightS: 'ce soir', preview: 'Aperçu', yourSeason: 'Ta saison', yourPage: 'Ta fiche', lastGame: 'Dernier match',
      whoTitle: 'Qui es-tu ?', whoText: 'Choisis ton nom une fois. Le site montre ensuite ton prochain match et tes stats en premier. Sans compte : le choix reste sur cet appareil.', whoPh: 'Ton nom', thatsMe: 'C’est moi', welcome: 'Bienvenue', unlinkMe: 'Dissocier ce joueur', meBan: 'Associe ton joueur', meBanT: 'Ton prochain match et tes stats ici.', meHide: 'Ne plus afficher',
      notHere: '{p} ne joue pas dans cette ligue cette saison.', noNext: 'Aucun match à venir pour {t}.', yourTeam: 'Ton équipe',
      week: 'Sem. {n}', poWeek: 'Séries {n}', nGoals: '{n} buts', todayLink: 'Aujourd’hui', noTeamGame: 'Cette équipe ne joue pas ce soir-là.', prevNight: 'Soirée précédente', nextNightA: 'Soirée suivante', nGm: '{n} m.', allShort: 'Toutes',
      icsTeam: 'Agenda : {t}', icsLeague: 'Agenda de la ligue', icsGame: 'Ajouter à mon agenda', ptsRule: 'V = 2 pts, N = 1 pt.',
      nextShort: 'Prochain', tabGames: 'Matchs', tabRoster: 'Formation', duel: 'Duel', firstDuel: 'Premier duel de la saison', watch: 'À surveiller', period: 'Période {n}', overtime: 'Prolongation',
      tagline: 'Ta ligue, ton sport, ta gang', leagueFull: 'Ligue de dek hockey mixte de Lanaudière', womanNote: 'Ses buts valent 2 au pointage de l’équipe.', tie: '(égalité)', seeAll: 'Tout', womenPts: 'Points · femmes', noAssist: 'Sans aide',
      teamGoalS: 'Marqueur non inscrit', close: 'Fermer', mainNav: 'Menu principal', ribbonL: 'Résultats et prochains matchs', ribPrev: 'Matchs précédents', ribNext: 'Matchs suivants', fullCal: 'Calendrier complet', switchL: 'Changer de ligue', langName: 'English', langAria: 'Switch to English', scopeShort: 'Équipe principale seulement : les matchs de remplacement pour d’autres équipes sont exclus.', scopeShortAll: 'Tous les matchs dans cette ligue, remplacements inclus.', womanGoal: 'Un but d’une femme vaut 2 au pointage de l’équipe, 1 dans ces stats.', plusSubs: 'Aussi remplaçant pour : {t}', regSeason: 'saison régulière', vsS: 'vs', liveAll: 'Suivre en direct'
    }
  };
  var COLS = {
    en: { gp: ['GP', 'Games played'], w: ['W', 'Wins'], l: ['L', 'Losses'], t: ['T', 'Ties'], otl: ['OTL', 'Overtime losses'], pts: ['PTS', 'Points'], gf: ['GF', 'Goals for'], ga: ['GA', 'Goals against'], diff: ['DIFF', 'Goal difference'], ppg: ['PTS/GP', 'Points per game'], l5: ['L5', 'Last 5 games'], strk: ['STRK', 'Current streak'], g: ['G', 'Goals'], a: ['A', 'Assists'], pim: ['PIM', 'Penalty minutes'], gwg: ['GWG', 'Game-winning goals'], ppgl: ['PPG', 'Power-play goals'], ppp: ['PPP', 'Power-play points'], shg: ['SHG', 'Short-handed goals'], shp: ['SHP', 'Short-handed points'], otg: ['OTG', 'Overtime goals'], sa: ['SA', 'Shots against'], sv: ['SV', 'Saves'], gaa: ['GAA', 'Goals against per game'], so: ['SO', 'Shutouts'], min: ['MIN', 'Minutes played'], pgp: ['PTS/GP', 'Points per game'], rating: ['Rating', 'League rating code'] },
    fr: { gp: ['MJ', 'Matchs joués'], w: ['V', 'Victoires'], l: ['D', 'Défaites'], t: ['N', 'Nulles'], otl: ['DP', 'Défaites en prolongation'], pts: ['PTS', 'Points'], gf: ['BP', 'Buts pour'], ga: ['BC', 'Buts contre'], diff: ['DIFF', 'Différentiel de buts'], ppg: ['PTS/MJ', 'Points par match'], l5: ['5D', '5 derniers matchs'], strk: ['SÉQ', 'Séquence actuelle'], g: ['B', 'Buts'], a: ['A', 'Aides'], pim: ['PUN', 'Minutes de pénalité'], gwg: ['BG', 'Buts gagnants'], ppgl: ['BAN', 'Buts en avantage numérique'], ppp: ['PAN', 'Points en avantage numérique'], shg: ['BIN', 'Buts en infériorité numérique'], shp: ['PIN', 'Points en infériorité numérique'], otg: ['BP', 'Buts en prolongation'], sa: ['TC', 'Tirs contre'], sv: ['ARR', 'Arrêts'], gaa: ['MOY', 'Buts contre par match'], so: ['BL', 'Blanchissages'], min: ['MIN', 'Minutes jouées'], pgp: ['PTS/MJ', 'Points par match'], rating: ['Cote', 'Code de cote de la ligue'] }
  };
  var lang = 'fr';   // French is the default. The visitor's choice is saved in the browser.
  try { var saved = localStorage.getItem('ldhml-lang'); if (saved === 'fr' || saved === 'en') lang = saved; } catch (e) { /* storage can be blocked */ }
  var t = function (k, vars) {
    var s = (STR[lang][k] != null ? STR[lang][k] : (STR.en[k] != null ? STR.en[k] : k));
    if (vars) Object.keys(vars).forEach(function (v) { s = s.split('{' + v + '}').join(vars[v]); });
    return s;
  };
  var L = function (k) { return COLS[lang][k]; };
  var loc = function () { return lang === 'fr' ? 'fr-CA' : 'en-CA'; };
  var parseD = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var fmtDay = function (s) { return parseD(s).toLocaleDateString(loc(), { weekday: 'long', month: 'long', day: 'numeric' }); };
  var fmtShort = function (s) { return parseD(s).toLocaleDateString(loc(), { weekday: 'short', month: 'short', day: 'numeric' }); };
  var fmtStamp = function (iso) { try { return new Date(iso).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }); } catch (e) { return iso; } };
  /* Game time as people write it: 18h45 in French, 18:45 in English. */
  var fTime = function (s) { return lang === 'fr' ? String(s || '').replace(':', 'h') : String(s || ''); };
  var f2 = function (n) { return Number(n).toFixed(2); };
  var mins = function (sec) { return Math.round(sec / 60); };
  var ord = function (n) {
    if (lang === 'fr') return n === 1 ? '1er' : n + 'e';
    var v = n % 100; return n + ((v > 10 && v < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
  };
  var season = function () {
    var s = D.meta.season;
    return lang === 'fr' ? s : s.replace('Automne', 'Fall').replace('Hiver', 'Winter').replace('Été', 'Summer').replace('Printemps', 'Spring');
  };

  /* ================= data model ================= */
  /* Team colours and badges come from shared/look.js (the same on every page of the site).
   * Used inside style="--tc:" + colorOf(abb): it sets the team colour and the ink together. */
  var colorOf = function (abb) { return LDLook.colorVar(LG.slug, abb); };
  /* Scope of the player numbers. "main": only what a player did for his main team in this league.
   * "all": everything he did in this league, for every team (substitutions included). */
  var SCOPE = 'main';
  /* Our own data (owner, 2026-12-29: the tools say who is on a team, NBHPA gives the numbers): the lineups of this league, read live from the
   * tools (askOurs in 3-live.js). OUR = [{ id, name, logo, players: [{ id, name, pos, c }] }], or null: then the main team is a guess, as before.
   * OURT: { team id: its team in OUR }, only for a team with players. OURP: { person id: { abb, c, name, pos } }, the people of a lineup. */
  var OUR = D.our || null, OURT = {}, OURP = {};
  try { var savedScope = localStorage.getItem('ldhml-scope'); if (savedScope === 'main' || savedScope === 'all') SCOPE = savedScope; } catch (e) { /* storage can be blocked */ }
  var splitS, splitG, hasMulti;
  var teams, T, TA, games, skaters, goalies, people, results, playedGames, upcomingGames, totalGoals, BOX, gameById, logS, logG, numOf;
  var played = function (g) { return g.as != null && g.hs != null; };
  var byDateDesc = function (a, b) { return (b.game.date + b.game.time).localeCompare(a.game.date + a.game.time); };
  var streakOf = function (id) {
    var r = results[id]; if (!r.length) return '';
    var last = r[r.length - 1].r, n = 0;
    for (var i = r.length - 1; i >= 0 && r[i].r === last; i--) n++;
    return (lang === 'fr' ? { W: 'V', L: 'D', T: 'N' } : { W: 'W', L: 'L', T: 'T' })[last] + n;
  };
  var rankMap = function (list, val, dir) {
    var m = {};
    list.forEach(function (p) {
      var v = val(p);
      m[p.id] = 1 + list.filter(function (q) { return dir === 'asc' ? val(q) < v : val(q) > v; }).length;
    });
    return m;
  };
  var jerseyOf = function (id) {
    var c = numOf[id]; if (!c) return '';
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0];
  };

  /* buildModel() derives every lookup table from D. The live module calls it again when fresh data arrives. */
  function buildModel() {
    /* Same name rules for the saved snapshot and for live data (see niceName in shared/parsers.js). */
    D.teams.forEach(function (x) { x.name = LDParsers.niceName(x.name); });
    D.players.concat(D.goalies).forEach(function (x) { x.name = LDParsers.niceName(x.name); });
    Object.keys(D.box.names).forEach(function (k) { D.box.names[k] = LDParsers.niceName(D.box.names[k]); });
    /* One row per person: rows of the same person (same nid, several player_id) are added together. */
    PID = Object.assign({}, IDS.pids);
    var uidOf = function (row) { return IDS.nids[row.nid] || (row.nid ? 'n' + row.nid : row.id); };
    var mergeRows = function (rows, keys, goalie) {
      var out = [], by = {};
      rows.forEach(function (r) {
        var u = uidOf(r), o = by[u];
        PID[r.id] = u;
        if (!o) { by[u] = Object.assign({}, r, { id: u, pids: [r.id], teams: r.teams.slice() }); out.push(by[u]); return; }
        o.pids.push(r.id);
        r.teams.forEach(function (a) { if (o.teams.indexOf(a) < 0) o.teams.push(a); });
        if (goalie) ['gaa', 'gaat'].forEach(function (k) { o[k] = ((o[k] || 0) * o.gp + (r[k] || 0) * r.gp) / ((o.gp + r.gp) || 1); });
        keys.forEach(function (k) { o[k] = (o[k] || 0) + (r[k] || 0); });
        if (!o.rank) o.rank = r.rank;
      });
      return out;
    };
    var rawS = mergeRows(D.players, ['gp', 'g', 'a', 'p', 'pim', 'ppg', 'ppp', 'shg', 'shp', 'gwg', 'otg']);
    var rawG = mergeRows(D.goalies, ['gp', 'w', 'l', 't', 'sa', 'sv', 'ga', 'so', 'g', 'a', 'pts', 'pim', 'mp'], true);
    rosterS = rawS; rosterG = rawG;
    /* Our name and logo go over those of NBHPA, on a copy: D.teams stays what NBHPA sent. */
    teams = D.teams.map(function (x) {
      var o = (OUR || []).filter(function (y) { return String(y.id) === String(x.id); })[0];
      return o ? Object.assign({}, x, { name: o.name || x.name, logo: o.logo || x.logo }) : x;
    }).sort(function (a, b) { return a.pos - b.pos; });
    T = {}; TA = {}; OURT = {}; OURP = {};
    teams.forEach(function (x) { T[x.id] = x; TA[x.abb] = x; });
    (OUR || []).forEach(function (o) {
      if (!T[o.id] || !(o.players || []).length) return;
      OURT[o.id] = o;
      o.players.forEach(function (p) { if (p.id) OURP[p.id] = { abb: T[o.id].abb, c: !!p.c, name: p.name, pos: p.pos }; });
    });
    games = D.games.slice().sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    results = {};
    teams.forEach(function (x) { results[x.id] = []; });
    games.forEach(function (g) {
      if (!played(g)) return;
      [[g.away, g.home, g.as, g.hs], [g.home, g.away, g.hs, g.as]].forEach(function (s) {
        if (!results[s[0]]) return;
        results[s[0]].push({ g: g, opp: s[1], gf: s[2], ga: s[3], r: s[2] > s[3] ? 'W' : s[2] < s[3] ? 'L' : 'T' });
      });
    });
    playedGames = games.filter(played);
    upcomingGames = games.filter(function (g) { return !played(g) && !g.cancelled; });
    totalGoals = playedGames.reduce(function (s, g) { return s + g.as + g.hs; }, 0);

    /* box scores: one entry per finished game, indexed by player */
    if (!D.box) D.box = { names: {}, games: {} };
    BOX = D.box;
    gameById = {};
    games.forEach(function (g) { gameById[g.id] = g; });
    logS = {}; logG = {}; numOf = {}; splitS = {}; splitG = {};
    Object.keys(BOX.games).forEach(function (gid) {
      var b = BOX.games[gid], g = gameById[gid];
      if (!g || b.t.length !== 2) return;
      b.t.forEach(function (bt, i) {
        var mine = bt.id === g.away ? g.as : g.hs, theirs = bt.id === g.away ? g.hs : g.as;
        var base = { game: g, team: bt.id, opp: b.t[1 - i].id, gf: mine, ga: theirs, r: mine > theirs ? 'W' : mine < theirs ? 'L' : 'T' };
        var abb = T[bt.id] ? T[bt.id].abb : '?';
        bt.sk.forEach(function (r) {
          if (!r[0]) return;
          var u = U(r[0]);
          var z = ((splitS[u] = splitS[u] || {})[abb] = splitS[u][abb] || { gp: 0, g: 0, a: 0, pim: 0, ppg: 0, ppp: 0, shg: 0, shp: 0, gwg: 0, otg: 0, last: '' });
          z.gp++; z.g += r[2]; z.a += r[3]; z.pim += r[4] * 60; z.ppg += r[5]; z.ppp += r[6]; z.shg += r[7]; z.shp += r[8]; z.gwg += r[9]; z.otg += r[10];
          if (g.date > z.last) z.last = g.date;
          (logS[u] = logS[u] || []).push(Object.assign({ no: r[1], g: r[2], a: r[3], pim: r[4], gwg: r[9] }, base));
          if (r[1]) { var c = numOf[u] = numOf[u] || {}; c[r[1]] = (c[r[1]] || 0) + 1; }
        });
        bt.gk.forEach(function (r) {
          if (!r[0]) return;
          var u = U(r[0]);
          var y = ((splitG[u] = splitG[u] || {})[abb] = splitG[u][abb] || { gp: 0, w: 0, l: 0, t: 0, sa: 0, sv: 0, ga: 0, so: 0, last: '' });
          y.gp++; y.w += r[1]; y.l += r[2]; y.t += r[3]; y.sa += r[4]; y.sv += r[5]; y.ga += r[6]; y.so += r[7];
          if (g.date > y.last) y.last = g.date;
          (logG[u] = logG[u] || []).push(Object.assign({ w: r[1], l: r[2], sa: r[4], sv: r[5], ga: r[6], so: r[7] }, base));
        });
      });
    });
    Object.keys(logS).forEach(function (k) { logS[k].sort(byDateDesc); });
    Object.keys(logG).forEach(function (k) { logG[k].sort(byDateDesc); });

    /* Main team = the team of our lineup, when the person played for it. Without our lineups, or for a substitute: the team a person
     * played most games for. A tie goes to the team of the latest game. */
    var gpOf = function (id, abb) { return ((splitS[id] || {})[abb] || { gp: 0 }).gp + ((splitG[id] || {})[abb] || { gp: 0 }).gp; };
    /* Latest game date for that team. Dates are "YYYY-MM-DD" strings: compare them as strings (Math.max would give NaN). */
    var lastOf = function (id, abb) { var a = ((splitS[id] || {})[abb] || { last: '' }).last, b = ((splitG[id] || {})[abb] || { last: '' }).last; return a > b ? a : b; };
    mainTeam = function (p) {
      var best = null, own = OURP[p.id];
      if (own && p.teams.indexOf(own.abb) >= 0) return own.abb;
      p.teams.forEach(function (a) {
        if (!best || gpOf(p.id, a) > gpOf(p.id, best) || (gpOf(p.id, a) === gpOf(p.id, best) && lastOf(p.id, a) > lastOf(p.id, best))) best = a;
      });
      return best;
    };
    hasMulti = rawS.concat(rawG).some(function (p) { return p.teams.length > 1; });
    var zeroS = { gp: 0, g: 0, a: 0, pim: 0, ppg: 0, ppp: 0, shg: 0, shp: 0, gwg: 0, otg: 0 };
    skaterFor = function (p, abb, keep) {
      var s = (splitS[p.id] || {})[abb] || zeroS;
      return Object.assign({}, p, { teams: [abb].concat(p.teams.filter(function (a) { return a !== abb; })), also: p.teams.filter(function (a) { return a !== abb; }), all: p,
        gp: s.gp, g: s.g, a: s.a, p: s.g + s.a, pim: s.pim, ppg: s.ppg, ppp: s.ppp, shg: s.shg, shp: s.shp, gwg: s.gwg, otg: s.otg });
    };
    goalieFor = function (p, abb) {
      var s = (splitG[p.id] || {})[abb] || { gp: 0, w: 0, l: 0, t: 0, sa: 0, sv: 0, ga: 0, so: 0 };
      return Object.assign({}, p, { teams: [abb].concat(p.teams.filter(function (a) { return a !== abb; })), also: p.teams.filter(function (a) { return a !== abb; }), all: p,
        gp: s.gp, w: s.w, l: s.l, t: s.t, sa: s.sa, sv: s.sv, ga: s.ga, so: s.so, gaa: s.gp ? s.ga / s.gp : 0, mp: s.gp * (p.mpp || 12) * (p.ppg_ || 3) * 60 });
    };
    var scoped = function (p, make, splits) {
      var m = mainTeam(p);
      if (SCOPE !== 'main' || p.teams.length < 2 || !m || !splits[p.id]) return Object.assign({}, p, { also: [], all: p });
      var o = make(p, m);
      o.teams = [m];
      return o;
    };
    skaters = rawS.map(function (p) { return scoped(p, skaterFor, splitS); });
    goalies = rawG.map(function (p) { return scoped(p, goalieFor, splitG); });
    people = {};
    /* A rank exists per position: rank.s (skater) and rank.g (goalie). */
    var ensure = function (p, pos) {
      var all = p.all || p;
      var o = people[p.id] || (people[p.id] = { id: p.id, nid: p.nid, name: p.name, sex: p.sex, rank: { s: null, g: null }, teams: [], main: mainTeam(all) });
      if (all.rank) o.rank[pos] = all.rank;
      all.teams.forEach(function (a) { if (o.teams.indexOf(a) < 0) o.teams.push(a); });
      return o;
    };
    skaters.forEach(function (p) { ensure(p, 's').skater = p; });
    goalies.forEach(function (p) { ensure(p, 'g').goalie = p; });
    /* On our lineup, with no numbers at NBHPA (owner, 2026-12-29): a page too, with the team and the past seasons. quiet: their position. */
    Object.keys(OURP).forEach(function (k) {
      var o = OURP[k]; if (!people[k]) people[k] = { id: k, name: o.name, sex: null, rank: { s: null, g: null }, teams: [o.abb], main: o.abb, quiet: o.pos };
    });
    /* The main team counts skater AND goalie games, so it is set once both rows are in (a person can skate for one team and play goal for another). */
    /* Team order everywhere a person's teams are listed: the main team first, then the others by games played. */
    Object.keys(people).forEach(function (k) {
      var o = people[k], m = o.main = mainTeam(o);
      /* sub: on no lineup, while every team they played for has one. A team with no lineup says nothing about who is a regular. */
      o.sub = !OURP[k] && o.teams.length > 0 && o.teams.every(function (a) { return TA[a] && OURT[TA[a].id]; });
      o.c = !!(OURP[k] && OURP[k].c);
      o.teams.sort(function (a, b) { return (a === m ? -1 : b === m ? 1 : 0) || gpOf(o.id, b) - gpOf(o.id, a); });
    });
    buildPlayoffs();
    buildNights();
  }

  /* ================= game nights =================
   * The league plays one or two nights a week: the calendar, the ribbon and the home page are built on nights.
   * NIGHTS: [{ date, games, po, tag: { po, n } }] in date order. The tag counts weeks (Monday to Sunday), the season and the
   * playoffs apart: "Sem. 9", "Séries 1". */
  var NIGHTS = [];
  function buildNights() {
    var by = {}, wk = { s: {}, p: {} }, cnt = { s: 0, p: 0 };
    NIGHTS = [];
    allGames.forEach(function (g) {
      if (!by[g.date]) NIGHTS.push(by[g.date] = { date: g.date, games: [], po: false });
      by[g.date].games.push(g);
      if (g.po) by[g.date].po = true;
    });
    NIGHTS.forEach(function (n) {
      var p = n.date.split('-').map(Number), w = Math.floor((Date.UTC(p[0], p[1] - 1, p[2]) / 864e5 + 3) / 7), k = n.po ? 'p' : 's';
      if (!wk[k][w]) wk[k][w] = ++cnt[k];
      n.tag = { po: n.po, n: wk[k][w] };
    });
  }
  var nightTag = function (n) { return t(n.tag.po ? 'poWeek' : 'week', { n: n.tag.n }); };
  /* cur: tonight, or the next night with a game to play (null when the season is over). last: the latest night before it with a score. after: the one that follows. */
  function nightsNow() {
    var td = todayStr(), on = NIGHTS.filter(function (n) { return n.games.some(function (g) { return !g.cancelled; }); });
    var next = on.filter(function (n) { return n.date >= td; });
    var past = on.filter(function (n) { return n.date < td && n.games.some(function (g) { return played(eff(g)); }); });
    return { today: !!next[0] && next[0].date === td, last: past[past.length - 1] || null, prev: past[past.length - 2] || null, cur: next[0] || null, after: next[1] || null };
  }

  /* ================= the playoffs =================
   * D.po (optional, from the build): { meta: { seasonId, name, fetchedAt }, games, box, nb, teamMap }. NBHPA keeps the
   * playoffs in their own season; the refresh already gave them the team ids and codes of the regular season.
   * The playoffs are a small extra set of games: they never count in the regular standings, leaders or season totals.
   * Their numbers come from their box scores (every team, substitutes included), so they also work live.
   * PO.on: there is at least one playoff game. allGames: the regular games and the playoff games, in time order. */
  var PO = { on: false }, allGames = [];
  function buildPlayoffs() {
    var po = D.po;
    PO = { on: !!(po && po.games && po.games.length), name: po && po.meta ? po.meta.name || '' : '', games: [], played: [], upcoming: [], rec: {}, results: {}, skaters: [], goalies: [], logS: {}, logG: {}, sk: {}, gk: {} };
    if (!po) { allGames = games.slice(); return; }
    if (!po.box) po.box = { names: {}, games: {} };
    /* box names of the playoffs: one name list for pLink (a name is the same person in both seasons) */
    Object.keys(po.box.names).forEach(function (k) { po.box.names[k] = LDParsers.niceName(po.box.names[k]); if (!BOX.names[k]) BOX.names[k] = po.box.names[k]; });
    PO.games = po.games.slice().sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    PO.games.forEach(function (g) { g.po = true; gameById[g.id] = g; });
    PO.played = PO.games.filter(played);
    PO.upcoming = PO.games.filter(function (g) { return !played(g) && !g.cancelled; });
    allGames = games.concat(PO.games).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    /* team records: from the scores of the schedule (2 points a win, 1 a tie, like the season) */
    PO.played.forEach(function (g) {
      [[g.away, g.home, g.as, g.hs], [g.home, g.away, g.hs, g.as]].forEach(function (s) {
        var r = PO.rec[s[0]] || (PO.rec[s[0]] = { id: s[0], gp: 0, w: 0, l: 0, t: 0, gf: 0, ga: 0, diff: 0, pts: 0 });
        r.gp++; r.gf += s[2]; r.ga += s[3]; r.diff = r.gf - r.ga;
        if (s[2] > s[3]) { r.w++; r.pts += 2; } else if (s[2] < s[3]) r.l++; else { r.t++; r.pts++; }
        (PO.results[s[0]] = PO.results[s[0]] || []).push({ g: g, opp: s[1], gf: s[2], ga: s[3], r: s[2] > s[3] ? 'W' : s[2] < s[3] ? 'L' : 'T' });
      });
    });
    /* teams of a playoff game that has no score yet still belong to the playoffs */
    PO.games.forEach(function (g) { [g.away, g.home].forEach(function (id) { if (!PO.rec[id]) PO.rec[id] = { id: id, gp: 0, w: 0, l: 0, t: 0, gf: 0, ga: 0, diff: 0, pts: 0 }; }); });
    /* players: from the box scores */
    var add = function (map, u, abb, keys) {
      var o = map[u] || (map[u] = { id: u, teams: [] });
      keys.forEach(function (k) { if (o[k] == null) o[k] = 0; });
      if (abb && o.teams.indexOf(abb) < 0) o.teams.push(abb);
      return o;
    };
    var SKK = ['gp', 'g', 'a', 'p', 'pim', 'ppg', 'ppp', 'shg', 'shp', 'gwg', 'otg'], GKK = ['gp', 'w', 'l', 't', 'sa', 'sv', 'ga', 'so'];
    PO.played.forEach(function (g) {
      var b = po.box.games[g.id];
      if (!b || !b.t || b.t.length !== 2) return;
      b.t.forEach(function (bt, i) {
        var mine = bt.id === g.away ? g.as : g.hs, theirs = bt.id === g.away ? g.hs : g.as;
        var base = { game: g, team: bt.id, opp: b.t[1 - i].id, gf: mine, ga: theirs, r: mine > theirs ? 'W' : mine < theirs ? 'L' : 'T' };
        var abb = T[bt.id] ? T[bt.id].abb : '';
        bt.sk.forEach(function (r) {
          if (!r[0]) return;
          var u = U(r[0]), z = add(PO.sk, u, abb, SKK);
          z.gp++; z.g += r[2]; z.a += r[3]; z.p += r[2] + r[3]; z.pim += r[4] * 60; z.ppg += r[5]; z.ppp += r[6]; z.shg += r[7]; z.shp += r[8]; z.gwg += r[9]; z.otg += r[10];
          z.pid = z.pid || r[0];
          (PO.logS[u] = PO.logS[u] || []).push(Object.assign({ no: r[1], g: r[2], a: r[3], pim: r[4], ppg: r[5], ppp: r[6], shg: r[7], shp: r[8], gwg: r[9], otg: r[10] }, base));
        });
        bt.gk.forEach(function (r) {
          if (!r[0]) return;
          var u = U(r[0]), y = add(PO.gk, u, abb, GKK);
          y.gp++; y.w += r[1]; y.l += r[2]; y.t += r[3]; y.sa += r[4]; y.sv += r[5]; y.ga += r[6]; y.so += r[7];
          y.pid = y.pid || r[0];
          (PO.logG[u] = PO.logG[u] || []).push(Object.assign({ w: r[1], l: r[2], t: r[3], sa: r[4], sv: r[5], ga: r[6], so: r[7] }, base));
        });
      });
    });
    Object.keys(PO.logS).forEach(function (k) { PO.logS[k].sort(byDateDesc); });
    Object.keys(PO.logG).forEach(function (k) { PO.logG[k].sort(byDateDesc); });
    /* one person in both seasons: the name and the season numbers come from the season rows when they exist */
    var named = function (o) {
      var p = people[o.id];
      /* seen only in the playoffs: a person of its own (the regular team lists stay as they are) */
      if (!p) p = people[o.id] = { id: o.id, nid: null, name: BOX.names[o.pid] || po.box.names[o.pid] || '', sex: '', rank: { s: null, g: null }, teams: [], main: null, poOnly: true };
      if (p.poOnly) o.teams.forEach(function (a) { if (p.teams.indexOf(a) < 0) p.teams.push(a); });
      o.name = p.name; o.sex = p.sex; o.also = [];
      return p;
    };
    PO.skaters = Object.keys(PO.sk).map(function (k) { var o = PO.sk[k]; named(o).poS = o; return o; });
    PO.goalies = Object.keys(PO.gk).map(function (k) {
      var o = PO.gk[k]; o.gaa = o.gp ? o.ga / o.gp : 0; o.pim = 0; o.mp = 0;
      named(o).poG = o; return o;
    });
  }
  /* A person's playoff numbers with one team (from the playoff game log). pos 's' skater, 'g' goalie. */
  function poFor(p, abb, pos) {
    var log = ((pos === 'g' ? PO.logG : PO.logS)[p.id] || []).filter(function (x) { return abbOfTeam(x.team) === abb; });
    var s = function (k) { return log.reduce(function (n, x) { return n + (x[k] || 0); }, 0); };
    var o = Object.assign({}, p, { teams: [abb], also: [], gp: log.length });
    if (pos === 'g') {
      o.w = s('w'); o.l = s('l'); o.t = s('t'); o.sa = s('sa'); o.sv = s('sv'); o.ga = s('ga'); o.so = s('so');
      o.gaa = o.gp ? o.ga / o.gp : 0;
    } else {
      o.g = s('g'); o.a = s('a'); o.p = o.g + o.a; o.pim = s('pim') * 60; ['ppg', 'ppp', 'shg', 'shp', 'gwg', 'otg'].forEach(function (k) { o[k] = s(k); });
    }
    return o;
  }
  /* Season and playoffs added: two lines of one person ('s' skater, 'g' goalie). One of them can be missing. */
  function addLines(a, b, pos) {
    if (!a || !b) return a || b || null;
    var o = Object.assign({}, a);
    (pos === 'g' ? ['gp', 'w', 'l', 't', 'sa', 'sv', 'ga', 'so'] : ['gp', 'g', 'a', 'p', 'pim', 'ppg', 'ppp', 'shg', 'shp', 'gwg', 'otg']).forEach(function (k) { o[k] = (a[k] || 0) + (b[k] || 0); });
    if (pos === 'g') o.gaa = o.gp ? o.ga / o.gp : 0;
    return o;
  }
  /* A person's playoff line under the same rule as the season line (SCOPE): the main team only, or every team. */
  function poPart(id, pos) {
    var p = ((pos === 'g' ? PO.gk : PO.sk) || {})[id], m = (people[id] || {}).main;
    if (!p || SCOPE !== 'main' || !m) return p || null;
    var o = poFor(p, m, pos);
    return o.gp ? o : null;
  }
  /* Every person's line for one choice: 'season', 'po' or 'all'. For the ranks of the player page. */
  function linesOf(mode, pos) {
    return Object.keys(people).map(function (id) {
      var a = people[id][pos === 'g' ? 'goalie' : 'skater'] || null, b = mode === 'season' ? null : poPart(id, pos);
      return mode === 'po' ? b : addLines(a, b, pos);
    }).filter(Boolean);
  }
  /* The box score store of a game: the playoff games keep theirs in D.po.box. */
  var boxStore = function (g) { return g && g.po && D.po ? D.po.box : D.box; };
  var mainTeam, skaterFor, goalieFor, rosterS, rosterG;
  buildModel();

  /* ================= live state (filled by 3-live.js) ================= */
  var LIVE = { net: 'idle', lastOk: 0, games: {}, recap: {}, fetched: {}, fails: 0, career: {} };
  var nowMs = function () { return typeof window.LDHML_NOW === 'function' ? window.LDHML_NOW() : Date.now(); };
  var todayStr = function () { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date(nowMs())); };
  /* Epoch milliseconds of a game start. The league times are Montreal time. */
  var startMs = LDParsers.startMs;
  var liveRec = function (id) { var x = LIVE.games[id]; return x && x.lv && (x.state === 'live' || x.state === 'over') ? x : null; };
  var liveOf = function (id) { var x = LIVE.games[id]; return x && x.state === 'live' ? x.lv : null; };
  /* eff(g): the game with the live score, when the schedule has no final score yet. */
  var eff = function (g) {
    var x = liveRec(g.id);
    /* The league schedule already lists the running score of a game in progress. The clock decides: a game with a live clock is not final. */
    if (x && x.state === 'live') return Object.assign({}, g, { as: x.lv.gv, hs: x.lv.gh, _live: true });
    if (played(g)) return g;
    return x ? Object.assign({}, g, { as: x.lv.gv, hs: x.lv.gh, _live: false }) : g;
  };
  var boxOf = function (id) {
    var b = BOX.games[id] || (D.po && D.po.box && D.po.box.games[id]) || (LIVE.recap[id] && LIVE.recap[id].game) || null;
    return b && b.t && b.t.length === 2 ? b : null;
  };
  var liveList = function () { return allGames.filter(function (g) { return liveOf(g.id); }); };

  /* ================= small components ================= */
  var ICON_SEARCH = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.6 10.6L14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* LED dot-matrix numerals, like the scoreboard on the wall of the arena. Each glyph is a grid of 7 rows. */
  var GLYPH = {
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
    '.': ['.', '.', '.', '.', '.', '.', '#'],
    '-': ['...', '...', '...', '###', '...', '...', '...'],
    '+': ['...', '.#.', '.#.', '###', '.#.', '.#.', '...'],
    ':': ['.', '.', '#', '.', '#', '.', '.']
  };
  function led(value, cls, h) {
    var s = String(value), x0 = 0, on = '', off = '';
    for (var d = 0; d < s.length; d++) {
      var rows = GLYPH[s.charAt(d)]; if (!rows) continue;
      var w = rows[0].length;
      for (var y = 0; y < 7; y++) for (var x = 0; x < w; x++) {
        var seg = 'M' + (x0 + x + 0.5) + ' ' + (y + 0.5) + 'h0';
        if (rows[y].charAt(x) === '#') on += seg; else off += seg;
      }
      x0 += w + 1;
    }
    var cols = Math.max(1, x0 - 1);
    return '<svg class="led ' + (cls || '') + '" style="--cols:' + cols + (h ? ';--h:' + h + 'px' : '') + '" viewBox="0 0 ' + cols + ' 7" role="img" aria-label="' + esc(s) + '"><path class="off" d="' + off + '"/><path class="on" d="' + on + '"/></svg>';
  }
  function jersey(abb, no, cls) {
    return '<span class="jersey ' + (cls || '') + '" style="--tc:' + colorOf(abb) + '"><svg viewBox="0 0 100 96" aria-hidden="true"><path d="M31 6L8 18L1 44L19 51L23 42V92H77V42L81 51L99 44L92 18L69 6C65 15 58 19 50 19C42 19 35 15 31 6Z"/></svg><b>' + esc(no == null ? '' : no) + '</b></span>';
  }
  /* id: our id or an NBHPA player_id (box scores). */
  function pLink(id, fallback, cls) {
    var u = U(id), p = id && people[u];
    var name = p ? p.name : (BOX.names[id] || fallback || '');
    if (!p) return '<span class="' + (cls || '') + '">' + esc(name) + '</span>';
    return '<a class="tl ' + (cls == null ? 'strong' : cls) + '" href="#player-' + u + '">' + esc(name) + '</a>';
  }
  var abbOfTeam = function (id) { return T[id] ? T[id].abb : '?'; };

  function crest(abb, size) {
    return LDLook.crest(TA[abb] || { abb: abb }, LG.slug, size);
  }
  /* Team code chip in the team colour (shared/look.js). With href: a link to the team page. */
  var tchip = function (abb, link) { var tm = TA[abb]; return LDLook.abbLink(tm || { abb: abb }, LG.slug, link && tm ? '#team-' + tm.id : ''); };
  function teamCell(id) {
    var tm = T[id]; if (!tm) return '';
    return '<span class="tcell">' + tchip(tm.abb, true) + '<a class="tl strong" href="#team-' + tm.id + '">' + esc(tm.name) + '</a></span>';
  }
  function abbLinks(list) { return '<span class="abbs">' + list.map(function (a) { return tchip(a, true); }).join('') + '</span>'; }
  function chip(r, title, href) {
    var letter = r === 'W' ? t('chW') : r === 'L' ? t('chL') : t('chT');
    return href ? '<a class="chip ' + r + '" href="' + href + '" title="' + esc(title) + '">' + letter + '</a>' : '<span class="chip ' + r + '" title="' + esc(title) + '">' + letter + '</span>';
  }
  function chipFor(x) {
    var o = T[x.opp] ? T[x.opp].name : '';
    var key = x.r === 'W' ? 'wonOver' : x.r === 'L' ? 'lostTo' : 'tiedWith';
    return chip(x.r, t(key, { a: x.gf, b: x.ga, o: o }) + ', ' + fmtShort(x.g.date), '#team-' + x.opp);
  }
  function formHtml(id) {
    var last = results[id].slice(-5);
    return '<span class="form">' + last.map(chipFor).join('') + '</span>';
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? t(one) : t(many)); }

  /* ================= sortable tables ================= */
  /* comp.v: the numbers the visitor chose: 'season', 'po' (the playoffs) or 'all' (both added, team and player pages only).
   * Empty: no choice yet (see poMode and ownMode). One choice for the team, player and Stats pages (compBar). */
  var ui = { comp: { v: '' }, sort: {}, players: { q: '', team: '', sex: '' }, goalies: { team: '' }, sched: { team: '' }, team: { tab: 'games', group: 'reg' }, game: { side: '' }, career: {} };

  function dataTable(id, cols, rows, def, opts) {
    opts = opts || {};
    var st = ui.sort[id] || def;
    var col = cols.filter(function (c) { return c.k === st.k; })[0] || cols.filter(function (c) { return c.k === def.k; })[0];
    var val = function (r) { var v = col.sv ? col.sv(r) : col.get(r); return v == null ? -Infinity : v; };
    var sorted = opts.static ? rows : rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      var x = val(a[0]), y = val(b[0]);
      var c = (typeof x === 'string' || typeof y === 'string') ? String(x).localeCompare(String(y), loc(), { sensitivity: 'base' }) : (x === y ? 0 : x - y);
      if (!c) return a[1] - b[1];
      return st.dir === 'asc' ? c : -c;
    }).map(function (a) { return a[0]; });
    var head = cols.map(function (c) {
      var cls = (c.num ? 'num ' : '') + (c.stick ? 'stick' : '');
      if (opts.static || c.nosort) return '<th scope="col" class="' + cls + '" title="' + esc(c.title || '') + '">' + esc(c.label) + '</th>';
      var sorted = c.k === col.k;
      return '<th scope="col" class="' + cls + '"' + (sorted ? ' aria-sort="' + (st.dir === 'asc' ? 'ascending' : 'descending') + '"' : '') + '>' +
        '<button type="button" data-sort="' + id + '|' + c.k + '|' + (c.dir || 'desc') + '" title="' + esc(c.title || '') + '">' + esc(c.label) + '</button></th>';
    }).join('');
    /* opts.tail: rows with no numbers (none: true), always at the end, whatever the sort: a name, then dashes. */
    var body = sorted.concat(opts.tail || []).map(function (r, i) {
      return '<tr' + (opts.rowCls && opts.rowCls(r) ? ' class="' + opts.rowCls(r) + '"' : '') + '>' + cols.map(function (c) {
        var cls = (c.num ? 'num ' : '') + (c.stick ? 'stick ' : '') + (c.key ? 'key' : '');
        var inner = r.none && c.k !== 'name' ? '<span class="nil">–</span>' : c.html ? c.html(r, i) : esc(c.get(r));
        return '<td class="' + cls + '">' + inner + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="tbl-wrap" data-keepx="' + esc(id) + '"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  var numCol = function (k, label, get, extra) {
    var l = L(label);
    var c = { k: k, label: l[0], title: l[1], num: true, get: get, dir: 'desc' };
    if (extra) Object.keys(extra).forEach(function (x) { c[x] = extra[x]; });
    return c;
  };
  /* First column of a list (sticky on phones): rank in the list, team chip, name. "+1": also subbed for one other team. */
  var whoCol = function (label, opts) {
    return {
      k: 'name', label: label, title: label, get: function (p) { return p.name; }, dir: 'asc', stick: true,
      html: function (p, i) {
        var subs = p.also && p.also.length ? p.also : (p.teams || []).slice(1);
        return '<span class="who"><span class="ix num">' + (i + 1) + '</span>' + (opts.team ? '' : tchip(p.teams[0], true)) + (p.none && !people[p.id] ? '<b class="nolnk">' + esc(p.name) + '</b>' : '<a class="tl strong" href="#player-' + p.id + '">' + esc(p.name) + '</a>') +
          (opts.team && (p.none ? p.c : (OURP[p.id] || {}).c && OURP[p.id].abb === opts.team) ? '<em class="subtag cap" title="' + esc(t('captain')) + '">C</em>' : '') +
          (!opts.team && subs.length ? '<span class="plus" title="' + esc(t('plusSubs', { t: subs.join(', ') })) + '">+' + subs.length + '</span>' : '') + '</span>';
      }
    };
  };
  var meRow = function (p) { return isMe(p.id) ? 'me' : ''; };

  /* ---- column sets ---- */
  function standingsCols(compact) {
    var hasOtl = teams.some(function (x) { return x.otl > 0; });
    var cols = [
      { k: 'pos', label: t('team'), title: t('rank'), get: function (x) { return x.pos; }, dir: 'asc', stick: true, html: function (x) { return '<span class="who"><span class="ix num">' + x.pos + '</span>' + teamCell(x.id) + '</span>'; } },
      numCol('gp', 'gp', function (x) { return x.gp; }),
      numCol('w', 'w', function (x) { return x.w; }),
      numCol('l', 'l', function (x) { return x.l; }),
      numCol('t', 't', function (x) { return x.t; })
    ];
    if (hasOtl) cols.push(numCol('otl', 'otl', function (x) { return x.otl; }));
    cols.push(numCol('pts', 'pts', function (x) { return x.pts; }, { key: true, sv: function (x) { return -x.pos; } }));
    if (!compact) {
      cols.push(numCol('gf', 'gf', function (x) { return x.gf; }));
      cols.push(numCol('ga', 'ga', function (x) { return x.ga; }, { dir: 'asc' }));
    }
    cols.push(numCol('diff', 'diff', function (x) { return x.diff; }, { html: function (x) { return '<span class="' + (x.diff > 0 ? 'pos' : x.diff < 0 ? 'neg' : '') + '">' + (x.diff > 0 ? '+' : '') + x.diff + '</span>'; } }));
    if (!compact) {
      cols.push({ k: 'l5', label: L('l5')[0], title: L('l5')[1], nosort: true, get: function () { return ''; }, html: function (x) { return formHtml(x.id); } });
      cols.push(numCol('ppg', 'ppg', function (x) { return x.ppg; }, { html: function (x) { return f2(x.ppg); } }));
      cols.push({ k: 'strk', label: L('strk')[0], title: L('strk')[1], num: true, nosort: true, get: function () { return ''; }, html: function (x) { return esc(streakOf(x.id)); } });
    }
    return cols;
  }
  var teamsHtml = function (p) { return abbLinks(p.teams) + (p.also && p.also.length ? '<span class="also" title="' + esc(t('alsoPlayed')) + '">' + t('alsoShort') + ' ' + abbLinks(p.also) + '</span>' : ''); };
  /* Every team of the person, at the end of the row (the first column has the main team). */
  var teamsCol = function () { return { k: 'team', label: t('teams'), title: t('teams'), get: function (p) { return p.teams.join(','); }, dir: 'asc', html: teamsHtml }; };
  function skaterCols(opts) {
    opts = opts || {};
    var has = function (k) { return (opts.rows || skaters).some(function (p) { return p[k] > 0; }); };
    var cols = [whoCol(t('player'), opts)];
    cols.push(numCol('gp', 'gp', function (p) { return p.gp; }));
    cols.push(numCol('g', 'g', function (p) { return p.g; }));
    cols.push(numCol('a', 'a', function (p) { return p.a; }));
    cols.push(numCol('p', 'pts', function (p) { return p.p; }, { key: true, sv: function (p) { return p.p * 1e6 + p.g * 1e3 + (999 - p.gp); } }));
    cols.push(numCol('pgp', 'pgp', function (p) { return p.gp ? p.p / p.gp : 0; }, { html: function (p) { return p.gp ? f2(p.p / p.gp) : '0.00'; } }));
    cols.push(numCol('pim', 'pim', function (p) { return p.pim; }, { html: function (p) { return mins(p.pim); } }));
    if (has('gwg')) cols.push(numCol('gwg', 'gwg', function (p) { return p.gwg; }));
    [['ppg', 'ppgl'], ['ppp', 'ppp'], ['shg', 'shg'], ['shp', 'shp'], ['otg', 'otg']].forEach(function (x) {
      if (has(x[0])) cols.push(numCol(x[0], x[1], function (p) { return p[x[0]]; }));
    });
    if (!opts.team) cols.push(teamsCol());
    return cols;
  }
  function goalieCols(opts) {
    opts = opts || {};
    var cols = [whoCol(t('goalie'), opts)];
    cols.push(numCol('gp', 'gp', function (p) { return p.gp; }));
    cols.push(numCol('w', 'w', function (p) { return p.w; }));
    cols.push(numCol('l', 'l', function (p) { return p.l; }));
    cols.push(numCol('t', 't', function (p) { return p.t; }));
    if (!opts.compact) {
      cols.push(numCol('ga', 'ga', function (p) { return p.ga; }, { dir: 'asc' }));
    }
    cols.push(numCol('gaa', 'gaa', function (p) { return p.gaa; }, { key: true, dir: 'asc', html: function (p) { return f2(p.gaa); } }));
    cols.push(numCol('so', 'so', function (p) { return p.so; }));
    if (!opts.compact) {
      cols.push(numCol('min', 'min', function (p) { return p.mp; }, { html: function (p) { return mins(p.mp); } }));
      if (goalies.some(function (p) { return p.pim > 0; })) cols.push(numCol('pim', 'pim', function (p) { return p.pim; }, { html: function (p) { return mins(p.pim); } }));
    }
    if (!opts.team) cols.push(teamsCol());
    return cols;
  }

