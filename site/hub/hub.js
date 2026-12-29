/* LDHML entry page and section pages. One small app, two kinds of page (H.kind):
 *   root     /            one card per section (draft leagues, team leagues). No request to the league server.
 *   section  /<section>/  one card per league of the section, the people of the section, a player page per person.
 * The numbers come from the snapshot built into the page. On a section page, the standings of each league are read
 * again from the public API when the page opens (one request at a time, it stops after 2 failures), and our lineups are read
 * once from the tools (useLineups). */
var H = JSON.parse(document.getElementById('hub-data').textContent);
var $ = function (s, r) { return (r || document).querySelector(s); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
var API = 'https://admin.nbhpa.com', TOOLS = 'https://draft.ldhml.com/';
window.LDLook.imgBase = TOOLS;   // our own logos (img/...) are served there
/* The visitor's own player, chosen on a league page ("C'est moi"): { id, name, at: the league page, from the site root }. */
var ME = null;
try { ME = JSON.parse(localStorage.getItem('ldhml-me') || 'null'); if (!ME || !/^[A-Za-z0-9]+$/.test(ME.id || '') || !/^([a-z0-9-]+\/)*$/.test(ME.at || '')) ME = null; } catch (e) { ME = null; }
var lang = 'fr';
try { var sv = localStorage.getItem('ldhml-lang'); if (sv === 'fr' || sv === 'en') lang = sv; } catch (e) { /* storage can be blocked */ }

var STR = {
  fr: {
    leagues: 'Ligues', teams: 'équipes', games: 'matchs', played: 'matchs joués', pts: 'PTS',
    leader: 'En tête', scorer: 'Meilleur pointeur', champions: 'Champions', nights: 'Prochaines soirées', tonight: 'Ce soir',
    noNight: 'Aucun match à venir pour le moment.', po: 'Séries', gm: 'match', gms: 'matchs', mainNav: 'Menu principal', switchL: 'Changer de ligue', langName: 'English', langAria: 'Switch to English', meLine: 'Ta fiche', tagline: 'Ta ligue, ton sport, ta gang', leagueFull: 'Ligue de dek hockey mixte de Lanaudière', noNext: 'saison terminée', soon: 'la saison va commencer', wordHome: 'Accueil LDHML',
    of: 'sur', gp: 'MJ', noGames: 'Pas de match joué', pointsShort: 'pts',
    sections: 'Sections', nLeagues: '{n} ligues', nLeague: '{n} ligue', nTeams: '{n} équipes', nPeople: '{n} joueurs', openSection: 'Ouvrir la section {s}',
    allOf: 'Toutes les ligues {s}', hubName: 'Accueil LDHML', home: 'Ligues', players: 'Joueurs', people: 'joueurs',
    filter: 'Filtrer par nom', nShown: '{n} joueurs', noPlayers: 'Aucun joueur ne correspond.', player: 'Joueur',
    rating: 'Cote', ratingS: 'Cote de joueur', ratingG: 'Cote de gardien', ratingSShort: 'Cote J', ratingGShort: 'Cote G', ratingNote: 'La cote vient de la NBHPA. Elle existe séparément pour joueur et pour gardien. Plus le chiffre est petit, plus la cote est forte (H8 est plus forte que H12). Un intervalle de cotes reste dans une seule échelle (H, W ou J).',
    skater: 'Joueur', goalie: 'Gardien', otherSection: 'Joue aussi dans la section {s} :',
    profile: 'Profil {s}', notFound: 'Joueur introuvable', notFoundText: 'Cette personne ne joue pas dans les ligues {s} cette saison.', back: 'Retour aux joueurs', wait: 'Chargement…', noNums: 'La NBHPA n’a pas de statistiques pour ce joueur dans cette ligue cette saison.',
    snapNote: 'Chiffres du {t}. Les pages des ligues ont les chiffres en direct.', ownRanks: 'Cotes de la section',
    allSex: 'Tous', women: 'Femmes', men: 'Hommes', allRoles: 'Tous les rôles', skaters: 'Joueurs', goalies: 'Gardiens', sortRank: 'Cliquez pour trier : la plus forte d’abord, puis la plus faible.', filters: 'Filtres', close: 'Fermer', sexLabel: 'Sexe', roleLabel: 'Rôle', showN: 'Voir {n} joueurs', rankFrom: 'De…', rankTo: 'À…', otherRanks: 'Autres', rankOrder: 'Plus le chiffre est petit, plus la cote est forte : H8 est plus forte que H12. W7+ est entre W6 et W7. H, W et J sont des échelles séparées.', noRank: 'Sans cote', allLeaguesF: 'Toutes les ligues', clearFilters: 'Effacer les filtres',
    inLeague: '{p} : statistiques dans {l}', mainTag: 'Équipe principale', subShort: 'SUB:', subFor: 'Remplaçant pour', leaguesTeams: 'Ligues et équipes',
    cG: 'B', cA: 'A', cP: 'PTS', cPim: 'PUN', cW: 'V', cL: 'D', cT: 'N', cGaa: 'MOY'
  },
  en: {
    leagues: 'Leagues', teams: 'teams', games: 'games', played: 'games played', pts: 'PTS',
    leader: 'Leading', scorer: 'Top scorer', champions: 'Champions', nights: 'Next game nights', tonight: 'Tonight',
    noNight: 'No upcoming games for now.', po: 'Playoffs', gm: 'game', gms: 'games', mainNav: 'Main menu', switchL: 'Change league', langName: 'Français', langAria: 'Passer au français', meLine: 'Your page', tagline: 'Your league, your sport, your crew', leagueFull: 'Lanaudière mixed dek hockey league', noNext: 'season over', soon: 'the season starts soon', wordHome: 'LDHML home',
    of: 'of', gp: 'GP', noGames: 'No game played yet', pointsShort: 'pts',
    sections: 'Sections', nLeagues: '{n} leagues', nLeague: '{n} league', nTeams: '{n} teams', nPeople: '{n} players', openSection: 'Open the {s} section',
    allOf: 'All {s} leagues', hubName: 'LDHML home', home: 'Leagues', players: 'Players', people: 'players',
    filter: 'Filter by name', nShown: '{n} players', noPlayers: 'No player matches.', player: 'Player',
    rating: 'Rating', ratingS: 'Player rating', ratingG: 'Goalie rating', ratingSShort: 'Rtg S', ratingGShort: 'Rtg G', ratingNote: 'The rating comes from NBHPA. A player rating and a goalie rating are separate. A lower number is a stronger rating (H8 is stronger than H12). A rating range stays inside one scale (H, W or J).',
    skater: 'Player', goalie: 'Goalie', otherSection: 'Also plays in the {s} section:',
    profile: '{s} profile', notFound: 'Player not found', notFoundText: 'This person does not play in the {s} leagues this season.', back: 'Back to the players', wait: 'Loading…', noNums: 'The NBHPA has no stats for this player in this league this season.',
    snapNote: 'Numbers of {t}. The league pages have the live numbers.', ownRanks: 'Section ratings',
    allSex: 'All', women: 'Women', men: 'Men', allRoles: 'All roles', skaters: 'Players', goalies: 'Goalies', sortRank: 'Click to sort: strongest first, then weakest first.', filters: 'Filters', close: 'Close', sexLabel: 'Sex', roleLabel: 'Role', showN: 'Show {n} players', rankFrom: 'From…', rankTo: 'To…', otherRanks: 'Other', rankOrder: 'A lower number is a stronger rating: H8 is stronger than H12. W7+ is between W6 and W7. H, W and J are separate scales.', noRank: 'No rating', allLeaguesF: 'All leagues', clearFilters: 'Clear filters',
    inLeague: '{p}: stats in {l}', mainTag: 'Main team', subShort: 'SUB:', subFor: 'Subbed for', leaguesTeams: 'Leagues and teams',
    cG: 'G', cA: 'A', cP: 'PTS', cPim: 'PIM', cW: 'W', cL: 'L', cT: 'T', cGaa: 'GAA'
  }
};
var t = function (k, v) { var s = (STR[lang][k] != null ? STR[lang][k] : k); Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; };
var season = function () { var s = H.season; return lang === 'fr' ? s : s.replace('Automne', 'Fall').replace('Hiver', 'Winter').replace('Été', 'Summer').replace('Printemps', 'Spring'); };
var nameOf = function (s) { return s && s.name ? (s.name[lang] || s.name.fr) : ''; };

var today = function () {
  if (window.LDHML_NOW) return window.LDHML_NOW.slice(0, 10);
  try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' }); } catch (e) { return new Date().toISOString().slice(0, 10); }
};
var fmtDay = function (d) {
  var x = new Date(d + 'T12:00:00Z');
  return x.toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
};
var fmtStamp = function (iso) {
  var x = new Date(iso);
  if (isNaN(x)) return '';
  return x.toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'long', timeZone: 'America/Toronto' });
};
var fmtShort = function (d) {
  return new Date(d + 'T12:00:00Z').toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
};

var logoMark = function (key) { return key ? '<span class="mk lg-logo-' + esc(key) + '" aria-hidden="true"></span>' : '<span class="mk dot" aria-hidden="true"></span>'; };
var title1 = function (txt) { return '<h1 class="ph"><span>' + esc(txt) + '</span></h1>'; };
var secH = function (txt) { return '<div class="sec-h"><h2><span>' + esc(txt) + '</span></h2></div>'; };
var fTime = function (x) { return lang === 'fr' ? String(x || '').replace(':', 'h') : String(x || ''); };

/* Teams look and link the same as on the league pages (shared/look.js, docs/presentation.md).
 * Links are relative to a section page: a league is at "<league path>/". */
var teamOf = function (l, abb) { return (l.teamList || []).filter(function (x) { return x.abb === abb; })[0] || { abb: abb }; };
/* The team, with the facts of a row (standings, champion); our own name wins (useLineups). */
var teamAs = function (l, abb, more) { var b = teamOf(l, abb), o = Object.assign({}, b, more); if (b.own) o.name = b.name; return o; };
var teamHref = function (l, tm) { return tm.id ? l.path + '/#team-' + tm.id : ''; };
var chipOf = function (l, abb) { var tm = teamOf(l, abb); return window.LDLook.abbLink(tm, l.slug, teamHref(l, tm)); };
var teamChips = function (l, abbs) { return '<span class="abbs">' + abbs.map(function (a) { var tm = teamOf(l, a); return window.LDLook.abbLink(tm, l.slug, teamHref(l, tm)); }).join('') + '</span>'; };
var badgeOf = function (l, o) { return window.LDLook.leagueBadge({ slug: l.slug, short: l.short, name: l.name, logo: l.logo }, Object.assign({ theme: l.theme }, o)); };
var teamName = function (l, tm) { var href = teamHref(l, tm); return href ? '<a class="tl strong" href="' + esc(href) + '">' + esc(tm.name || tm.abb) + '</a>' : esc(tm.name || tm.abb); };

var live = {}; // slug -> fresher standings, once read from the API

/* live[slug] = { played, top }: fresher numbers from the API. (Bug until 2026-10-15: this returned the whole object, so the
 * live refresh of the cards crashed, silently; with routes, coming back to #home then crashed the page.) */
function standingsOf(l) { return live[l.slug] ? live[l.slug].top : l.top; }
function playedOf(l) { return live[l.slug] ? live[l.slug].played : l.played; }

/* Next game date of each league, soonest first. */
function nextNights(list) {
  var td = today(), rows = [];
  list.forEach(function (l) {
    var up = l.upcoming.filter(function (g) { return g.date >= td; });
    if (!up.length) return;
    var date = up.map(function (g) { return g.date; }).sort()[0];
    var gs = up.filter(function (g) { return g.date === date; });
    rows.push({ l: l, date: date, n: gs.length, first: gs.map(function (g) { return g.time; }).sort()[0], isToday: date === td, po: gs.some(function (g) { return g.po; }) });
  });
  rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.l.name < b.l.name ? -1 : 1; });
  return rows;
}

var gmCount = function (n) { return n + ' ' + (n === 1 ? t('gm') : t('gms')); };
/* The season is over and the league has its champion (picked in the tools): the champion takes the place of "season over".
 * Plain text: the whole row is one link to the league, whose home page has the champion card. */
var TROPHY = '<svg class="troph" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5v1A3.5 3.5 0 0 0 8 10.5M16 6h3.5v1a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.5 20h7"/></svg>';
function champLine(l) {
  if (!l.champion) return '';
  var tm = teamAs(l, l.champion.abb, l.champion);
  /* narrow screens (owner, 2026-12-21): the label never wraps; only the team name shortens */
  return '<span class="lrow-ch">' + TROPHY + '<span class="lrow-chl">' + esc(t('champions')) + '</span>' + window.LDLook.abbLink(tm, l.slug, null) + '<b>' + esc(tm.name || tm.abb) + '</b></span>';
}
/* One row per league: its next game night. A playoff night opens the playoff page of the league. */
function leagueRow(l, href, r) {
  return '<a class="lrow" data-t="' + esc(l.theme) + '" href="' + esc(href) + '">' + logoMark(l.logo) + '<span class="lrow-n"><b>' + esc(l.short) + (r && r.po ? ' <span class="potag">' + t('po') + '</span>' : '') + '</b><small>' +
    (r ? (r.isToday ? '<em>' + t('tonight') + '</em>' : esc(fmtShort(r.date))) + ' · ' + esc(fTime(r.first)) + ' · ' + gmCount(r.n) : champLine(l) || t(l.played || l.champion ? 'noNext' : 'soon')) + '</small></span><span class="go" aria-hidden="true">›</span></a>';
}
function nightHtml(list, prefix) {
  var rows = nextNights(list);
  return '<section class="sec">' + secH(rows.length && rows[0].isToday ? t('tonight') : t('nights')) + (rows.length ? '<div class="box">' + rows.map(function (r) {
    return leagueRow(r.l, prefix + r.l.path + '/#' + (r.isToday ? 'live' : r.po ? 'playoffs' : 'schedule'), r);
  }).join('') + '</div>' : '<p class="empty">' + t('noNight') + '</p>') + '</section>';
}

function cardHtml(l) {
  var top = standingsOf(l), pl = playedOf(l);
  var pct = l.total ? Math.min(100, Math.round(pl / l.total * 100)) : 0;
  var rows = top.slice(0, 3).map(function (r, i) {
    var tm = teamAs(l, r.abb, { id: r.id || teamOf(l, r.abb).id, name: window.LDParsers.niceName(r.name) });
    return '<li><span class="rk">' + (i + 1) + '</span><span class="nm">' + chipOf(l, r.abb) + teamName(l, tm) + '</span><span class="rec">' + r.w + '-' + r.l + '-' + r.t + '</span><b>' + r.pts + '</b></li>';
  }).join('');
  var sc = l.scorer;
  var scorer = sc && sc.id ? '<a class="tl strong" href="' + esc(l.path) + '/#player-' + esc(sc.id) + '">' + esc(sc.name) + '</a> ' + teamChips(l, [sc.abb]) : sc ? esc(sc.name) : '';
  return '<article class="lcard box" data-slug="' + esc(l.slug) + '" data-t="' + esc(l.theme) + '"><div class="lcard-head">' + logoMark(l.logo) +
    '<h3><a class="lcard-link" href="' + esc(l.path) + '/">' + esc(l.short) + '</a></h3><span class="go" aria-hidden="true">›</span></div>' +
    '<p class="lcard-meta">' + l.teams + ' ' + t('teams') + ' · ' + pl + ' ' + t('of') + ' ' + l.total + ' ' + t('games') + '</p>' +
    '<div class="bar" role="img" aria-label="' + pl + ' / ' + l.total + '"><i style="width:' + pct + '%"></i></div>' +
    (pl ? '<ol class="lcard-top" aria-label="' + t('leader') + '">' + rows + '</ol>' : '<p class="lcard-none">' + t('noGames') + '</p>') +
    /* the champion (owner, 2026-12-17; picked in the tools) */
    (l.champion ? '<p class="lcard-sc lcard-ch"><small>' + t('champions') + '</small><span>' + chipOf(l, l.champion.abb) + teamName(l, teamAs(l, l.champion.abb, l.champion)) + '</span></p>' : '') +
    (l.scorer && pl ? '<p class="lcard-sc"><small>' + t('scorer') + '</small><span>' + scorer + '</span><b>' + l.scorer.p + ' ' + t('pointsShort') + '</b></p>' : '') +
    '</article>';
}

/* ================= entry page: one block per section, with its leagues ================= */
var statList = function (items) { return '<dl class="hstats">' + items.map(function (x) { return '<div><dt>' + x[1] + '</dt><dd>' + x[0] + '</dd></div>'; }).join('') + '</dl>'; };
function sectionCard(s) {
  var teams = s.leagues.reduce(function (a, l) { return a + l.teams; }, 0), next = {};
  nextNights(s.leagues).forEach(function (r) { next[r.l.slug] = r; });
  return '<article class="scard neon" data-section="' + esc(s.key) + '"><h2><a href="' + esc(s.path) + '/" aria-label="' + esc(t('openSection', { s: nameOf(s) })) + '">LDHML ' + esc(nameOf(s)) + ' <span class="go" aria-hidden="true">›</span></a></h2>' +
    '<p class="note">' + t(s.leagues.length === 1 ? 'nLeague' : 'nLeagues', { n: s.leagues.length }) + ' · ' + t('nTeams', { n: teams }) + ' · ' + t('nPeople', { n: s.people }) + '</p>' +
    '<div class="box">' + s.leagues.map(function (l) { return leagueRow(l, s.path + '/' + l.path + '/', next[l.slug]); }).join('') + '</div></article>';
}
/* The visitor's own page, one tap away (chosen on a league page). */
var meStrip = function (up) { return ME && ME.at ? '<p class="mestrip"><a href="' + esc(up + ME.at) + '#me"><b>' + esc(ME.name) + '</b><span class="lnk">' + t('meLine') + ' →</span></a></p>' : ''; };
function renderRoot() {
  var all = [];
  H.sections.forEach(function (s) { all = all.concat(s.leagues); });
  var totals = all.reduce(function (a, l) { a.teams += l.teams; a.played += playedOf(l); return a; }, { teams: 0, played: 0 });
  $('#main').innerHTML = meStrip('') + '<p class="kick">' + esc(season()) + '</p>' + title1('LDHML') +
    statList([[all.length, t('leagues')], [totals.teams, t('teams')], [totals.played, t('played')]]) + '<h2 class="sr">' + t('sections') + '</h2><div class="scards">' + H.sections.map(sectionCard).join('') + '</div>';
  document.title = 'LDHML | ' + season();
}

/* ================= section page ================= */
var S = H.section;
/* Player list filters: name, sex (f/m), role (s skater / g goalie), rank range (rFrom = strongest bound, rTo = weakest bound;
 * a value that is not on the scale, "N/C" or "-" = no rank, is an exact match), league (slug). */
var FILTERS0 = { q: '', sex: '', role: '', rFrom: '', rTo: '', lg: '' };
var ui = Object.assign({}, FILTERS0);
var SCALE = window.LDRanks.nbhpa; // our own rank systems will bring their own scale (LDRanks.scale)
var PEOPLE = {};
(H.people || []).forEach(function (p) { PEOPLE[p.id] = p; });
var leagueBy = {};
(H.leagues || []).forEach(function (l) { leagueBy[l.slug] = l; });
var mins = function (sec) { return Math.round((sec || 0) / 60); };
var playedIn = function (p) { return (H.leagues || []).filter(function (l) { return p.lg[l.slug]; }); };
var rankTxt = function (v) { return v ? esc(v) : '-'; };

function parseRoute() {
  var h = String(location.hash || '').replace(/^#/, '');
  var m = h.match(/^player-([A-Za-z0-9]+)$/);
  if (m) return { name: 'player', id: m[1] };
  if (h === 'players') return { name: 'players' };
  return { name: 'home' };
}
function viewSectionHome() {
  var list = H.leagues;
  var totals = list.reduce(function (a, l) { a.teams += l.teams; a.played += playedOf(l); return a; }, { teams: 0, played: 0 });
  return meStrip('../') + '<p class="kick">' + esc(season()) + '</p>' + title1(nameOf(S)) +
    statList([[list.length, t('leagues')], [totals.teams, t('teams')], ['<a href="#players">' + H.people.length + '</a>', t('people')], [totals.played, t('played')]]) +
    nightHtml(list, '') + '<section class="sec">' + secH(t('leagues')) + '<div class="lcards">' + list.map(cardHtml).join('') + '</div></section>';
}
/* Each league of the person, as a league badge: the league part opens the person's page in that league,
 * the team chips inside open the team pages (docs/presentation.md). */
function personBadge(p, l, size) {
  return badgeOf(l, { href: l.path + '/#player-' + p.id, title: t('inLeague', { p: p.name, l: l.name }), size: size,
    teams: size ? [] : p.lg[l.slug].teams.map(function (a) { var tm = teamOf(l, a); return { abb: a, name: tm.name, href: teamHref(l, tm) }; }) });
}
function leagueChips(p) {
  return '<span class="lgbs">' + playedIn(p).map(function (l) { return personBadge(p, l); }).join('') + '</span>';
}
/* The positions a person played (in the selected league, or in any league of the section), and the ranks for them. */
function playedAs(p) {
  var ms = (ui.lg ? [p.lg[ui.lg]] : Object.keys(p.lg).map(function (k) { return p.lg[k]; })).filter(Boolean);
  var as = function (k) { return ms.some(function (m) { return m[k] || m.quiet === k; }); };
  return { s: as('s'), g: as('g'), any: ms.length > 0 };
}
function passes(p, q) {
  var pa = playedAs(p);
  if (!pa.any) return false;
  if (q && norm(p.name).indexOf(q) < 0) return false;
  if (ui.sex && p.sex !== ui.sex) return false;
  if (ui.role && !pa[ui.role]) return false;
  if (ui.rFrom || ui.rTo) {
    /* The rank of the selected role, or of every position the person played. */
    var pos = ui.role ? [ui.role] : ['s', 'g'].filter(function (k) { return pa[k]; });
    var exact = ui.rFrom && !SCALE.key(ui.rFrom);
    var ok = function (r) { return exact ? (ui.rFrom === '-' ? !r : r === ui.rFrom) : SCALE.inRange(r, ui.rFrom, ui.rTo); };
    if (!pos.some(function (k) { return ok(p.rank[k]); })) return false;
  }
  return true;
}
/* The ranks of this section, strongest first, grouped by scale (H, W, J); values not on the scale last. */
function rankList() {
  var seen = {};
  H.people.forEach(function (p) { ['s', 'g'].forEach(function (k) { if (p.rank[k]) seen[p.rank[k]] = 1; }); });
  return SCALE.sort(Object.keys(seen));
}
/* Range select: an optgroup per scale group. "from" also offers the values off the scale (exact match; "to" is then off). */
function rankSel(k, id, first, withOther) {
  var groups = {}, order = [], other = [];
  rankList().forEach(function (r) { var x = SCALE.key(r); if (!x) { other.push(r); return; } if (!groups[x.cat]) { groups[x.cat] = []; order.push(x.cat); } groups[x.cat].push(r); });
  var opt = function (v, label) { return '<option value="' + esc(v) + '"' + (ui[k] === v ? ' selected' : '') + '>' + esc(label) + '</option>'; };
  var off = k === 'rTo' && ui.rFrom && !SCALE.key(ui.rFrom);
  return '<select id="' + id + '" class="ctl" data-fsel="' + k + '" aria-label="' + esc(first) + '"' + (off ? ' disabled' : '') + '>' + opt('', first) +
    order.map(function (c) { return '<optgroup label="' + esc(c) + '">' + groups[c].map(function (r) { return opt(r, r); }).join('') + '</optgroup>'; }).join('') +
    (withOther ? '<optgroup label="' + esc(t('otherRanks')) + '">' + other.map(function (r) { return opt(r, r); }).join('') + opt('-', t('noRank')) + '</optgroup>' : '') + '</select>';
}
var FPANEL = false; // the filter panel is open (phones)
function filterBar(n) {
  var seg = function (k, opts) {
    return '<div class="seg" role="group">' + opts.map(function (o) { return '<button type="button" data-f="' + k + '=' + o[0] + '" aria-pressed="' + (ui[k] === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
  };
  var sel = function (k, id, label, opts) {
    return '<select id="' + id + '" class="ctl" data-fsel="' + k + '" aria-label="' + esc(label) + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (ui[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  };
  var any = ui.q || ui.sex || ui.role || ui.rFrom || ui.rTo || ui.lg;
  var active = [ui.sex, ui.role, ui.rFrom || ui.rTo, ui.lg].filter(Boolean).length;
  var grp = function (label, html) { return '<div class="fp-grp"><span class="fp-lbl">' + esc(label) + '</span>' + html + '</div>'; };
  /* One set of controls. Desktop: inline in the bar (the panel box is "display: contents").
   * Phones: the bar has the search and a "Filters" button; the controls are in a side panel (FPANEL). */
  return '<div class="controls fbar' + (FPANEL ? ' fp-on' : '') + '"><input id="pq" class="ctl" type="search" data-q placeholder="' + esc(t('filter')) + '" value="' + esc(ui.q) + '" aria-label="' + esc(t('filter')) + '" autocomplete="off">' +
    '<button type="button" class="fbtn" data-fpanel aria-expanded="' + FPANEL + '" aria-controls="fpanel">' + t('filters') + (active ? ' <b>' + active + '</b>' : '') + '</button>' +
    '<div class="fp-back" data-fpanel-close></div>' +
    '<div class="fpanel" id="fpanel" role="dialog" aria-label="' + esc(t('filters')) + '"><div class="fp-head"><b>' + t('filters') + '</b><button type="button" class="fp-x" data-fpanel-close aria-label="' + esc(t('close')) + '">×</button></div>' +
    grp(t('sexLabel'), seg('sex', [['', t('allSex')], ['f', t('women')], ['m', t('men')]])) +
    grp(t('roleLabel'), seg('role', [['', t('allRoles')], ['s', t('skaters')], ['g', t('goalies')]])) +
    grp(t('rating'), '<span class="rk-range" title="' + esc(t('rankOrder')) + '"><span class="rk-l">' + t('rating') + '</span>' + rankSel('rFrom', 'prfrom', t('rankFrom'), true) + rankSel('rTo', 'prto', t('rankTo'), false) + '</span><p class="fp-note">' + esc(t('rankOrder')) + '</p>') +
    (H.leagues.length > 1 ? grp(t('leagues'), sel('lg', 'plg', t('leagues'), [['', t('allLeaguesF')]].concat(H.leagues.map(function (l) { return [l.slug, l.name]; })))) : '') +
    (any ? '<button type="button" class="lnk clearf clearf-d" data-fclear>' + t('clearFilters') + '</button>' : '') +
    '<div class="fp-foot"><button type="button" class="lnk clearf" data-fclear' + (any ? '' : ' disabled') + '>' + t('clearFilters') + '</button><button type="button" class="fp-go" data-fpanel-close>' + esc(t('showN', { n: n })) + '</button></div>' +
    '</div></div>';
}
/* Sorting of the player list (kept apart from the filters: "Clear filters" does not reset it).
 * Columns: name; rs / rg = skater / goalie rating, "asc" = strongest first (shared rank scale); lg = number of leagues.
 * A missing rating always goes last, in both directions. */
var SORT = { k: 'name', dir: 'asc' };
var SORT_DEF = { name: 'asc', rs: 'asc', rg: 'asc', lg: 'desc' };
function sortPeople(list) {
  var byName = function (a, b) { return a.name.localeCompare(b.name, lang === 'en' ? 'en' : 'fr', { sensitivity: 'base' }); };
  var sign = SORT.dir === 'asc' ? 1 : -1;
  var rankCmp = function (pos) {
    return function (a, b) {
      var ra = a.rank[pos], rb = b.rank[pos];
      if (!ra || !rb) return ra ? -1 : rb ? 1 : 0;              // no rating: last, whatever the direction
      var ka = SCALE.key(ra), kb = SCALE.key(rb);
      if (!ka || !kb) return ka ? -sign : kb ? sign : 0;          // off the scale (N/C): after the scale
      return (ka.g - kb.g || ka.s - kb.s) * sign;
    };
  };
  var cmp = { name: function (a, b) { return byName(a, b) * sign; }, rs: rankCmp('s'), rg: rankCmp('g'),
    lg: function (a, b) { return (Object.keys(a.lg).length - Object.keys(b.lg).length) * sign; } }[SORT.k];
  return list.slice().sort(function (a, b) { return cmp(a, b) || byName(a, b); });
}
function sortTh(k, label, title, cls) {
  var on = SORT.k === k;
  return '<th scope="col" class="' + (cls || '') + '"' + (on ? ' aria-sort="' + (SORT.dir === 'asc' ? 'ascending' : 'descending') + '"' : '') + (title ? ' title="' + esc(title) + '"' : '') + '>' +
    '<button type="button" data-psort="' + k + '">' + esc(label) + '</button></th>';
}
function viewPlayers() {
  var q = norm(ui.q.trim());
  var list = sortPeople(H.people.filter(function (p) { return passes(p, q); }));
  var rows = list.map(function (p) {
    /* The badges are in their own column; on phones they move under the name (CSS .pl-under / .pl-lgcol). */
    var chips = leagueChips(p);
    return '<tr><td class="stick"><a class="tl strong" href="#player-' + esc(p.id) + '">' + esc(p.name) + '</a><div class="pl-under">' + chips + '</div></td><td class="num">' + rankTxt(p.rank.s) + '</td><td class="num">' + rankTxt(p.rank.g) + '</td><td class="pl-lgcol">' + chips + '</td></tr>';
  }).join('');
  return '<p class="kick">' + esc(nameOf(S)) + '</p>' + title1(t('players')) +
    filterBar(list.length) + '<p class="count pl-count">' + t('nShown', { n: list.length }) + '</p>' +
    (list.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + sortTh('name', t('player'), '', 'stick') + sortTh('rs', t('ratingSShort'), t('ratingS') + '. ' + t('sortRank'), 'num') + sortTh('rg', t('ratingGShort'), t('ratingG') + '. ' + t('sortRank'), 'num') + sortTh('lg', t('leaguesTeams'), '', 'pl-lgcol') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="empty">' + t('noPlayers') + '</p>') +
    '<p class="note">' + t('ratingNote') + '</p>';
}
function lineTable(head, cells) {
  return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + head.map(function (h, i) { return '<th scope="col"' + (i ? ' class="num"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody><tr>' +
    cells.map(function (c, i) { return '<td' + (i ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr></tbody></table></div>';
}
function viewPlayer(r) {
  var p = PEOPLE[r.id];
  if (!p && oursWait) return '<p class="empty">' + t('wait') + '</p>';   // maybe on our lineup: the answer is on its way
  if (!p) return title1(t('notFound')) + '<p class="note">' + esc(t('notFoundText', { s: nameOf(S) })) + '</p><p class="note"><a class="lnk" href="#players">' + t('back') + '</a></p>';
  var bits = [];
  if (p.rank.s) bits.push('<span>' + t('ratingS') + ': <b>' + esc(p.rank.s) + '</b></span>');
  if (p.rank.g) bits.push('<span>' + t('ratingG') + ': <b>' + esc(p.rank.g) + '</b></span>');
  /* Our own rank systems of this section (none yet): values per position. */
  var own = (H.rankSystems || []).filter(function (sys) { return p.ranks && p.ranks[sys.key]; }).map(function (sys) {
    var v = p.ranks[sys.key];
    return '<span>' + esc(nameOf(sys)) + ': <b>' + [v.s != null ? t('skater') + ' ' + esc(v.s) : '', v.g != null ? t('goalie') + ' ' + esc(v.g) : ''].filter(Boolean).join(' · ') + '</b></span>';
  });
  /* One block per league: the league (logo, name, link), the teams (badge, full name, link, games, main team), the season lines,
   * and a link to the person's page in the league, where the full stats are (game log, per-team splits). */
  var cards = playedIn(p).map(function (l) {
    var m = p.lg[l.slug], out = '', gpBy = m.gpBy || {};
    /* Same as the league page: the main team first, in a frame; then "SUB:" and the teams this person subbed for (m.teams is in that order). */
    var teamLi = function (a) {
      var tm = teamOf(l, a);
      return '<li' + (a === m.main ? ' class="is-main" title="' + esc(t('mainTag')) + '"' : '') + '><span class="tcell">' + chipOf(l, a) + teamName(l, tm) + '</span>' +
        (gpBy[a] != null ? '<small>' + gpBy[a] + ' ' + t('gp') + '</small>' : '') + '</li>';
    };
    var subLi = '<li class="also" title="' + esc(t('subFor')) + '">' + t('subShort') + '</li>';
    var teams = '<ul class="pl-teams">' + (m.sub ? subLi + m.teams.map(teamLi).join('') : m.main ? teamLi(m.main) + subLi + m.teams.slice(1).map(teamLi).join('') : m.teams.map(teamLi).join('')) + '</ul>';
    if (m.quiet) out = '<p class="note">' + t('noNums') + '</p>';
    if (m.s) out += lineTable([t('skater'), t('gp'), t('cG'), t('cA'), t('cP'), t('cPim')], [teamChips(l, m.teams), m.s.gp, m.s.g, m.s.a, m.s.g + m.s.a, mins(m.s.pim)]);
    if (m.g) out += lineTable([t('goalie'), t('gp'), t('cW'), t('cL'), t('cT'), t('cGaa')], [teamChips(l, m.teams), m.g.gp, m.g.w, m.g.l, m.g.t, m.g.gp ? (m.g.ga / m.g.gp).toFixed(2) : '-']);
    return '<section class="sec pl-lg" data-t="' + esc(l.theme) + '"><h2 class="pl-lg-h">' + personBadge(p, l, 'lg') + '</h2>' + teams + out + '</section>';
  }).join('');
  var other = (p.xs || []).map(function (k) {
    var s = H.sections[k];
    return s ? '<p class="note pxl">' + esc(t('otherSection', { s: nameOf(s) })) + ' <a class="lnk" href="' + esc((H.up || '../') + s.path) + '/#player-' + esc(p.id) + '">' + esc(t('profile', { s: nameOf(s) })) + '</a></p>' : '';
  }).join('');
  var stamp = (H.leagues || []).reduce(function (m, l) { return l.fetchedAt > m ? l.fetchedAt : m; }, '');
  return '<p class="kick"><a href="#players">' + t('players') + '</a></p>' + title1(p.name) + '<p class="meta">' + bits.join('') + '</p>' +
    (own.length ? '<p class="meta"><span>' + t('ownRanks') + '</span>' + own.join('') + '</p>' : '') + other + cards + '<p class="note">' + esc(t('snapNote', { t: fmtStamp(stamp) })) + '</p>';
}
function renderSection(keepScroll) {
  var r = parseRoute();
  $('#main').innerHTML = r.name === 'player' ? viewPlayer(r) : r.name === 'players' ? viewPlayers() : viewSectionHome();
  /* The page does not scroll behind the open filter panel (phones; see .fp-open in hub.css). */
  document.documentElement.classList.toggle('fp-open', FPANEL && r.name === 'players');
  var p = r.name === 'player' && PEOPLE[r.id];
  document.title = (p ? p.name + ' | ' : '') + 'LDHML ' + nameOf(S) + ' | ' + season();
  if (!keepScroll) window.scrollTo(0, 0);
}

/* ================= shared: header, closing band, footer ================= */
/* The league menu. Entry page: each section and its leagues. Section page: this section's leagues, the other sections, the entry page. */
/* The league menu: every league of every section, nothing else (owner, 2026-12-17). */
function menuGroups() {
  var up = H.kind === 'section' ? H.up || '../' : '';
  return (H.menu || []).map(function (s) { return { name: nameOf(s), links: s.leagues.map(function (l) { return { href: up + s.path + '/' + l.path + '/', label: l.short, logo: l.logo, theme: l.theme }; }) }; });
}
function render(keepScroll) {
  var sec = H.kind === 'section', cur = sec ? parseRoute().name : '';
  document.documentElement.lang = lang;
  document.documentElement.setAttribute('data-league', 'default');
  var links = sec ? [['home', t('home')], ['players', t('players')]].map(function (n) {
    return '<a href="#' + n[0] + '"' + (cur === n[0] || (cur === 'player' && n[0] === 'players') ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') : '', navOf = function (cls) { return sec ? '<nav class="' + cls + '" aria-label="' + t('mainNav') + '">' + links + '</nav>' : ''; };
  $('#top').innerHTML = LDLook.headBar({ home: sec ? H.up || '../' : './', homeLabel: t('wordHome'), nav: navOf('nav hnav'),
    switcher: LDLook.switcher({ label: sec ? nameOf(S) : t('leagues'), small: season(), title: t('switchL'), groups: menuGroups() }) });
  if (sec) { renderSection(keepScroll); $('#main').insertAdjacentHTML('afterbegin', navOf('seg full hseg')); } else renderRoot();
  $('#cband').innerHTML = LDLook.band(t('tagline'), t('leagueFull'));
  $('#foot').innerHTML = '<p class="foot-l">' + (sec ? '<a class="lnk" href="' + esc(H.up || '../') + '">LDHML.com</a>' : '') + '<button type="button" class="lnk langb" data-lang="' + (lang === 'fr' ? 'en' : 'fr') + '" aria-label="' + t('langAria') + '">' + t('langName') + '</button></p>';
}

document.addEventListener('click', function (e) {
  LDLook.closeSwitchers(e.target);
  /* Filter panel (phones): open, close */
  var fp = e.target.closest && e.target.closest('[data-fpanel],[data-fpanel-close]');
  if (fp) { setPanel(fp.hasAttribute('data-fpanel')); return; }
  /* Player list sorting: the same column again flips the direction */
  var ps = e.target.closest && e.target.closest('[data-psort]');
  if (ps) {
    var k = ps.getAttribute('data-psort');
    SORT = SORT.k === k ? { k: k, dir: SORT.dir === 'asc' ? 'desc' : 'asc' } : { k: k, dir: SORT_DEF[k] };
    render(true);
    var back = document.querySelector('[data-psort="' + k + '"]');
    if (back) back.focus();
    return;
  }
  /* Player list filters */
  var f = e.target.closest && e.target.closest('[data-f],[data-fclear]');
  if (f) {
    var key = f.getAttribute('data-f');
    if (f.hasAttribute('data-fclear')) ui = Object.assign({}, FILTERS0);
    else { var kv = key.split('='); ui[kv[0]] = kv[1]; }
    render(true);
    var again = key && document.querySelector('[data-f="' + key + '"]');
    if (again) again.focus();
    return;
  }
  var b = e.target.closest && e.target.closest('[data-lang]');
  if (!b) return;
  lang = b.getAttribute('data-lang');
  try { localStorage.setItem('ldhml-lang', lang); } catch (err) { /* ignore */ }
  render(true);
});
document.addEventListener('input', function (e) {
  if (!e.target.hasAttribute || !e.target.hasAttribute('data-q')) return;
  ui.q = e.target.value;
  var pos = e.target.selectionStart;
  render(true);
  var n = document.getElementById('pq');
  if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
});
document.addEventListener('change', function (e) {
  var el = e.target;
  if (!el.getAttribute || !el.getAttribute('data-fsel')) return;
  ui[el.getAttribute('data-fsel')] = el.value;
  render(true);
  var n = document.getElementById(el.id);
  if (n) n.focus();
});
function setPanel(open) {
  FPANEL = open;
  render(true);
  var to = open ? document.querySelector('#fpanel button, #fpanel select') : document.querySelector('[data-fpanel]');
  if (to) to.focus();
}
document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; LDLook.closeSwitchers(null); if (FPANEL) setPanel(false); });
window.addEventListener('hashchange', function () { FPANEL = false; render(false); });
/* Team logos (crests): show a logo once it has loaded; remove it if it fails, the team colour and code stay (same as the league pages). */
document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);

/* ---- fresher standings from the public API, one request at a time (section pages only) ---- */
function refreshStandings() {
  if (H.kind !== 'section' || typeof fetch !== 'function' || !window.LDParsers) return;
  var queue = H.leagues.slice(), failures = 0;
  function qs(l) {
    var q = new URLSearchParams();
    q.set('order', 'pts_tiebreak DESC'); q.set('group', 'team_id'); q.set('league_id', H.leagueId);
    q.set('filters[][league_id]', H.leagueId); q.set('filters[][season_id]', H.seasonId);
    q.set('category_id', l.categoryId); q.set('filters[][category_id]', l.categoryId);
    q.set('public_site', '1'); q.set('class', 'Standings');
    ['team_id', 'team_name', 'team_abb', 'team_pic', 'position', 'gp', 'wins_tot', 'losses', 'ot', 'ot_loss', 'pts', 'gf', 'ga', 'diff', 'pts_gp'].forEach(function (f) { q.append('fields[]', f); });
    q.set('page', '1');
    return q.toString();
  }
  function step() {
    if (document.hidden) { setTimeout(step, 4000); return; }
    var l = queue.shift();
    if (!l) return;
    /* Only the request and the parsing count as a failure. A drawing error is NOT swallowed: it must show in the console and in tests. */
    fetch(API + '/table_data.php?' + qs(l)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { try { return window.LDParsers.parseStandings(j); } catch (e) { return null; } }, function () { return null; })
      .then(function (rows) {
        if (!rows || rows.length < 2) { failures++; return; }
        live[l.slug] = { played: Math.round(rows.reduce(function (a, r) { return a + r.gp; }, 0) / 2), top: rows.slice().sort(function (a, b) { return a.pos - b.pos; }).slice(0, 3) };
        var ex = $('.lcard[data-slug="' + l.slug + '"]');
        if (ex) ex.outerHTML = cardHtml(l);
      })
      .then(function () { if (failures < 2) setTimeout(step, 1200); }, function (e) { setTimeout(function () { throw e; }); });
  }
  step();
}

/* ---- our lineups, from the tools (owner, 2026-12-29: our data says who is on a team). One question per page opened, for the season of the page;
 * the same rules as the league pages (askOurs in site/js/3-live.js, buildModel in 1-core.js). No answer, or a wrong one: the page stays as built,
 * and the main team is the one with the most games (site/people.mjs). ---- */
var oursWait = false;
function useLineups(x) {
  (H.leagues || []).forEach(function (l) {
    var list = x.leagues[l.slug], has = {}, own = {}; if (!Array.isArray(list)) return;
    list.forEach(function (o) {
      var tm = o && (l.teamList || []).filter(function (y) { return String(y.id) === String(o.id); })[0]; if (!tm) return;
      if (o.name) { tm.name = o.name; tm.own = true; }
      if (o.logo) tm.logo = o.logo;
      (Array.isArray(o.players) ? o.players : []).forEach(function (p) { has[tm.abb] = 1; if (p.id) own[p.id] = { abb: tm.abb, name: p.name, pos: p.pos }; });
    });
    /* on a lineup, with no numbers at NBHPA: listed too */
    Object.keys(own).forEach(function (id) {
      var o = own[id], p = PEOPLE[id], more = (H.others || {})[id] || [];
      if (!p) { p = PEOPLE[id] = { id: id, name: o.name, sex: more[0] || null, rank: { s: null, g: null }, ranks: {}, lg: {}, xs: more[1] || [] }; H.people.push(p); }
      if (!p.lg[l.slug]) p.lg[l.slug] = { teams: [o.abb], s: null, g: null, main: null, gpBy: {}, quiet: o.pos };
    });
    H.people.forEach(function (p) {
      var m = p.lg[l.slug], o = own[p.id]; if (!m) return;
      if (o && m.teams.indexOf(o.abb) >= 0) { m.teams = [o.abb].concat(m.teams.filter(function (a) { return a !== o.abb; })); m.main = m.teams.length > 1 ? o.abb : null; }
      m.sub = !o && m.teams.length > 0 && m.teams.every(function (a) { return has[a]; });   // on no lineup: a substitute everywhere they played
      if (m.sub) m.main = null;
    });
  });
}
function askOurs() {
  if (H.kind !== 'section' || typeof fetch !== 'function') return;
  var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
  /* never under the fingers of somebody who types or picks a filter: the next drawing shows it */
  var draw = function () {
    var el = document.activeElement, at = el && el.id === 'pq' ? el.selectionStart : -1; if (FPANEL || (el && el.tagName === 'SELECT')) return;
    render(true); if (at >= 0) { el = document.getElementById('pq'); el.focus(); try { el.setSelectionRange(at, at); } catch (e) { /* ignore */ } }
  };
  oursWait = true;
  fetch(TOOLS + 'api/public/site?season=' + encodeURIComponent(H.seasonId), ctl ? { signal: ctl.signal } : {}).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (x) { return x && x.season && String(x.season.no) === String(H.seasonId) && x.leagues ? x : null; }).catch(function () { return null; })
    .then(function (x) { clearTimeout(to); oursWait = false; if (x) useLineups(x); if (x || parseRoute().name === 'player') draw(); });
}

askOurs();
render(true);
setTimeout(refreshStandings, 600);
