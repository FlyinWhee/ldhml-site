// docs/data-map.md (Mermaid, shown by GitHub) and docs/data-map/page.html (the drawn page) from model.mjs.   node docs/data-map/build.mjs
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, TABLES, SUPPORT, DRAWINGS, TRAPS, PLACES, CHANGES, FEATURES, PLANNED } from './model.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), W = 250, GAP = 320;
export const FILES = { md: path.join(here, '..', 'data-map.md'), page: path.join(here, 'page.html') };
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const lastOf = (t) => CHANGES.find((c) => c[3].split(',').includes(t))[1], names = (l) => (l ? l.split(',').map((t) => TABLES[t][0]).join(', ') : 'nothing');
const NONE = 'No change: it uses the tables that are there.';

const word = (s) => s.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Two boxes of a drawing on top of each other, or one below its edge: the page would hide it. */
export function layoutProblems() {
  const out = [];
  for (const [k, d] of Object.entries(DRAWINGS)) {
    const box = Object.entries(d.at).map(([t, [c, y]]) => ({ t, x: c * GAP, y, b: y + 60 + TABLES[t][2].length * 20 }));
    for (const p of box) { if (p.b > d.h) out.push(`${k}: ${p.t} goes below the drawing (${p.b} > ${d.h})`); for (const q of box) if (p !== q && p.x === q.x && p.y <= q.y && p.b > q.y) out.push(`${k}: ${p.t} covers ${q.t}`); }
  }
  for (const [t, [, , f]] of Object.entries(TABLES)) for (const [text] of f) if (text.length * 7 > W - 14) out.push(`${t}: "${text}" is too long for its box`);
  for (const [t, [, , f]] of Object.entries(TABLES)) for (const [text] of f) if (!/^[A-Za-z]/.test(word(text))) out.push(`${t}: "${text}" starts with a digit: Mermaid cannot draw it`);
  return out;
}

const mermaid = (d) => ['```mermaid', 'erDiagram', ...d.links.map(([a, , b, , label, , dash, one]) => `  ${a} ||${dash ? '..' : '--'}${one === '11' ? 'o|' : 'o{'} ${b} : "${label || 'has'}"`),
  ...Object.keys(d.at).flatMap((t) => [`  ${t}["${TABLES[t][0]} (${t})"] {`, ...TABLES[t][2].map(([f]) => (f.startsWith('> ') ? `    link ${word(f)}` : `    data ${word(f)}`)), '  }']), '```'].join('\n');

export function markdown() {
  const list = Object.entries(TABLES).map(([t, [name, kind, f]]) => `### ${name} (\`${t}\`)\n${KINDS[kind][0].split(' ')[0]}. Last change: ${lastOf(t)}.${SUPPORT[t] ? ' ' + SUPPORT[t] : ''}\n\n| Holds | Columns |\n|---|---|\n` + f.map(([x, c]) => `| ${x.replace(/^> /, '→ ')} | ${c.split(',').map((y) => '`' + y + '`').join(', ')} |`).join('\n'));
  return ['# The data map', '**Made by `node docs/data-map/build.mjs` from `docs/data-map/model.mjs`: never edit this file.** The drawn version: open `docs/data-map/page.html` in a browser.',
    '**One person, one season, one team: one line.** Almost everything in the admin hangs on one table, **Lineup place** (`rosters`). One line there says: this person is on this team, at this position, with this number. A team belongs to one season. A person belongs to no season, so their history follows them.',
    Object.values(KINDS).map(([a, b]) => `- **${a}.** ${b}`).join('\n'),
    '## How each feature uses the data, newest first', ...FEATURES.map(([n, d, f]) => `**${n}** (${d})\n- Changes to the model: ${f.model || NONE}\n- Reads: ${names(f.reads)}\n- Writes: ${names(f.writes)}\n- ${f.how}`),
    '## What could change next', '| What | Effect on the model | Waits for |\n|---|---|---|\n' + PLANNED.map((r) => `| ${r.join(' | ')} |`).join('\n'),
    '## What changed, newest first', '| Date | What | Tables |\n|---|---|---|\n' + CHANGES.map(([n, d, x, t]) => `| ${d} (${n}) | ${x} | ${names(t)} |`).join('\n'),
    ...Object.values(DRAWINGS).flatMap((d) => ['## ' + d.title, d.text, mermaid(d), d.note]), 'A dotted line: joined by a number or a code; the database does not check it.',
    '## Easy to get wrong', TRAPS.map(([a, b]) => `- **${a}:** ${b}`).join('\n'),
    '## Where each piece of information lives', '| What | Where | Who changes it |\n|---|---|---|\n' + PLACES.map((r) => `| ${r.join(' | ')} |`).join('\n'),
    '## Every table', 'Not listed: the columns that say who made or changed a line, and when. "→" is a link to another table.', ...list].join('\n\n') + '\n';
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<b>$1</b>');
export async function page() {
  const li = (a, b, c) => `<li><b>${a}</b><span>${b}${c ? `<small>${c}</small>` : ''}</span></li>`, put = {
    KINDS: Object.entries(KINDS).map(([k, [a, b]]) => `<div style="--c:var(--${k})"><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join(''),
    NAV: [...Object.entries(DRAWINGS).map(([k, d]) => [k, d.title.split(':')[0]]), ['features', 'How features use it'], ['planned', 'What could change'], ['changes', 'What changed'], ['traps', 'Easy to get wrong'], ['places', 'Where it lives'], ['rest', 'The rest']].map(([k, t]) => `<a href="#${k}">${esc(t)}</a>`).join(''),
    DRAWINGS: Object.entries(DRAWINGS).map(([k, d], i) => `<section class="band" id="${k}"><h2>${esc(d.title)}</h2><p>${rich(d.text)}</p><figure><div class="scroll"><svg data-d="${k}" role="img" aria-label="${esc(d.text.replace(/\*\*/g, ''))}"></svg></div><figcaption>${rich(d.note)}${i ? '' : ' The date in a box is the last change of that table. Click a box to see only its links. A dashed line is joined by a number or a code; the database does not check it.'}</figcaption></figure></section>`).join('\n'),
    FEATURES: FEATURES.map(([n, d, f]) => `<li><b>${day(d)}</b><span><b style="white-space:normal">${esc(n)}.</b> ${rich(f.how)}<small><b>Changes to the model:</b> ${rich(f.model || NONE)}</small><small><b>Reads:</b> ${esc(names(f.reads))}</small><small><b>Writes:</b> ${esc(names(f.writes))}</small></span></li>`).join(''),
    PLANNED: PLANNED.map(([a, b, c]) => `<li style="grid-template-columns:1fr"><span><b style="white-space:normal">${esc(a)}.</b> ${rich(b)}<small><b>Waits for:</b> ${rich(c)}</small></span></li>`).join(''),
    CHANGES: CHANGES.map(([, d, x, t]) => li(day(d), rich(x), esc(names(t)))).join(''),
    TRAPS: TRAPS.map(([a, b]) => `<li style="grid-template-columns:1fr"><span><b style="white-space:normal">${esc(a)}.</b> ${rich(b[0].toUpperCase() + b.slice(1))}</span></li>`).join(''),
    PLACES: PLACES.map(([a, b, c]) => `<li style="grid-template-columns:1fr"><span><b style="white-space:normal">${rich(a)}</b><br>${rich(b)}<small>${rich(c)}</small></span></li>`).join(''),
    SUPPORT: Object.entries(SUPPORT).map(([t, x]) => `<li style="grid-template-columns:1fr"><span><b>${esc(TABLES[t][0])}</b> (${t}): ${rich(x)}</span></li>`).join('')
  };
  let s = (await readFile(path.join(here, 'page.tpl.html'), 'utf8')).replace(/\r\n/g, '\n');
  for (const [k, v] of Object.entries(put)) s = s.replace(`<!--${k}-->`, () => v);
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return s.replace('/*TABLES*/', () => js(TABLES)).replace('/*DRAWINGS*/', () => js(DRAWINGS)).replace('/*LAST*/', () => js(Object.fromEntries(Object.keys(TABLES).map((t) => [t, day(lastOf(t)).replace(/, \d+$/, '')]))));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = layoutProblems(); if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  await writeFile(FILES.md, markdown()); await writeFile(FILES.page, await page()); console.log('docs/data-map.md and docs/data-map/page.html written');
}
