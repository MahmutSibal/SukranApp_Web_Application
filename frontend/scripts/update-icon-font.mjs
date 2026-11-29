// Simge yazı tipini yalnızca projede kullanılan simgelere indirger.
//
// Neden: Material Symbols'ün tamamı ~1,1 MB'tır ve inene kadar menülerde simge yerine adı
// ("restaurant", "support_agent"...) yazı olarak görünür. Google Fonts'a yalnızca kullanılan
// simgeleri isteyen bir adres verilince dosya birkaç KB'a iner.
//
// Kullanım (yeni bir simge eklendiğinde):  npm run icons
// src/ altındaki bütün tırnaklı sözcükler ve material-symbols etiketlerinin içi taranır, Google'ın
// resmî simge listesiyle kesiştirilir ve index.html'deki <link data-icon-font> güncellenir.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const indexPath = join(root, 'index.html');

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (/\.(jsx?|tsx?)$/.test(name)) files.push(path);
  }
  return files;
}

const candidates = new Set();
for (const file of walk(srcDir)) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(/['"`]([a-z][a-z0-9_]{1,40})['"`]/g)) candidates.add(match[1]);
  for (const match of text.matchAll(/material-symbols-outlined[^>]*>\s*([a-z][a-z0-9_]{1,40})\s*</g)) candidates.add(match[1]);
  // JSX'te kendi satırında tırnaksız yazılan simge adları (etiket birden çok satıra yayıldığında).
  for (const match of text.matchAll(/^\s*([a-z][a-z0-9_]{1,40})\s*$/gm)) candidates.add(match[1]);
}

const response = await fetch('https://fonts.google.com/metadata/icons?key=material_symbols&incomplete=true');
const raw = await response.text();
const metadata = JSON.parse(raw.slice(raw.indexOf('{')));
const known = new Set(metadata.icons.map((icon) => icon.name));

const used = [...candidates].filter((name) => known.has(name)).sort();
if (used.length === 0) throw new Error('Hiç simge bulunamadı; tarama ya da Google listesi bozuk.');

// Tek kalınlık (400), dolu/boş (FILL 0..1: menüde seçili öğe dolu çizilir), 24 px optik boyut.
// display=block: yazı tipi gelene kadar simge adı yazı olarak görünmez.
const href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0'
  + `&icon_names=${used.join(',')}&display=block`;

const html = readFileSync(indexPath, 'utf8');
const pattern = /<link[^>]*data-icon-font[^>]*>/;
if (!pattern.test(html)) throw new Error('index.html içinde <link data-icon-font> bulunamadı.');
writeFileSync(indexPath, html.replace(pattern, `<link data-icon-font href="${href.replace(/&/g, '&amp;')}" rel="stylesheet">`));
console.log(`${used.length} simge: ${used.join(', ')}`);
