// Deneme için uydurma STEP dosyaları üretir: node android/deneme/ornek.mjs klasör
import fs from 'node:fs';
import { OcctKernel } from '../../vendor/occt/index.js';
const out = process.argv[2], k = await OcctKernel.init({ wasm: fs.readFileSync(new URL('../../vendor/occt/occt-wasm.wasm', import.meta.url)) });
function plate(w, d, h, nx, ny, r) {
  let s = k.makeBox(w, d, h);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s = k.cut(s, k.translate(k.makeCylinder(r, h * 3), (i + 0.5) * w / nx, (j + 0.5) * d / ny, -h));
  return s;
}
function write(name, parts) {
  const doc = k.createXCAFDocument();
  for (const [shape, label, c] of parts) doc.addShape(shape, { name: label, color: c });
  fs.writeFileSync(`${out}/${name}`, doc.exportSTEP());
  console.log(name, fs.statSync(`${out}/${name}`).size);
}
fs.mkdirSync(out, { recursive: true });
write('ornek-parca.stp', [[plate(120, 80, 20, 4, 3, 6), 'Taban plakası', [0.6, 0.65, 0.7]]]);
// 24 ayrı parça, her biri iki yerde
const many = [];
for (let i = 0; i < 24; i++) {
  const p = plate(100 + i, 100, 10, 6, 6, 4 + i * 0.05);
  for (const x of [0, 160]) many.push([k.translate(p, x, 0, i * 15), `Plaka ${i + 1}`, [(i % 5) / 5, 0.5, 0.7]]);
}
write('ornek-montaj.stp', many);
