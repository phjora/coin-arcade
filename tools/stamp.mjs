// Vor jeder Veröffentlichung ausführen: node tools/stamp.mjs
// Hängt an jede Datei eine Versionsnummer, damit Handys nach einem Update keine alten Dateien aus dem Zwischenspeicher mischen.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = new Date(), z = n => String(n).padStart(2, '0');
const V = z(d.getFullYear() % 100) + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());

async function files(dir) { const out = []; for (const e of await readdir(join(root, dir), { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) out.push(...await files(p)); else if (p.endsWith('.js')) out.push(p); } return out; }
for (const f of [...await files('src'), ...await files('data')]) {
  let s = await readFile(join(root, f), 'utf8');
  s = s.replace(/(from\s+'\.{1,2}\/[^'?]+\.js)(\?v=[^']*)?'/g, `$1?v=${V}'`);
  if (f.endsWith('version.js')) s = s.replace(/VERSION = '[^']*'/, `VERSION = '${V}'`);
  await writeFile(join(root, f), s);
}
let h = await readFile(join(root, 'index.html'), 'utf8');
h = h.replace(/(src\/main\.js)(\?v=[^"]*)?"/, `$1?v=${V}"`).replace(/(css\/style\.css)(\?v=[^"]*)?"/, `$1?v=${V}"`);
await writeFile(join(root, 'index.html'), h);
console.log('Version ' + V);
