// Parts of the tools that an admin can switch on or off (owner, 2026-12-25: hide what is not used yet, so the draft is not
// lost among it). Off = hidden from the admin pages only: the data stays, the API answers as before, nothing is deleted.
//   subs: replacements and lineups · cal: the schedule · pay: payments and prices · captains: captain accounts and access
import { json, fail, readJson, now } from './http.js';
import { isSuper } from './admins.js';
import { isDemo } from './demo.js';

export const FEATURES = ['subs', 'cal', 'pay', 'captains'];

/** Is a part switched on? (the demo shows everything) */
export const isOn = async (env, key) => isDemo(env) || !!(await env.DB.prepare('SELECT enabled FROM features WHERE key = ?').bind(key).first('enabled'));

export async function featuresApi({ req, env, path, m, admin, audit }) {
  if (path !== '/features') return null;
  if (m === 'GET') {
    const { results } = await env.DB.prepare('SELECT key, enabled FROM features').all();
    // the demo shows everything (it is there to walk through the tools, and it cannot change a switch)
    return json({ features: Object.fromEntries(FEATURES.map((k) => [k, isDemo(env) || !!(results.find((r) => r.key === k) || {}).enabled])) });
  }
  if (m === 'POST') {
    if (!isSuper(env, admin)) return fail(403, 'super_only');
    const b = await readJson(req) || {};
    if (!FEATURES.includes(b.key) || typeof b.enabled !== 'boolean') return fail(400, 'feature');
    await env.DB.prepare(`INSERT INTO features (key, enabled, updated_at, updated_by) VALUES (?, ?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
      .bind(b.key, b.enabled ? 1 : 0, now(), admin.id).run();
    await audit(b.enabled ? 'feature.on' : 'feature.off', 'feature:' + b.key);
    return json({ ok: true });
  }
  return null;
}
