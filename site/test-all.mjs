// Run the UI smoke test once per league of leagues.json (pages are in dist/<section>/<league>/), the leagues side by side: they share nothing.
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'leagues.json'), 'utf8'));
if (!cfg.leagues.length) throw new Error('No league in leagues.json');
const one = (slug) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(root, 'site/test-ui.mjs'), slug]); let out = '';
  p.stdout.on('data', (x) => { out += x; }); p.stderr.on('data', (x) => { out += x; });
  p.on('close', (code) => done({ slug, code, out }));
});
const bad = (await Promise.all(cfg.leagues.map((l) => one(l.slug)))).filter((r) => { process.stdout.write(r.out); return r.code !== 0; });
for (const r of bad) console.error(`UI test failed for ${r.slug}`);
if (bad.length) process.exit(1);
