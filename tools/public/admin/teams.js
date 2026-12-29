/* LDHML admin: the pages with people in them (owner, 2026-12-26: "a more CRM-like view"): the teams of a league (a table, or
 * all the rosters side by side like the league's Excel files), one team, the players of a league and of a section.
 *
 *   window.LDTeams(x) -> { teams, players, panel }. x = the shared state and helpers of admin.js and pages.js.
 *
 * No edit mode: a cell with a border on hover is changed in place, saved at once, with "Annuler" (cell() in pages.js). The
 * name of a player opens a panel beside the page (panel(), a window of admin.js); with Ctrl it opens their page. */
window.LDTeams = function (x) {
  'use strict';
  var S = x.S, t = x.t, esc = x.esc, P = x.P, cell = P.cell, EMPTY = P.EMPTY, num = P.num;
  x.strings({
    fr: {
      tmTable: 'Tableau', tmSide: 'Alignements', tmView: 'Affichage', tmCap: 'Plafond {c}', tmMix: '{m} hommes et {f} femmes par équipe', tmCode: 'Code', tmCaptain: 'Capitaine', tmNoCap: 'à choisir', tmPay: 'Masse salariale', tmLeft: 'Reste', tmNid: 'No NBHPA',
      tmPlus: '+ Équipe', tmPl: '+ Joueur', tmNotUp: 'pas inscrit à cette ligue', tmFiles: 'Importer / exporter', tmOpen: 'Voir l’alignement de {n}', tmMen: 'Hommes', tmWomen: 'Femmes', tmGoalies: 'Gardiens', tmH: 'H', tmF: 'F', tmG: 'G', tmPlayer: 'Joueur', tmPos: 'Position', tmSal: 'Salaire',
      tmTeam: 'Équipe', tmLogo: 'Changer le logo', tmOff: 'Sans équipe', tmNext: 'Alignement · {d}', tmMissing: 'manquant', tmData: 'À compléter', tmAllData: 'Toutes les données', tmAccess: 'Accès au site des capitaines', tmFile: 'Ouvrir la fiche complète', tmDelP: 'Supprimer la personne', tmRest: 'Retirer',
      tmAddT: 'Ajouter un joueur · {l}', tmAddP: 'Personne déjà connue', tmAddHint: 'Tapez quelques lettres du nom, puis choisissez dans la liste.', tmAddNew: 'Ou une nouvelle personne', tmAddTeam: 'Équipe', tmNeedWho: 'Choisissez une personne, ou écrivez le nom d’une nouvelle personne.', tmNeedTeam: 'Choisissez une équipe.',
      tmGoalie1: 'gardien', tmMenN: '{n} hommes', tmWomenN: '{n} femmes', tmGoaliesN: '{n} gardiens', tmPool: '{n} sans équipe', tmSalNote: 'Le salaire vaut pour toute la section.', tmMissSal: '{n} sans salaire', tmOutLg: 'Retirer de la ligue', tmTot: 'Total', tmTeams: 'Équipes cette saison',
      tmState: 'Retour', tmSure: 'Confirmée', tmMaybe: 'À confirmer', tmMaybeN: '{n} à confirmer', tmOffer: 'Cote {c} : {m}. Touchez pour prendre ce salaire.'
    },
    en: {
      tmTable: 'Table', tmSide: 'Rosters', tmView: 'View', tmCap: 'Cap {c}', tmMix: '{m} men and {f} women per team', tmCode: 'Code', tmCaptain: 'Captain', tmNoCap: 'to choose', tmPay: 'Payroll', tmLeft: 'Left', tmNid: 'NBHPA no.',
      tmPlus: '+ Team', tmPl: '+ Player', tmNotUp: 'not signed up in this league', tmFiles: 'Import / export', tmOpen: 'See the roster of {n}', tmMen: 'Men', tmWomen: 'Women', tmGoalies: 'Goalies', tmH: 'M', tmF: 'W', tmG: 'G', tmPlayer: 'Player', tmPos: 'Position', tmSal: 'Salary',
      tmTeam: 'Team', tmLogo: 'Change the logo', tmOff: 'No team', tmNext: 'Lineup · {d}', tmMissing: 'missing', tmData: 'To complete', tmAllData: 'All the data', tmAccess: 'Access to the captain site', tmFile: 'Open the full page', tmDelP: 'Delete the person', tmRest: 'Remove',
      tmAddT: 'Add a player · {l}', tmAddP: 'Person already known', tmAddHint: 'Type a few letters of the name, then choose in the list.', tmAddNew: 'Or a new person', tmAddTeam: 'Team', tmNeedWho: 'Choose a person, or write the name of a new person.', tmNeedTeam: 'Choose a team.',
      tmGoalie1: 'goalie', tmMenN: '{n} men', tmWomenN: '{n} women', tmGoaliesN: '{n} goalies', tmPool: '{n} with no team', tmSalNote: 'The salary is the same in the whole section.', tmMissSal: '{n} with no salary', tmOutLg: 'Remove from the league', tmTot: 'Total', tmTeams: 'Teams this season',
      tmState: 'Coming back', tmSure: 'Confirmed', tmMaybe: 'To confirm', tmMaybeN: '{n} to confirm', tmOffer: 'Rating {c}: {m}. Tap to take this salary.'
    }
  });
  S.tmOpen = {}; S.tmView = 't';
  try { if (localStorage.getItem('ldhml-admin-teams') === 's') S.tmView = 's'; } catch (e) { /* storage can be blocked */ }

  var ruleOf = function (slug) { return S.rules.filter(function (r) { return r.league === slug; })[0] || {}; };
  var teamsOf = function (slug) { return S.teams.filter(function (y) { return y.league === slug; }); };
  var salOf = function (r) { return r.pos === 'g' ? r.salary_g : r.salary_s; };
  var sexTxt = function (s) { return s === 'f' ? t('sexF') : s === 'm' ? t('sexM') : '—'; };
  var capTag = function (r) { return r.captain ? ' <b class="ta-captag" title="' + esc(t('capMark')) + '">' + t('capTag') + '</b>' : ''; };
  var seg = function (attr, cur, opts, label) { return '<div class="seg" role="group"' + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + opts.map(function (o) { return '<button type="button" ' + attr + '="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; };
  var bar = function (h, mid, right) { return '<div class="wk-bar wk-barc">' + h + (mid || '') + (right ? '<span class="wk-r">' + right + '</span>' : '') + '</div>'; };
  var h1 = function (s) { return '<h1 class="ph">' + esc(s) + '</h1>'; };
  /** A player: the panel opens over the page; the address is the one of their page. */
  var who = function (id, name, sec) { return id ? '<a class="lnk" href="' + x.hrefP(id, sec) + '" data-open-p="' + id + '">' + esc(name) + '</a>' : esc(name); };

  /* ---------- the cells ---------- */
  var patchPerson = function (id, b) { b.patch = true; return x.api('/people/' + id, 'POST', b); };
  function birthCell(p, id, cls) {
    return cell('b:' + id, p.birth_year ? esc(x.birthTxt(p)) : EMPTY, { type: 'text', label: t('birth') + ', ' + p.name, value: p.birth_year ? x.birthTxt(p) : '', save: function (v) {
      var a = /^(?:(\d{1,2})\s*[-\/. ]\s*)?(\d{4})$/.exec(v), b = /^(\d{4})\s*[-\/. ]\s*(\d{1,2})$/.exec(v);   // 05/1985, 1985, 1985-05
      return patchPerson(id, v === '' ? { birth_year: null, birth_month: null } : a ? { birth_year: a[2], birth_month: a[1] || null } : b ? { birth_year: b[1], birth_month: b[2] } : { birth_year: v });   // anything else: refused by the server
    } }, 'num ' + (cls || ''));
  }
  function nidCell(p, id, cls) {
    return cell('n:' + id, p.nid ? esc(p.nid) : '<span class="wk-warn">' + esc(t('tmMissing')) + '</span>', { type: 'text', label: t('tmNid') + ', ' + p.name, value: p.nid, save: function (v) { return patchPerson(id, { nid: v || null }); } }, 'num ' + (cls || ''));
  }
  function salCell(p, id, sec, pos, cls) {
    var k = pos === 'g' ? 'salary_g' : 'salary_s', scale = window.LDScale, known = p[k] == null && S.players.filter(function (y) { return y.id === id; })[0], cote = known ? known[pos === 'g' ? 'cote_g' : 'cote_s'] : null, said = scale.salaryOf(cote);
    // no salary yet and the league has rated the player: the scale offers one. A salary in place is never questioned (shared/scale.js)
    return cell('s:' + pos + ':' + id, p[k] == null ? EMPTY : esc(x.money(p[k])), { type: 'num', label: t('tmSal') + ', ' + p.name, value: p[k], offer: said == null ? null : { value: said, text: x.money(said) + ' ?', label: t('tmOffer', { c: cote, m: x.money(said) }) }, save: function (v) {
      var b = { season_id: S.seasonId, section: sec, person_id: id, patch: true }, rated = scale.salaryOf(v); b[k] = rated == null ? num(v) : rated;   // a rating typed (H10B) gives its salary
      return x.api('/section-players', 'POST', b);
    } }, 'num ' + (cls || ''));
  }
  function posCell(r, cls) {
    return cell('o:' + r.id, esc(r.pos === 'g' ? t('posG') : t('posS')), { type: 'select', label: t('tmPos') + ', ' + r.name, value: r.pos, options: [['s', t('posS')], ['g', t('posG')]], save: function (v) { return x.api('/rosters/' + r.id, 'POST', { pos: v }); } }, cls);
  }
  var setCap = function (rid, on) { return x.api('/rosters/' + rid + '/captain', 'POST', { on: on }); };
  function capCell(tm, cls) {
    var caps = tm.roster.filter(function (r) { return r.captain; }), shown = caps.length ? caps.map(function (r) { return esc(r.name); }).join(', ') : tm.roster.length ? '<span class="wk-warn">' + esc(t('tmNoCap')) + '</span>' : EMPTY;
    var now = caps.length ? caps[0].id : '';
    return cell('c:' + tm.id, shown, tm.roster.length && caps.length < 2 ? { type: 'select', label: t('tmCaptain') + ', ' + tm.name, value: now, options: [['', '—']].concat(order(tm.roster).map(function (r) { return [r.id, r.name]; })), save: function (v) {
      var off = now, go = function () { return v ? setCap(v, true) : Promise.resolve({ ok: true }); };
      return (off ? setCap(off, false) : Promise.resolve({ ok: true })).then(function (r) { if (!r.ok) return r; now = ''; return go(); }).then(function (r) { if (r.ok) now = v ? Number(v) : ''; return r; });
    } } : null, cls);
  }
  /* The team of a player in one league: another team = a move in one step; "Sans équipe" asks first. */
  function teamCell(l, p, r, up, cls) {
    var tms = teamsOf(l.slug), at = r && tms.filter(function (y) { return y.id === r.team_id; })[0], rid = r ? r.id : 0, wasCap = !!up && up.hold === 'captain', home = r ? r.team_id : 0;
    var shown = at ? '<span class="tcell">' + window.LDLook.crest(x.withLogo(at), l.slug, 'sm') + '<span>' + esc(at.name) + '</span></span>' : '<span class="wk-warn">' + esc(t('tmOff')) + '</span>';
    return cell('t:' + p.id, shown + (wasCap ? capTag({ captain: true }) : ''), tms.length ? { type: 'select', label: t('tmTeam') + ', ' + p.name, value: r ? r.team_id : '', options: [['', t('tmOff')]].concat(tms.map(function (y) { return [y.id, y.name]; })), save: function (v) {
      if (!v) return rid && window.confirm(t('confirmRemoveRoster', { n: p.name })) ? x.api('/rosters/' + rid + '/remove', 'POST', {}).then(function (q) { if (q.ok) rid = 0; return q; }) : Promise.resolve(null);
      return (rid ? x.api('/rosters/' + rid + '/move', 'POST', { team_id: Number(v) }) : x.api('/rosters', 'POST', { team_id: Number(v), person_id: p.id, pos: (up && up.pos) || (r && r.pos) || 's' })).then(function (q) {
        if (q.ok) rid = q.data.id;
        return q.ok && wasCap && Number(v) === home ? setCap(rid, true) : q;   // "Annuler" on the move of a captain: the mark comes back
      });
    } } : null, cls);
  }

  /* ---------- a team ---------- */
  var order = function (list) { return window.LDBuilder.rosterOrder(list, salOf); };
  var slot = function (r) { return r.pos === 'g' ? 'g' : r.sex === 'f' ? 'f' : 'm'; };
  function sums(tm) {
    var s = { m: 0, f: 0, g: 0, pay: 0, none: 0 };
    tm.roster.forEach(function (r) { var v = salOf(r); s[slot(r)]++; if (v == null) s.none++; else s.pay += v; });
    return s;
  }
  var of = function (n, max) { return max == null ? String(n) : '<span class="' + (n > max ? 'wk-fail' : n < max ? 'wk-warn' : '') + '">' + n + '<small class="wk-n">/' + max + '</small></span>'; };
  var meter = function (v, cap) { return cap == null ? '' : '<i class="wk-meter' + (v > cap ? ' wk-over' : '') + '" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(v / (cap || 1) * 100)) + '%"></i></i>'; };
  var missSal = function (n) { return n ? ' <small class="wk-warn">' + esc(t('tmMissSal', { n: n })) + '</small>' : ''; };
  function rosterTable(tm, l, full) {
    if (!tm.roster.length) return '<p class="wk-n">' + esc(t('emptyRoster')) + '</p>';
    var s = sums(tm);
    return '<table class="tbl wk-t ta-roster" data-roster="' + tm.id + '"><thead><tr><th>' + esc(t('tmPlayer')) + '</th><th>' + esc(t('sex')) + '</th><th>' + esc(t('tmPos')) + '</th><th class="num">' + esc(t('tmSal')) + '</th>' + (full ? '<th class="num wk-hp">' + esc(t('birth')) + '</th><th class="num wk-hp">' + esc(t('tmNid')) + '</th>' : '') + '<th></th></tr></thead><tbody>' +
      order(tm.roster).map(function (r) {
        return '<tr><td>' + who(r.person_id, r.name, l.section) + (full ? '' : capTag(r)) + '</td><td class="ta-sx">' + esc(sexTxt(r.sex)) + '</td>' + posCell(r) + salCell(r, r.person_id, l.section, r.pos) + (full ? birthCell(r, r.person_id, 'wk-hp') + nidCell(r, r.person_id, 'wk-hp') : '') +
          '<td class="wk-act ta-ar">' + (full ? '<button type="button" class="ta-x ta-capx" data-roster-cap="' + r.id + '" aria-pressed="' + !!r.captain + '" title="' + esc(t('capMark')) + '" aria-label="' + esc(t('capMark') + ' : ' + r.name) + '">' + t('capTag') + '</button> ' : '') +
          '<button type="button" class="ta-x" data-roster-remove="' + r.id + '" data-name="' + esc(r.name) + '" title="' + esc(t('removeFromRoster')) + '" aria-label="' + esc(t('removeFromRoster') + ' : ' + r.name) + '">×</button></td></tr>';
      }).join('') + (full ? '</tbody><tfoot><tr><td colspan="3">' + esc(t('tmTot')) + '</td><td class="num"><b>' + esc(x.money(s.pay)) + '</b></td><td class="wk-hp"></td><td class="wk-hp"></td><td></td></tr></tfoot>' : '</tbody>') + '</table>';
  }
  function addForm(tm) {
    var on = {}; teamsOf(tm.league).forEach(function (y) { y.roster.forEach(function (r) { on[r.person_id] = 1; }); });
    if (S.ro) return '';
    // the players of this league come first, with their position; then the rest of the list of the section
    var free = S.players.filter(function (p) { return !on[p.id]; }).map(function (p) {
      var up = (p.signups || []).filter(function (u) { return u.league === tm.league; })[0], pos = up ? up.pos : p.salary_g != null && p.salary_s == null ? 'g' : '', sal = pos === 'g' ? p.salary_g : p.salary_s;
      return { v: p.name + ' · #' + p.id, n: p.name, pos: pos, up: up ? 0 : 1, i: [pos === 'g' ? t('posG') : sexTxt(p.sex), sal == null ? '' : x.money(sal), up ? '' : t('tmNotUp')].filter(Boolean).join(' · ') };
    }).sort(function (a, b) { return a.up - b.up || a.n.localeCompare(b.n, 'fr'); });
    return '<form class="wk-addp" data-addroster="' + tm.id + '">' + window.LDPick.field('free-' + tm.league, free, { id: tm.id, required: true, label: t('personField'), hint: t('tmPl') + '…' }) +
      '<select class="ctl" name="pos" aria-label="' + esc(t('pos')) + '"><option value="s">' + t('posS') + '</option><option value="g">' + t('posG') + '</option></select><button class="wk-b" type="submit">' + t('add') + '</button></form>';
  }
  var subBtn = function (tm) { return x.on('subs') && !S.ro ? '<button type="button" class="wk-b" data-sub-team="' + tm.id + '">' + esc(t('subForTeam')) + '…</button>' : ''; };

  /* A team of a coming season: sure, or to confirm (the green and yellow names of the league's file). */
  var coming = function (l) { var s = x.season(); return !!s && s.status === 'upcoming' && !x.isDraft(l); };
  var maybe = function (tm) { return tm.to_confirm ? ' <span class="wk-maybe">' + esc(t('tmMaybe')) + '</span>' : ''; };
  function stateCell(tm) {
    return cell('m:' + tm.id, tm.to_confirm ? '<span class="wk-warn">' + esc(t('tmMaybe')) + '</span>' : esc(t('tmSure')), { type: 'select', label: t('tmState') + ', ' + tm.name, value: tm.to_confirm ? '1' : '0', options: [['0', t('tmSure')], ['1', t('tmMaybe')]], save: function (v) { return x.api('/teams/' + tm.id, 'POST', { patch: true, to_confirm: v === '1' }); } }, 'wk-hp');
  }

  /* ---------- the teams of a league ---------- */
  function table(l, tms, rule) {
    var th = function (k, cls) { return '<th' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(t(k)) + '</th>'; }, dr = x.isDraft(l), cap = rule.salary_cap, soon = coming(l);
    return '<div class="tbl-wrap"><table class="tbl wk-t wk-teams"><thead><tr><th></th>' + th('tmTeam') + (soon ? th('tmState', 'wk-hp') : '') + th('tmCode', 'wk-hp') + th('tmCaptain', 'wk-hp') + th('tmH', 'num') + th('tmF', 'num') + th('tmG', 'num') + th('tmPay', 'num') + (cap == null ? '' : th('tmLeft', 'num wk-hp')) + th('tmNid', 'num wk-hp') + '<th class="wk-hp"></th></tr></thead><tbody>' +
      tms.map(function (tm) {
        var s = sums(tm), op = !!S.tmOpen[tm.id], left = cap == null ? null : Math.round((cap - s.pay) * 100) / 100;
        return '<tr data-team="' + tm.id + '" style="--tc:' + window.LDLook.colorVar(l.slug, tm.abb) + '"><td class="wk-xp"><button type="button" class="wk-x" data-tm-x="' + tm.id + '" aria-expanded="' + op + '" aria-label="' + esc(t('tmOpen', { n: tm.name })) + '">' + (op ? '▾' : '▸') + '</button></td>' +
          '<td><a class="tl" href="' + x.hrefTeam(l.slug, tm.id) + '"><span class="tcell">' + window.LDLook.crest(x.withLogo(tm), l.slug, 'sm') + '<span>' + esc(tm.name) + '</span></span></a>' + (soon ? maybe(tm) : '') + '</td>' + (soon ? stateCell(tm) : '') +
          cell('k:' + tm.id, esc(tm.abb), { type: 'text', label: t('tmCode') + ', ' + tm.name, value: tm.abb, save: function (v) { return x.api('/teams/' + tm.id, 'POST', { patch: true, abb: v }); } }, 'wk-hp') + capCell(tm, 'wk-hp') +
          '<td class="num">' + of(s.m, dr ? rule.team_m : null) + '</td><td class="num">' + of(s.f, dr ? rule.team_f : null) + '</td><td class="num">' + s.g + '</td><td class="num wk-payc">' + esc(x.money(s.pay)) + missSal(s.none) + meter(s.pay, cap) + '</td>' +
          (cap == null ? '' : '<td class="num wk-hp' + (left < 0 ? ' wk-fail' : '') + '">' + esc(x.money(left)) + '</td>') +
          cell('i:' + tm.id, tm.nbhpa_team_id ? esc(tm.nbhpa_team_id) : EMPTY, { type: 'text', label: t('tmNid') + ', ' + tm.name, value: tm.nbhpa_team_id, save: function (v) { return x.api('/teams/' + tm.id, 'POST', { patch: true, nbhpa_team_id: v || null }); } }, 'num wk-hp') +
          '<td class="wk-act wk-hp">' + subBtn(tm) + '</td></tr>' + (op ? '<tr class="wk-sub"><td colspan="12">' + rosterTable(tm, l, false) + '</td></tr>' : '');
      }).join('') + '</tbody></table></div>';
  }
  /* All the rosters at once, one column per team, like the league's Excel files. */
  function side(l, tms, rule) {
    return '<div class="wk-side">' + tms.map(function (tm) {
      var s = sums(tm), list = order(tm.roster), row = function (r) { return '<li><span>' + who(r.person_id, r.name, l.section) + capTag(r) + '</span><em>' + esc(salOf(r) == null ? '—' : String(salOf(r))) + '</em></li>'; };
      return '<section data-team="' + tm.id + '" style="--tc:' + window.LDLook.colorVar(l.slug, tm.abb) + '"><header><a class="tl" href="' + x.hrefTeam(l.slug, tm.id) + '"><span class="tcell">' + window.LDLook.crest(x.withLogo(tm), l.slug, 'sm') + '<span>' + esc(tm.name) + '</span></span></a>' + (coming(l) ? maybe(tm) : '') +
        '<small class="' + (rule.salary_cap != null && s.pay > rule.salary_cap ? 'wk-fail' : 'wk-n') + '">' + esc(x.money(s.pay) + (rule.salary_cap != null ? ' / ' + x.money(rule.salary_cap) : '')) + meter(s.pay, rule.salary_cap) + '</small></header>' +
        [['tmMen', 'm'], ['tmWomen', 'f'], ['tmGoalies', 'g']].map(function (g) { var q = list.filter(function (r) { return slot(r) === g[1]; }); return '<h3>' + esc(t(g[0])) + ' <span>' + q.length + '</span></h3>' + (q.length ? '<ul>' + q.map(row).join('') + '</ul>' : '<p class="wk-em">—</p>'); }).join('') + '</section>';
    }).join('') + '</div>';
  }
  function viewTeams() {
    if (S.teamId) return viewTeam();
    var s = x.season(), l = x.leagueOf(S.league);
    if (!s || !l) return bar(h1(t('tabTeams')));
    var rule = ruleOf(l.slug), tms = teamsOf(l.slug), start = !tms.length && !S.ro ? x.startCard(l) : '';
    var note = [rule.salary_cap != null && t('tmCap', { c: x.money(rule.salary_cap) }), x.isDraft(l) && rule.team_m != null && rule.team_f != null && t('tmMix', { m: rule.team_m, f: rule.team_f }), coming(l) && tms.some(function (y) { return y.to_confirm; }) && t('tmMaybeN', { n: tms.filter(function (y) { return y.to_confirm; }).length })].filter(Boolean).join(' · ');
    var head = bar(h1(t('tabTeams')), (tms.length ? seg('data-tm-view', S.tmView, [['t', t('tmTable')], ['s', t('tmSide')]], t('tmView')) : '') + (note ? '<span class="wk-n">' + esc(note) + '</span>' : ''),
      S.ro ? '' : x.lastBtn() + '<a class="wk-b" href="' + x.hrefL(l.slug, 'import') + '">' + esc(t('tmFiles')) + '</a><button type="button" class="wk-b' + (tms.length ? '' : ' wk-main') + '" data-team-new="' + esc(l.slug) + '">' + esc(t('tmPlus')) + '</button>');
    return head + x.withLast(l, start || (tms.length ? S.tmView === 's' ? side(l, tms, rule) : table(l, tms, rule) : S.teamsLoaded ? '<p class="wk-n">' + esc(t('noTeamsLeague')) + '</p>' : ''));
  }

  /* ---------- one team: its roster as a table; its games and replacements beside it, when those parts are on ---------- */
  function viewTeam() {
    var l = x.leagueOf(S.league), tm = S.teams.filter(function (y) { return y.id === S.teamId; })[0], B = window.LDBuilder;
    if (!l || !tm) return '<p class="empty">' + t(S.teamsLoaded ? 'teamNotFound' : 'loading') + '</p>';
    var rule = ruleOf(l.slug), ctx = x.builderCtx(), today = x.today(), s = sums(tm), dr = x.isDraft(l), cap = rule.salary_cap;
    var sched = (S.teamSched && S.teamSched.games) || [], up = sched.filter(function (g) { return g.game.date >= today; }), past = sched.filter(function (g) { return g.game.date < today; }).reverse(), next = up.filter(function (g) { return !g.game.cancelled; })[0];
    var game = function (g) {
      var changed = g.lineup && (g.lineup.subs.length || g.lineup.absents.length);
      return '<li><div class="wk-gl"><a class="lnk" href="' + x.hrefL(l.slug, 'cal') + '/' + g.game.date + '">' + esc(B.gameText(ctx, { date: g.game.date, time: g.game.time, venue: g.game.venue, court: g.game.court, home: g.home, opp: g.opp })) + '</a>' +
        (g.game.date >= today && x.on('subs') && !S.ro ? '<button type="button" class="wk-b" data-sub-game="' + tm.id + ':' + g.game.id + '">' + esc(t('subForTeam')) + '…</button>' : '') + '</div>' + (changed ? B.lineupHtml(g.lineup, ctx, { head: false }) : '') + '</li>';
    };
    var h2 = function (h, extra) { return '<div class="wk-h2"><h2>' + esc(h) + '</h2>' + (extra || '') + '</div>'; };
    var games = !x.on('cal') ? '' : h2(t('tabCal')) + (up.length ? '<ul class="wk-gls">' + up.map(game).join('') + '</ul>' : '<p class="wk-n">' + esc(t('noNight')) + '</p>') + (past.length ? '<details class="ta-fold"><summary>' + esc(t('pastGames', { n: past.length })) + '</summary><ul class="wk-gls">' + past.map(game).join('') + '</ul></details>' : '');
    /* replacements: full cards for today's and coming games (and any still to validate); past ones on one line each */
    var reqs = S.subs.filter(function (q) { return q.team && q.team.id === tm.id; }), live = reqs.filter(function (q) { return q.game_date >= today || q.status === 'pending'; }), done = reqs.filter(function (q) { return live.indexOf(q) < 0; });
    var slim = function (q) {
      return '<li class="ta-qrow"><span class="ta-qd">' + esc(B.day(ctx, q.game_date)) + (q.game_time ? ' · ' + esc(q.game_time) : '') + '</span><span class="ta-ql">' + q.lines.map(function (y) { return who(y.absent_id, y.absent_name || '?', l.section) + ' → ' + who(y.sub_id, y.sub_name || '?', l.section); }).join(' · ') + '</span><span class="ta-qst ta-qst-' + q.status + '">' + esc(t('qs_' + q.status)) + '</span></li>';
    };
    var subs = !x.on('subs') ? '' : h2(t('tabSubs'), reqs.length ? '<span class="wk-n">' + reqs.length + '</span>' : '') + (live.length ? '<div class="bd-reqs">' + live.map(function (q) { return B.requestCard(q, ctx, x.subActions(q), { team: false }); }).join('') + '</div>' : '<p class="wk-n">' + esc(t(reqs.length ? 'noUpcomingSubs' : 'noSubs')) + '</p>') +
      (done.length ? '<h3 class="ta-h3">' + esc(t('pastSubs', { n: done.length })) + '</h3><ul class="ta-qrows">' + done.map(slim).join('') + '</ul>' : '');
    var caps = !x.on('captains') ? '' : h2(t('tmAccess'), S.ro ? '' : '<button type="button" class="wk-b" data-access-team="' + tm.id + '">+ ' + esc(t('addCaptainToTeam')) + '</button>') + (function (list) { return list.length ? '<ul class="ta-caps">' + list.map(function (y) { return x.teamCaptain(y.c, y.a); }).join('') + '</ul>' : '<p class="wk-n">' + esc(t('noCaptainTeam')) + '</p>'; })(
      S.captains.map(function (c) { return { c: c, a: c.access.filter(function (a) { return a.season_id === S.seasonId && a.team_ref === tm.id; })[0] }; }).filter(function (y) { return y.a; }));
    var note = '<span class="wk-n wk-sums">' + esc(t('tmPay')) + ' <b' + (cap != null && s.pay > cap ? ' class="wk-fail"' : '') + '>' + esc(x.money(s.pay)) + '</b>' + (cap != null ? ' / ' + esc(x.money(cap)) + ' ' + meter(s.pay, cap) : '') + missSal(s.none) + ' · ' + of(s.m, dr ? rule.team_m : null) + ' ' + esc(t('suMen')) + ' · ' + of(s.f, dr ? rule.team_f : null) + ' ' + esc(t('suWomen')) + ' · ' + s.g + ' ' + esc(t(s.g === 1 ? 'tmGoalie1' : 'suGoalies')) + '</span>';
    var right = x.pubLink(tm.nbhpa_team_id && l.path && !l.own ? x.leagueHome(l) + '#team-' + tm.nbhpa_team_id : '') + (S.ro ? '' : x.lastBtn() + '<button type="button" class="wk-b" data-edit-team-btn="' + tm.id + '">' + esc(t('edit')) + '</button>') +
      (next && x.on('cal') ? '<a class="wk-b wk-main" href="' + x.hrefL(l.slug, 'cal') + '/' + next.game.date + '">' + esc(t('tmNext', { d: B.day(ctx, next.game.date) + (next.game.time ? ' ' + next.game.time : '') })) + '</a>' : '');
    var crestOf = window.LDLook.crest(x.withLogo(tm), l.slug, '');
    var main = '<div class="tbl-wrap">' + rosterTable(tm, l, true) + '</div>' + addForm(tm), more = games + subs + caps;
    return '<div class="wk-tpage" data-team="' + tm.id + '" style="--tc:' + window.LDLook.colorVar(l.slug, tm.abb) + '">' + bar('<span class="wk-tname">' + (S.ro ? crestOf : '<button type="button" class="wk-crest" data-edit-team-btn="' + tm.id + '" title="' + esc(t('tmLogo')) + '" aria-label="' + esc(t('tmLogo')) + '">' + crestOf + '</button>') + h1(tm.name) + '</span>' + (coming(l) ? maybe(tm) : ''), note, right) +
      x.withLast(l, more && !S.lastOpen ? '<div class="wk-tcols"><div>' + main + '</div><div>' + more + '</div></div>' : main + more) + '</div>';
  }

  /* ---------- the players: of one league, or of a section ---------- */
  function sortHead(k, label, title, cls) {
    var on = S.ps.k === k;   // the sort mark comes from the site CSS (th[aria-sort]), as on the stats pages
    return '<th class="' + (cls || '') + '"' + (on ? ' aria-sort="' + (S.ps.d > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" class="ta-sort" data-psort="' + k + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(label) + '</button></th>';
  }
  var birthKey = function (p) { return p.birth_year ? p.birth_year * 12 + (p.birth_month || 6) : null; };
  var plays = function (p, k) { return p.rosters.some(function (r) { return r.pos === k; }); };   // the rosters say who is a goalie
  var inLeague = function (list, slug) { return (list || []).filter(function (y) { return y.league === slug; })[0]; };
  /** The chosen order; the default one is men, women, goalies, salary high to low (owner). posOf(p) = 's' or 'g'. */
  function sorted(list, posOf, more) {
    var sal = function (p) { return posOf(p) === 'g' ? p.salary_g : p.salary_s; }, d = S.ps.d;
    var KEYS = Object.assign({ name: function (p) { return p.name.toLowerCase(); }, sex: function (p) { return p.sex || ''; }, birth: birthKey, nid: function (p) { return p.nid ? Number(p.nid) : null; }, s: function (p) { return p.salary_s; }, g: function (p) { return p.salary_g; }, sal: sal, pos: posOf }, more || {});
    var key = KEYS[S.ps.k];
    if (!key) return window.LDBuilder.rosterOrder(list.map(function (p) { return { p: p, name: p.name, sex: p.sex, pos: posOf(p) }; }), function (y) { return sal(y.p); }).map(function (y) { return y.p; });
    return list.sort(function (a, b) {
      var i = key(a), j = key(b);
      if (i == null && j == null) return a.name.localeCompare(b.name, 'fr');
      if (i == null) return 1; if (j == null) return -1;   // empty values last, either way
      return (i < j ? -d : i > j ? d : 0) || a.name.localeCompare(b.name, 'fr');
    });
  }
  var nameBox = function () { return '<input id="ta-pq" class="ctl wk-q2" type="search" data-pq placeholder="' + esc(t('filterName')) + '" value="' + esc(S.pq) + '" aria-label="' + esc(t('filterName')) + '">'; };
  var nameOk = function (p) { var q = S.pq.trim().toLowerCase(); return !q || p.name.toLowerCase().indexOf(q) >= 0; };
  var missOk = function (p) { var m = S.pf.miss; return (m !== 'sal' || (p.salary_s == null && p.salary_g == null)) && (m !== 'birth' || !p.birth_year) && (m !== 'nid' || !p.nid); };

  function viewLeaguePlayers(l) {
    var dr = x.isDraft(l), posOf = function (p) { return (inLeague(p.rosters, l.slug) || inLeague(p.signups, l.slug) || {}).pos || 's'; }, f = S.pf, g = f.pos === 'g' ? 'g' : f.sex;
    var all = S.players.filter(function (p) { return inLeague(p.rosters, l.slug) || inLeague(p.signups, l.slug); }), n = { m: 0, f: 0, g: 0, free: 0 };
    all.forEach(function (p) { n[slot({ pos: posOf(p), sex: p.sex })]++; if (!inLeague(p.rosters, l.slug)) n.free++; });
    var list = sorted(all.filter(function (p) { return nameOk(p) && missOk(p) && (!g || slot({ pos: posOf(p), sex: p.sex }) === g) && (S.plf !== 'free' || !inLeague(p.rosters, l.slug)); }), posOf, { team: function (p) { var r = inLeague(p.rosters, l.slug); return r ? r.team_name.toLowerCase() : null; } });
    var opt = [['', t('tmAllData')], ['free', t('tmOff')], ['sal', t('fNoSal')], ['birth', t('fNoBirth')], ['nid', t('fNoNid')]], cur = S.plf === 'free' ? 'free' : f.miss;
    return bar(h1(t('tabPlayers')), nameBox() + seg('data-lf-g', g || '', [['', t('fAll')], ['m', t('tmMen')], ['f', t('tmWomen')], ['g', t('tmGoalies')]]) + '<select class="ctl" data-lf-m aria-label="' + esc(t('tmData')) + '">' + opt.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
      '<span class="count">' + esc(t('nPlayers', { n: list.length })) + '</span>', S.ro ? '' : '<a class="wk-b" href="' + x.hrefL(l.slug, 'import') + '">' + esc(t('tmFiles')) + '</a><button type="button" class="wk-b wk-main" data-lg-addp="' + esc(l.slug) + '">' + esc(t('tmPl')) + '</button>') +
      '<p class="wk-n wk-kpis">' + esc([t('tmMenN', { n: n.m }), t('tmWomenN', { n: n.f }), t('tmGoaliesN', { n: n.g })].join(' · ')) + (dr || n.free ? ' · <span' + (n.free ? ' class="wk-warn"' : '') + '>' + esc(t('tmPool', { n: n.free })) + '</span>' : '') + (S.ps.k !== 'grp' ? ' · <button type="button" class="lnk ta-linkbtn" data-psort="grp">' + esc(t('sortDefault')) + '</button>' : '') + '</p>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl wk-t wk-people"><thead><tr>' + sortHead('name', t('name')) + sortHead('sex', t('sex')) + sortHead('pos', t('tmPos'), '', 'wk-hp') + sortHead('sal', t('tmSal'), t('tmSalNote'), 'num') + sortHead('team', t('tmTeam')) + sortHead('birth', t('birth'), '', 'num wk-hp') + sortHead('nid', t('colNid'), t('colNidFull'), 'num wk-hp') + '<th class="wk-hp"></th></tr></thead><tbody>' + list.map(function (p) {
        var r = inLeague(p.rosters, l.slug), u = inLeague(p.signups, l.slug), pos = posOf(p);
        var off = r ? 'data-roster-remove="' + r.id + '"' : u ? 'data-su-del="' + u.id + '"' : '', tip = r ? t('removeFromRoster') : t('tmOutLg');
        return '<tr><td>' + who(p.id, p.name, l.section) + '</td><td class="ta-sx">' + esc(sexTxt(p.sex)) + '</td>' + (r ? posCell({ id: r.id, pos: r.pos, name: p.name }, 'wk-hp') : '<td class="wk-hp">' + esc(pos === 'g' ? t('posG') : t('posS')) + '</td>') + salCell(p, p.id, l.section, pos) + teamCell(l, p, r, u) + birthCell(p, p.id, 'wk-hp') + nidCell(p, p.id, 'wk-hp') +
          '<td class="wk-act ta-ar wk-hp">' + (off ? '<button type="button" class="ta-x" ' + off + ' data-name="' + esc(p.name) + '" title="' + esc(tip) + '" aria-label="' + esc(tip + ' : ' + p.name) + '">×</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="empty">' + esc(t('noPlayers')) + '</p>');
  }

  /* Beside the teams of a player: signed up in a league but no team yet (the draft pool), or a replacement player. */
  function signupChips(p) {
    var ups = (p.signups || []).filter(function (u) { return !inLeague(p.rosters, u.league); });
    return ups.map(function (u) { var l = x.leagueOf(u.league); return '<span class="ta-chip">' + esc((l ? l.short : u.league) + ' · ' + t('suChipPool')) + '</span>'; }).join('') + ((p.signups || []).length ? '' : '<span class="ta-chip ta-chip-sub">' + esc(t('suChipSub')) + '</span>');
  }
  function viewPlayers() {
    if (!x.season()) return bar(h1(t('tabPlayers')));
    if (S.level === 'league') return viewLeaguePlayers(x.leagueOf(S.league));
    var lgs = x.sectionLeagues(), f = S.pf, sec = S.section, dec = function (v) { return v === '' || v == null || isNaN(Number(String(v).replace(',', '.'))) ? null : Number(String(v).replace(',', '.')); };
    var inLg = function (p) { return !!inLeague(p.rosters, S.plLeague); }, isSub = function (p) { return !(p.signups || []).length; };   // no sign-up: a replacement player
    var smin = dec(f.smin), smax = dec(f.smax), isG = function (p) { return plays(p, 'g'); }, isS = function (p) { return plays(p, 's') || !isG(p); }, posOf = function (p) { return isG(p) && !plays(p, 's') ? 'g' : 's'; };
    /* The salary the range filters: G$ for goalies, J$ for skaters; with both, each person's salary at their own position. */
    var sal = function (p) { return (f.pos || posOf(p)) === 'g' ? p.salary_g : p.salary_s; };
    var list = sorted(S.players.filter(function (p) {
      return nameOk(p) && missOk(p) && (S.plf === 'in' ? inLg(p) : S.plf === 'free' ? !inLg(p) : S.plf === 'sub' ? isSub(p) : true) && (!f.sex || p.sex === f.sex) && (f.pos !== 'g' || isG(p)) && (f.pos !== 's' || isS(p)) &&
        (smin == null || (sal(p) != null && sal(p) >= smin)) && (smax == null || (sal(p) != null && sal(p) <= smax));
    }), posOf);
    var filters = seg('data-plf', S.plf, [['', t('plAll')], ['in', t('plIn')], ['free', t('plFree')], ['sub', t('plSubs')]]) + (S.plf && S.plf !== 'sub' && lgs.length > 1 ? '<div class="ta-lgpick">' + lgs.map(function (l) {
      return '<button type="button" class="ta-lgbtn" data-plg="' + esc(l.slug) + '" aria-pressed="' + (S.plLeague === l.slug) + '" title="' + esc(l.name) + '">' + x.leagueOnly(l, false) + '</button>'; }).join('') + '</div>' : '');
    var rl = f.pos === 'g' ? ['colG', 'colGFull'] : f.pos === 's' ? ['colS', 'colSFull'] : ['colPos', 'colPosFull'];
    var range = function (k, w) { return '<input id="ta-' + k + '" class="ctl ta-xs" data-pf="' + k + '" inputmode="decimal" value="' + esc(f[k]) + '" placeholder="' + esc(t(w)) + '" aria-label="' + esc(t(rl[1]) + ' ' + t(w)) + '">'; };
    var more = seg('data-pfpos', f.pos, [['', t('fAllPos')], ['s', t('fSkaters')], ['g', t('fGoalies')]]) + seg('data-pfsex', f.sex, [['', t('fAll')], ['m', t('sexM')], ['f', t('sexF')]]) + seg('data-pfmiss', f.miss, [['', t('fAllData')], ['sal', t('fNoSal')], ['birth', t('fNoBirth')], ['nid', t('fNoNid')]]) +
      '<span class="ta-range" title="' + esc(t(rl[1])) + '">' + esc(t(rl[0])) + ' ' + range('smin', 'from') + '–' + range('smax', 'to') + '</span>';
    var rows = list.map(function (p) {
      return '<tr><td class="ta-p-name"><b>' + who(p.id, p.name, sec) + '</b></td>' + nidCell(p, p.id, 'wk-hp') + '<td class="ta-p-sm">' + esc(sexTxt(p.sex)) + '</td>' + birthCell(p, p.id, 'wk-hp') + salCell(p, p.id, sec, 's') + salCell(p, p.id, sec, 'g') +
        '<td class="ta-p-teams"><div class="lgbs">' + p.rosters.map(x.rosterBadge).join('') + signupChips(p) + '</div></td></tr>';
    }).join('');
    return bar(h1(t('tabPlayers')), nameBox() + '<span class="count">' + esc(t('nPlayers', { n: list.length })) + '</span>', S.ro ? '' : '<button type="button" class="wk-b" data-act="list-add">' + esc(t('addExisting')) + '</button><button type="button" class="wk-b wk-main" data-act="person-new">' + esc(t('newPerson')) + '</button>') +
      '<section class="sec"><div class="controls">' + filters + (S.ps.k !== 'grp' ? '<button type="button" class="lnk ta-linkbtn" data-psort="grp">' + t('sortDefault') + '</button>' : '') + '</div>' +
      /* on phones the extra filters fold under one line (open when one of them is in use) */
      '<details class="ta-filt"' + (S.filtOpen || f.pos || f.sex || f.miss || f.smin || f.smax || !window.matchMedia || !window.matchMedia('(max-width: 600px)').matches ? ' open' : '') + '><summary>' + t('filters') + '</summary><div class="controls ta-more">' + more + '</div></details>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl ta-tbl wk-t ta-players"><thead><tr>' + sortHead('name', t('name')) + sortHead('nid', t('colNid'), t('colNidFull'), 'num wk-hp') + sortHead('sex', t('sex')) + sortHead('birth', t('birth'), '', 'num wk-hp') + sortHead('s', t('colS'), t('colSFull'), 'num') + sortHead('g', t('colG'), t('colGFull'), 'num') + '<th>' + t('teamsCol') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="empty">' + t('noPlayers') + '</p>' + (S.players.length ? '' : '<p class="note">' + t('seedHint') + '</p>')) + '</section>';
  }

  /* ---------- the panel of a player, and the window "+ Joueur" of a league (admin.js shows them) ---------- */
  function panel(p) {
    var sec = S.section;
    return { title: p.name, side: true, body: '<form class="ta-form ta-col" data-edit-person="' + p.id + '"><input type="hidden" name="site_id" value="' + esc(p.site_id || '') + '">' + x.personFields(p) + x.salaryFields(p) + '<p class="note">' + esc(t('tmSalNote')) + '</p>' + x.footer() + '</form>' +
      '<h3 class="ta-h3">' + esc(t('tmTeams')) + '</h3><div class="lgbs">' + p.rosters.map(x.rosterBadge).join('') + signupChips(p) + '</div>' +
      '<p class="wk-pfoot"><a class="wk-b" href="' + x.hrefP(p.id, sec) + '">' + esc(t('tmFile')) + '</a><button type="button" class="lnk ta-linkbtn" data-del-list="' + p.sp_id + '" data-name="' + esc(p.name) + '">' + esc(t('removeFromList')) + '</button><button type="button" class="ta-del" data-del-person="' + p.id + '" data-name="' + esc(p.name) + '">' + esc(t('tmDelP')) + '</button></p>' };
  }
  function addWindow(slug) {
    var l = x.leagueOf(slug), dr = x.isDraft(l), here = {}; S.players.forEach(function (p) { if (inLeague(p.rosters, slug) || inLeague(p.signups, slug)) here[p.id] = 1; });
    return { title: t('tmAddT', { l: l.short }), body: '<form class="ta-form ta-col" data-lg-newp="' + esc(slug) + '"><label>' + esc(t('tmAddP')) + window.LDPick.field('lgfree', (S.allPeople || []).filter(function (p) { return !here[p.id]; }).map(function (p) { return { v: p.name + ' · #' + p.id, n: p.name, i: p.sex ? sexTxt(p.sex) : '' }; })) + '</label><p class="note">' + esc(t('tmAddHint')) + '</p>' +
      '<details class="ta-fold"><summary>' + esc(t('tmAddNew')) + '</summary><div class="ta-form ta-col">' + (x.personFields() + x.salaryFields()).replace(/ required/g, '') + '</div></details>' +
      '<span class="ta-pair"><label>' + esc(t('tmPos')) + '<select class="ctl" name="pos"><option value="s">' + t('posS') + '</option><option value="g">' + t('posG') + '</option></select></label><label>' + esc(t('tmAddTeam')) + '<select class="ctl" name="team"><option value="">' + esc(dr ? t('tmOff') : t('chooseTeam')) + '</option>' + teamsOf(slug).map(function (y) { return '<option value="' + y.id + '">' + esc(y.name) + '</option>'; }).join('') + '</select></label></span>' + x.footer(t('add')) + '</form>' };
  }
  /** Known or new, on the list of the section, then on a team (or signed up with no team, in a draft league). */
  function addPlayer(f, v) {
    var slug = f.getAttribute('data-lg-newp'), l = x.leagueOf(slug), m = /#(\d+)\s*$/.exec(v('person')), team = Number(v('team')), fail = function (k) { x.sayErr(t(k)); };
    if (!m && !v('name')) return fail('tmNeedWho');
    if (!team && !x.isDraft(l)) return fail('tmNeedTeam');
    (m ? Promise.resolve({ ok: true, data: { id: Number(m[1]) } }) : x.api('/people', 'POST', x.personBody(v))).then(function (r) {
      if (!r.ok) return r;
      var id = r.data.id, list = m ? { season_id: S.seasonId, section: l.section, person_id: id, patch: true } : x.listBody(v, id);
      return x.api('/section-players', 'POST', list).then(function (r2) {
        return !r2.ok ? r2 : team ? x.api('/rosters', 'POST', { team_id: team, person_id: id, pos: v('pos') }) : x.api('/league-players', 'POST', { season_id: S.seasonId, league: slug, person_id: id, pos: v('pos') });
      });
    }).then(function (r) { x.done(r); });
  }

  /* ---------- events ---------- */
  var near = function (e, s) { return e.target.closest && e.target.closest(s); };
  document.addEventListener('click', function (e) {
    var b;
    if ((b = near(e, 'a[data-open-p]')) && !S.ro && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      var id = Number(b.getAttribute('data-open-p'));
      if (S.players.some(function (p) { return p.id === id; })) { e.preventDefault(); x.openModal({ kind: 'person-edit', id: id }); }
      return;
    }
    if ((b = near(e, '[data-tm-view]'))) { S.tmView = b.getAttribute('data-tm-view'); try { localStorage.setItem('ldhml-admin-teams', S.tmView); } catch (err) { /* ignore */ } x.render(); return; }
    if ((b = near(e, '[data-tm-x]'))) { var k = b.getAttribute('data-tm-x'); S.tmOpen[k] = !S.tmOpen[k]; x.render(); b = document.querySelector('[data-tm-x="' + k + '"]'); if (b) b.focus(); return; }
    if ((b = near(e, '[data-lf-g]'))) { var g = b.getAttribute('data-lf-g'); S.pf.pos = g === 'g' ? 'g' : ''; S.pf.sex = g === 'g' ? '' : g; x.render(); return; }
    if ((b = near(e, '[data-lg-addp]'))) x.openModal({ kind: 'league-add', league: b.getAttribute('data-lg-addp') });
  });
  document.addEventListener('change', function (e) {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-lf-m')) return;
    var v = e.target.value; S.plf = v === 'free' ? 'free' : ''; S.pf.miss = v === 'free' ? '' : v; x.render(); var n = document.querySelector('[data-lf-m]'); if (n) n.focus();
  });
  return { teams: viewTeams, players: viewPlayers, panel: panel, addWindow: addWindow, addPlayer: addPlayer };
};
