// Türkçe ve İngilizce metin denetimi: node tools/dil-denetim.mjs
// Ekrandaki ya da çıktıdaki bir yazının İngilizcesi yoksa adını yazar ve hatayla biter. Her değişiklikten sonra çalıştırılır.
// tani.js dışarıda: içindekiler parça adında aranan kelimelerdir, ekrana yazılmaz.
import fs from 'node:fs';

const root = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8');
const dil = read('dil.js'), EN = new Function(dil.slice(dil.indexOf('const EN'), dil.indexOf('function first()')) + 'return EN')();
const scripts = fs.readdirSync(root).filter(f => f.endsWith('.js') && !['dil.js', 'resim-yazi.js', 'tani.js'].includes(f));
const code = Object.fromEntries(scripts.map(f => [f, read(f).replace(/(^|\s)\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')]));
const page = read('index.html'), body = page.slice(page.indexOf('<body')).replace(/<script[\s\S]*?<\/script>|<article[\s\S]*?<\/article>/g, '');
// Ekrana çıkmayan iç adlar ve konsol yazıları; dilden bağımsız yazılar.
const INTERNAL = new Set(['yüzey', 'tek parça', 'şekil', 'sığmadı', 'internetsiz kullanım açılamadı', 'parça işlenemedi', 'ölçülemedi', 'dış ölçü', 'yön', 'saklanamadı', 'okunamadı', 'kayıt okunamadı', 'kayıt uygulanamadı', 'yüzey dökümü', 'seçim', 'paylaşılamadı', 'TR', 'EN', 'g/cm³', 'A4', 'A3', '.stp, .step', 'CADStep']);
const problems = new Set(), line = s => s.replace(/\\n/g, '\n');
const need = (where, key) => { if (!(key in EN) && !INTERNAL.has(key)) problems.add(`${where}: ${JSON.stringify(key)}`); };

for (const [file, text] of Object.entries(code)) {
  for (const m of text.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) need(file, line(m[1]));
  const turkish = /[çğıöşüÇĞİÖŞÜ]/;
  for (const m of text.matchAll(/'([^'\n]*)'/g)) if (turkish.test(m[1]) && m[1] !== ' farkı') need(file, line(m[1]));
  for (const m of text.replace(/'[^'\n]*'/g, '').matchAll(/`([^`]*)`/g)) if (turkish.test(m[1])) problems.add(`${file} (şablon): ${m[1].slice(0, 100)}`);
}
for (const m of body.matchAll(/>([^<>]*\p{L}[^<>]*)</gu)) need('index.html', m[1].trim());
for (const m of body.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g)) need('index.html', m[1]);
const holes = s => [...s.matchAll(/\{\w+\}/g)].map(String).sort().join();
for (const [key, value] of Object.entries(EN)) for (const v of [value].flat()) {
  if (!v || holes(v) !== holes(key)) problems.add(`dil.js, yer tutucu: ${JSON.stringify(key)}`);
  if (/[ğışĞİŞ]/.test(v)) problems.add(`dil.js, İngilizcede Türkçe harf: ${JSON.stringify(v)}`);
}
const all = Object.values(code).join('\n') + read('tani.js') + page, unused = Object.keys(EN).filter(k => !/^[XYZ] farkı$/.test(k) && !all.includes(k) && !all.includes(k.replace(/\n/g, '\\n')));
if (unused.length) console.log('Artık kullanılmayan:', unused);
if (problems.size) { console.error(`${problems.size} eksik ya da hatalı metin:\n` + [...problems].join('\n')); process.exit(1); }
console.log(`Tamam: ${Object.keys(EN).length} metnin iki dili de var.`);
