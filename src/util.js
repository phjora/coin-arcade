export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function h(tag, cls, txt, kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  if (kids) e.append(...kids);
  return e;
}
function kv(area) {
  return (k, v) => {
    try {
      if (v === undefined) return area().getItem(k);
      if (v === null) area().removeItem(k); else area().setItem(k, v);
    } catch (e) { return null; }
  };
}
export const store = kv(() => localStorage);  // bleibt dauerhaft, gilt für alle Fenster
export const tab = kv(() => sessionStorage);  // gilt nur für dieses Fenster, übersteht ein Neuladen

// Zufall mit festem Startwert: Gleicher Startwert ergibt auf jedem Handy dieselbe Folge (gleiche Bahnen im Duell)
export function seeded(n) { let a = n >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
