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
