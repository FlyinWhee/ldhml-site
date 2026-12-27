/* Choosing a picture (a logo, the background of the draft night): owner, 2026-12-27. The page makes the sizes, so an admin gives any
 * PNG, JPG, WebP or SVG. The empty border around a logo is cut. The picture goes up at once (POST /images, src/images.js); the form
 * then saves its address in a field like the others. Class prefix "pi-".
 *   LDImages.field(name, value, o)   o = { kind: 'logo' | 'bg', label, src (what shows now) }   a preview, "Choisir une image", "Enlever"
 *   LDImages.button(name)            for a list of choices (radio): the new picture becomes one more choice */
(function () {
  'use strict';
  var STR = {
    fr: { pick: 'Choisir une image…', off: 'Enlever', busy: 'Préparation de l’image…', ok: 'Prête. Cliquez sur Enregistrer.', none: 'Aucune', add: '+ Importer', hint: 'PNG, JPG, WebP ou SVG.', bad: 'Cette image ne peut pas être lue. Il faut un PNG, un JPG, un WebP ou un SVG (dans Illustrator : Exporter).', big: 'Cette image est trop lourde.', net: 'L’image n’a pas été envoyée. Essayez encore.' },
    en: { pick: 'Choose a picture…', off: 'Remove', busy: 'Preparing the picture…', ok: 'Ready. Click Save.', none: 'None', add: '+ Import', hint: 'PNG, JPG, WebP or SVG.', bad: 'This picture cannot be read. It must be a PNG, JPG, WebP or SVG (in Illustrator: Export).', big: 'This picture is too large.', net: 'The picture was not sent. Try again.' }
  };
  var t = function (k) { return (STR[document.documentElement.lang] || STR.fr)[k]; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var file = function (kind) { return '<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" data-pi-f="' + kind + '">'; };
  function field(name, value, o) {
    return '<div class="pi pi-' + o.kind + '"><span class="pi-l">' + esc(o.label) + '</span><span class="pi-p">' + preview(o.src) + '</span><span class="pi-b"><label class="ta-btn ta-btn-sm ta-ghost pi-go">' + esc(t('pick')) + file(o.kind) + '</label>' +
      '<button type="button" class="lnk ta-linkbtn" data-pi-x' + (value ? '' : ' hidden') + '>' + esc(t('off')) + '</button><span class="note" data-pi-m role="status">' + esc(t('hint')) + '</span></span><input type="hidden" name="' + name + '" value="' + esc(value || '') + '"></div>';
  }
  var preview = function (src) { return src ? '<img src="' + esc(src) + '" alt="">' : '<i>' + esc(t('none')) + '</i>'; };
  var button = function (name) { return '<label class="pi-add" data-pi-list="' + name + '"><span class="lk-t">' + esc(t('add')) + '</span>' + file('logo') + '</label><span class="note" data-pi-m role="status"></span>'; };

  /* ---------- the sizes ---------- */
  var read = function (f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(f); }); };
  var load = function (src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); };
  var canvas = function (w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function draw(img, s, w, h) { var c = canvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, c.width, c.height); return c; }
  /* The part of a logo that is not transparent. */
  function box(c) {
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? { x: 0, y: 0, w: c.width, h: c.height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /* WebP; a browser that cannot write it (Safari) gives PNG for a logo (it needs the transparency), JPEG for a background. */
  var out = function (c, kind, q) { var u = c.toDataURL('image/webp', q); return u.indexOf('data:image/webp') === 0 ? u : kind === 'bg' ? c.toDataURL('image/jpeg', q) : c.toDataURL('image/png'); };
  function sizes(img, kind) {
    var w = img.naturalWidth || 800, h = img.naturalHeight || 800, max = kind === 'bg' ? 1920 : 800, whole = { x: 0, y: 0, w: w, h: h }, k, c, s = whole, from = img;
    if (kind === 'logo') { k = Math.max(w, h) < 1600 && /^data:image\/svg/.test(img.src) ? 1600 / Math.max(w, h) : Math.min(1, 1600 / Math.max(w, h)); from = draw(img, whole, w * k, h * k); s = box(from); }
    var fit = function (m) { k = Math.min(1, m / Math.max(s.w, s.h)); return draw(from, s, s.w * k, s.h * k); };
    c = fit(max); var data = out(c, kind, 0.86);
    for (var m = max * 0.75; data.length > 1.9e6 && m > 200; m *= 0.75) data = out(fit(m), kind, 0.8);
    return { data: data, small: out(fit(160), kind, 0.86) };
  }
  var raw = function (u) { return u.slice(u.indexOf(',') + 1); };
  function send(f, kind) {
    return read(f).then(load).then(function (img) { return sizes(img, kind); }).catch(function () { throw new Error('bad'); }).then(function (x) {
      return fetch('/api/admin/images', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: raw(x.data), small: raw(x.small) }) })
        .catch(function () { throw new Error('net'); }).then(function (r) { if (!r.ok) throw new Error(r.status === 413 ? 'big' : r.status === 400 ? 'bad' : 'net'); return r.json(); });
    });
  }

  document.addEventListener('change', function (e) {
    var x = e.target; if (!x.hasAttribute || !x.hasAttribute('data-pi-f') || !x.files || !x.files[0]) return;
    var pi = x.closest('.pi'), add = x.closest('[data-pi-list]'), msg = (pi || add.parentNode).querySelector('[data-pi-m]'), say = function (k, bad) { msg.textContent = t(k); msg.classList.toggle('pi-bad', !!bad); };
    say('busy');
    LDImages.send(x.files[0], x.getAttribute('data-pi-f')).then(function (r) {
      if (pi) { pi.querySelector('[type=hidden]').value = r.ref; pi.querySelector('.pi-p').innerHTML = preview('/' + r.ref); pi.querySelector('[data-pi-x]').hidden = false; }
      else {
        var l = document.createElement('label'); l.innerHTML = '<input type="radio" name="' + add.getAttribute('data-pi-list') + '" value="' + esc(r.ref) + '"><span class="lk-l" style="background-image:url(/' + esc(r.ref) + '.s)"></span>';
        add.parentNode.insertBefore(l, add); l.querySelector('input').checked = true;
      }
      say('ok'); x.value = '';
    }).catch(function (err) { say(STR.fr[err.message] ? err.message : 'net', true); x.value = ''; });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pi-x]'); if (!b) return;
    var pi = b.closest('.pi'); pi.querySelector('[type=hidden]').value = ''; pi.querySelector('.pi-p').innerHTML = preview(''); b.hidden = true;
  });
  var LDImages = window.LDImages = { field: field, button: button, send: send };
})();
