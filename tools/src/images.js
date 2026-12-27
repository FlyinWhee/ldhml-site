// Our own pictures: team logos, league logos, the logo and the background of the draft night (owner, 2026-12-27). Table `images`.
//   POST /api/admin/images { data, small }   base64 pictures made by the page (public/admin/images.js) -> { ref: 'img/<id>' }
//   GET  /img/<id>  and  /img/<id>.s (160 px)   public, read only; an address never changes its picture
// What uses a picture keeps 'img/<id>' in its own column; the forms save it like any other field.
import { json, fail, readJson, now } from './http.js';

const MAX = 1.5e6, MAX_SMALL = 2e5, REF = /^img\/[0-9a-f]{24}$/;   // a row of D1 is 2 MB at most
const USERS = [['teams', 'logo'], ['season_leagues', 'logo'], ['leagues', 'logo'], ['seasons', 'draft_logo'], ['seasons', 'draft_bg']];

const bytesOf = (b64) => { try { return Uint8Array.from(atob(String(b64 || '')), (c) => c.charCodeAt(0)); } catch { return null; } };
/** The type, from the first bytes (never from what the page says). null = not a picture we take (an SVG can hold a script). */
export function mimeOf(b) {
  const at = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (!b || b.length < 16) return null;
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : null;
}
/** True for a picture that is in the table. */
export const imageOk = async (DB, ref) => REF.test(String(ref)) && !!await DB.prepare('SELECT 1 AS n FROM images WHERE id = ?').bind(ref.slice(4)).first('n');

export async function imagesApi({ req, env, path, m, admin, audit }) {
  if (m !== 'POST' || path !== '/images') return null;
  const DB = env.DB, b = await readJson(req, 2.4e6) || {}, data = bytesOf(b.data), small = b.small ? bytesOf(b.small) : null, mime = mimeOf(data);
  if (!mime || (small && mimeOf(small) !== mime)) return fail(400, 'image');
  if (data.length > MAX || (small && small.length > MAX_SMALL)) return fail(413, 'image_big');
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  // chosen but never saved, or replaced since: gone after a day
  await DB.prepare(`DELETE FROM images WHERE created_at < ? AND ${USERS.map(([t, c]) => `NOT EXISTS (SELECT 1 FROM ${t} WHERE ${c} = 'img/' || images.id)`).join(' AND ')}`).bind(now() - 86400).run();
  const r = await DB.prepare('INSERT INTO images (id, mime, data, small, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET created_at = excluded.created_at').bind(id, mime, data, small, now(), admin.id).run();
  if (r.meta.changes) await audit('image.add', 'image:' + id, { mime, size: data.length });
  return json({ ok: true, ref: 'img/' + id }, 201);
}

/** GET /img/<id>[.s] */
export async function serveImage(env, url) {
  const x = /^\/img\/([0-9a-f]{24})(\.s)?$/.exec(url.pathname);
  const r = x && await env.DB.prepare(`SELECT mime, ${x[2] ? 'COALESCE(small, data)' : 'data'} AS body FROM images WHERE id = ?`).bind(x[1]).first();
  if (!r) return new Response('not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(r.body), { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'X-Robots-Tag': 'noindex' } });
}
