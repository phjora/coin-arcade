// Statistik in der Cloud: Name plus vierstellige PIN ergeben einen Schlüssel, unter dem Statistik, Trainingsrekorde und
// Fragen-Auswertung liegen. So überlebt alles einen geleerten Browser und lässt sich auf einem anderen Gerät zurückholen.
// Abgleich heißt: laden, mit dem Stand auf dem Gerät zusammenführen (jeweils der höhere Zähler), zurückschreiben.
import { store } from './util.js?v=261221-2228';
import { GAME_IDS } from './config.js?v=261221-2228';
import { rpc, netKind } from './transport.js?v=261221-2228';
import { stats, writeStats, statHook } from './stats.js?v=261221-2228';

export const cloudOk = netKind === 'supabase' && !!(window.crypto && crypto.subtle);
export function cloudLink() { try { const l = JSON.parse(store('co-cloud') || 'null'); return l && /^[0-9a-f]{64}$/.test(l.key) ? l : null; } catch (e) { return null; } }
async function keyOf(name, pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('coin-op|' + name.trim().toLowerCase() + '|' + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const readQ = () => { try { return JSON.parse(store('co-qstats') || '{}') || {}; } catch (e) { return {}; } };
function collect() { const b = {}; GAME_IDS.forEach(id => { b[id] = +(store('co-best-' + id) || 0); }); return { s: stats(), b, q: readQ(), t: Date.now() }; }
function merge(r) {
  if (!r || typeof r !== 'object') return;
  const s = stats(), rs = r.s && typeof r.s === 'object' ? r.s : {}, newer = (+rs.games || 0) + (+rs.quiz || 0) > s.games + s.quiz;
  for (const k of Object.keys(s)) { const v = +rs[k]; if (!isFinite(v)) continue; if (k === 'streak' || k === 'quizRun') { if (newer) s[k] = v; } else s[k] = Math.max(s[k], v); }
  writeStats(s);
  if (r.b && typeof r.b === 'object') GAME_IDS.forEach(id => { const v = +r.b[id]; if (isFinite(v) && v > +(store('co-best-' + id) || 0)) store('co-best-' + id, String(Math.floor(v))); });
  if (r.q && typeof r.q === 'object') { const q = readQ(); for (const id of Object.keys(r.q)) { const a = r.q[id], b = q[id] || [0, 0]; if (Array.isArray(a)) q[id] = [Math.max(+a[0] || 0, b[0]), Math.max(+a[1] || 0, b[1])]; } store('co-qstats', JSON.stringify(q)); }
}
let busy = null, timer = 0;
// Abgleichen. fresh = nichts aus der Cloud übernehmen (nach "Zurücksetzen")
export function cloudSync(fresh) {
  const l = cloudLink(); if (!l || !cloudOk) return Promise.resolve(false);
  if (busy) return busy;
  busy = (async () => {
    try {
      if (!fresh) merge(await rpc('coinop_stats_load', { p_key: l.key }));
      await rpc('coinop_stats_save', { p_key: l.key, p_name: l.name, p_data: collect() });
      l.at = Date.now(); l.err = 0; store('co-cloud', JSON.stringify(l)); return true;
    } catch (e) { l.err = 1; store('co-cloud', JSON.stringify(l)); return false; } finally { busy = null; }
  })();
  return busy;
}
export async function cloudConnect(name, pin) {
  name = String(name || '').trim().slice(0, 14); pin = String(pin || '');
  if (!cloudOk || !name || !/^\d{4}$/.test(pin)) return false;
  store('co-cloud', JSON.stringify({ key: await keyOf(name, pin), name, at: 0 }));
  const ok = await cloudSync(); if (!ok) store('co-cloud', null); return ok;
}
export function cloudUnlink() { store('co-cloud', null); }
// Nach jeder Änderung der Statistik mit etwas Abstand sichern, außerdem beim Start
statHook.saved = () => { if (!cloudLink()) return; clearTimeout(timer); timer = setTimeout(() => cloudSync(), 6000); };
if (cloudLink()) setTimeout(() => cloudSync(), 1500);
