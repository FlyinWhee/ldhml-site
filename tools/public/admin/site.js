/* LDHML admin: "Mettre la saison sur le site" (owner, 2026-12-29), at #/saisons/<id>/site. Three steps on one page: what to check, the read of
 * NBHPA in this browser (shared/refresh.js, one request at a time; the Worker never reads NBHPA), then one button. Nothing changes on the site
 * before that button; src/site-season.js checks everything again and writes one commit. The same page adds a league to the season on the site.
 *   window.LDSite(x) -> { load(), view(), seasonCell(s) }. x: see the call in admin.js. Class prefix: sw-. */
window.LDSite = function (x) {
  'use strict';
  var S = x.S, t = x.t, esc = x.esc, D = null, R = null, id = 0;   // D: what the Worker knows; R: the read { run, i, n, by: { slug }, error, pick, off, sent }
  x.strings({
    fr: { swCol: 'Site public', swState: 'État', swNow: 'Sur le site', swDraft: 'Repêchage pas terminé : {l}. Le site montrerait des alignements incomplets.', swB: 'Mettre sur le site', swH: 'Mettre {s} sur le site', swHOn: '{s} sur le site public', swLede: 'Le site montre {o}. Rien ne change sur le site avant le dernier bouton.', swLedeOn: 'Le site montre cette saison. Une ligue qui n’y est pas encore peut s’ajouter ici.',
      sw1: '1. À vérifier', sw2: '2. Lire NBHPA', sw3: '3. Mettre sur le site', swNoToken: 'La publication n’est pas configurée (jeton GitHub).', swNb: 'No NBHPA de la saison : {n}', swNoNb: 'Le no NBHPA de la saison manque. Entrez-le dans la liste des saisons.',
      swChampOk: '{s} : tous les champions sont choisis.', swChamp: '{s} : pas de champion pour {l}.', swKept: '{s} : les statistiques des joueurs sont gardées.', swNotKept: '{s} : les statistiques des joueurs ne sont pas gardées. Cliquez d’abord sur « Garder » dans la liste des saisons.',
      swNoCat: 'Pas de no NBHPA : {l}. Entrez-le dans Ligues, ou ajoutez la ligue plus tard.', swToSeasons: 'Voir les saisons', swToLeagues: 'Voir les ligues',
      swRead: 'Lire NBHPA', swAgain: 'Lire encore', swPace: '{n} ligues, environ {m}. Laissez cette page ouverte.', swSec: '{n} secondes', swRun: 'Lecture de {l} ({i} de {n})…', swRate: 'NBHPA demande de ralentir. Réessayez dans quelques minutes. Rien n’a changé.',
      swReady: 'Prête', swWait: 'Attend', swWaitP: 'NBHPA n’a pas encore les équipes de cette ligue. Elle s’ajoutera plus tard, sur cette page.', swBad: 'La réponse de NBHPA n’est pas bonne : {e}', swTeams: '{n} équipes', swGames: '{n} matchs', swNoGames: 'aucun match au calendrier', swPlayers: '{n} joueurs avec des statistiques',
      swGo: 'Sur le site', swMatched: 'Nos équipes sont toutes liées à celles de NBHPA.', swMiss: 'À lier', swMissP: 'Ces équipes n’ont pas le même nom à la NBHPA. Une équipe sans lien n’a pas son alignement sur le site.', swNone: 'Pas encore à la NBHPA', swLeft: 'À la NBHPA, mais pas chez nous : {l}.',
      swDo: 'Mettre {s} sur le site', swAdd: 'Ajouter au site', swUpd: 'Mettre à jour les noms et les logos', swNothing: 'Aucune ligue n’est prête à la NBHPA. Réessayez plus tard.', swNew: 'Toutes les ligues sont sur le site.',
      swAsk: 'Le site public va montrer {s} : {l}.\n\n{o} quitte le site. Ses données sont gardées. {s} devient la saison en cours et {o} est archivée dans les outils.', swAskW: '\n\nPas encore sur le site : {l}.', swAskOn: 'Ajouter au site public : {l} ?',
      swSending: 'Envoi…', swSent: 'C’est fait. Le site se construit (environ 2 minutes)…', swLive: 'Le site public est à jour.', swFail: 'Le site ne s’est pas construit. L’ancienne version reste en ligne. Avertissez Mathieu.', swLong: 'La construction est longue. Vérifiez le site dans quelques minutes.', swOpen: 'Ouvrir le site',
      swErr: 'Rien n’a changé sur le site : {e}', e_site_links: 'Deux équipes ont le même lien NBHPA. Corrigez les choix.', e_site_no_number: 'Le no NBHPA de la saison manque.', e_site_logo: 'Le logo d’une ligue ne passe pas. Choisissez-le de nouveau dans Ligues.', e_moved: 'Le site a changé pendant la lecture. Lisez encore.', e_github: 'GitHub ne répond pas. Réessayez.' },
    en: { swCol: 'Public site', swState: 'State', swNow: 'On the site', swDraft: 'Draft not finished: {l}. The site would show lineups that are not complete.', swB: 'Put on the site', swH: 'Put {s} on the site', swHOn: '{s} on the public site', swLede: 'The site shows {o}. Nothing changes on the site before the last button.', swLedeOn: 'The site shows this season. A league that is not there yet can be added here.',
      sw1: '1. To check', sw2: '2. Read NBHPA', sw3: '3. Put on the site', swNoToken: 'Publishing is not set up (GitHub token).', swNb: 'NBHPA no. of the season: {n}', swNoNb: 'The NBHPA no. of the season is missing. Enter it in the list of seasons.',
      swChampOk: '{s}: every champion is picked.', swChamp: '{s}: no champion for {l}.', swKept: '{s}: the players’ stats are kept.', swNotKept: '{s}: the players’ stats are not kept. First click “Keep” in the list of seasons.',
      swNoCat: 'No NBHPA no.: {l}. Enter it in Leagues, or add the league later.', swToSeasons: 'See the seasons', swToLeagues: 'See the leagues',
      swRead: 'Read NBHPA', swAgain: 'Read again', swPace: '{n} leagues, about {m}. Leave this page open.', swSec: '{n} seconds', swRun: 'Reading {l} ({i} of {n})…', swRate: 'NBHPA asks us to slow down. Try again in a few minutes. Nothing changed.',
      swReady: 'Ready', swWait: 'Waits', swWaitP: 'NBHPA does not have the teams of this league yet. Add it later, on this page.', swBad: 'The answer of NBHPA is not good: {e}', swTeams: '{n} teams', swGames: '{n} games', swNoGames: 'no game in the schedule', swPlayers: '{n} players with stats',
      swGo: 'On the site', swMatched: 'All our teams are linked to those of NBHPA.', swMiss: 'To link', swMissP: 'These teams do not have the same name at NBHPA. A team with no link has no lineup on the site.', swNone: 'Not at NBHPA yet', swLeft: 'At NBHPA, but not ours: {l}.',
      swDo: 'Put {s} on the site', swAdd: 'Add to the site', swUpd: 'Update the names and logos', swNothing: 'No league is ready at NBHPA. Try again later.', swNew: 'Every league is on the site.',
      swAsk: 'The public site will show {s}: {l}.\n\n{o} leaves the site. Its data is kept. {s} becomes the current season and {o} is archived in the tools.', swAskW: '\n\nNot on the site yet: {l}.', swAskOn: 'Add to the public site: {l}?',
      swSending: 'Sending…', swSent: 'Done. The site is being built (about 2 minutes)…', swLive: 'The public site is up to date.', swFail: 'The site was not built. The old version stays online. Tell Mathieu.', swLong: 'The build takes long. Check the site in a few minutes.', swOpen: 'Open the site',
      swErr: 'Nothing changed on the site: {e}', e_site_links: 'Two teams have the same NBHPA link. Correct the choices.', e_site_no_number: 'The NBHPA no. of the season is missing.', e_site_logo: 'The logo of a league is refused. Choose it again in Leagues.', e_moved: 'The site changed during the read. Read again.', e_github: 'GitHub does not answer. Try again.' }
  });
  var paint = function () { if (!x.P.hold()) x.render(); }, sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  var delay = function () { return window.LDHML_REFRESH_DELAY != null ? window.LDHML_REFRESH_DELAY : 1500; };
  var names = function (l) { return l.map(function (y) { return y.short; }).join(', '); };
  var toRead = function () { return D.leagues.filter(function (l) { return l.nb && !l.on; }); };
  var ready = function () { return R && R.by ? toRead().filter(function (l) { var r = R.by[l.slug]; return r && r.files && !R.off[l.slug]; }) : []; };

  function load() {
    if (id !== S.siteOf) { id = S.siteOf; D = null; R = null; }
    if (R && (R.run || R.sending || R.sent)) return Promise.resolve();   // a read or an answer on the screen stays
    return x.api('/site-season?season=' + id).then(function (r) { D = r.ok ? r.data : { error: x.errMsg(r) }; if (R && D.base !== R.base) R = null; });
  }

  /* ---------- the read ---------- */
  async function read() {
    var todo = toRead(), r = R = { run: true, base: D.base, i: 0, n: todo.length, by: {}, pick: {}, off: {} }; paint();
    try {
      await x.latest();   // the newest steps, also in a tab opened long ago
      var get = window.LDRefreshGet({}, function () {}), io = { get: get, sleep: sleep, delay: delay(), warn: function () {}, oldAt: null };
      for (var i = 0; i < todo.length; i++) {
        var l = todo[i], lg = { slug: l.slug, short: l.short, name: l.name, categoryId: l.nb }; r.i = i + 1; r.now = l.short; paint(); if (i) await sleep(delay());
        try {
          var raw = await window.LDRefresh.fetchLeague(lg, D.cfg, null, io), out = window.LDRefresh.assemble(raw, lg, D.cfg, null, io.warn);
          if (!out.out.teams.length) { r.by[l.slug] = { wait: true }; continue; }
          if (out.problems.length) { r.by[l.slug] = { bad: out.problems.join('; ') }; continue; }
          var m = window.LDRefresh.matchTeams(l.teams, out.out.teams);
          l.teams.forEach(function (o) { if (o.nb && out.out.teams.some(function (n) { return String(n.id) === String(o.nb); })) m.map[o.id] = String(o.nb); });   // a link made by hand stays
          var used = l.teams.map(function (o) { return m.map[o.id]; });
          r.by[l.slug] = { files: window.LDRefresh.leagueFiles(l.slug, out.out), out: out.out, map: m.map, miss: l.teams.filter(function (o) { return !m.map[o.id]; }), left: out.out.teams.filter(function (n) { return used.indexOf(String(n.id)) < 0; }) };
        } catch (e) { if (e.code === 'rate') throw e; r.by[l.slug] = { bad: e.message }; }
      }
    } catch (e) { r.error = t(e.code === 'rate' ? 'swRate' : 'e_github'); r.by = null; }
    r.run = false; paint();
  }

  /* ---------- a league logo of ours in the sizes of the site: the page, the browser tab, the phone icons (on the dark ground of the site) ---------- */
  function logoFiles(ref) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('logo')); }; i.src = '/' + ref; }).then(function (img) {
      var w = img.naturalWidth || 1, h = img.naturalHeight || 1;
      var make = function (W, H, part, ground, type) {
        var c = document.createElement('canvas'), g = c.getContext('2d'), k = Math.min(W * part / w, H * part / h); c.width = W; c.height = H;
        if (ground) { g.fillStyle = ground; g.fillRect(0, 0, W, H); }
        g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
        var u = c.toDataURL(type || 'image/png', 0.9); return u.slice(u.indexOf(',') + 1);
      }, k = 380 / Math.max(w, h);
      return { page: make(Math.round(w * k), Math.round(h * k), 1, null, 'image/webp'), icon: make(64, 64, 1), p192: make(192, 192, 0.86, '#0A0B14'), p512: make(512, 512, 0.86, '#0A0B14'), mask: make(512, 512, 0.62, '#0A0B14') };
    });
  }

  /* ---------- the switch ---------- */
  async function send() {
    var go = ready(), wait = D.leagues.filter(function (l) { return !l.on && go.indexOf(l) < 0; }), r = R || (R = { base: D.base, by: {}, pick: {}, off: {} });
    if (!window.confirm(D.same ? go.length ? t('swAskOn', { l: names(go) }) : t('swUpd') + ' ?' : t('swAsk', { s: D.season.name, o: D.site.name, l: names(go) }) + (wait.length ? t('swAskW', { l: names(wait) }) : ''))) return;
    r.sending = true; r.error = ''; paint();
    try {
      var files = {}, lists = {}, links = [], logos = {};
      go.forEach(function (l) {
        var g = r.by[l.slug]; Object.assign(files, g.files); lists[l.slug] = { players: g.out.players, goalies: g.out.goalies };
        l.teams.forEach(function (o) { var nb = g.map[o.id] || r.pick[o.id]; if (nb) links.push({ team: o.id, nb: nb }); });
      });
      var shown = D.leagues.filter(function (l) { return l.on || go.indexOf(l) >= 0; }).map(function (l) { return l.slug; });
      if (go.length) {   // our ids for the new people (registry/people.json), also those of our lineups with no numbers yet; the ids that exist never change
        var reg = await fetch(D.raw + 'registry/people.json', { cache: 'no-store' }).then(function (y) { return y.ok ? y.json() : null; });
        if (!reg) throw new Error(t('e_github'));
        var sync = window.LDRefresh.syncRegistry(reg, window.LDRefresh.registryRows(lists), { since: D.season.name, lineup: D.lineup.filter(function (p) { return shown.indexOf(p.league) >= 0; }) });
        if (!sync.problems.length && (sync.added || sync.changed)) files['registry/people.json'] = window.LDRefresh.serializeRegistry(sync.reg);
      }
      for (var i = 0; i < D.logos.length; i++) if (D.logos[i].leagues.some(function (s) { return shown.indexOf(s) >= 0; })) logos[D.logos[i].key] = await logoFiles(D.logos[i].ref);
      var p = await x.api('/site-season', 'POST', { season_id: D.season.id, base: D.base, leagues: go.map(function (l) { return l.slug; }), files: files, links: links, logos: logos });
      if (!p.ok) throw new Error(x.errMsg(p) + (p.data && p.data.problem ? ' (' + p.data.problem + ')' : ''));
      r.sent = p.data.commit ? 'build' : 'live'; r.url = D.siteUrl; r.sending = false; S.seasonId = D.season.id; await x.refresh();
      if (p.data.commit) await built(r, p.data.commit);
    } catch (e) { r.sending = false; r.error = t('swErr', { e: e.message }); paint(); }
  }
  async function built(r, sha) {
    for (var n = 0; n < 40 && r.sent === 'build'; n++) {
      await sleep(window.LDHML_REFRESH_POLL != null ? window.LDHML_REFRESH_POLL : 10000);
      var st = await x.api('/refresh/status?sha=' + sha);
      if (st.ok && st.data.status === 'completed') r.sent = st.data.conclusion === 'success' ? 'live' : 'fail';
    }
    if (r.sent === 'build') r.sent = 'long';
    paint();
  }

  /* ---------- the page ---------- */
  var line = function (k, text, href, label) { return '<li class="sw-' + k + '"><span aria-hidden="true">' + { ok: '✓', warn: '!', bad: '✕' }[k] + '</span><span>' + esc(text) + (href ? ' <a class="lnk" href="' + href + '">' + esc(t(label)) + '</a>' : '') + '</span></li>'; };
  function checks() {
    var out = [], o = D.old, no = D.leagues.filter(function (l) { return !l.nb; }), dr = D.leagues.filter(function (l) { return l.undrafted && l.nb && !l.on; });
    out.push(D.season.nb ? line('ok', t('swNb', { n: D.season.nb })) : line('bad', t('swNoNb'), '#/saisons', 'swToSeasons'));
    if (o) {
      out.push(o.noChampion.length ? line('warn', t('swChamp', { s: o.name, l: o.noChampion.join(', ') }), '#/saisons', 'swToSeasons') : line('ok', t('swChampOk', { s: o.name })));
      out.push(o.kept ? line('ok', t('swKept', { s: o.name })) : line('warn', t('swNotKept', { s: o.name }), '#/saisons', 'swToSeasons'));
    }
    if (dr.length) out.push(line('warn', t('swDraft', { l: names(dr) }), '#/ligues', 'swToLeagues'));
    if (no.length) out.push(line('warn', t('swNoCat', { l: names(no) }), '#/ligues', 'swToLeagues'));
    return '<ul class="sw-list">' + out.join('') + '</ul>';
  }
  function row(l) {
    var r = R.by[l.slug], state = !r ? '' : r.files ? '<b class="wk-okc">' + esc(t('swReady')) + '</b>' : '<b class="wk-warn">' + esc(t('swWait')) + '</b>', what = '';
    if (r && r.wait) what = '<span class="wk-n">' + esc(t('swWaitP')) + '</span>';
    else if (r && r.bad) what = '<span class="wk-warn">' + esc(t('swBad', { e: r.bad })) + '</span>';
    else if (r) {
      var o = r.out, taken = r.miss.map(function (y) { return R.pick[y.id]; }), free = r.left.filter(function (n) { return taken.indexOf(String(n.id)) < 0; });
      what = '<span>' + esc([t('swTeams', { n: o.teams.length }), o.games.length ? t('swGames', { n: o.games.length }) : t('swNoGames')].concat(o.players.length ? [t('swPlayers', { n: o.players.length })] : []).join(' · ')) + '</span>' +
        (r.miss.length ? '<div class="sw-miss"><p class="wk-warn">' + esc(t('swMissP')) + '</p>' + r.miss.map(function (m) {
          return '<label><span>' + esc(m.name) + '</span><select class="ctl" data-sw-pick="' + m.id + '"' + (R.sending ? ' disabled' : '') + '><option value="">' + esc(t('swNone')) + '</option>' + r.left.map(function (n) { return '<option value="' + esc(n.id) + '"' + (R.pick[m.id] === String(n.id) ? ' selected' : '') + '>' + esc(window.LDParsers.niceName(n.name)) + '</option>'; }).join('') + '</select></label>';
        }).join('') + '</div>' : l.teams.length ? '<span class="wk-n">' + esc(t('swMatched')) + '</span>' : '') +
        (free.length ? '<span class="wk-n">' + esc(t('swLeft', { l: free.map(function (n) { return window.LDParsers.niceName(n.name); }).join(', ') })) + '</span>' : '');
    }
    return '<tr data-sw-row="' + esc(l.slug) + '"><td>' + x.leagueOnly(l, false) + '</td><td>' + state + '</td><td class="sw-what">' + what + '</td><td class="num">' + (r && r.files ? '<input type="checkbox" class="wk-sw" data-sw-on="' + esc(l.slug) + '"' + (R.off[l.slug] ? '' : ' checked') + (R.sending ? ' disabled' : '') + ' aria-label="' + esc(t('swGo') + ', ' + l.short) + '">' : '') + '</td></tr>';
  }
  function view() {
    var title = function (h, p) { return '<h1 class="ph">' + esc(h) + '</h1>' + (p ? '<p class="lede">' + esc(p) + '</p>' : ''); };
    if (!D) return title(t('swB')) + '<p class="wk-n">' + esc(t('loading')) + '</p>';
    if (D.error) return title(t('swB')) + '<p class="ta-msg ta-err" role="alert">' + esc(D.error) + '</p>';
    var head = title(t(D.same || (R && R.sent) ? 'swHOn' : 'swH', { s: D.season.name }), !D.configured || (R && R.sent) ? '' : D.same ? t('swLedeOn') : t('swLede', { o: D.site.name })), h2 = function (k) { return '<h2 class="sw-h">' + esc(t(k)) + '</h2>'; };
    if (!D.configured) return head + '<ul class="sw-list">' + line('bad', t('swNoToken')) + '</ul>';
    if (R && R.sent) return head + '<p class="ta-msg ' + (R.sent === 'fail' ? 'ta-err' : 'ta-ok') + '" role="status">' + esc(t({ build: 'swSent', live: 'swLive', fail: 'swFail', long: 'swLong' }[R.sent])) + (R.url ? ' <a class="lnk" href="' + esc(R.url) + '" target="_blank" rel="noopener">' + esc(t('swOpen')) + ' ↗</a>' : '') + '</p>';
    var todo = toRead(), go = ready(), upd = D.same && D.changed && !go.length, out = head + '<section class="ta-panel sw-p">' + h2('sw1') + checks() + '</section>';
    if (D.season.nb && todo.length) {
      var secs = Math.round(todo.length * 0.8) * 10;   // four requests a league, about 2 s each with the pause
     
      out += '<section class="ta-panel sw-p">' + h2('sw2') + (R && R.run ? '<p class="cr-run" role="status">' + esc(t('swRun', { l: R.now || '', i: R.i, n: R.n })) + '</p>' : '<p><button type="button" class="wk-b' + (R && R.by ? '' : ' wk-main') + '" data-sw-read' + (R && R.sending ? ' disabled' : '') + '>' + esc(t(R && R.by ? 'swAgain' : 'swRead')) + '</button> <span class="wk-n">' + esc(t('swPace', { n: todo.length, m: t('swSec', { n: Math.max(10, secs) }) })) + '</span></p>') +
        (R && R.by && Object.keys(R.by).length ? '<div class="tbl-wrap"><table class="tbl wk-t sw-t"><thead><tr><th>' + esc(t('wkLeague')) + '</th><th>' + esc(t('swState')) + '</th><th></th><th class="num">' + esc(t('swGo')) + '</th></tr></thead><tbody>' + todo.map(row).join('') + '</tbody></table></div>' : '') + '</section>';
    }
    var err = R && R.error ? '<p class="ta-msg ta-err" role="alert">' + esc(R.error) + '</p>' : '';
    if (R && R.by && !R.run && todo.length || upd) out += '<section class="ta-panel sw-p">' + h2('sw3') + err + (go.length || upd ? '<p><button type="button" class="wk-b wk-main" data-sw-go' + (R && R.sending ? ' disabled' : '') + '>' + esc(R && R.sending ? t('swSending') : upd ? t('swUpd') : D.same ? t('swAdd') : t('swDo', { s: D.season.name })) + '</button></p>' : '<p class="wk-n">' + esc(t('swNothing')) + '</p>') + '</section>';
    else out += err;
    return out + (D.same && !todo.length ? '<p class="wk-n">' + esc(t('swNew')) + '</p>' : '');
  }
  /* The column of the list of seasons: the season on the site says so (its page adds a league); one with an order that is not archived has the
   * button. A practice season never goes on the site. */
  function seasonCell(s) {
    var on = !!s.nbhpa_season_id && s.nbhpa_season_id === S.siteNb, can = S.me && S.me.super && s.seq && s.status !== 'archived', to = '" href="#/saisons/' + s.id + '/site">';
    return '<td class="sw-c">' + (on ? can ? '<a class="lnk' + to + '✓ ' + esc(t('swNow')) + '</a>' : '✓ ' + esc(t('swNow')) : can ? '<a class="wk-b' + to + esc(t('swB')) + '</a>' : x.P.EMPTY) + '</td>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sw-read], [data-sw-go]'); if (!b || b.disabled || !D || (R && (R.run || R.sending))) return;
    if (b.hasAttribute('data-sw-read')) read(); else send();
  });
  document.addEventListener('change', function (e) {
    var y = e.target; if (!y.hasAttribute || !R) return;
    if (y.hasAttribute('data-sw-pick')) { R.pick[y.getAttribute('data-sw-pick')] = y.value; paint(); }
    if (y.hasAttribute('data-sw-on')) { R.off[y.getAttribute('data-sw-on')] = !y.checked; paint(); }
  });
  window.addEventListener('hashchange', function () { if (R && R.sent && R.sent !== 'build') D = R = null; });   // seen: the next visit starts again
  return { load: load, view: view, seasonCell: seasonCell };
};
