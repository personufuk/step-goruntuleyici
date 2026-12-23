// STEP okuma işi burada, ana ekranı dondurmadan yapılır.
import { OcctKernel } from './vendor/occt/index.js';

const WASM = new URL('./vendor/occt/occt-wasm.wasm', import.meta.url);
const WASM_BYTES = 21533730;
let kernel;

async function wasmBytes() {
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
  const all = new Uint8Array(got);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

const ready = (async () => {
  kernel = await OcctKernel.init({ wasm: await wasmBytes() });
  postMessage({ type: 'ready' });
})();
ready.catch(e => postMessage({ type: 'error', code: 'motor', detail: String(e?.message || e) }));

function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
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

// Yüzeylere tek tek verilmiş renkleri köşe renklerine çevirir.
function faceColors(doc, label, shape, mesh, base) {
  const byFace = new Map();
  for (const sub of doc.getSubShapes(label)) {
    const s = doc.getLabelInfo(sub);
    if (!s.hasColor || s.shapeHandle == null) continue;
    for (const i of kernel.subShapesIndexed(shape, s.shapeHandle, 'face')) if (i >= 0) byFace.set(i, rgb(s.color));
  }
  if (!byFace.size) return null;
  const colors = new Float32Array(mesh.vertexCount * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set(base, i);
  mesh.faceGroupsIndexed.forEach((face, g) => {
    const c = byFace.get(face);
    if (!c) return;
    const from = mesh.faceGroups[g * 3], end = from + mesh.faceGroups[g * 3 + 1];
    for (let t = from; t < end; t++) colors.set(c, mesh.indices[t] * 3);
  });
  return colors;
}

const DEFAULT = [0.66, 0.69, 0.72];

function load(buffer) {
  const t0 = performance.now();
  kernel.releaseAll();
  const doc = kernel.importXCAFFromSTEP(decode(buffer));
  const readMs = performance.now() - t0;

  // Ağacı gez: aynı parça kaç kez kullanılırsa kullanılsın bir kez işlenir.
  const instances = [], protos = new Map();
  const walk = (label, parentMatrix, inherited, fallback, path) => {
    const own = doc.getLabelInfo(label);
    const ref = own.isComponent ? doc.getReferredLabel(label) : null;
    const target = ref ?? label;
    const info = ref == null ? own : doc.getLabelInfo(target);
    const matrix = own.isComponent ? mul(parentMatrix, doc.getLocation(label)) : parentMatrix;
    const color = inherited || (own.hasColor && ref != null ? rgb(own.color) : null);
    const name = own.name && !own.name.startsWith('=>') ? own.name : info.name;
    const here = [...path, name];
    const kids = doc.getChildren(target);
    if (kids.length) { for (const k of kids) walk(k, matrix, color, info.hasColor ? rgb(info.color) : fallback, here); return; }
    if (info.shapeHandle == null) return;
    if (!protos.has(target)) protos.set(target, { shape: info.shapeHandle, color: info.hasColor ? rgb(info.color) : fallback });
    instances.push({ proto: target, matrix, color, path: here });
  };
  for (const root of doc.getRoots()) walk(root, IDENTITY, null, null, []);
  postMessage({ type: 'read', parts: instances.length, unique: protos.size, readMs });

  const users = new Map();
  for (const i of instances) users.set(i.proto, [...(users.get(i.proto) || []), i]);

  const t1 = performance.now();
  const angular = buffer.byteLength > 12e6 ? 0.55 : 0.4;
  let done = 0, failed = 0;
  for (const [id, p] of protos) {
    done++;
    try {
      const b = kernel.getBoundingBox(p.shape);
      const diag = Math.hypot(b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin) || 1;
      const mesh = kernel.meshShape(p.shape, { linearDeflection: diag * 0.002, angularDeflection: angular });
      const wire = kernel.wireframe(p.shape, { source: 'triangulation' });
      const lines = [];
      for (let g = 0; g < wire.edgeGroups.length; g += 3) {
        const s = wire.edgeGroups[g] / 3, n = wire.edgeGroups[g + 1] / 3; // gruplar sayı cinsinden, nokta değil
        for (let i = s; i < s + n - 1; i++) lines.push(i, i + 1);
      }
      if (!mesh.triangleCount && !lines.length) continue;
      const base = p.color || DEFAULT;
      const colors = faceColors(doc, id, p.shape, mesh, base);
      const msg = {
        type: 'part', done, total: protos.size, color: base, colors,
        positions: mesh.positions, normals: mesh.normals, indices: mesh.indices,
        edgePoints: wire.points, edgeIndices: new Uint32Array(lines),
        instances: users.get(id).map(({ matrix, color, path }) => ({ matrix, color, path })),
      };
      const buffers = [msg.positions, msg.normals, msg.indices, msg.edgePoints, msg.edgeIndices, colors].filter(Boolean).map(a => a.buffer);
      postMessage(msg, [...new Set(buffers)]);
    } catch (e) { failed++; console.warn('parça işlenemedi', e); }
  }
  postMessage({ type: 'done', readMs, meshMs: performance.now() - t1, failed });
}

onmessage = async ({ data }) => {
  try { await ready; } catch { return; }
  try { load(data.buffer); }
  catch (e) { postMessage({ type: 'error', code: 'dosya', detail: String(e?.message || e) }); }
};
