// Einzige Stelle, die den Transport kennt. connect(code) liefert { emit(topic, data), on(topic, fn), leave() }.
// Eigene Nachrichten kommen nie zurück.
import { SUPABASE } from './config.js?v=261221-2210';

export const netKind = SUPABASE.url && SUPABASE.key ? 'supabase' : (typeof BroadcastChannel === 'function' ? 'local' : 'off');

let clientP = null;
function supa() {
  if (!clientP) clientP = import('https://esm.sh/@supabase/supabase-js@2').then(m => m.createClient(SUPABASE.url, SUPABASE.key));
  return clientP;
}

// Aufruf einer Datenbankfunktion (Statistik in der Cloud)
export async function rpc(fn, args) { if (netKind !== 'supabase') throw new Error('offline'); const c = await supa(), r = await c.rpc(fn, args); if (r.error) throw r.error; return r.data; }

async function connectSupabase(code) {
  const client = await supa(), handlers = {};
  const ch = client.channel('coinop-' + code, { config: { broadcast: { self: false } } });
  for (const ev of ['state', 'act']) ch.on('broadcast', { event: ev }, m => { if (handlers[ev]) handlers[ev](m.payload); });
  await new Promise((ok, fail) => {
    const to = setTimeout(() => fail(new Error('Zeitüberschreitung beim Verbinden')), 10000);
    ch.subscribe(st => {
      if (st === 'SUBSCRIBED') { clearTimeout(to); ok(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(to); fail(new Error(st)); }
    });
  });
  return {
    emit(topic, data) { ch.send({ type: 'broadcast', event: topic, payload: data }).catch(() => {}); },
    on(topic, fn) { handlers[topic] = fn; },
    leave() { client.removeChannel(ch).catch(() => {}); }
  };
}

function connectLocal(code) {
  const bc = new BroadcastChannel('coinop-' + code), handlers = {};
  bc.onmessage = e => { const m = e.data; if (m && handlers[m.topic]) handlers[m.topic](m.data); };
  return {
    emit(topic, data) { try { bc.postMessage({ topic, data }); } catch (e) {} },
    on(topic, fn) { handlers[topic] = fn; },
    leave() { bc.close(); }
  };
}

export async function connect(code) {
  if (netKind === 'supabase') return connectSupabase(code);
  if (netKind === 'local') return connectLocal(code);
  throw new Error('Kein Transport verfügbar');
}
