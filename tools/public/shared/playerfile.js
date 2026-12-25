/* The league's own files (Excel, CSV, pasted cells): read them, find the lists of players in them, match the players to the
 * people we know, read a draft order. Used by the admin's import and draft pages. No DOM and no network: it also runs in Node
 * (tools/test/test-draft.mjs). Read docs/draft.md "Import".
 *   LDFile.read(arrayBuffer, name)  -> Promise [{ name, grid }]        grid = rows of cells (strings), row 0 = Excel row 1
 *   LDFile.paste(text)              -> grid
 *   LDFile.lists(grid)              -> [{ title, team, people: [...] }]   team: the title is a team name
 *   LDFile.merge(people)            -> one row per person
 *   LDFile.match(row, index)        -> { how, to, options }            index = LDFile.index(candidates)
 *   LDFile.order(grid, teams)       -> { picks: [{ round, name, team }], unknown: [names] }                                */
(function (root) {
  'use strict';
  /* ---------- text ---------- */
  var fold = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var headKey = function (s) { return fold(s).replace(/\bs\b/g, '').split(' ').map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; }).join(' ').trim(); };   // "JOUEUSE(S)", "Joueuses" -> "joueuse"
  var isNum = function (s) { return /^-?\d+([.,]\d+)?$/.test(String(s).trim()); };
  /* "MARC-ANDRÉ EXEMPLE" -> "Marc-André Exemple"; a name already in mixed case stays as typed. */
  var nice = function (s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
    return s.toLowerCase().replace(/(^|[\s\-'’.])([a-zà-öø-ÿœ])/g, function (m, a, b) { return a + b.toUpperCase(); });
  };
  /* "Exemple, Marc" -> "Marc Exemple" (typed in a form). */
  var unComma = function (s) { var m = /^([^,]+),\s*([^,]+)$/.exec(s); return m ? m[2].trim() + ' ' + m[1].trim() : s; };
  var GOALIE = /\s*[-–(]\s*g\.?\s*\)?\s*$/i;   // "JEAN EXEMPLE - G"

  /* ---------- files ---------- */
  function inflate(bytes) {
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  }
  /* The parts of a zip (an .xlsx is one), by name: { name: function -> Promise text }. */
  function unzip(buf) {
    var v = new DataView(buf), u8 = new Uint8Array(buf), end = -1, dec = new TextDecoder(), out = {}, i;
    for (i = buf.byteLength - 22; i >= 0 && i > buf.byteLength - 65600; i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('not_xlsx');
    var n = v.getUint16(end + 10, true), p = v.getUint32(end + 16, true);
    var part = function (method, at, size) {
      return function () {
        var start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = u8.subarray(start, start + size);
        return method === 0 ? Promise.resolve(dec.decode(data)) : inflate(data).then(function (b) { return dec.decode(b); });
      };
    };
    for (i = 0; i < n; i++) {
      var len = v.getUint16(p + 28, true);
      out[dec.decode(u8.subarray(p + 46, p + 46 + len))] = part(v.getUint16(p + 10, true), v.getUint32(p + 42, true), v.getUint32(p + 20, true));
      p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out;
  }
  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  var unxml = function (s) { return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, function (m, e) { return e.charAt(0) === '#' ? String.fromCodePoint(e.charAt(1).toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] || m; }); };
  var plain = function (x) { return x.replace(/<(\/?)[a-z]\w*:/gi, '<$1'); };   // some programs write <x:row>
  var texts = function (x) { var s = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, m; x = x.replace(/<rPh[\s\S]*?<\/rPh>/g, ''); while ((m = re.exec(x))) s += unxml(m[1]); return s; };
  var attr = function (tag, k) { var m = new RegExp('(?:^|\\s)' + k + '="([^"]*)"').exec(tag); return m ? unxml(m[1]) : null; };
  function sheetGrid(xml, shared) {
    var grid = [], re = /<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, m;
    xml = plain(xml);
    while ((m = re.exec(xml))) {
      var ref = /([A-Z]+)(\d+)/.exec(attr(m[1], 'r') || ''), body = m[2] || '', type = attr(m[1], 't');
      if (!ref || !body) continue;
      var val = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body), s = type === 'inlineStr' ? texts(body) : val ? (type === 's' ? shared[Number(val[1])] || '' : unxml(val[1])) : '';
      s = s.replace(/\s+/g, ' ').trim();
      if (!s) continue;
      var c = 0, r = Number(ref[2]) - 1, i;
      for (i = 0; i < ref[1].length; i++) c = c * 26 + ref[1].charCodeAt(i) - 64;
      (grid[r] = grid[r] || [])[c - 1] = s;
    }
    return grid;
  }
  function readXlsx(buf) {
    var z = unzip(buf), get = function (n) { return z[n] ? z[n]() : Promise.resolve(''); };
    return Promise.all([get('xl/workbook.xml'), get('xl/_rels/workbook.xml.rels'), get('xl/sharedStrings.xml')]).then(function (x) {
      if (!x[0]) throw new Error('not_xlsx');
      var rel = {}, shared = [], m, re = /<Relationship(\s[^>]*?)\/?>/g, list = [];
      while ((m = re.exec(plain(x[1])))) rel[attr(m[1], 'Id')] = attr(m[1], 'Target');
      re = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g; var ss = plain(x[2]);
      while ((m = re.exec(ss))) shared.push(texts(m[1] || ''));
      re = /<sheet(\s[^>]*?)\/?>/g; var wb = x[0].replace(/<(\/?)x:/g, '<$1');
      while ((m = re.exec(wb))) list.push({ name: attr(m[1], 'name'), hidden: /hidden/i.test(attr(m[1], 'state') || ''), id: attr(m[1], 'r:id') });
      return Promise.all(list.filter(function (s) { return rel[s.id] && /worksheets/.test(rel[s.id]); }).map(function (s) {
        var t = rel[s.id]; t = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t;
        return get(t).then(function (xml) { return { name: s.name, hidden: s.hidden, grid: sheetGrid(xml, shared) }; });
      }));
    });
  }
  /* Cells copied from Excel (tabs), or a CSV (; or ,). */
  function paste(text) {
    text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var first = text.split('\n').slice(0, 5).join('\n'), n = function (ch) { return first.split(ch).length; };
    var d = n('\t') > 1 ? '\t' : n(';') > 1 ? ';' : ',', grid = [], row = [], cell = '', q = false, i;
    var end = function () { cell = cell.replace(/\s+/g, ' ').trim(); if (cell) row[col] = cell; cell = ''; col++; }, col = 0;
    for (i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) { if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && !cell.trim()) { q = true; cell = ''; }
      else if (ch === d) end();
      else if (ch === '\n') { end(); grid.push(row); row = []; col = 0; }
      else cell += ch;
    }
    end(); grid.push(row);
    return grid;
  }
  function read(buf, name) {
    var u8 = new Uint8Array(buf);
    if (u8[0] === 0x50 && u8[1] === 0x4b) return readXlsx(buf);
    if (u8[0] === 0xd0 && u8[1] === 0xcf) return Promise.reject(new Error('old_xls'));   // Excel 97: save it as .xlsx first
    var text = new TextDecoder().decode(buf);
    if (text.indexOf('�') >= 0) text = new TextDecoder('windows-1252').decode(buf);   // a CSV saved by Excel
    return Promise.resolve([{ name: name || 'CSV', grid: paste(text) }]);
  }

  /* ---------- the lists of players in a sheet ----------
   * The admins' sheets have several lists: side by side (women | men | goalies), one under the other, one per team. A list
   * starts at a header cell that names it (JOUEUSE(S), HOMMES, GARDIEN, NOM…) with other known headers beside it. */
  var NAMES = { joueuse: { sex: 'f' }, femme: { sex: 'f' }, fille: { sex: 'f' }, women: { sex: 'f' }, homme: { sex: 'm' }, men: { sex: 'm' }, gardien: { pos: 'g' }, gardienne: { pos: 'g', sex: 'f' }, goalie: { pos: 'g' }, goaler: { pos: 'g' },
    'gardien de but': { pos: 'g' }, joueur: {}, nom: {}, name: {}, player: {}, 'nom complet': {}, 'nom du joueur': {}, 'prenom nom': {}, 'nom prenom': {}, 'prenom et nom': {}, 'nom et prenom': {}, 'nom de famille': {} };
  var COLS = [[/nbhpa/, 'nid'], [/^(salaire|salary|sal|m)$/, 'salary'], [/^cote$|^rating$/, 'cote'], [/^position$|^pos$/, 'role'], [/^sexe?$|^genre$/, 'sex'], [/naissance|^ddn$|birth/, 'birth'], [/^prenom$|^first name$/, 'first'], [/^equipe$|^team$/, 'team']];
  var colOf = function (cell) { var k = headKey(cell); for (var i = 0; i < COLS.length; i++) if (COLS[i][0].test(k)) return COLS[i][1]; return null; };
  var SKIP = /^(total|cap|div|masse|espace|liste)\b/;
  var nameLike = function (s) { return !!s && !isNum(s) && /[a-zà-ÿ]{2}/i.test(s) && !SKIP.test(fold(s)) && !NAMES[headKey(s)] && s.length <= 80; };

  var titleLike = function (s) { return !!s && !isNum(s) && /[a-zà-ÿ]{2}/i.test(s) && !/^(total|cap|div)\b/.test(fold(s)) && !NAMES[headKey(s)]; };   // "LISTE EXPANSION" is a title, never a player

  function headerOf(row) {
    if (!row) return null;
    var heads = [], known = 0, sal = false;
    row.forEach(function (cell, c) {
      var n = NAMES[headKey(cell)], k = !n && colOf(cell);
      if (n) heads.push({ c: c, sex: n.sex || null, pos: n.pos || 's', key: headKey(cell) }); else if (k) { known++; if (k === 'salary') sal = true; }
    });
    if (!heads.length || !known) return null;
    // "JOUEUR" beside "JOUEUSE" is the men's list; alone it says nothing about the sex
    var women = heads.some(function (h) { return h.sex === 'f'; });
    heads.forEach(function (h) { if (h.key === 'joueur' && women) h.sex = 'm'; });
    if (heads.every(function (h) { return !h.sex && h.pos === 's'; })) heads = heads.slice(0, 1);   // one list with everybody
    // side by side: the other columns follow the name, except an NBHPA no. just before every name
    var left = heads.length > 1 && heads.every(function (h) { return h.c > 0 && row[h.c - 1] && colOf(row[h.c - 1]) === 'nid'; });
    heads.forEach(function (h, i) {
      h.to = i + 1 < heads.length ? heads[i + 1].c - (left ? 2 : 1) : row.length - 1;
      h.cols = left ? { nid: h.c - 1 } : {};
      for (var c = heads.length === 1 ? 0 : h.c + 1; c <= h.to; c++) {
        var k = c !== h.c && row[c] && (colOf(row[c]) || (row[c].trim() === '$' && sal ? 'salary' : null));   // "$" for a salary, in a row that says SALAIRE elsewhere
        if (k && h.cols[k] == null) h.cols[k] = c;
      }
    });
    return heads;
  }
  /* One player from a row. v(key) = the cell of a column. */
  function personOf(raw, v, pos, sex, line) {
    var goalie = pos === 'g' || GOALIE.test(raw) || /^(g|gardien|goalie|goaler|goaltender)/.test(fold(v('role')));
    var nid = v('nid').replace(/\.0+$/, '').replace(/\s/g, ''), sal = v('salary').replace(',', '.').replace(/[^\d.]/g, ''), cote = v('cote').toUpperCase(), sx = fold(v('sex')), bd = birthOf(v('birth')), role = roleOf(v('role'));
    var p = { row: line, raw: raw, name: nice(unComma(raw.replace(GOALIE, ''))), pos: goalie ? 'g' : 's', sure: goalie || !!sex || !!v('role'), role: goalie ? null : role,   // sure: the file really says the position
      sex: sex || (/^(f|femme|w|une femme)/.test(sx) ? 'f' : /^(m|h|homme|un homme)/.test(sx) ? 'm' : /^W\d/.test(cote) ? 'f' : /^H\d/.test(cote) && !goalie ? 'm' : null),
      nid: /^[1-9]\d{2,11}$/.test(nid) ? nid : null, salary: null, salary_g: null, birth_year: bd ? bd.y : null, birth_month: bd ? bd.m : null };
    if (sal !== '' && Number(sal) > 0 && Number(sal) < 100) p[goalie ? 'salary_g' : 'salary'] = Number(sal);   // 0 = not rated in the league's file
    var tm = v('team'); if (nameLike(tm)) p.team = tm;
    return p;
  }
  var birthOf = function (s) {
    s = String(s || '').trim(); var m;
    if (/^\d{5}(\.\d+)?$/.test(s)) { var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 }; }   // an Excel date
    if ((m = /^(\d{4})[-/.](\d{1,2})/.exec(s))) return { y: Number(m[1]), m: Number(m[2]) };
    if ((m = /^\d{1,2}[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) return { y: Number(m[2]), m: Number(m[1]) <= 12 ? Number(m[1]) : null };
    return /^(19|20)\d{2}$/.test(s) ? { y: Number(s), m: null } : null;
  };
  var roleOf = function (s) { var k = fold(s).replace(/ /g, ''); return /^(a|att|attaque|attaquant|f)$/.test(k) ? 'A' : /^(d|def|defense|defenseur)$/.test(k) ? 'D' : /^(ad|da|lesdeux|both)$/.test(k) || (/att|forward/.test(k) && /def/.test(k)) ? 'AD' : /^(att|forward)/.test(k) ? 'A' : /^def/.test(k) ? 'D' : null; };

  /* The answers of an online form (Google Forms, as a file or as pasted cells): one row per answer, the questions as headers,
   * the first column is the time of the answer. The questions are free text, so they are recognized by their words. One
   * list per answer to "which league / regular or replacement"; the last answer of a person wins. E-mails and phone numbers are
   * never read. */
  var QUESTIONS = [['skip', /courriel|e ?mail|telephone|cellulaire|phone|adresse|urgence|commentaire|paiement/], ['nid', /nbhpa/], ['birth', /naissance|birth/], ['sex', /\bsexe\b|\bgenre\b|gender|homme.*femme|femme.*homme/],
    ['group', /\bligues?\b|league|rempla|regulier/], ['role', /position|\bposte\b|gardien/], ['salary', /salaire|salary/], ['team', /^(equipe|team)$/], ['skip', /equipe|team|capitaine|coequip/],
    ['name', /prenom.*\bnom\b|\bnom\b.*prenom|nom complet|full name/], ['first', /prenom|first name/], ['name', /\bnom\b|\bname\b|joueur|joueuse|player/]];
  function formLists(grid) {
    var hr = -1, cols = {}, groups = [];
    grid.slice(0, 5).some(function (r, i) { if (r && r.some(function (x) { return x && /^(horodat|timestamp)/.test(fold(x)); })) { hr = i; return true; } return false; });
    if (hr < 0) return null;
    grid[hr].forEach(function (x, c) {
      var k = fold(x), q = QUESTIONS.filter(function (z) { return z[1].test(k); })[0];
      if (!q || q[0] === 'skip') return;
      if (q[0] === 'group') groups.push(c); else if (cols[q[0]] == null) cols[q[0]] = c;
    });
    if (cols.name == null && cols.first == null) return null;
    var by = {}, keys = [];
    for (var r = grid.length - 1; r > hr; r--) {   // newest first: merge() keeps the first row it meets
      var row = grid[r] || [], v = function (k) { return cols[k] == null ? '' : row[cols[k]] || ''; };
      var raw = (v('first') + ' ' + v('name')).trim(); if (!nameLike(raw)) continue;
      var g = groups.map(function (c) { return row[c] || ''; }).filter(Boolean).join(' · ').slice(0, 80);
      if (!by[g]) { by[g] = { title: g, team: false, form: true, people: [] }; keys.push(g); }
      by[g].people.push(personOf(raw, v, 's', null, r + 1));
    }
    if (keys.length > 12) { var all = []; keys.forEach(function (k) { all = all.concat(by[k].people); }); all.sort(function (a, b) { return b.row - a.row; }); return [{ title: '', team: false, form: true, people: all }]; }   // free text, not a choice
    return keys.map(function (k) { return by[k]; });
  }

  function lists(grid) {
    var form = formLists(grid); if (form) return form;
    var heads = [], r, out = [];
    for (r = 0; r < grid.length; r++) { var h = headerOf(grid[r]); if (h) heads.push({ r: r, blocks: h }); }
    var at = function (row, c) { return grid[row] && grid[row][c] || ''; };
    var empty = function (row) { return row < 0 || !grid[row] || !grid[row].some(Boolean); };
    var last = {}, lastRow = '';
    heads.forEach(function (H, n) {
      var stop = n + 1 < heads.length ? heads[n + 1].r : grid.length;
      // the title: just above the header (a blank row between is fine), and not the last player of the list above
      var titleRow = at(H.r - 1, H.blocks[0].c) || !empty(H.r - 1) ? H.r - 1 : H.r - 2;
      var titleOf = function (c) { var s = at(titleRow, c); return titleLike(s) && (n === 0 || titleRow > heads[n - 1].r) && !at(titleRow - 1, c) ? s : ''; };
      var titles = H.blocks.map(function (b) { return titleOf(b.c); });
      // one title alone on its row, after a blank row, in another column than the names ("HIBOUX" above "#")
      var alone = (grid[titleRow] || []).filter(Boolean);
      if (H.blocks.length === 1 && !titles[0] && alone.length === 1 && titleLike(alone[0]) && empty(titleRow - 1) && (n === 0 || titleRow > heads[n - 1].r)) titles[0] = alone[0];
      var any = titles.filter(Boolean)[0] || '';
      var label = any || (n === 0 && grid[titleRow] ? grid[titleRow].filter(titleLike)[0] || '' : '');
      H.titleRow = any ? titleRow : -1;
      if (!label && empty(H.r - 2) && !empty(H.r - 1) && grid[H.r - 1].filter(Boolean).every(isNum)) { last = {}; lastRow = ''; }   // a numbered place with no team name: not the team above
      H.blocks.forEach(function (b, i) {
        // titles above some lists of the row: they all belong to it; none at all: still the team of the list above
        b.title = titles[i] || label || last[b.c] || lastRow; b.own = titles[i] ? true : !label && !!(last[b.c] || {}).length;
      });
      if (label) { last = {}; lastRow = any ? '' : label; }
      H.blocks.forEach(function (b, i) { if (titles[i]) last[b.c] = titles[i]; });
      if (any && titles.some(function (x) { return !x; })) { lastRow = any; }
      H.stop = stop;
    });
    heads.forEach(function (H, n) {
      var nextTitle = n + 1 < heads.length ? heads[n + 1].titleRow : -1;
      H.blocks.forEach(function (b) {
        // the names can sit in another column than their header (a merged header): the one with the most names
        var col = b.c, best = 0, c, r2, k;
        var used = Object.keys(b.cols).filter(function (x) { return x !== 'first'; }).map(function (x) { return b.cols[x]; });
        for (c = b.c; c <= Math.max(b.c, Math.min(b.to, b.c + 3)); c++) {
          if (used.indexOf(c) >= 0) continue;
          for (k = 0, r2 = H.r + 1; r2 < H.stop; r2++) if (nameLike(at(r2, c))) k++;
          if (k > best) { best = k; col = c; }
        }
        var people = [];
        for (r2 = H.r + 1; r2 < H.stop; r2++) {
          if (r2 === nextTitle) continue;
          var raw = at(r2, col), row = grid[r2] || [];
          if (b.cols.first != null && at(r2, b.cols.first)) raw = at(r2, b.cols.first) + ' ' + raw;
          if (!nameLike(raw) || row.slice(Math.max(0, b.c - 1), b.to + 1).some(function (x) { return x && /^(total|div)\b/.test(fold(x)); })) continue;
          var v = function (k2) { return b.cols[k2] == null ? '' : at(r2, b.cols[k2]); };
          var p = personOf(raw, v, b.pos, b.sex, r2 + 1);
          people.push(p);
        }
        if (people.length) out.push({ title: b.title, own: b.own, people: people });
      });
    });
    // One entry per title. Team names: every list has its own title, there are several, each the size of a team.
    var by = {}, keys = [];
    out.forEach(function (L) { var k = L.title || ''; if (!by[k]) { by[k] = { title: k, own: true, people: [] }; keys.push(k); } by[k].own = by[k].own && L.own; by[k].people = by[k].people.concat(L.people); });
    var res = keys.map(function (k) { return by[k]; }), good = res.filter(function (L) { return L.own && L.title && L.people.length <= 30; }).length, teams = good > 1 && good >= res.length * 0.8;   // a sheet can miss one title
    if (res.length && res.every(function (L) { return L.people.every(function (p) { return p.team; }); })) {   // a column says the team of each player
      by = {}; keys = [];
      res.forEach(function (L) { L.people.forEach(function (p) { if (!by[p.team]) { by[p.team] = { title: p.team, people: [] }; keys.push(p.team); } by[p.team].people.push(p); }); });
      res = keys.map(function (k) { return by[k]; }); teams = true;
    }
    return res.map(function (L) { return { title: L.title, team: teams, people: L.people }; });
  }

  /* One row per person: the same player twice (skater and goalie, or in two lists) becomes one, with both salaries. The first
   * row wins; put the sign-ups before the replacement players. */
  function merge(people) {
    var by = {}, out = [];
    people.forEach(function (p) {
      var had = (p.nid && by['#' + p.nid]) || by[fold(p.name)];
      if (had && had.nid && p.nid && had.nid !== p.nid) had = null;   // two people with the same name
      if (!had) { had = Object.assign({}, p); out.push(had); }
      else { ['nid', 'sex', 'role', 'salary', 'salary_g', 'birth_year', 'birth_month', 'team_id'].forEach(function (k) { if (had[k] == null && p[k] != null) had[k] = p[k]; }); if (!had.sure && p.sure) { had.pos = p.pos; had.sure = true; } had.twice = true; }
      if (had.nid) by['#' + had.nid] = by['#' + had.nid] || had;
      by[fold(p.name)] = by[fold(p.name)] || had;
    });
    return out;
  }

  /* ---------- matching ---------- */
  function distance(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var x = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); d = x; } }
    return p[b.length];
  }
  /* How close two names are, 0 to 1: spelling, the order of the words, a missing part ("Jean Jr Exemple", "Jean Exemple"). */
  function likeness(a, b) {
    a = fold(a); b = fold(b);
    if (a === b) return 1;
    var A = a.split(' '), B = b.split(' '), sa = A.slice().sort().join(' '), sb = B.slice().sort().join(' ');
    if (sa === sb) return 0.98;
    var s = 1 - distance(a, b) / Math.max(a.length, b.length, 1), small = A.length < B.length ? A : B, big = A.length < B.length ? B : A;
    if (small.length > 1 && small.length < big.length && small.every(function (w) { return big.indexOf(w) >= 0; })) s = Math.max(s, 0.88);
    return s;
  }
  function index(people) {
    var nid = {}, name = {};
    people.forEach(function (p) { if (p.nid) nid[p.nid] = p; (name[fold(p.name)] = name[fold(p.name)] || []).push(p); });
    return { all: people, nid: nid, name: name };
  }
  /* how: 'nid' (the NBHPA no.), 'name' (the exact name, one person), 'new' (nobody close): settled. Anything else is for the
   * admin to approve: 'nid_name' (the no. is known, under another name), 'name_nid' (the name is known, with another no.),
   * 'many' (several people with that name), 'close' (a close spelling). options: the likely people, best first. */
  function match(p, ix) {
    var CLOSE = 0.8, by = p.nid && ix.nid[p.nid], same = (ix.name[fold(p.name)] || []);
    var near = function () {
      return ix.all.map(function (c) { return { c: c, s: likeness(p.name, c.name) }; }).filter(function (x) { return x.s >= CLOSE; })
        .sort(function (a, b) { return b.s - a.s; }).slice(0, 4).map(function (x) { return x.c; });
    };
    if (by) {
      if (likeness(p.name, by.name) >= CLOSE) return { how: 'nid', to: by, options: [by] };
      return { how: 'nid_name', to: null, options: [by].concat(near().filter(function (c) { return c !== by; })) };
    }
    if (same.length > 1) return { how: 'many', to: null, options: same };
    if (same.length === 1) {
      var c = same[0], clash = p.nid && c.nid, sex = p.sex && c.sex && p.sex !== c.sex;
      return clash || sex ? { how: 'name_nid', to: null, options: same } : { how: 'name', to: c, options: same };
    }
    var n = near();
    return n.length ? { how: 'close', to: null, options: n } : { how: 'new', to: null, options: [] };
  }

  /* ---------- a draft order ----------
   * Any of these: a table with columns "ronde" and "équipe"; one row per round (Ronde 1 | team | team…); one column per round;
   * or a plain list with "Ronde 2" lines. teams = [{ id, name, abb }]. */
  var roundOf = function (s) { var m = /^(?:ronde|round|tour|r)\s*(\d{1,2})$|^(\d{1,2})(?:e|re|er|ere|eme)?\s+(?:ronde|round|tour)$/.exec(fold(s)); return m ? Number(m[1] || m[2]) : null; };
  function teamFinder(teams) {
    return function (s) {
      var k = fold(s); if (!k) return null;
      var hit = teams.filter(function (t) { return fold(t.name) === k || fold(t.abb) === k; })[0];
      if (hit) return hit;
      var strip = function (x) { return fold(x).replace(/^(draft|team|equipe)\s+/, ''); };
      var l = teams.filter(function (t) { return strip(t.name) === strip(s) || likeness(strip(t.name), strip(s)) >= 0.85; });
      return l.length === 1 ? l[0] : null;
    };
  }
  function order(grid, teams) {
    var find = teamFinder(teams), picks = [], unknown = [], rows = grid.filter(function (r) { return r && r.some(Boolean); });
    var put = function (round, s) {
      if (!s || isNum(s)) return;
      var tm = find(s); if (!tm && unknown.indexOf(s) < 0) unknown.push(s);
      picks.push({ round: round, name: s, team: tm ? tm.id : null });
    };
    var hr = -1, rc = -1, tc = -1;
    rows.slice(0, 10).some(function (r, i) {
      r.forEach(function (x, c) { var k = headKey(x); if (/^(ronde|round|tour)$/.test(k)) rc = c; else if (/^(equipe|team)$/.test(k)) tc = c; });
      if (rc >= 0 && tc >= 0) { hr = i; return true; }
      rc = tc = -1; return false;
    });
    if (hr >= 0) {   // columns: ronde, (choix), équipe
      var cur = 1;
      rows.slice(hr + 1).forEach(function (r) { var n = parseInt(String(r[rc] || '').replace(/\D/g, ''), 10); if (n) cur = n; put(cur, r[tc]); });
      return { picks: picks, unknown: unknown };
    }
    var across = -1;
    rows.slice(0, 10).some(function (r, i) { if (r.filter(function (x) { return x && roundOf(x) != null; }).length > 1) { across = i; return true; } return false; });
    if (across >= 0) {   // one column per round
      rows[across].forEach(function (x, c) { var n = x && roundOf(x); if (n) rows.slice(across + 1).forEach(function (r) { put(n, r[c]); }); });
      return { picks: picks, unknown: unknown };
    }
    var now = 1, any = false;   // rows: "Ronde 1" at the start of a row, or alone on its line
    rows.forEach(function (r) {
      var cells = r.filter(Boolean), n = roundOf(cells[0]);
      if (n != null) { now = n; any = true; cells = cells.slice(1); }
      else if (!any && isNum(cells[0]) && cells.length > 2 && Number(cells[0]) < 100) { now = Number(cells[0]); cells = cells.slice(1); }   // "1 | team | team"
      cells.forEach(function (x) { put(now, String(x).replace(/^\d{1,3}\s*[.):-]\s*/, '')); });
    });
    return { picks: picks, unknown: unknown };
  }

  root.LDFile = { read: read, paste: paste, lists: lists, merge: merge, index: index, match: match, likeness: likeness, order: order, fold: fold, nice: nice };
})(typeof window !== 'undefined' ? window : globalThis);
