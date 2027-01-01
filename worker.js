// STEP okuma işi burada, ana ekranı dondurmadan yapılır.
import { OcctKernel } from './vendor/occt/index.js';
import { orient, boxOf } from './yon.js?v=3';
import { setups } from './baglama.js?v=1';
import { surfaceOf } from './yuzey.js?v=1';
import { describe, single, pair, anchor } from './olcu.js?v=7';
import { divide, untag, tagOf } from './bol.js?v=1';

const WASM = new URL('./vendor/occt/occt-wasm.wasm', import.meta.url);
const WASM_BYTES = 21533730;
const APP = self.name.includes('uygulama'), WEAK = self.name.includes('zayif'), LIGHT = self.name.includes('hafif'); // zayif: az bellekli telefon, hafif: bellek yetmeyince ikinci deneme
const SHARE = self.name.includes('pay'); // büyük dosyanın bir payını okuyan yardımcı (aşağıda apart)
const CORES = navigator.hardwareConcurrency || 4;
let kernel, engineModule;
// Yardımcıların okuduğu parçalar kapalı paket olarak bekler, ilk gerektiğinde motora alınır.
const packed = new Map(); // parça no -> { brep, loose }
class Opening extends Map {
  get(id) { if (packed.has(id)) unpack(id); return super.get(id); }
  has(id) { return super.has(id) || packed.has(id); }
}
const shapes = new Opening(); // parça no -> { face, edge, vertex }
const protoShapes = new Opening(); // parça no -> şekil
function unpack(id) {
  const { brep, loose } = packed.get(id);
  try {
    const shape = kernel.fromBREPBinary(brep), list = kind => kernel.getSubShapes(shape, kind);
    shapes.set(id, { face: list('face'), edge: list('edge'), vertex: list('vertex'), loose });
    protoShapes.set(id, shape);
    packed.delete(id);
  } catch (e) { check(e); throw e; }
}
const turns = new Map(); // gövdeler -> parçanın kendi eksenleri
const faceAreas = new Map(), boxes = new Map(), meshing = new Map(); // parça no -> yüzeylerin yaklaşık alanı, kesin dış kutu, üçgenleme inceliği
const docs = new Map(); // dosya no -> açık STEP belgesi
const surfaces = new Map(); // yüzey -> türü ve ölçüleri (yuzey.js)
const surface = f => { let s = surfaces.get(f); if (!s) surfaces.set(f, s = surfaceOf(kernel, f)); return s; };

// Motor bir adres olarak verilir: baytların kopyası bellekte kalmaz.
async function engine() {
  if (APP) return WASM.href; // motor uygulamanın içindedir: saklamaya ve bellekte biriktirmeye gerek yok
  let cache = null;
  try { cache = await caches.open('step-motor-1'); } catch {}
  const hit = await cache?.match(WASM.href).catch(() => null);
  const res = hit || await fetch(WASM);
  if (!res.ok) throw new Error('motor-indirilemedi');
  const copy = hit ? null : res.clone();
  const saving = copy && cache?.put(WASM.href, copy).catch(() => {});
  const reader = res.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    postMessage({ type: 'engine', ratio: Math.min(1, got / WASM_BYTES) });
  }
  await saving;
  return URL.createObjectURL(new Blob(parts, { type: 'application/wasm' }));
}

// Derlenen motor yardımcılara da verilir, yeniden indirilip derlenmez.
const compile = async url => { try { return await WebAssembly.compileStreaming(fetch(url)); } catch { return WebAssembly.compile(await (await fetch(url)).arrayBuffer()); } };
async function start(module) {
  const { default: create } = await import('./vendor/occt/occt-wasm.js');
  let failed;
  const broken = new Promise((_, no) => { failed = no; });
  kernel = await Promise.race([broken, OcctKernel.init({ createModule: options => create({ ...options, instantiateWasm: (imports, done) => { WebAssembly.instantiate(module, imports).then(i => done(i, module), failed); return {}; } }) })]);
}
const ready = SHARE ? null : (async () => {
  const wasm = await engine();
  engineModule = await compile(wasm);
  URL.revokeObjectURL(wasm);
  await start(engineModule);
  postMessage({ type: 'ready' });
})();
ready?.catch(e => postMessage({ type: 'error', code: 'motor', detail: String(e?.message || e) }));

// Motorun belleği bir kez biterse motor bir daha çalışmaz; ana ekran yeni okuyucu başlatıp dosyaları yeniden okutur.
let dead = false;
const full = e => e?.code === 'OUT_OF_MEMORY' || /allocation failed|invalid (string|array buffer|typed array) length|out of memory/i.test(e?.message || '');
function check(e) { if (full(e) && !dead) { dead = true; postMessage({ type: 'lost' }); } }

// UTF-8 dosya motora olduğu gibi verilir, metne çevrilip ikinci kez bellek tutmaz.
function textOf(buffer) {
  try { new TextDecoder('utf-8', { fatal: true }).decode(buffer); return new Uint8Array(buffer); }
  catch { return new TextDecoder('windows-1254').decode(buffer); }
}

const rgb = c => Array.isArray(c) ? c : [c.r, c.g, c.b];

// Satır öncelikli 3x4 matrisleri çarpar.
function mul(a, b) {
  const o = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    let v = c === 3 ? a[r * 4 + 3] : 0;
    for (let k = 0; k < 3; k++) v += a[r * 4 + k] * b[k * 4 + c];
    o.push(v);
  }
  return o;
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

// Yüzeylere tek tek verilmiş renkler: [[yüzey no, renk]]
function faceTints(doc, label, shape) {
  const byFace = new Map();
  for (const sub of doc.getSubShapes(label)) {
    const s = doc.getLabelInfo(sub);
    if (!s.hasColor || s.shapeHandle == null) continue;
    for (const i of kernel.subShapesIndexed(shape, s.shapeHandle, 'face')) if (i >= 0) byFace.set(i, rgb(s.color));
  }
  return byFace.size ? [...byFace] : null;
}
// Yüzey renklerini köşe renklerine çevirir. ranges: [ilk, sayı, yüzey no]
function paint({ positions, indices, faceRanges: ranges, tints }, base) {
  if (!tints) return null;
  const colors = new Float32Array(positions.length), byFace = new Map(tints);
  for (let i = 0; i < colors.length; i += 3) colors.set(base, i);
  for (let g = 0; g < ranges.length; g += 3) {
    const c = byFace.get(ranges[g + 2]);
    if (c) for (let t = ranges[g], end = t + ranges[g + 1]; t < end; t++) colors.set(c, indices[t] * 3);
  }
  return colors;
}

// Tek parça içindeki ayrı katı gövdeler ayrı ayrı gizlenebilsin diye bölünür.
const split = new Map();
function bodies(shape) {
  if (!split.has(shape)) {
    const solids = kernel.getSubShapes(shape, 'solid');
    const faces = s => kernel.subShapeCount(s, 'face');
    split.set(shape, solids.length > 1 && solids.reduce((n, s) => n + faces(s), 0) === faces(shape) ? solids : [shape]);
  }
  return split.get(shape);
}

// Kapalı gövde mi? Açık yüzeylerin kesiti dolu gösterilmez.
function closed(shape) {
  const solids = kernel.getSubShapes(shape, 'solid');
  return solids.length > 0 && solids.reduce((n, s) => n + kernel.subShapeCount(s, 'face'), 0) === kernel.subShapeCount(shape, 'face');
}

const NO_MESH = { positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array(), faceGroups: [], faceGroupsIndexed: [], vertexCount: 0, triangleCount: 0 };
const DEFAULT = [0.66, 0.69, 0.72];
// Yardımcı sayısı: her biri bellek ister. Safari'de üçüncüsü hız kazandırmıyor, yalnız bellek harcıyor.
const TEAM = Math.min(CORES - 1, WEAK || !/Chrom(e|ium)\//.test(navigator.userAgent) ? 2 : 3);

const FACE_FREE = s => s.shapeHandle == null || !kernel.subShapeCount(s.shapeHandle, 'edge') && !kernel.subShapeCount(s.shapeHandle, 'face');
// Belgedeki ağacı olduğu gibi çıkarır. source: aynı parçanın yerleştirmeleri aynı adı taşısın diye belgenin adı.
function sketch(doc, label, source) {
  const own = doc.getLabelInfo(label), ref = own.isComponent ? doc.getReferredLabel(label) : null, target = ref ?? label, info = ref == null ? own : doc.getLabelInfo(target);
  const node = { key: `${source}.${target}`, label: target, tag: tagOf(info.name), placed: ref != null, name: untag(own.name), color: own.hasColor ? rgb(own.color) : null, place: own.isComponent ? doc.getLocation(label) : null, title: untag(info.name), tint: info.hasColor ? rgb(info.color) : null, bodies: 0 };
  node.kids = doc.getChildren(target).map(k => sketch(doc, k, source));
  if (!node.kids.length && !(source === 'i' && node.tag >= 0) && !FACE_FREE(info)) node.bodies = bodies(info.shapeHandle).length;
  return node;
}

// Ağacı gez: aynı parça kaç kez kullanılırsa kullanılsın bir kez işlenir.
// nodes: ekrandaki parça listesi { parent, name }; instances: çizilecek parçalar.
function grow(file, roots) {
  const instances = [], protos = new Map(), nodes = [], order = new Map();
  const no = key => { if (!order.has(key)) order.set(key, order.size); return order.get(key); }; // dosya yeniden okununca da aynı kalan sıra numarası
  const clean = raw => { const n = raw?.replace(/\s+/g, ' ').trim(); return !n || n.startsWith('=>') || /^(SOLID|ASSEMBLY|COMPOUND|SHELL|COMPSOLID|Open CASCADE.*)$/i.test(n) ? '' : n; };
  // Yalnız sayıdan oluşan yerleştirme adı, dosyayı yazan programın sıra numarasıdır; ürünün kendi adı yeğlenir.
  // unit: parça listesindeki ürün. Okuyucunun ürünü böldüğü adsız alt şekiller (=>[…]) ürünün kendisine sayılır.
  const walk = (at, parentMatrix, inherited, fallback, parent, owner) => {
    const matrix = at.place ? mul(parentMatrix, at.place) : parentMatrix, title = clean(at.title);
    const color = inherited || (at.placed ? at.color : null);
    const node = nodes.push({ parent, name: (at.placed && /^\d+$/.test(at.name?.trim()) ? '' : clean(at.name)) || title, part: title }) - 1;
    const unit = owner && at.name?.startsWith('=>') && !title ? owner : { id: `${file}:${no(at.key)}`, node };
    if (at.kids.length) { for (const k of at.kids) walk(k, matrix, color, at.tint || fallback, node, unit); return; }
    for (let i = 0; i < at.bodies; i++) { // boş parçada yok
      const id = `${file}:${no(at.key)}/${i}`;
      if (!protos.has(id)) protos.set(id, { key: at.keys?.[i] || `${at.key}/${i}`, label: at.label, body: i, color: at.tint || fallback, users: [] });
      const one = { matrix, color, unit, node: at.bodies === 1 ? node : nodes.push({ parent: node, body: i + 1 }) - 1 };
      instances.push(one); protos.get(id).users.push(one);
    }
  };
  for (const root of roots) walk(root, IDENTITY, null, null, -1);
  return { instances, protos, nodes };
}

// Bir gövdenin ekranda çizilecek hali.
function build(id, doc, label, shape, { angular, linear }) {
  const solid = kernel.subShapeCount(shape, 'face') > 0; // değilse yalnız çizgilerden oluşur
  let mesh = NO_MESH;
  if (solid) {
    const b = kernel.getBoundingBox(shape, { precise: false }); // kesin kutu büyük montajda saniyeler alır
    const diag = Math.hypot(b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin) || 1;
    const fine = { linearDeflection: diag * linear, angularDeflection: angular };
    mesh = kernel.meshShape(shape, fine);
    meshing.set(id, fine);
  }
  const wire = kernel.wireframe(shape, solid ? { source: 'triangulation' } : { source: 'curve', deflection: 0.05 });
  const picks = pickData(id, shape, mesh, wire);
  const lines = [];
  for (let g = 0; g < wire.edgeGroups.length; g += 3) {
    const s = wire.edgeGroups[g] / 3, n = wire.edgeGroups[g + 1] / 3; // gruplar sayı cinsinden, nokta değil
    for (let i = s; i < s + n - 1; i++) lines.push(i, i + 1);
  }
  if (!mesh.triangleCount && !lines.length) return null;
  return { ...picks, solid: solid && closed(shape), tints: faceTints(doc, label, shape), positions: mesh.positions, normals: mesh.normals, indices: mesh.indices, edgePoints: wire.points, edgeIndices: new Uint32Array(lines) };
}
const buffersOf = m => [...new Set([m.positions, m.normals, m.indices, m.edgePoints, m.edgeIndices, m.colors, m.faceRanges, m.edgeRanges, m.vertices, m.vertexIds, m.areas, m.brep].filter(Boolean).map(a => a.buffer))].filter(b => b.byteLength);
const shapeAt = (doc, label, body) => bodies(doc.getLabelInfo(label).shapeHandle)[body];
function send(file, id, { color, users }, { tints, ...look }, done, total) {
  const base = color || DEFAULT, msg = { type: 'part', file, id, ...look, done, total, color: base, colors: paint({ ...look, tints }, base), instances: users };
  postMessage(msg, buffersOf(msg));
}

// again: ekranda zaten açık olan dosya yeni okuyucuya yeniden okutulur, parçalar gönderilmez.
async function load(buffer, file, fresh, again) {
  const t0 = performance.now();
  if (fresh) {
    for (const d of docs.values()) d.close();
    for (const m of [packed, shapes, protoShapes, faceAreas, boxes, meshing, surfaces, turns]) m.clear(); docs.clear(); split.clear();
    kernel.releaseAll();
  }
  const bytes = buffer.byteLength;
  const detail = { angular: LIGHT ? 0.7 : bytes > 12e6 || WEAK ? 0.55 : 0.4, linear: LIGHT ? 0.005 : WEAK ? 0.003 : 0.002 };
  if (!LIGHT && !again && bytes > 2e6 && TEAM > 1) {
    buffer = await apart(buffer, file, detail, t0);
    if (!buffer) return;
  }
  const text = new TextDecoder('windows-1254').decode(buffer);
  const outside = text.includes('DOCUMENT_FILE') ? [...new Set([...text.matchAll(/DOCUMENT_FILE\s*\(\s*'([^']+\.(?:stp|step))'/gi)].map(m => m[1]))] : []; // montajın başka dosyalarda duran parçaları
  const doc = kernel.importXCAFFromSTEP(textOf(buffer));
  if (self.structuredClone) structuredClone(buffer, { transfer: [buffer] }); // dosyanın kopyası artık gerekmez
  docs.set(file, doc);
  const readMs = performance.now() - t0, { instances, protos, nodes } = grow(file, doc.getRoots().map(r => sketch(doc, r, 'd')));
  if (!again) postMessage({ type: 'read', file, outside, parts: instances.length, unique: protos.size, nodes, readMs });

  const t1 = performance.now();
  let done = 0, failed = 0;
  for (const [id, p] of protos) {
    done++;
    try {
      const look = build(id, doc, p.label, shapeAt(doc, p.label, p.body), detail);
      if (look && !again) send(file, id, p, look, done, protos.size);
    } catch (e) { if (full(e)) throw e; failed++; console.warn('parça işlenemedi', e); }
  }
  postMessage(again ? { type: 'revived', file } : { type: 'done', file, readMs, meshMs: performance.now() - t1, failed });
}

/* ---------- büyük montaj: parçaları yardımcılar aynı anda okur ---------- */
// Yardımcıyı sayfa başlatır: okuyucunun kendi başlattığı yardımcı yeni Android'de uygulamanın dosyalarına ulaşamıyor.
const hired = new Map(); // yardımcı no -> { onmessage, onerror, link }
let lastHired = 0;
function hire() {
  const id = ++lastHired, waiting = [];
  let port = null;
  const w = {
    link(p) { port = p; p.onmessage = e => w.onmessage(e); p.onmessageerror = () => w.onerror('yardimci-iletisim'); waiting.splice(0).forEach(a => p.postMessage(...a)); },
    postMessage(...a) { if (port) port.postMessage(...a); else waiting.push(a); },
    terminate() { if (!hired.delete(id)) return; port?.close(); postMessage({ type: 'helper', end: id }); },
  };
  hired.set(id, w);
  postMessage({ type: 'helper', start: id });
  return w;
}
let current = null; // yardımcılarla okunan dosya: { file, stop }
// Dosya bölünemiyorsa ya da ağaç kurulmadan bir yardımcı bozulursa dosyayı geri verir, o zaman tek seferde okunur.
async function apart(buffer, file, detail, t0) {
  let plan = null;
  try { plan = divide(buffer, TEAM); } catch (e) { console.warn('bolme', e); }
  if (!plan) return buffer;
  const whole = new Blob([buffer]); // gerekirse geri alınır; bu arada okuyucunun belleğinde durmaz
  if (self.structuredClone) structuredClone(buffer, { transfer: [buffer] });
  buffer = null;
  const team = [], trees = new Map(), early = [];
  let ids = null, shown = false, done = 0, failed = 0, left = plan.bins.length, total = 0, tree, t1 = 0, doc;
  const end = () => { for (const w of team) w.terminate(); current = null; };
  try {
    await new Promise((ok, no) => {
      const take = m => {
        const { key, areas, brep, loose, fine, look } = m, hit = ids.get(key);
        if (!hit) return;
        const [id, p] = hit;
        done++;
        if (brep) { packed.set(id, { brep, loose }); faceAreas.set(id, areas); if (fine) meshing.set(id, fine); }
        if (look) send(file, id, p, look, done, total);
      };
      const all = () => { // bütün ağaçlar geldi: iskeletteki yerlerine konur
        const fill = at => { if (at.tag >= 0) { const real = trees.get(at.tag); Object.assign(at, real ? { key: real.key, label: real.label, title: real.title, tint: real.tint, kids: real.kids, bodies: real.bodies, keys: real.keys } : { kids: [], bodies: 0 }); } else at.kids.forEach(fill); };
        for (const [tag, n] of plan.solids) if (Object.keys(trees.get(tag)?.keys || []).length !== n) throw new Error('eksik-govde');
        tree.forEach(fill);
        const grown = grow(file, tree);
        ids = new Map([...grown.protos].map(([id, p]) => [p.key, [id, p]]));
        total = grown.protos.size;
        postMessage({ type: 'read', file, outside: [], parts: grown.instances.length, unique: total, nodes: grown.nodes, readMs: performance.now() - t0 });
        shown = true;
        t1 = performance.now();
        for (const [id, p] of grown.protos) if (p.key.startsWith('i.')) try { // iskelette kalan parçalar
          done++;
          const look = build(id, doc, p.label, shapeAt(doc, p.label, p.body), detail);
          if (look) send(file, id, p, look, done, total);
        } catch (e) { if (full(e)) throw e; failed++; console.warn('parça işlenemedi', e); }
        early.splice(0).forEach(take);
      };
      const join = (tag, t, nth) => { // gövdeleri yardımcılara dağıtılmış parça yeniden birleşir
        const here = plan.bins[nth].items.get(tag);
        if (!here) return trees.set(tag, t);
        if (t.kids.length || t.bodies !== here.length) throw new Error('govde-sayisi');
        if (!trees.has(tag)) trees.set(tag, { ...t, bodies: plan.solids.get(tag), keys: [] });
        here.forEach((at, i) => { trees.get(tag).keys[at] = `${t.key}/${i}`; });
      };
      const arrived = () => { if (tree && trees.ready === plan.bins.length && !shown) all(); };
      trees.ready = 0;
      current = { file, stop: () => no(Object.assign(new Error('vazgec'), { stopped: true })) };
      plan.bins.forEach(({ text }, i) => {
        const w = hire();
        team.push(w);
        w.onerror = detail => no(new Error(detail || 'yardimci-baslamadi'));
        w.onmessage = ({ data: m }) => {
          try {
            if (m.type === 'trees') { for (const [tag, t] of m.trees) join(tag, t, i); trees.ready++; arrived(); }
            else if (m.type === 'piece') shown ? take(m) : early.push(m);
            else if (m.type === 'broken') no(new Error(m.detail));
            else if (m.type === 'end') { failed += m.failed; w.terminate(); if (!--left) ok(); }
          } catch (e) { no(e); }
        };
        w.postMessage({ share: { module: engineModule, text, detail, nth: i } }, [text]);
      });
      doc = kernel.importXCAFFromSTEP(textOf(plan.skeleton));
      docs.set(file, doc);
      tree = doc.getRoots().map(r => sketch(doc, r, 'i'));
      arrived();
    });
  } catch (e) {
    end();
    if (e.stopped) { forget(file); postMessage({ type: 'done', file, failed: 0 }); return null; }
    if (shown) throw Object.assign(e, { code: 'OUT_OF_MEMORY' }); // ekrana parça gitti: dosya sade ayrıntıyla baştan okunur
    console.warn('yardimci', e);
    docs.get(file)?.close(); docs.delete(file);
    if (full(e)) throw e;
    return whole.arrayBuffer();
  }
  end();
  postMessage({ type: 'done', file, readMs: t1 - t0, meshMs: performance.now() - t1, failed });
  return null;
}
// Yardımcının işi: payındaki parçaları okur, çizilecek halini ve motorun anlayacağı paketi gönderir.
async function share({ module, text, detail, nth }, port) {
  let failed = 0;
  try {
    await start(module);
    const doc = kernel.importXCAFFromSTEP(textOf(text)), trees = doc.getRoots().map(r => sketch(doc, r, `p${nth}`)).filter(t => t.tag >= 0), made = new Set();
    port.postMessage({ type: 'trees', trees: trees.map(t => [t.tag, t]) });
    const visit = at => {
      at.kids.forEach(visit);
      for (let i = 0; i < at.bodies; i++) {
        const key = `${at.key}/${i}`;
        if (made.has(key)) continue;
        made.add(key);
        try {
          const shape = shapeAt(doc, at.label, i), look = build(key, doc, at.label, shape, detail), msg = { type: 'piece', key, look, areas: faceAreas.get(key), loose: shapes.get(key).loose, fine: meshing.get(key), brep: new Uint8Array(kernel.toBREPBinary(shape)) };
          port.postMessage(msg, [...new Set([...look ? buffersOf(look) : [], ...buffersOf(msg)])]);
        } catch (e) { if (full(e)) throw e; failed++; console.warn('parça işlenemedi', e); }
      }
    };
    trees.forEach(visit);
    port.postMessage({ type: 'end', failed });
  } catch (e) { port.postMessage({ type: 'broken', detail: String(e?.message || e) }); }
}

// Yüzeylerin alanı üçgenlerden: yön ararken yeter, tek tek kesin hesaptan çok hızlıdır.
function areasOf({ positions: p, indices: t, faceGroups, faceGroupsIndexed }, count) {
  const out = new Float64Array(count);
  faceGroupsIndexed.forEach((face, g) => {
    for (let i = faceGroups[g * 3], end = i + faceGroups[g * 3 + 1]; i < end; i += 3) {
      const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      out[face] += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
  });
  return out;
}

// Dokunarak seçim için: hangi üçgen hangi yüzeyin, hangi çizgi hangi kenarın.
function pickData(id, shape, mesh, wire) {
  const face = kernel.getSubShapes(shape, 'face'), edge = kernel.getSubShapes(shape, 'edge'), vertex = kernel.getSubShapes(shape, 'vertex');
  protoShapes.set(id, shape);
  faceAreas.set(id, areasOf(mesh, face.length));
  const faceRanges = new Int32Array(mesh.faceGroupsIndexed.length * 3);
  mesh.faceGroupsIndexed.forEach((f, g) => faceRanges.set([mesh.faceGroups[g * 3], mesh.faceGroups[g * 3 + 1], f], g * 3));

  // Silindirin dikiş çizgisi gerçek bir kenar değildir, seçilmez.
  const holders = kernel.ancestorsIndexed(shape, 'edge', 'face'), turns = new Map();
  const closedFace = f => {
    if (!turns.has(f)) {
      let full = false;
      try { if (kernel.surfaceType(face[f]) !== 'plane') { const b = kernel.uvBounds(face[f]); full = b.uMax - b.uMin > 2 * Math.PI - 1e-6; } } catch {}
      turns.set(f, full);
    }
    return turns.get(f);
  };
  const real = new Set(), ranges = [];
  wire.edgeGroupsIndexed.forEach((e, g) => {
    const start = wire.edgeGroups[g * 3] / 3, count = wire.edgeGroups[g * 3 + 1] / 3, from = holders.offsets[e];
    if (count < 2 || holders.offsets[e + 1] - from === 1 && !kernel.curveIsClosed(edge[e]) && closedFace(holders.values[from])) return;
    ranges.push(start, count, e);
    if (!kernel.curveIsClosed(edge[e])) real.add(e);
  });
  const around = kernel.ancestorsIndexed(shape, 'vertex', 'edge'), alone = ({ offsets }) => offsets.some((v, i) => i && v === offsets[i - 1]);
  shapes.set(id, { face, edge, vertex, loose: alone(holders) || alone(around) });
  const points = [], ids = [];
  vertex.forEach((v, i) => {
    for (let j = around.offsets[i]; j < around.offsets[i + 1]; j++) if (real.has(around.values[j])) {
      const p = kernel.vertexPosition(v);
      points.push(p.x, p.y, p.z);
      ids.push(i);
      return;
    }
  });
  return { faceRanges, edgeRanges: new Int32Array(ranges), vertices: new Float32Array(points), vertexIds: new Int32Array(ids) };
}

function forget(file) { // kapatılan dosyanın belleğini bırakır
  for (const id of [...packed.keys()]) if (id.startsWith(file + ':')) { packed.delete(id); for (const m of [faceAreas, boxes, meshing]) m.delete(id); }
  for (const [id, s] of shapes) if (id.startsWith(file + ':')) {
    for (const f of s.face) surfaces.delete(f);
    for (const list of [s.face, s.edge, s.vertex]) for (const h of list) kernel.release(h);
    shapes.delete(id);
    for (const m of [protoShapes, faceAreas, boxes, meshing]) m.delete(id);
  }
  docs.get(file)?.close();
  docs.delete(file);
}

function measure({ ask, items }) {
  try { for (const i of items) shapes.get(i.part); } catch { return postMessage({ type: 'measured', ask, failed: true }); } // parça, aşağıdaki işaretten önce açılmalı
  const mark = kernel.checkpoint();
  try {
    const parts = items.map(i => describe(kernel, kernel.located(shapes.get(i.part)[i.kind][i.index], i.matrix), i.kind, i.hit));
    const singles = parts.map(single);
    postMessage({ type: 'measured', ask, singles, anchors: parts.map(anchor), pair: parts.length === 2 ? pair(kernel, ...parts, items.map(i => i.hit)) : null });
  } catch (e) {
    console.warn('ölçülemedi', e);
    check(e);
    postMessage({ type: 'measured', ask, failed: true });
  } finally { if (!dead) kernel.releaseSince(mark); }
}

// Mil olabilecek parçalar için en büyük dış silindirler: { p, d, r }.
function turned(id) {
  const found = new Map(), arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
  for (const f of shapes.get(id).face) {
    const { kind, data: s, uv, out } = surface(f);
    if (kind === 'cylinder') {
      if (out) { // delik değil
        let d = arr(s.axis);
        const p = arr(s.location), n = Math.hypot(...d), sign = d[d.findIndex(v => Math.abs(v) > 1e-6)] < 0 ? -1 : 1;
        d = d.map(v => v / n * sign);
        const along = p.reduce((t, v, i) => t + v * d[i], 0), foot = p.map((v, i) => v - d[i] * along);
        const key = [...foot, ...d.map(v => v * 100), s.radius].map(v => Math.round(v * 100)).join(), h = found.get(key) || { p: foot, d, r: s.radius, sweep: 0 };
        h.sweep += uv.uMax - uv.uMin;
        found.set(key, h);
      }
    }
  }
  return [...found.values()].filter(h => h.sweep > Math.PI * 0.8).sort((a, b) => b.r - a.r).slice(0, 4);
}
// Tek eksen etrafında dönen dış yüzeylerin, parçanın yan yüzeylerine oranı (0-1) ve o eksen: kare flanşlı mil gibi parçalar için.
function lathe(id) {
  const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const groups = [], sides = [];
  shapes.get(id).face.forEach((f, n) => {
    const { kind, data: s, out } = surface(f), area = faceAreas.get(id)[n];
    if (kind === 'plane') return sides.push({ d: unit(arr(s.normal)), area });
    if (!out) return; // delik
    if (!s?.axis || kind === 'sphere') return sides.push({ area });
    const d = unit(arr(s.axis)), p = arr(s.location), same = g => { const v = p.map((x, i) => x - g.p[i]), t = dot(v, g.d); return Math.abs(dot(d, g.d)) > 1 - 1e-6 && Math.hypot(...v.map((x, i) => x - g.d[i] * t)) < 0.01; };
    const g = groups.find(same);
    if (g) g.area += area; else groups.push({ p, d, area });
  });
  const main = groups.sort((a, b) => b.area - a.area)[0];
  if (!main) return null;
  const rest = groups.slice(1).reduce((n, g) => n + g.area, 0) + sides.reduce((n, s) => n + (s.d && Math.abs(dot(s.d, main.d)) > 0.999 ? 0 : s.area), 0);
  return { share: main.area / (main.area + rest), p: main.p, d: main.d };
}
// Standart parçayı şeklinden tanımak için: en geniş silindirin ekseni etrafındaki çaplar ve altı köşeler (tani.js byShape).
function outline(id) {
  const { face } = shapes.get(id);
  if (face.length > 90) return null; // civata ve benzeri az yüzeylidir
  const arr = v => [v.x, v.y, v.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], round = [], flat = [];
  let rest = 0;
  face.forEach((f, n) => {
    const { kind, data: s, out } = surface(f);
    if (!['plane', 'cylinder', 'cone', 'torus', 'sphere'].includes(kind)) { rest++; return; }
    const away = out ? 1 : -1, p = arr(s.location), area = faceAreas.get(id)[n]; // away: yüzey dışarı mı bakıyor
    if (kind === 'plane') flat.push({ d: arr(s.normal).map(v => v * away), p, area });
    else round.push({ kind, d: s.axis ? arr(s.axis) : null, p, r: s.radius, out: away > 0, area });
  });
  const main = round.filter(c => c.kind === 'cylinder').sort((a, b) => b.area - a.area)[0];
  if (!main) return null;
  const { d, p } = main, off = q => { const v = q.map((x, i) => x - p[i]), t = dot(v, d); return Math.hypot(...v.map((x, i) => x - d[i] * t)); };
  const on = round.filter(c => off(c.p) < 0.01 && (!c.d || Math.abs(dot(c.d, d)) > 1 - 1e-6)), tubes = on.filter(c => c.kind === 'cylinder');
  rest += round.length - on.length;
  const ends = flat.filter(f => Math.abs(dot(f.d, d)) > 1 - 1e-6), sides = flat.filter(f => Math.abs(dot(f.d, d)) < 1e-6), at = ends.map(f => dot(f.p, d));
  rest += flat.length - ends.length - sides.length;
  const hex = { hexOut: [], hexIn: [] };
  while (sides.length) { // eksene eşit uzaklıkta, 60 derece aralıklı altı yüzey
    const gap = f => dot(f.p.map((x, i) => x - p[i]), f.d), a = gap(sides[0]), turn = f => { const c = Math.acos(Math.max(-1, Math.min(1, dot(f.d, sides[0].d)))) / (Math.PI / 3); return Math.abs(c - Math.round(c)) < 1e-3; };
    const same = sides.filter(f => Math.abs(gap(f) - a) < 0.01 && turn(f)), ways = new Set(same.map(f => f.d.map(v => Math.round(v * 100) || 0).join()));
    if (ways.size === 6) hex[a > 0 ? 'hexOut' : 'hexIn'].push(Math.abs(a) * 2); else rest += same.length;
    for (const f of same) sides.splice(sides.indexOf(f), 1);
  }
  const pick = out => [...new Set(tubes.filter(c => c.out === out).map(c => +(c.r * 2).toFixed(3)))];
  return { ...hex, out: pick(true), in: pick(false), length: at.length > 1 ? Math.max(...at) - Math.min(...at) : 0, flats: ends.length, rest };
}
// Taşlama için dış yüzeyler: parçanın kendi eksenlerindeki 6 yönün her birinde en dışta kalan düz yüzeyler.
// Yuvarlak parçada en büyük dış çap ve iki alın. { area, list: gövde sırasıyla yüzey numaraları }
function outer(ids) {
  const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const points = ids.map(id => kernel.meshShape(protoShapes.get(id), meshing.get(id)).positions), key = ids.join(), NEAR = 0.01;
  const reach = f => { let most = -Infinity; for (const p of points) for (let i = 0; i < p.length; i += 3) most = Math.max(most, f([p[i], p[i + 1], p[i + 2]])); return most; };
  const off = (q, { p, d }) => { const v = q.map((x, i) => x - p[i]), t = dot(v, d); return Math.hypot(...v.map((x, i) => x - d[i] * t)); };
  const top = ids.flatMap(turned).sort((a, b) => b.r - a.r)[0], round = top && reach(q => off(q, top)) < top.r + NEAR ? top : null;
  if (!round && !turns.has(key)) turns.set(key, orient(kernel, ids.map(bodyOf)).axes);
  const sides = (round ? [round.d] : turns.get(key)).flatMap(d => [d, d.map(v => -v)]).map(d => ({ d, most: reach(q => dot(q, d)) }));
  let area = 0;
  const list = ids.map(id => shapes.get(id).face.flatMap((face, n) => {
    const { kind, data: s, out } = surface(face);
    let on = false;
    if (kind === 'plane') { const d = unit(arr(s.normal)).map(v => out ? v : -v), p = arr(s.location); on = sides.some(o => dot(o.d, d) > 1 - 1e-6 && dot(p, o.d) > o.most - NEAR); }
    else if (kind === 'cylinder' && round) on = out && Math.abs(s.radius - round.r) < NEAR && off(arr(s.location), round) < NEAR && Math.abs(dot(unit(arr(s.axis)), round.d)) > 1 - 1e-6;
    if (on) area += kernel.getSurfaceArea(face);
    return on ? [n] : [];
  }));
  return { area, list };
}
// İşleme süresi için bir ürünün yüzey dökümü (mm², delikler [çap, derinlik, adet]).
// Mil olabilecek parçada main: eksen etrafındaki yüzeyler (torna), side: geri kalanı (freze). Blokta hepsi main.
function faces(ids) {
  const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z], unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const axis = ids.flatMap(id => turned(id)).sort((a, b) => b.r - a.r)[0] || null;
  const off = p => { const v = p.map((x, i) => x - axis.p[i]), t = v[0] * axis.d[0] + v[1] * axis.d[1] + v[2] * axis.d[2]; return Math.hypot(...v.map((x, i) => x - axis.d[i] * t)); };
  const along = d => Math.abs(d[0] * axis.d[0] + d[1] * axis.d[1] + d[2] * axis.d[2]) > 1 - 1e-6;
  const make = () => ({ flat: 0, round: 0, free: 0, found: new Map() }), main = make(), side = make(), tilted = [], seen = ids.map(() => []);
  ids.forEach((id, k) => shapes.get(id).face.forEach((face, n) => {
    const area = faceAreas.get(id)[n], { kind, data: s, uv, out } = surface(face), note = (to, more) => seen[k].push({ n, kind, area, side: to === side, ...more });
    if (kind === 'plane') { const d = unit(arr(s.normal)), to = !axis || along(d) ? main : side; to.flat += area; tilted.push({ d, area, p: arr(s.location) }); note(to, { d: out ? d : d.map(v => -v) }); return; }
    if (!['cylinder', 'cone', 'sphere', 'torus'].includes(kind)) { (axis ? side : main).free += area; note(axis ? side : main); return; }
    const p = arr(s.location), d = s.axis ? unit(arr(s.axis)) : null;
    const to = !axis || off(p) < 1e-3 * axis.r + 1e-3 && (kind === 'sphere' || d && along(d)) ? main : side;
    if (kind !== 'cylinder') { to[kind === 'cone' || to === main && axis ? 'round' : 'free'] += area; note(to); return; }
    if (!out) { // delik: yarım yüzeyler birleşir
      const t = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], foot = p.map((v, i) => v - d[i] * t), sign = d[d.findIndex(v => Math.abs(v) > 1e-6)] < 0 ? -1 : 1;
      const key = [...foot, ...d.map(v => v * sign * 100), s.radius].map(v => Math.round(v * 100) || 0).join(), h = to.found.get(key) || { r: s.radius, d, area: 0, sweep: 0 };
      h.area += area; h.sweep += uv.uMax - uv.uMin;
      to.found.set(key, h);
      note(to, { d, bore: h });
    } else { to.round += area; note(to, { d }); }
  }));
  // Bağlama sayısı gövde gövde bulunur, en çoğu alınır. Ekrana çizilen üçgenler kullanılır.
  const loads = { all: 0, side: 0 };
  ids.forEach((id, k) => {
    const found = setups(kernel.meshShape(protoShapes.get(id), meshing.get(id)), seen[k].map(f => ({ ...f, hole: f.bore?.sweep > Math.PI * 1.9 })));
    for (const n of ['all', 'side']) loads[n] = Math.max(loads[n], found[n].length);
  });
  // Bloğun düz yüzeyleri: face: en geniş yöndeki alın ve tabanlar, edge: parçanın dış çevresi, wall: cep ve basamak duvarları.
  const sort = () => {
    const groups = [];
    for (const { d, area, p } of tilted) {
      let g = groups.find(o => Math.abs(o.d[0] * d[0] + o.d[1] * d[1] + o.d[2] * d[2]) > 0.9999);
      if (!g) groups.push(g = { d, total: 0, list: [] });
      g.total += area; g.list.push([g.d[0] * p[0] + g.d[1] * p[1] + g.d[2] * p[2], area]);
    }
    const flats = { face: 0, edge: 0, wall: 0 };
    groups.sort((a, b) => b.total - a.total).forEach(({ list }, i) => {
      const at = list.map(l => l[0]), low = Math.min(...at) + 0.01, high = Math.max(...at) - 0.01;
      for (const [t, area] of list) flats[!i ? 'face' : t <= low || t >= high ? 'edge' : 'wall'] += area;
    });
    return flats;
  };
  const close = ({ found, ...f }) => { // tam dönmeyen iç silindir delik değil, cep köşesidir
    f.holes = [];
    for (const { r, area, sweep } of found.values()) if (sweep > Math.PI * 1.9) f.holes.push([r * 2, area / (2 * Math.PI * r), 1]); else f.round += area;
    return f;
  };
  return { main: { ...close(main), loads: Math.min(6, Math.max(2, loads.all)), flats: sort() }, side: axis ? { ...close(side), loads: Math.min(6, Math.max(1, loads.side)) } : null };
}

/* ---------- teklif için parça üzerinde seçim ---------- */
let holders = { shape: null }; // son bakılan gövdede kenar -> yüzeyler
function around(shape, edge) {
  if (holders.shape !== shape) holders = { shape, ...kernel.ancestorsIndexed(shape, 'edge', 'face') };
  return [...holders.values.slice(holders.offsets[edge], holders.offsets[edge + 1])];
}
// Dokunulan kenardan geçen kapalı konturlar, büyük yüzeyinki önce.
// walls: kontura dik duvarlar, kesim kalınlığı onlardan okunur. single: yalnız dokunulan kenar.
function contours({ part, edge, single }) {
  const shape = protoShapes.get(part), { face } = shapes.get(part), mark = kernel.checkpoint(), areas = faceAreas.get(part);
  const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z], big = (a, b) => areas[b] - areas[a];
  try {
    const flat = [...new Set(around(shape, edge))].filter(f => surface(face[f]).kind === 'plane').sort(big);
    const out = [];
    for (const f of flat) {
      const lists = single ? [[edge]] : kernel.getSubShapes(face[f], 'wire').map(w => [...new Set(kernel.subShapesIndexed(shape, w, 'edge'))].filter(e => e >= 0)).filter(l => l.includes(edge));
      for (const edges of lists) out.push({ edges, area: areas[f], normal: arr(surface(face[f]).data.normal), walls: [...new Set(edges.flatMap(e => around(shape, e)))].filter(w => w !== f) });
    }
    return out.length ? out : [{ edges: [edge], area: 0, normal: null, walls: [] }];
  } finally { kernel.releaseSince(mark); }
}
// Seçilenlerin kesin toplamı. Yüzeyde alan ve birbirine değen yüzey öbekleri, kenarda uzunluk.
function sums({ kind, items }) {
  return items.map(([part, list]) => {
    const { face, edge } = shapes.get(part);
    if (kind === 'edge') return { value: list.reduce((n, e) => n + kernel.getLength(edge[e]), 0) };
    const shape = protoShapes.get(part), group = new Map(list.map(f => [f, f])), root = f => { while (group.get(f) !== f) f = group.get(f); return f; };
    around(shape, 0);
    for (let e = 0; e + 1 < holders.offsets.length; e++) {
      const near = around(shape, e).filter(f => group.has(f));
      for (const f of near.slice(1)) group.set(root(f), root(near[0]));
    }
    const groups = new Map();
    for (const f of list) groups.set(root(f), [...(groups.get(root(f)) || []), f]);
    return { value: list.reduce((n, f) => n + kernel.getSurfaceArea(face[f]), 0), groups: [...groups.values()] };
  });
}

// Seçilen gövdelerden ayrı bir STEP dosyası. parts: { id, matrix, color, name }; birden çoksa her biri montajdaki yerine konur.
const ascii = s => s.replace(/[^\x00-\x7f]+/g, r => `\\X2\\${[...Array(r.length)].map((_, i) => r.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join('')}\\X0\\`); // STEP'te Türkçe harfin yazılışı
function alone(name, parts) {
  const shape = p => protoShapes.get(p.id);
  parts.forEach(shape); // kapalı paketler aşağıdaki işaretten önce açılır
  const mark = kernel.checkpoint(), doc = kernel.createXCAFDocument();
  try {
    if (parts.length === 1) doc.addShape(shape(parts[0]), { name, color: parts[0].color });
    else {
      const made = new Map(), root = doc.addShape(kernel.makeCompound(parts.map(p => kernel.located(shape(p), p.matrix))), { assembly: true, name });
      doc.getChildren(root).forEach((k, i) => { doc.setName(k, parts[i].name); const own = doc.getReferredLabel(k); if (own !== null && !made.has(own)) { made.set(own, 1); doc.setName(own, parts[i].name); doc.setColor(own, parts[i].color); } });
    }
    return new TextEncoder().encode(ascii(doc.exportSTEP()));
  } finally { doc.close(); if (!dead) kernel.releaseSince(mark); }
}

// Ölçüler, yönler ve hacimler arkada tek tek hesaplanır, araya giren ölçü istekleri beklemez. Son istenen öne geçer.
let waiting = [], busy = null, rested = 0, asked = -Infinity;
async function rest() {
  do await new Promise(next => setTimeout(next, Math.max(0, asked + 1200 - performance.now()))); while (performance.now() < asked + 1200); // ölçü alınırken hesap durur
  rested = performance.now();
}
const alive = (id, shape) => protoShapes.get(id) === shape; // dosya bu arada kapatılmış olabilir
async function volumes(ids) {
  ids = ids.filter(id => id !== busy);
  waiting = [...ids, ...waiting.filter(id => !ids.includes(id))];
  if (busy) return;
  while (waiting.length) {
    busy = waiting.shift();
    try { await (busy.unit ? sizes(busy) : mass(busy)); } catch (e) { console.warn('hesap', e); }
    if (dead) return;
    await rest();
  }
  busy = null;
}
const bodyOf = id => ({ shape: protoShapes.get(id), box: boxes.get(id), loose: shapes.get(id).loose, faces: shapes.get(id).face.map((face, n) => ({ face, area: faceAreas.get(id)[n], known: surface(face) })) });
// Bir ürünün bütün gövdeleri birlikte: { unit, ids }. Önce gövdelerin dış ölçüsü, sonra ürünün yönü.
async function sizes({ unit, ids }) {
  for (const id of ids) {
    const shape = protoShapes.get(id);
    if (!shape) return;
    if (boxes.has(id)) continue;
    let box = null, round = [], spun = null;
    try { box = boxOf(kernel, [bodyOf(id)]); boxes.set(id, box); round = turned(id); spun = lathe(id); } catch (e) { console.warn('dış ölçü', e); check(e); }
    if (dead) return;
    postMessage({ type: 'size', id, box, round, spun });
    await rest();
  }
  if (!ids.every(id => protoShapes.has(id))) return;
  let turn = { failed: true };
  try { turn = orient(kernel, ids.map(bodyOf)); turns.set(ids.join(), turn.axes); } catch (e) { console.warn('yön', e); check(e); }
  if (dead) return;
  postMessage({ type: 'oriented', unit, ...turn });
}
// Hacim ve alan. Büyük parçada saniyeler sürer: gövde gövde ve yüzey yüzey toplanır, arada beklenir.
async function mass(id) {
  const shape = protoShapes.get(id);
  if (!shape) return;
  let volume = 0, area = 0;
  const pause = async () => { if (performance.now() - rested > 60) await rest(); return alive(id, shape); };
  try {
    for (const face of shapes.get(id).face) { area += kernel.getSurfaceArea(face); if (!await pause()) return; }
    if (closed(shape)) {
      for (const body of bodies(shape)) { volume += kernel.getVolume(body); if (!await pause()) return; }
    }
  } catch (e) { console.warn('hacim', e); check(e); }
  if (dead) return;
  postMessage({ type: 'volume', id, volume: Math.abs(volume), area });
}

let loading = Promise.resolve();
onmessage = async ({ data }) => {
  if (SHARE) { data.port.onmessage = e => share(e.data.share, data.port); return; }
  if (data.helper) { const w = hired.get(data.helper); if (data.port) w?.link(data.port); else w?.onerror(data.detail); return; }
  try { await ready; } catch { return; }
  if (dead) return;
  if (data.ask) { measure(data); asked = performance.now(); return; }
  if (data.choose) { // teklif: dokunulan kenarın konturları ya da seçilenlerin toplamı
    const { ask, contour, sum } = data.choose;
    try { postMessage({ type: 'chosen', ask, ...(contour ? { contours: contours(contour) } : { sums: sums(sum) }) }); }
    catch (e) { console.warn('seçim', e); check(e); postMessage({ type: 'chosen', ask, failed: true }); }
    asked = performance.now();
    return;
  }
  if (data.brep) { // teknik resim için parçanın kopyası
    try { const brep = new Uint8Array(kernel.toBREPBinary(protoShapes.get(data.brep))); postMessage({ type: 'brep', brep }, [brep.buffer]); }
    catch (e) { check(e); postMessage({ type: 'brep', detail: String(e?.message || e) }); }
    return;
  }
  if (data.single) { // seçilen parça dosyadan olduğu gibi alınamadı: geometrisi yeniden yazılır
    const { ask, name, parts } = data.single;
    try { const step = alone(name, parts); postMessage({ type: 'single', ask, step }, [step.buffer]); }
    catch (e) { console.warn('tek parça', e); check(e); postMessage({ type: 'single', ask }); }
    asked = performance.now();
    return;
  }
  if (data.faces) { // teklif: işleme süresi için
    const { unit, ids } = data.faces;
    if (!ids.every(id => shapes.has(id))) return;
    let form = null;
    if (ids.length === 1) try { form = outline(ids[0]); } catch (e) { console.warn('şekil', e); check(e); }
    if (dead) return;
    if (data.faces.only) return postMessage({ type: 'outline', unit, form });
    let rim = null;
    try { rim = outer(ids); } catch (e) { console.warn('outer', e); check(e); }
    if (dead) return;
    try { postMessage({ type: 'faces', unit, form, outer: rim, ...faces(ids) }); }
    catch (e) { console.warn('yüzey dökümü', e); check(e); if (!dead) postMessage({ type: 'faces', unit, outer: rim, main: { flat: ids.reduce((n, id) => n + faceAreas.get(id).reduce((a, b) => a + b, 0), 0), round: 0, free: 0, holes: [] }, side: null }); }
    return;
  }
  if (data.volumes) return volumes(data.volumes);
  if (data.forget) return current?.file === data.forget ? current.stop() : forget(data.forget);
  const before = loading; // dosyalar sırayla okunur
  let next;
  loading = new Promise(r => { next = r; });
  await before;
  if (dead) return next();
  try { await load(data.buffer, data.file, data.fresh, data.again); }
  catch (e) { if (full(e)) dead = true; postMessage({ type: 'error', again: data.again, code: dead ? 'bellek' : 'dosya', file: data.file, detail: String(e?.message || e) }); }
  next();
};
