/* A field to choose a person: type a part of the name, tap the person. Our own list, not <datalist> (owner, 2026-12-28: on a phone the
 * browser's list did not show, so nobody could add a player to a team; it also finds nothing for "theberge" when the name is "Théberge").
 * LDPick.field(key, items, opts) returns the HTML; items = [{ v: the value of the field, n: name, i: more about them, pos: 's' | 'g' }].
 * A known position fills the select "pos" of the same form. A form never leaves with a name that is not in the list. Class prefix: wk-pk. */
(function () {
  'use strict';
  var MAX = 40, lists = {};
  var STR = { fr: { none: 'Aucun joueur trouvé pour « {q} ».', more: 'et {n} de plus : écrivez une partie du nom.', pick: 'Touchez le nom voulu dans la liste.' },
    en: { none: 'No player found for “{q}”.', more: 'and {n} more: type a part of the name.', pick: 'Tap the right name in the list.' } };
  var t = function (k, v) { return (STR[document.documentElement.lang] || STR.fr)[k].replace(/\{(\w)\}/, function (_, x) { return v[x]; }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var bare = function (s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var itemsOf = function (inp) { return lists[inp.getAttribute('data-pkf')] || []; };
  var boxOf = function (inp) { return inp.parentNode.querySelector('.wk-pkl'); };
  var exact = function (inp) { return itemsOf(inp).filter(function (p) { return p.v === inp.value.trim(); })[0]; };
  /* Every word typed must start a word of the name, in any order. */
  function find(inp) {
    var q = exact(inp) ? [] : bare(inp.value).split(' ').filter(Boolean);
    return itemsOf(inp).filter(function (p) { var w = ' ' + (p.b || (p.b = bare(p.n))); return q.every(function (a) { return w.indexOf(' ' + a) >= 0; }); });
  }
  function show(inp, ask) {
    var all = find(inp), box = boxOf(inp);
    box.innerHTML = (ask ? '<li class="wk-pkn wk-warn" role="presentation">' + esc(t('pick')) + '</li>' : '') + (all.length ? all.slice(0, MAX).map(function (p, i) { return '<li role="option" id="' + box.id + '-' + i + '" data-pk="' + esc(p.v) + '" aria-selected="false"><b>' + esc(p.n) + '</b>' + (p.i ? '<small>' + esc(p.i) + '</small>' : '') + '</li>'; }).join('') + (all.length > MAX ? '<li class="wk-pkn" role="presentation">' + esc(t('more', { n: all.length - MAX })) + '</li>' : '') : '<li class="wk-pkn" role="presentation">' + esc(t('none', { q: inp.value.trim() })) + '</li>');
    box.hidden = false; box.scrollTop = 0; inp.setAttribute('aria-expanded', 'true'); inp.removeAttribute('aria-activedescendant');
  }
  function hide(inp) { var box = inp && boxOf(inp); if (!box) return; box.hidden = true; box.innerHTML = ''; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
  function hideAll(but) { [].forEach.call(document.querySelectorAll('[data-pkf][aria-expanded="true"]'), function (n) { if (n !== but) hide(n); }); }
  function take(inp, v) {
    var p = itemsOf(inp).filter(function (x) { return x.v === v; })[0], f = inp.form, pos = f && f.elements.pos; if (!p) return;
    inp.value = p.v; if (p.pos && pos) pos.value = p.pos; hide(inp);
  }
  function move(inp, by) {
    var o = [].slice.call(boxOf(inp).querySelectorAll('[role=option]')), at = -1; if (!o.length) return;
    o.forEach(function (n, i) { if (n.getAttribute('aria-selected') === 'true') at = i; n.setAttribute('aria-selected', 'false'); });
    at = (at + by + (at < 0 && by < 0 ? 1 : 0) + o.length) % o.length; o[at].setAttribute('aria-selected', 'true'); inp.setAttribute('aria-activedescendant', o[at].id); if (o[at].scrollIntoView) o[at].scrollIntoView({ block: 'nearest' });
  }
  var pick = function (e) { return e.target.closest && e.target.closest('[data-pkf]'); }, open = function (inp) { return inp.getAttribute('aria-expanded') === 'true'; };
  document.addEventListener('focusin', function (e) {
    var inp = pick(e); hideAll(inp || (e.target.closest && e.target.closest('.wk-pk') || document).querySelector('[data-pkf]')); if (!inp || open(inp)) return; show(inp);
    // on a phone the keyboard takes half of the screen: the field goes to the top, its list has the rest
    if (window.innerWidth < 900 && inp.scrollIntoView) setTimeout(function () { if (document.activeElement === inp) inp.parentNode.scrollIntoView({ block: 'start' }); }, 300);
  });
  document.addEventListener('input', function (e) { var inp = pick(e); if (inp) show(inp); });
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('.wk-pkl')) e.preventDefault(); });   // the field keeps the focus
  document.addEventListener('click', function (e) {
    var li = e.target.closest && e.target.closest('[data-pk]'), inp = pick(e);
    if (li) { take(li.closest('.wk-pk').querySelector('[data-pkf]'), li.getAttribute('data-pk')); return; }
    if (inp) { if (!open(inp)) show(inp); } else if (!(e.target.closest && e.target.closest('.wk-pk,[type=submit]'))) hideAll();
  });
  document.addEventListener('keydown', function (e) {
    var inp = pick(e); if (!inp) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open(inp)) show(inp); move(inp, e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Escape' && open(inp)) { e.stopPropagation(); e.preventDefault(); hide(inp); }
    else if (e.key === 'Enter' && open(inp)) { var on = boxOf(inp).querySelector('[aria-selected=true]'); if (on) { e.preventDefault(); take(inp, on.getAttribute('data-pk')); } }
  }, true);
  /* Sent with a part of a name: the only person who fits is taken; else the list asks. The text stays. */
  document.addEventListener('submit', function (e) {
    [].some.call(e.target.querySelectorAll('[data-pkf]'), function (inp) {
      if (!inp.value.trim() || exact(inp)) return false;
      var l = find(inp); if (l.length === 1) { take(inp, l[0].v); return false; }
      e.preventDefault(); e.stopImmediatePropagation(); inp.focus(); show(inp, l.length > 1); return true;
    });
  }, true);
  window.LDPick = {
    field: function (key, items, o) {
      o = o || {}; lists[key] = items; var id = 'wk-pkl-' + key + (o.id ? '-' + o.id : '');
      return '<span class="wk-pk"><input class="ctl" name="person" data-pkf="' + esc(key) + '" type="text" autocomplete="off" autocorrect="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + id + '"' + (o.required ? ' required' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + (o.hint ? ' placeholder="' + esc(o.hint) + '"' : '') + (o.value ? ' value="' + esc(o.value) + '"' : '') + '><ul class="wk-pkl" id="' + id + '" role="listbox" hidden></ul></span>';
    }
  };
})();
