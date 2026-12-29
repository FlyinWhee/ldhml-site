// The league's own Excel files, read with their colours (the browser reader, public/shared/playerfile.js, reads the text only).
//   openBook(bytes)      -> [{ name, hidden, at(row, col) -> { v, fill } | undefined, rows }]   rows and columns count from 1, as in Excel
//   inscription(book)    -> { leagues: { slug: { teams: [...] } | { list: [...] } }, twice, unread }   the Inscription workbook of a season
//   numbers(book)        -> [{ league, team, name, nid, number }]                               the shirt numbers of the Alignement workbook
// What the colours mean (docs/draft.md "The league's own files"): in a team block the yellow row is the captain; in the sheet
// ÉQUIPES a green team is back, a yellow one is to confirm, a red one does not come back.
import { inflateRawSync } from 'node:zlib';
import '../../public/shared/playerfile.js';
const F = globalThis.LDFile;
const YELLOW = 'FFFFFF00', STATE = { FF92D050: 'yes', FFFFFF00: 'maybe', FFFF0000: 'no' };

function unzip(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not an .xlsx file');
  const out = new Map(); let p = b.readUInt32LE(e + 16);
  for (let n = b.readUInt16LE(e + 10); n > 0; n--) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    const name = b.toString('utf8', p + 46, p + 46 + nl), from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), raw = b.subarray(from, from + size);
    out.set(name, () => (how === 8 ? inflateRawSync(raw) : raw).toString('utf8').replace(/<(\/?)x:/g, '<$1'));
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
const unxml = (s) => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag, k) => { const m = new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(tag); return m ? unxml(m[1]) : null; };
const texts = (x) => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1])).join('');

export function openBook(bytes) {
  const z = unzip(Buffer.from(bytes)), get = (n) => (z.has(n) ? z.get(n)() : '');
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => texts(m[1] || ''));
  const st = get('xl/styles.xml'), fills = [...(/<fills[\s\S]*?<\/fills>/.exec(st) || [''])[0].matchAll(/<fill>([\s\S]*?)<\/fill>|<fill\s*\/>/g)].map((m) => attr((/<fgColor([^>]*)>/.exec(m[1] || '') || ['', ''])[1], 'rgb') || '');
  const xf = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(st) || [''])[0].matchAll(/<xf(\s[^>]*?)\/?>/g)].map((m) => fills[Number(attr(m[1], 'fillId') || 0)] || '');
  const rel = new Map([...get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship(\s[^>]*?)\/?>/g)].map((m) => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  return [...get('xl/workbook.xml').matchAll(/<sheet(\s[^>]*?)\/?>/g)].map((m) => {
    const t = rel.get(attr(m[1], 'r:id')) || '', cells = new Map(); let rows = 0;
    for (const c of get(t.startsWith('/') ? t.slice(1) : 'xl/' + t).matchAll(/<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /([A-Z]+)(\d+)/.exec(attr(c[1], 'r') || ''), type = attr(c[1], 't'), body = c[2] || ''; if (!ref) continue;
      const val = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body), v = (type === 'inlineStr' ? texts(body) : val ? (type === 's' ? shared[Number(val[1])] || '' : unxml(val[1])) : '').replace(/\s+/g, ' ').trim();
      if (!v) continue;
      const col = [...ref[1]].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0), row = Number(ref[2]);
      cells.set(row + ':' + col, { v, fill: xf[Number(attr(c[1], 's') || 0)] || '' }); rows = Math.max(rows, row);
    }
    return { name: attr(m[1], 'name'), hidden: /hidden/i.test(attr(m[1], 'state') || ''), rows, at: (r, c) => cells.get(r + ':' + c) };
  });
}

// The tabs of the Inscription workbook, by the names they had so far. The draft leagues are in their LISTE; their team tabs (D3, D3C,
// DR4) and the LINE-UP tabs still hold the teams of the season before, so they are not read.
const TEAM_TABS = { '3a': '3v3-a', '3b': '3v3-b', '4b': '4v4-b', '3 30': 'vintage', vintage: 'vintage' };
const LIST_TABS = { 'd3c liste': 'draft', 'draft liste': 'draft', 'd4r liste': 'retro', 'retro liste': 'retro', 'd3r liste': 'draft-recre' };
const NOT_READ = /^(equipes|cotes|d3c?|dr4|.*line up|3c|4a|4c)$/;
const HEAD = { HOMMES: { sex: 'm', pos: 's' }, FEMMES: { sex: 'f', pos: 's' }, GARDIEN: { sex: null, pos: 'g' } };
const val = (s, r, c) => (s.at(r, c) || { v: '' }).v;
const real = (v) => !!v && v !== '0' && !/^#(REF|N\/A|VALUE|NAME)/.test(v);

/** One player of the file: what the file does not say is null. 0 is "nothing" there. */
function player(raw, { sex, pos, nid, cote, salary }) {
  const s = Number(String(salary).replace(',', '.')), c = String(cote || '').toUpperCase().replace(/\s/g, '');
  const rate = /^([HW])\d{1,2}[A-C]?$/.exec(c);
  return { name: F.nice(raw.replace(/\s*-\s*G?\s*$/i, '')), pos, sex: sex || (rate && rate[1] === 'W' ? 'f' : null), nid: /^[1-9]\d{2,11}$/.test(nid) ? nid : null, cote: rate ? c : null, salary: s > 0 && s < 100 ? s : null };
}
/** The team blocks of a tab. A second version of a team beside the first is in the columns J to Q. */
function blocks(s) {
  const out = [];
  for (const base of [0, 9]) {
    let cur = null, head = null;
    for (let r = 1; r <= s.rows; r++) {
      const n = val(s, r, base + 1), cell = s.at(r, base + 2), b = cell ? cell.v : '';
      if (HEAD[b]) { if (b === 'HOMMES') { const t = val(s, r - 1, base + 2); out.push(cur = { title: real(t) ? t : '', right: base > 0, players: [] }); } head = HEAD[b]; continue; }
      if (n === 'DIV') { cur = null; continue; }
      if (!cur || !real(b) || !(n === 'G' || /^\d+$/.test(n))) continue;
      cur.players.push({ ...player(b, { ...head, nid: val(s, r, base + 3), cote: val(s, r, base + 4), salary: val(s, r, base + 5) }), captain: cell.fill === YELLOW });
    }
  }
  return out.filter((t) => t.title && t.players.length);
}
/** The sign-ups of a draft league: women, men and goalies side by side, down to the line TOTAL (below: the players of last season). */
function signups(s) {
  const heads = [], out = []; let c = 1;
  for (; c <= 40; c++) { const h = F.fold(val(s, 2, c)); if (/^(joueuse|joueur|gardien)/.test(h)) heads.push({ c, sex: /^joueuse/.test(h) ? 'f' : /^joueur/.test(h) ? 'm' : null, pos: /^gardien/.test(h) ? 'g' : 's', cols: {} }); else if (heads.length) { const k = { cote: 'cote', salaire: 'salary', nbhpa: 'nid' }[h], cols = heads[heads.length - 1].cols; if (k && !cols[k]) cols[k] = c; } }
  for (let r = 3; r <= s.rows && !/^total/i.test(val(s, r, 1)); r++) for (const h of heads) {
    const raw = val(s, r, h.c); if (!real(raw)) continue;
    out.push(player(raw, { sex: h.sex, pos: h.pos, nid: val(s, r, h.cols.nid), cote: val(s, r, h.cols.cote), salary: val(s, r, h.cols.salary) }));
  }
  return out;
}
/** The colour of each team in the sheet ÉQUIPES, by league: 'yes' | 'maybe' | 'no' (no colour: not there). */
function states(s) {
  const of = (h) => (/^3vs3 DIVISION -A-/.test(h) ? '3v3-a' : /^3vs3 DIVISION -B-/.test(h) ? '3v3-b' : /^4vs4 - DIVISION -B-/.test(h) ? '4v4-b' : /^VINTAGE/.test(h) ? 'vintage' : null), out = {};
  for (let c = 1; c <= 30; c++) { let lg = null; for (let r = 1; r <= s.rows; r++) { const x = s.at(r, c); if (!x) continue; if (/DIVISION|^VINTAGE \d|^DRAFT/.test(x.v) && /^\S+$/.test(val(s, r, c - 1)) && val(s, r + 1, c) === 'NOM') { lg = of(x.v); continue; } if (lg && real(x.v) && x.v !== 'NOM') (out[lg] = out[lg] || {})[F.fold(x.v)] = STATE[x.fill] || null; } }
  return out;
}
export const isInscription = (book) => book.some((s) => TEAM_TABS[F.fold(s.name)]) && book.some((s) => F.fold(s.name) === 'equipes');
/** left: the teams ("4v4-b:chiefs") for which the first version counts; by default the one at the right, written later. */
export function inscription(book, { left = [] } = {}) {
  const leagues = {}, twice = [], unread = [], eq = book.find((s) => F.fold(s.name) === 'equipes'), colour = eq ? states(eq) : {};
  for (const s of book) {
    const k = F.fold(s.name), lg = TEAM_TABS[k];
    if (LIST_TABS[k]) { leagues[LIST_TABS[k]] = { list: signups(s) }; continue; }
    if (!lg) { if (!NOT_READ.test(k)) unread.push(s.name); continue; }
    const by = new Map();
    for (const t of blocks(s)) {
      const key = F.fold(t.title), had = by.get(key);
      if (had) { twice.push(lg + ':' + key); if (left.includes(lg + ':' + key)) continue; }
      by.set(key, { title: t.title, name: F.nice(t.title), state: (colour[lg] || {})[key] || null, players: t.players });
    }
    leagues[lg] = { teams: [...by.values()] };
  }
  return { leagues, twice, unread };
}

/** The game sheets (Alignement): one block per team and game night, the shirt number before the name, the division on the title line. */
export const isAlignement = (book) => book.some((s) => F.fold(s.name) === 'ldhml') && !isInscription(book);
export function numbers(book) {
  const of = (d, tab) => (tab === 'vintage' ? 'vintage' : { '3a': '3v3-a', '3b': '3v3-b', '4b': '4v4-b' }[F.fold(d)] || null), out = [];
  for (const s of book.filter((x) => ['ldhml', 'vintage'].includes(F.fold(x.name)))) {
    let team = '', lg = null, on = false;
    for (let r = 1; r <= s.rows; r++) {
      const a = val(s, r, 1), b = val(s, r, 2);
      if (b === 'HOMMES') { let t = r - 1; while (t > 0 && !real(val(s, t, 1))) t--; team = val(s, t, 1); lg = null; for (let c = 2; c <= 17 && !lg; c++) lg = of(val(s, t, c), F.fold(s.name)); on = true; continue; }
      if (/^REMPL/.test(b)) { on = false; continue; }
      if (on && lg && real(b) && !/^(FEMMES|GARDIEN)/.test(b) && /^\d{1,3}$/.test(a)) out.push({ league: lg, team, name: F.nice(b.replace(/\s*-\s*G?\s*$/i, '')), nid: /^[1-9]\d{2,11}$/.test(val(s, r, 3)) ? val(s, r, 3) : null, number: a });
    }
  }
  return out;
}
export const fold = F.fold;
