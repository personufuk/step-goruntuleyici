// Teknik resim: görünüşleri çıkarır, sayfaya yerleştirir, PDF yazar.
// Görünüş düzeni ISO birinci açı (E): üst görünüş önün altında, soldan görünüş önün sağında.
import { fitCircle } from './olcu.js?v=7';
import { surfaceOf } from './yuzey.js?v=1';
import FONT from './resim-yazi.js?v=2';
import { t, LOCALE } from './dil.js?v=18';

const R2 = Math.SQRT1_2, R3 = 1 / Math.sqrt(3);
// to: parçadan bakana doğru yön, right: ekranda sağ
const VIEWS = {
  front: { to: [0, -1, 0], right: [1, 0, 0] },
  top: { to: [0, 0, 1], right: [1, 0, 0] },
  left: { to: [-1, 0, 0], right: [0, -1, 0] },
  iso: { to: [-R3, -R3, R3], right: [R2, -R2, 0] },
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const xyz = ([x, y, z]) => ({ x, y, z }), arr = v => [v.x, v.y, v.z];

/* ---------- görünüşler (okuyucu tarafı) ---------- */
// Parçanın bütün görünüşlerde ortak bilgisi. size: kesin dış ölçü.
export function measure(kernel, shape) {
  const b = kernel.getBoundingBox(shape, { precise: true }), size = [b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin];
  const faces = kernel.getSubShapes(shape, 'face').map(f => ({ f, ...surfaceOf(kernel, f) })), near = neighbours(kernel, shape, faces.length);
  const holes = findHoles(kernel, faces, near), low = [b.xmin, b.ymin, b.zmin], round = findRound(kernel, faces, holes, low, size), found = findPockets(kernel, shape, faces, near, low, size);
  return { size, holes, round, ...found, ...findDetails(kernel, faces, near, { holes, round, pockets: found.pockets, low, size }) };
}
const boxOf = (kernel, s) => { const b = kernel.getBoundingBox(s, { precise: true }); return [[b.xmin, b.ymin, b.zmin], [b.xmax, b.ymax, b.zmax]]; };
// Her yüzeyin komşuları ve her kenarın yüzeyleri.
function neighbours(kernel, shape, count) {
  const { offsets, values } = kernel.ancestorsIndexed(shape, 'edge', 'face'), faces = Array.from({ length: count }, () => new Set()), edges = [];
  for (let e = 0; e + 1 < offsets.length; e++) { const l = [...values.slice(offsets[e], offsets[e + 1])]; edges.push(l); for (const a of l) for (const b of l) if (a !== b) faces[a].add(b); }
  return { faces, edges };
}
// Yuvarlak parça: eksen, kademeler { r, from, to } ve omuzların eksen boyunca yerleri (levels).
function findRound(kernel, faces, holes, low, size) {
  const main = faces.filter(s => s.kind === 'cylinder' && s.out).sort((a, b) => b.data.radius - a.data.radius)[0];
  if (!main) return null;
  const axis = arr(main.data.axis).findIndex(v => Math.abs(v) > 1 - 1e-6), r = main.data.radius, eps = 0.01 + r * 1e-4, rest = [0, 1, 2].filter(i => i !== axis), at = arr(main.data.location);
  if (axis < 0 || rest.some(i => Math.abs(size[i] - r * 2) > eps || Math.abs(low[i] + size[i] / 2 - at[i]) > eps)) return null;
  const steps = [];
  for (const { kind, out, data, uv } of faces) {
    if (kind !== 'cylinder' || !out || uv.uMax - uv.uMin < 0.5) continue;
    const d = arr(data.axis), p = arr(data.location);
    if (Math.abs(d[axis]) < 1 - 1e-6 || rest.some(i => Math.abs(p[i] - at[i]) > eps)) continue;
    const [from, to] = [uv.vMin, uv.vMax].map(v => p[axis] + v * Math.sign(d[axis])).sort((a, b) => a - b), old = steps.find(s => Math.abs(s.r - data.radius) < 1e-3 && from < s.to + eps && to > s.from - eps);
    if (old) Object.assign(old, { from: Math.min(old.from, from), to: Math.max(old.to, to), sweep: old.sweep + uv.uMax - uv.uMin }); else steps.push({ r: data.radius, from, to, sweep: uv.uMax - uv.uMin });
  }
  const levels = [low[axis], low[axis] + size[axis]], real = steps.filter(s => s.sweep > Math.PI).sort((a, b) => a.from - b.from);
  for (const { f, kind, data } of faces) {
    if (kind !== 'plane' || Math.abs(arr(data.normal)[axis]) < 1 - 1e-6) continue;
    const [a, b] = boxOf(kernel, f), wide = (b[rest[0]] - a[rest[0]]) / 2;
    if (rest.some(i => Math.abs((a[i] + b[i]) / 2 - at[i]) > eps) || holes.some(h => Math.abs(h.r - wide) < eps) && !real.some(s => Math.abs(s.r - wide) < eps)) continue; // kama yeri ucu ya da delik dibi
    if (!levels.some(v => Math.abs(v - a[axis]) < 0.01)) levels.push(a[axis]);
  }
  return { axis, r, center: [0, 1, 2].map(i => i === axis ? 0 : at[i]), steps: real, levels: levels.sort((a, b) => a - b) };
}
// Düz yüzeye açılan cepler ve pencereler: açıklığın dış ölçüsü ve derinliği. skipped: eksenlere eğik olduğu için ölçüsü yazılamayanlar.
function findPockets(kernel, shape, faces, near, low, size) {
  const pockets = [];
  let skipped = 0;
  for (const face of faces) {
    const { f, kind } = face;
    if (kind !== 'plane') continue;
    const n = outward(face), i = n.findIndex(v => Math.abs(v) > 1 - 1e-6);
    if (i < 0) continue;
    const wires = kernel.getSubShapes(f, 'wire');
    if (wires.length < 2) continue;
    const outer = boxOf(kernel, kernel.outerWire(f)), s = Math.sign(n[i]), level = s * outer[0][i], flat = [0, 1, 2].filter(k => k !== i);
    for (const w of wires) {
      const b = boxOf(kernel, w);
      if (flat.every(k => Math.abs(b[0][k] - outer[0][k]) < 1e-4 && Math.abs(b[1][k] - outer[1][k]) < 1e-4)) continue; // yüzeyin kendi dış çevresi
      const edges = [...new Set(kernel.subShapesIndexed(shape, w, 'edge'))].filter(e => e >= 0), curves = kernel.getSubShapes(w, 'edge').map(e => { const c = kernel.curveData(e), like = ['line', 'circle'].includes(c.kind) ? null : fitCircle(kernel, e, kernel.curveLength(e)); return like ? { kind: 'circle', center: xyz(like.p), radius: like.r } : c; });
      if (curves.every(c => c.kind === 'circle' && Math.hypot(...arr(c.center).map((v, k) => v - arr(curves[0].center)[k])) < 0.01)) continue; // delik ya da göbek
      const walls = new Set(edges.flatMap(e => near.edges[e]).filter(k => faces[k].f !== f));
      for (const k of [...walls]) for (const m of near.faces[k]) if (faces[m].f !== f) walls.add(m);
      const reach = [...walls].map(k => boxOf(kernel, faces[k].f)).filter(([a, c]) => flat.every(k => a[k] > b[0][k] - size[k] * 0.02 - 0.01 && c[k] < b[1][k] + size[k] * 0.02 + 0.01)).map(c => Math.min(s * c[0][i], s * c[1][i]));
      const depth = level - Math.min(level, ...reach), end = Math.min(s * low[i], s * (low[i] + size[i]));
      if (depth < 0.01) continue; // çıkıntı
      if (curves.some(c => !['line', 'circle'].includes(c.kind) || c.kind === 'line' && flat.every(k => Math.abs(arr(c.direction)[k]) < 1 - 1e-6))) { skipped++; continue; }
      const arcs = curves.filter(c => c.kind === 'circle').map(c => c.radius);
      pockets.push({ n: n.map(Math.round), low: b[0], high: b[1], depth, through: level - depth < end + 0.01, corner: arcs.length && arcs.every(r => Math.abs(r - arcs[0]) < 1e-3) ? arcs[0] : 0 });
    }
  }
  return { pockets, skipped };
}
// Eksenlerden birine paralel yönün numarası, değilse -1.
const main = d => d.findIndex(v => Math.abs(v) > 1 - 1e-6);
const outward = f => { const n = arr(f.data.normal); return f.out ? n : n.map(v => -v); };
const PAH = 10; // bundan uzun eğik yüz pah değil, eğimli yüzeydir (mm)
// Pah, radyüs, göbek, kama kanalı ve basamaklar.
// marks: { id, kind, axis: karşıdan görüldüğü yön, key: ölçüsü, p: yeri }. levels: basamak ve eğimli yüzeylerin yerleri { axis, v, area, face: göründüğü yön ya da -1 }.
function findDetails(kernel, faces, near, { holes, round, pockets, low, size }) {
  const marks = [], levels = [], used = new Set(), least = Math.min(...size), box = new Map();
  const boxAt = i => box.get(i) || box.set(i, boxOf(kernel, faces[i].f)).get(i), mid = ([a, b]) => a.map((v, i) => (v + b[i]) / 2), long = ([a, b]) => a.map((v, i) => b[i] - v);
  const inPocket = i => { const [a, b] = boxAt(i); return pockets.some(p => p.n.every((n, k) => n ? n * (n > 0 ? a[k] : b[k]) > n * p.low[k] - p.depth - 0.01 && n * (n > 0 ? b[k] : a[k]) < n * p.low[k] + 0.01 : a[k] > p.low[k] - 0.01 && b[k] < p.high[k] + 0.01)); };
  const onAxis = (d, p) => round && Math.abs(d[round.axis]) > 1 - 1e-6 && [0, 1, 2].every(i => i === round.axis || Math.abs(p[i] - round.center[i]) < 0.01);
  const put = (id, kind, axis, key, p, more) => marks.push({ id, kind, axis, key, p, ...more });
  // kama kanalı: milde, tabanı düz, iki yanı duvar
  const keys = [];
  if (round) faces.forEach((f, i) => {
    if (f.kind !== 'plane') return;
    const n = outward(f), up = main(n);
    if (up < 0 || up === round.axis) return;
    const w = 3 - up - round.axis, walls = new Set([...near.faces[i]].filter(k => faces[k].kind === 'plane').map(k => outward(faces[k])).filter(d => main(d) === w).map(d => Math.sign(d[w])));
    if (walls.size < 2) return;
    const b = boxAt(i), l = long(b), at = mid(b)[round.axis], r = Math.max(0, ...round.steps.filter(s => s.from < at && s.to > at).map(s => s.r)) || round.r, depth = r - Math.sign(n[up]) * (b[0][up] - round.center[up]);
    if (depth < 0.01 || depth > r) return;
    keys.push(b);
    put(i, 'key', up, [l[round.axis], l[w], depth].map(v => +v.toFixed(3)).join(), mid(b), { box: b });
    for (const v of [b[0][round.axis], b[1][round.axis]]) if (!round.levels.some(o => Math.abs(o - v) < 0.01)) round.levels.push(v);
  });
  if (keys.length) { round.levels.sort((a, b) => a - b); round.loose = true; } // loose: ölçüler art arda değil, baştan yazılır
  const inKey = i => keys.some(k => boxAt(i)[0].every((v, a) => v > k[0][a] - (a === round.axis ? 0.01 : 1e9) && boxAt(i)[1][a] < k[1][a] + (a === round.axis ? 0.01 : 1e9)) && [0, 1, 2].every(a => a === round.axis || long(boxAt(i))[a] < 2 * round.r - 0.01));
  const sides = new Map(); // aynı silindirin parçaları
  faces.forEach((f, i) => {
    if (!['plane', 'cone', 'cylinder'].includes(f.kind)) return;
    if (f.kind === 'plane') {
      const n = outward(f), flat = n.findIndex(v => Math.abs(v) < 1e-6);
      if (main(n) >= 0 || flat < 0) return;
      const l = long(boxAt(i)), [a, b] = [0, 1, 2].filter(k => k !== flat), beside = k => [...near.faces[i]].some(m => faces[m].kind === 'plane' && outward(faces[m])[k] * Math.sign(n[k]) > 1 - 1e-6), big = Math.max(l[a], l[b]);
      if (beside(a) && beside(b) && big <= Math.min(PAH, least * 0.35) && big < l[flat] && big < 3 * Math.min(l[a], l[b])) {
        used.add(i);
        put(i, 'chamfer', flat, Math.abs(l[a] - l[b]) < 0.005 ? `${+l[a].toFixed(3)}×45` : [l[a], l[b]].sort((p, q) => p - q).map(v => +v.toFixed(3)).join('×'), mid(boxAt(i)));
      } else if (!round && !inPocket(i)) { used.add(i); for (const k of [a, b]) for (const e of boxAt(i)) if (![...near.faces[i]].some(m => faces[m].kind === 'cylinder' && Math.abs(arr(faces[m].data.axis)[flat]) > 1 - 1e-6 && boxAt(m)[0][k] < e[k] + 0.01 && boxAt(m)[1][k] > e[k] - 0.01)) levels.push({ axis: k, v: e[k], area: kernel.getSurfaceArea(f.f), face: flat }); }
      return;
    }
    const d = arr(f.data.axis), p = arr(f.data.location), axis = main(d);
    if (axis < 0) return;
    const across = [0, 1, 2].filter(k => k !== axis);
    if (f.kind === 'cone') {
      const l = long(boxAt(i));
      if (f.uv.uMax - f.uv.uMin < Math.PI * 0.95) return;
      const slope = Math.tan(Math.abs(f.data.semiAngle)), wide = Math.max(...across.map(k => Math.max(boxAt(i)[1][k] - p[k], p[k] - boxAt(i)[0][k]))), thin = wide - l[axis] * slope, close = [...near.faces[i]].map(k => faces[k]);
      if (!f.out) { // havşa: geniş ucu başka bir deliğin çapı değilse
        const same = holes.filter(h => Math.abs(h.d[axis]) > 1 - 1e-6 && across.every(k => Math.abs(h.foot[k] - p[k]) < 0.01));
        if (thin > 0.01 && !same.some(h => Math.abs(h.r - wide) < 0.01)) for (const h of same) if (Math.abs(h.r - thin) < 0.01) h.sink = { r: wide, a: +(Math.abs(f.data.semiAngle) * 360 / Math.PI).toFixed(2) };
      } else if (thin > 0.01 && l[axis] <= Math.min(PAH, wide * 0.35) && close.some(c => c.kind === 'plane' && main(outward(c)) === axis) && close.some(c => c.kind === 'cylinder' && c.out && Math.abs(c.data.radius - wide) < 0.01)) {
        put(`${axis}/${p.map(v => v.toFixed(2))}/${mid(boxAt(i))[axis].toFixed(2)}`, 'chamfer', -1, `${+l[axis].toFixed(3)}×${+(Math.abs(f.data.semiAngle) * 180 / Math.PI).toFixed(2)}`, p.map((v, k) => k === axis ? mid(boxAt(i))[k] : v), { along: axis, r: (wide + thin) / 2 });
      } else if (onAxis(d, p)) { // konik kısım: iki ucunun yeri ve silindirle birleşmeyen ucunun çapı
        const ends = [boxAt(i)[0][axis], boxAt(i)[1][axis]], rising = round.steps.some(s => Math.abs(s.r - wide) < 0.01 && Math.abs(s.from - ends[1]) < 0.02) || round.steps.some(s => Math.abs(s.r - thin) < 0.01 && Math.abs(s.to - ends[0]) < 0.02) || (f.data.semiAngle > 0) === (d[axis] > 0);
        for (const [v, r] of [[ends[0], rising ? thin : wide], [ends[1], rising ? wide : thin]]) {
          if (!round.levels.some(o => Math.abs(o - v) < 0.01)) round.levels.push(v);
          if (r > 0.01 && !round.steps.some(s => Math.abs(s.r - r) < 0.01)) round.steps.push({ r, from: v, to: v, tip: true });
        }
        round.levels.sort((a, b) => a - b); round.steps.sort((a, b) => a.from - b.from);
      }
      return;
    }
    if (onAxis(d, p)) return;
    const key = [f.out, axis, ...across.map(k => p[k].toFixed(2)), f.data.radius.toFixed(3)].join(), s = sides.get(key) || { i, f, axis, across, p, out: f.out, r: f.data.radius, sweep: 0, parts: [] };
    s.sweep += f.uv.uMax - f.uv.uMin; s.parts.push(i);
    sides.set(key, s);
  });
  for (const s of sides.values()) {
    const whole = s.sweep > 2 * Math.PI - 0.2;
    if (whole && !s.out) continue; // delik
    const at = s.p.map((v, k) => k === s.axis ? mid(boxAt(s.i))[k] : v);
    if (whole) { if (s.out) put(s.i, 'boss', s.axis, `${+(s.r * 2).toFixed(3)}`, at, { r: s.r }); continue; }
    for (const i of s.parts) {
      if (faces[i].uv.uMax - faces[i].uv.uMin < 0.15 || !s.out && (inKey(i) || inPocket(i) && pockets.some(p => Math.abs(p.corner - s.r) < 0.001))) continue;
      const m = mid(boxAt(i)), v = m.map((x, k) => k === s.axis ? 0 : x - s.p[k]), n = Math.hypot(...v);
      if (n > 1e-6) put(i, 'radius', s.axis, `${+s.r.toFixed(3)}`, at.map((x, k) => x + v[k] / n * s.r));
    }
  }
  if (!round) faces.forEach((f, i) => {
    if (f.kind !== 'plane' || used.has(i)) return;
    const axis = main(outward(f));
    if (axis < 0 || inPocket(i)) return;
    const v = boxAt(i)[0][axis], close = [...near.faces[i]].map(k => faces[k]);
    if (v - low[axis] < 0.01 || low[axis] + size[axis] - v < 0.01 || close.length && close.every(c => ['cylinder', 'cone', 'torus'].includes(c.kind) && !c.out)) return; // dış yüz ya da delik dibi
    if (!levels.some(l => l.axis === axis && Math.abs(l.v - v) < 0.01)) levels.push({ axis, v, area: kernel.getSurfaceArea(f.f), face: -1 });
  });
  const most = [0, 1, 2].flatMap(a => levels.filter((l, i) => l.axis === a && l.v - low[a] > 0.01 && low[a] + size[a] - l.v > 0.01 && levels.findIndex(o => o.axis === a && Math.abs(o.v - l.v) < 0.01) === i).sort((p, q) => q.area - p.area).slice(0, 8));
  return { marks, levels: most };
}
export function project(kernel, shape, name, { size, holes, pockets, marks }) {
  const { to, right } = VIEWS[name], up = cross(to, right), fine = Math.hypot(...size) * 2e-4;
  const p = kernel.projectEdges(shape, xyz([0, 0, 0]), xyz(to), xyz(right));
  const lines = (...keys) => keys.flatMap(k => p[k] ? polylines(kernel.wireframe(p[k], { source: 'curve', deflection: fine })) : []);
  const visible = tidy(lines('visibleSharp', 'visibleOutline'), [], fine);
  const smooth = tidy(lines('visibleSmooth'), visible, fine);
  const hidden = name === 'iso' ? [] : tidy(lines('hiddenSharp', 'hiddenOutline'), visible, fine);
  for (const h of Object.values(p)) if (h) kernel.release(h);
  return { visible, smooth, hidden, axes: name === 'iso' ? [] : axes(holes, to, right, up), pockets: name === 'iso' ? [] : pockets.filter(p => dot(p.n, to) > 0.99).map(p => { const [a, b] = [p.low, p.high].map(q => [dot(q, right), dot(q, up)]); return { ...p, a: [0, 1].map(i => Math.min(a[i], b[i])), b: [0, 1].map(i => Math.max(a[i], b[i])) }; }), marks: name === 'iso' ? [] : seen(marks, to, right, up), box: extent([visible, smooth, hidden].flat()) };
}
// Bu görünüşte ölçüsü yazılabilen pah, radyüs, göbek ve kama kanalları. c: okun ucu (r varsa çemberin ortası).
function seen(marks, to, right, up) {
  const flat = p => [dot(p, right), dot(p, up)];
  return marks.flatMap(({ id, kind, axis, key, p, r = 0, along, box }) => {
    if (along !== undefined) { // milin pahı: eksene yandan bakılınca sağ ya da üst kenarda görünür
      if (Math.abs(to[along]) > 1e-6) return [];
      const c = flat(p), side = Math.abs(right[along]) > 0.5 ? [0, r] : [r, 0];
      return [{ id, kind, key, c: [c[0] + side[0], c[1] + side[1]], r: 0, low: side[1] ? [c[0], c[1] - r] : null }];
    }
    if (Math.abs(to[axis]) < 1 - 1e-6) return [];
    const c = flat(p);
    return [{ id, kind, key, c: box ? [Math.max(...box.map(q => flat(q)[0])), c[1]] : c, r }];
  });
}
function polylines({ points, edgeGroups }) {
  const out = [];
  for (let g = 0; g < edgeGroups.length; g += 3) {
    const line = [];
    for (let i = edgeGroups[g]; i < edgeGroups[g] + edgeGroups[g + 1]; i += 3) line.push([points[i], points[i + 1]]);
    if (line.length > 1) out.push(line);
  }
  return out;
}
function extent(lines) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of lines) for (const [x, y] of l) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b;
}
// Üst üste binen çizgileri teke indirir, over'daki çizgilerin altında kalanları atar.
// Yoksa kesik çizgiler birbirinin boşluğunu doldurup düz görünür.
function tidy(lines, over, fine) {
  const straight = l => {
    const [ax, ay] = l[0], [bx, by] = l.at(-1), n = Math.hypot(bx - ax, by - ay);
    if (n < fine * 0.5 || l.some(([x, y]) => Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / n > fine * 0.1)) return null;
    let d = [(bx - ax) / n, (by - ay) / n];
    if (d[0] < -1e-6 || Math.abs(d[0]) <= 1e-6 && d[1] < 0) d = [-d[0], -d[1]];
    const off = ax * d[1] - ay * d[0], t = [ax * d[0] + ay * d[1], bx * d[0] + by * d[1]].sort((p, q) => p - q);
    return { d, off, t };
  };
  const curveKey = l => {
    const r = ([x, y]) => `${Math.round(x / fine / 2)},${Math.round(y / fine / 2)}`, m = l[l.length >> 1];
    return [...[r(l[0]), r(l.at(-1))].sort(), r(m)].join(' ');
  };
  const rows = [], curves = new Map(), covered = new Set();
  const row = s => {
    let r = rows.find(r => Math.abs(r.off - s.off) < fine && Math.abs(r.d[0] * s.d[1] - r.d[1] * s.d[0]) < 1e-4);
    if (!r) rows.push(r = { d: s.d, off: s.off, add: [], cut: [] });
    return r;
  };
  for (const l of over) { const s = straight(l); if (s) row(s).cut.push(s.t); else covered.add(curveKey(l)); }
  for (const l of lines) { const s = straight(l), k = !s && curveKey(l); if (s) row(s).add.push(s.t); else if (!covered.has(k)) curves.set(k, l); }
  const out = [...curves.values()];
  for (const { d, off, add, cut } of rows) {
    const joined = [];
    for (const [a, b] of add.sort((p, q) => p[0] - q[0])) if (joined.length && a <= joined.at(-1)[1] + fine) joined.at(-1)[1] = Math.max(joined.at(-1)[1], b); else joined.push([a, b]);
    cut.sort((p, q) => p[0] - q[0]);
    for (let [a, b] of joined) {
      const put = (from, to) => { if (to - from > fine) out.push([from, to].map(t => [d[0] * t + off * d[1], d[1] * t - off * d[0]])); };
      for (const [c, e] of cut) { if (e <= a || c >= b) continue; put(a, c); a = Math.max(a, e); }
      put(a, b);
    }
  }
  return out;
}
// Tam dönen delikler: eksen çizgileri için.
function findHoles(kernel, faces, near) {
  const found = new Map();
  for (const [index, { f, kind, data: s, uv, out }] of faces.entries()) {
    if (kind !== 'cylinder' || out) continue;
    let d = arr(s.axis), p = arr(s.location);
    const n = Math.hypot(...d), i = d.findIndex(v => Math.abs(v) > 1e-6), sign = d[i] < 0 ? -1 : 1;
    d = d.map(v => v / n * sign);
    const along = dot(p, d), foot = p.map((v, k) => v - d[k] * along), span = [uv.vMin, uv.vMax].map(v => along + v * sign).sort((a, b) => a - b);
    const key = [...foot, ...d.map(v => v * 100), s.radius].map(v => Math.round(v * 100)).join();
    const h = { foot, d, r: s.radius, sweep: uv.uMax - uv.uMin, from: span[0], to: span[1] };
    h.blind = [...near.faces[index]].some(m => { // dibi ya da kademesi deliğin içinde kalan yüzey
      const g = faces[m];
      if (g.kind === 'cylinder' || !['plane', 'cone', 'sphere', 'torus'].includes(g.kind)) return false;
      const [a, b] = boxOf(kernel, g.f);
      return [0, 1, 2].every(i => { const span = h.r * Math.sqrt(Math.max(0, 1 - d[i] ** 2)) * 1.001 + 0.01 + Math.abs(d[i]) * 1e6; return a[i] > foot[i] + d[i] * along - span && b[i] < foot[i] + d[i] * along + span; });
    });
    found.set(key, [...(found.get(key) || []), h]);
  }
  // Aynı eksende ama arası boş olanlar ayrı deliktir (karşılıklı iki kör delik gibi).
  const whole = [...found.values()].flatMap(l => l.sort((a, b) => a.from - b.from).reduce((out, h) => {
    const o = out.at(-1);
    if (o && h.from < o.to + 0.02) Object.assign(o, { sweep: o.sweep + h.sweep, to: Math.max(o.to, h.to), blind: o.blind || h.blind }); else out.push(h);
    return out;
  }, []));
  return whole.filter(h => h.sweep > 2 * Math.PI - 0.2);
}
// Seçilen görünüşlerin hiçbirinde karşıdan görünmeyen, bu yüzden çapı yazılamayan deliklerin sayısı.
export function unmarked(holes, show) {
  const seen = show.filter(n => n !== 'iso').map(n => VIEWS[n].to), left = new Set();
  for (const { foot, d } of holes) if (!seen.some(to => Math.abs(dot(d, to)) > 1 - 1e-6)) left.add([...foot, ...d.map(v => v * 100)].map(v => Math.round(v * 10)).join());
  return left.size;
}
function axes(holes, to, right, up) {
  const flat = p => [dot(p, right), dot(p, up)], out = new Map();
  for (const { foot, d, r, from, to: end, blind, sink } of holes) {
    const facing = Math.abs(dot(d, to)), at = t => flat(foot.map((v, k) => v + d[k] * t));
    if (facing > 1 - 1e-6) {
      const c = at(0), key = c.map(v => v.toFixed(2)).join(), h = out.get(key) || { c, r: 0, radii: [] };
      const front = dot(d, to) > 0 ? -end : from, far = front + end - from, old = h.radii.find(v => Math.abs(v.r - r) < 1e-4), part = { front, far, blind }; // front: bakana yakın ucu
      if (old) old.parts.push(part); else h.radii.push({ r, parts: [part] });
      out.set(key, Object.assign(h, { r: Math.max(h.r, r), sink: h.sink || sink }));
    } else if (facing < 1e-6) {
      const [a, b] = [at(from), at(end)].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      out.set([a, b].flat().map(v => v.toFixed(2)).join(), { a, b });
    }
  }
  for (const h of out.values()) for (const v of h.radii || []) {
    const l = v.parts.sort((a, b) => a.front - b.front), last = l[0].blind ? l[0] : l.find(p => p.blind);
    v.deep = last ? last.far - l[0].front : 0;
  }
  return [...out.values()];
}

/* ---------- sayfa ---------- */
const PAPERS = { A4: [297, 210], A3: [420, 297] };
export const SCALES = [[20, 1], [10, 1], [5, 1], [2, 1], [1, 1], [1, 2], [1, 5], [1, 10], [1, 20], [1, 50], [1, 100], [1, 200]];
const ISO_SCALES = [[1, 2], [1, 3], [1, 4], [1, 5], [1, 10], [1, 20], [1, 50], [1, 100], [1, 200]]; // izometrik 1:2, sığmazsa daha küçük
export const width = (text, size) => [...text].reduce((n, c) => n + (FONT.glyphs[c] || FONT.glyphs['?'])[1], 0) * size / 1000;
export function clip(text, size, room) {
  if (width(text, size) <= room) return text;
  while (text && width(text + '…', size) > room) text = text.slice(0, -1);
  return text + '…';
}

const num = v => (Math.abs(v) < 5e-4 ? 0 : v).toLocaleString(LOCALE, { maximumFractionDigits: 3, useGrouping: false });
export const ALL = ['front', 'top', 'left', 'iso'];
const NAMES = { front: 'Ön görünüş', top: 'Üst görünüş', left: 'Soldan görünüş' };

// Hangi genel boyut hangi görünüşe yazılır: across yatay (üstte), down düşey (solda).
function overall(show, [x, y, z]) {
  const has = n => show.includes(n), out = { front: {}, top: {}, left: {} };
  if (has('front')) Object.assign(out.front, { across: x, down: z });
  if (has('top')) Object.assign(out.top, has('front') ? { down: y } : { across: x, down: y });
  if (has('left')) Object.assign(out.left, { ...(has('top') ? {} : { across: y }), ...(has('front') ? {} : { down: z }) });
  return out;
}
// Aynı çaptaki delikler tek yazıda toplanır: 4× Ø8, kademeliyse Ø5,5 / Ø10
// center: yuvarlak parçada parçanın ekseni; çevresine dizili deliklerin dizildiği dairenin çapı da yazılır.
function holeNotes(axes, center) {
  const groups = new Map();
  for (const a of axes) if (a.c) {
    const off = center ? Math.hypot(a.c[0] - center[0], a.c[1] - center[1]) : 0;
    const text = [...a.radii].sort((p, q) => p.r - q.r).map(({ r, deep }) => 'Ø' + num(r * 2) + (deep ? ` ${t('({n} derin)', { n: num(deep) })}` : '')).join(' / ') + (a.sink ? `, ${t('havşa Ø{d} × {a}°', { d: num(a.sink.r * 2), a: num(a.sink.a) })}` : '') + (off > 0.01 ? `, ${t('Ø{n} daire üzerinde', { n: num(+(off * 2).toFixed(3)) })}` : '');
    groups.set(text, [...(groups.get(text) || []), a]);
  }
  return [...groups].map(([text, at]) => ({ text: at.length > 1 ? `${at.length}× ${text}` : text, at: at.reduce((p, q) => q.c[0] > p.c[0] + 1e-6 || Math.abs(q.c[0] - p.c[0]) < 1e-6 && q.c[1] > p.c[1] ? q : p) }));
}
// Aynı ölçüdeki cepler tek yazıda toplanır; ok sağdakini gösterir.
function pocketNotes(pockets) {
  const groups = new Map();
  for (const p of pockets) { const text = pocketNote(p); groups.set(text, [...(groups.get(text) || []), p]); }
  return [...groups].map(([text, l]) => { const p = l.reduce((a, b) => b.b[0] > a.b[0] ? b : a); return { text: l.length > 1 ? `${l.length}× ${text}` : text, at: { c: [p.b[0], (p.a[1] + p.b[1]) / 2], r: 0 } }; });
}
const pocketNote = p => `${num(p.b[0] - p.a[0])} × ${num(p.b[1] - p.a[1])}${p.corner ? ` R${num(p.corner)}` : ''} ${p.through ? t('(boydan boya)') : t('({n} derin)', { n: num(p.depth) })}`;
// Kenardan ölçülen yerler: delik merkezleri ve cep kenarları, sol alt köşeden. Aynı yer bir kez yazılır.
function places(v, axis, more = []) {
  const list = [0, ...more, ...[...v.axes.filter(a => a.c), ...v.marks.filter(m => m.kind === 'boss')].map(a => a.c[axis] - v.box[axis]), ...v.pockets.flatMap(p => [p.a[axis] - v.box[axis], p.b[axis] - v.box[axis]])].sort((a, b) => a - b);
  return list.filter((p, i) => !i || p - list[i - 1] > 0.005);
}
// Yazılar üst üste binmesin diye sırayı bozmadan aralarını açar. Sığmazsa null.
function apart(at, step, low, high) {
  if ((at.length - 1) * step > high - low) return null;
  const out = [];
  for (const [i, v] of at.entries()) out.push(Math.max(v, i ? out[i - 1] + step : low));
  for (let i = out.length - 1, end = high; i >= 0; i--, end -= step) out[i] = Math.min(out[i], end);
  return out;
}
// apart gibi, ama her yazının kendi genişliği var. list: [orta, genişlik].
function abreast(list, low, high) {
  if (list.reduce((n, [, w]) => n + w, 0) > high - low) return null;
  const out = [];
  for (const [i, [c, w]] of list.entries()) out.push(Math.max(c, i ? out[i - 1] + (list[i - 1][1] + w) / 2 : low + w / 2));
  for (let i = out.length - 1, end = high; i >= 0; i--) { out[i] = Math.min(out[i], end - list[i][1] / 2); end = out[i] - list[i][1] / 2; }
  return out;
}
const MARKS = { chamfer: k => t('Pah {n}', { n: k.split('×').map((v, i, l) => num(+v) + (i && l[1] >= 10 && +l[1] !== +l[0] ? '°' : '')).join('×') }), radius: k => `R${num(+k)}`, boss: k => `Ø${num(+k)}`, key: k => { const [l, b, n] = k.split(',').map(v => num(+v)); return t('Kama kanalı {l} × {b} ({n} derin)', { l, b, n }); } };
// Aynı ölçüdeki pah ve radyüsler tek yazıda toplanır, sayısı görünen bütün görünüşlerden gelir. Yazı, zaten yazısı olan görünüşe konur ki resim genişlemesin.
// below: yatan milin pahı görünüşün altına, kademe çaplarının yanına yazılır.
function markNotes(views, flat, notes, long, below) {
  const groups = new Map(), wide = n => Math.max(0, ...notes[n].map(o => width(o.text, 3)));
  for (const n of flat) for (const m of views[n].marks) { const k = `${m.kind}/${m.key}`, g = groups.get(k) || groups.set(k, { ...m, ids: new Set(), at: {} }).get(k); g.ids.add(m.id); (g.at[n] ||= []).push(m); }
  const list = [...groups.values()].sort((a, b) => b.ids.size - a.ids.size), kept = ['key', 'boss', 'chamfer', 'radius'].flatMap(kind => list.filter(g => g.kind === kind).slice(0, 4));
  for (const g of kept) {
    const n = Object.keys(g.at).reduce((a, b) => wide(b) > wide(a) ? b : a), at = g.at[n].reduce((p, q) => q.c[0] > p.c[0] + 1e-6 ? q : p), text = MARKS[g.kind](g.key);
    const whole = g.ids.size > 1 ? `${g.ids.size}× ${text}` : text;
    if (long && g.at[long]?.[0].low) { below.push({ s: whole, low: g.at[long].reduce((p, q) => q.c[0] > p.c[0] ? q : p).low }); continue; }
    notes[n].push({ text: whole, at });
  }
  return list.length - kept.length;
}
const hits = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// info: { name, file, size: [x, y, z], date, round, material, weight }. Birim mm, başlangıç sol alt köşe.
// scale: [2, 1] gibi ya da null (otomatik). Sığmazsa 'sığmadı' hatası verir.
export function layout(views, info, { paper = 'A4', scale = null, show = ALL, dims = true } = {}) {
  const [W, H] = PAPERS[paper], frame = { x0: 20, y0: 10, x1: W - 10, y1: H - 10 }, big = paper === 'A3';
  const block = { w: 170, h: 31 }, gap = big ? 14 : 8, pad = big ? 10 : 6, label = big ? 9 : 7, ts = big ? 3.5 : 3;
  const flat = ALL.slice(0, 3).filter(n => show.includes(n)), iso = show.includes('iso') && views.iso;
  const size = v => [v.box[2] - v.box[0], v.box[3] - v.box[1]];
  const total = dims ? overall(show, info.size) : { front: {}, top: {}, left: {} }, { round } = info;
  // Yuvarlak parça: çap bir kez ve Ø ile yazılır, kademelerin çapı ve boyu ekseni yandan gösteren ilk görünüşe konur.
  const DIMS = { front: { across: 0, down: 2 }, top: { across: 0, down: 1 }, left: { across: 1, down: 2 } }, turned = new Set();
  let wide = false;
  if (round) for (const n of flat) for (const k of ['across', 'down']) if (total[n][k] && DIMS[n][k] !== round.axis) { if (wide) delete total[n][k]; else { wide = true; turned.add(`${n}/${k}`); } }
  const long = dims && round && flat.find(n => [DIMS[n].across, DIMS[n].down].includes(round.axis)), lying = long && DIMS[long].across === round.axis;
  const steps = long ? round.steps.filter(s => s.r < round.r - 1e-3 && (s.tip || s.to - s.from > 0.01)) : [], levels = long && round.levels.length > 2 ? round.levels : null;
  const alongAxis = v => VIEWS[long][lying ? 'right' : 'up'][round.axis] * v; // eksendeki yerin görünüşteki karşılığı
  const middle = n => round && ![DIMS[n].across, DIMS[n].down].includes(round.axis) ? [dot(round.center, VIEWS[n].right), dot(round.center, cross(VIEWS[n].to, VIEWS[n].right))] : null;
  const rim = r => (views[long].box[lying ? 1 : 2] + (lying ? 1 : -1) * (round.r - r)); // kademenin görünüşteki kenarı
  const notes = Object.fromEntries(flat.map(n => [n, !dims ? [] : [...holeNotes(views[n].axes, middle(n)), ...pocketNotes(views[n].pockets), ...(n === long && !lying ? steps.map(s => ({ text: 'Ø' + num(s.r * 2), at: { c: [rim(s.r), (s.from + s.to) / 2], r: 0 } })) : [])]]));
  const below = [], omitted = dims ? markNotes(views, flat, notes, lying && long, below) : 0;
  // Basamak ve eğimli yüzeyler: eğimliler profilin göründüğü görünüşe, ötekiler o yöndeki dış ölçünün yazıldığı görünüşe.
  const FACE = { front: 1, top: 2, left: 0 }, stairs = (n, k) => (info.levels || []).filter(l => l.axis === DIMS[n][k] && (l.face >= 0 && flat.some(m => FACE[m] === l.face) ? FACE[n] === l.face : total[n][k])).map(l => k === 'across' ? VIEWS[n].right[l.axis] * l.v - views[n].box[0] : l.v - views[n].box[1]);
  const under = n => n === long && lying && steps.length + below.length ? (big ? 9 : 7.5) : 0; // yatan milde kademe çapları görünüşün altına yazılır
  // Yer ölçüleri: üstte soldan, solda alttan uzaklık. tall: yazılara ayrılan pay.
  const spots2 = Object.fromEntries(flat.map(n => {
    const v = views[n], x = !dims ? [] : n === long && lying && levels ? levels.map(l => alongAxis(l) - v.box[0]).sort((a, b) => a - b) : round ? [0] : places(v, 0, stairs(n, 'across')), y = !dims ? [] : n === long && !lying && levels ? levels.map(l => l - v.box[1]) : round ? [0] : places(v, 1, stairs(n, 'down'));
    const tall = l => l.length > 1 ? 6 + Math.max(...l.map(p => width(num(+p.toFixed(3)), ts))) : 0;
    return [n, { x, y, tx: tall(x), ty: tall(y), chain: n === long && !!levels && !round.loose, plain: round ? null : [places(v, 0), places(v, 1)] }];
  }));
  const blockBox = [frame.x1 - block.w, frame.y0, frame.x1, frame.y0 + block.h];
  const spacing = ts + 1.8, away = big ? 10 : 8;

  // Izgara: ön ve üst aynı sütunda, ön ve sol aynı satırda.
  const cols = [flat.filter(n => n !== 'left'), flat.filter(n => n === 'left')].filter(c => c.length);
  const rows = [flat.filter(n => n !== 'top'), flat.filter(n => n === 'top')].filter(r => r.length);
  const span = (list, k, axis) => list.reduce((m, n) => {
    const length = size(views[n])[axis] * k, extra = Math.max(0, (notes[n].length * spacing - size(views[n])[1] * k) / 2);
    const before = axis ? label + 2 + Math.max(extra, under(n)) : (total[n].down ? away + ts + 1 : 3) + spots2[n].ty; // alt ya da sol pay
    const after = axis ? Math.max(extra, (total[n].across ? away + ts + 1 : 3) + spots2[n].tx) : notes[n].length ? 9 + Math.max(...notes[n].map(h => width(h.text, ts))) : 3;
    return { before: Math.max(m.before, before), length: Math.max(m.length, length), after: Math.max(m.after, after) };
  }, { before: 0, length: 0, after: 0 });
  const sum = list => list.reduce((n, s) => n + s.before + s.length + s.after, 0) + gap * Math.max(0, list.length - 1);

  const place = ([up, down], [spread, across, above], strict) => {
    const k = up / down, C = cols.map(c => span(c, k, 0)), R = rows.map(r => span(r, k, 1)), at = {}, boxes = [];
    const freeW = frame.x1 - frame.x0 - 2 * pad - sum(C), freeH = frame.y1 - frame.y0 - 2 * pad - sum(R);
    if (freeW < 0 || freeH < 0) return null;
    const gx = cols.length > 1 ? freeW * spread : 0, gy = rows.length > 1 ? freeH * spread : 0;
    let x = frame.x0 + pad + (freeW - gx) * across;
    const xs = C.map(c => { const v = x + c.before; x = v + c.length + c.after + gap + gx; return v; });
    let y = frame.y1 - pad - (freeH - gy) * above;
    const ys = R.map(r => { const v = y - r.after - r.length; y = v - r.before - gap - gy; return v; });
    for (const n of flat) {
      const c = cols.findIndex(l => l.includes(n)), r = rows.findIndex(l => l.includes(n));
      at[n] = [xs[c], ys[r]];
      boxes.push([xs[c] - C[c].before, ys[r] - R[r].before, xs[c] + C[c].length + C[c].after, ys[r] + R[r].length + R[r].after]);
    }
    if (boxes.some(b => hits(b, blockBox))) return null; // antete binmesin
    const plan = { k, scale: `${up}:${down}`, at };
    if (!iso) return plan;
    // İzometrik: boş kalan yerlerden 1:2'nin, olmazsa sığan en büyük ölçeğin bulunduğu yere konur.
    const [iw, ih] = size(iso), inner = [frame.x0 + 4, frame.y0 + 4, frame.x1 - 4, frame.y1 - 4], top = blockBox[3] + 3, colEnd = boxes.length ? Math.min(...boxes.map(b => b[2])) + 3 : inner[0];
    const end = boxes.length ? Math.max(...boxes.map(b => b[2])) + 3 : inner[0], low = boxes.length ? Math.min(...boxes.map(b => b[1])) - 3 : inner[3], rowEnd = boxes.length ? Math.max(...boxes.map(b => b[1])) - 3 : inner[3];
    const cells = [[colEnd, top, inner[2], rowEnd], [end, top, inner[2], inner[3]], [inner[0], top, inner[2], low], [inner[0], inner[1], blockBox[0] - 3, low]].filter(c => c[2] > c[0] && c[3] > c[1] && !boxes.some(b => hits(b, c)));
    for (const s of ISO_SCALES) {
      const q = s[0] / s[1], cell = cells.find(c => iw * q <= c[2] - c[0] && ih * q + label <= c[3] - c[1]);
      if (cell) return strict && q < 0.5 && q < k / 5.1 ? null : { ...plan, cell, isoScale: s };
    }
    return null;
  };
  const spots = [[0.45, 0.5, 0.5], [0.45, 0.15, 0.15], [0, 0.5, 0.2], [0, 0, 0]];
  const best = (s, strict) => spots.map(p => place(s, p, strict)).filter(Boolean).reduce((a, b) => !a || (b.isoScale && b.isoScale[0] / b.isoScale[1] > a.isoScale[0] / a.isoScale[1]) ? b : a, null);
  const plan = scale ? best(scale, false) : SCALES.reduce((found, s) => found || best(s, true), null);
  if (!plan) throw new Error('sığmadı');

  const items = [], line = (pts, w, dash) => items.push({ pts, w, dash }), text = (s, x, y, size, anchor = 0, turn = false) => items.push({ text: s, x: x - (turn ? 0 : width(s, size) * anchor), y: y - (turn ? width(s, size) * anchor : 0), size, turn });
  const pen = big ? { edge: 0.5, thin: 0.25, fine: 0.18 } : { edge: 0.35, thin: 0.2, fine: 0.13 };
  const HIDDEN = big ? [3, 1.5] : [2, 1], AXIS = big ? [8, 1.5, 1, 1.5] : [5, 1, 0.7, 1], tip = big ? 3 : 2.4;
  const arrow = ([x, y], [dx, dy]) => items.push({ fill: [[x, y], [x - dx * tip - dy * tip / 6, y - dy * tip + dx * tip / 6], [x - dx * tip + dy * tip / 6, y - dy * tip - dx * tip / 6]] }); // uç (x, y), yön (dx, dy)
  // Milin ekseni: yandan bakışta boydan boya çizgi, karşıdan bakışta artı.
  const centre = v => {
    const n = flat.find(n => views[n] === v);
    if (!n) return null;
    const c = middle(n), { box } = v, i = DIMS[n].across === round.axis ? 1 : 0, m = c || [dot(round.center, VIEWS[n].right), dot(round.center, cross(VIEWS[n].to, VIEWS[n].right))];
    return Object.assign(c ? [[box[0], c[1]], [box[2], c[1]]] : i ? [[box[0], m[1]], [box[2], m[1]]] : [[m[0], box[1]], [m[0], box[3]]], { cross: !!c, side: i, mid: m });
  };
  const put = (v, x, y, k, name, drop = 0) => {
    const at = ([a, b]) => [x + (a - v.box[0]) * k, y + (b - v.box[1]) * k];
    const own = round && centre(v);
    if (own) {
      const o = big ? 3 : 2, [p, q] = own.map(at), across = (q[0] - p[0]) ** 2 > (q[1] - p[1]) ** 2;
      line([across ? [p[0] - o, p[1]] : [p[0], p[1] - o], across ? [q[0] + o, q[1]] : [q[0], q[1] + o]], pen.fine, AXIS);
      if (own.cross) line([[(p[0] + q[0]) / 2, p[1] - round.r * k - o], [(p[0] + q[0]) / 2, p[1] + round.r * k + o]], pen.fine, AXIS);
    }
    for (const a of v.axes) {
      if (own && (a.c ? own.cross && Math.hypot(a.c[0] - own.mid[0], a.c[1] - own.mid[1]) < 0.01 : !own.cross && [a.a, a.b].every(p => Math.abs(p[own.side] - own.mid[own.side]) < 0.01))) continue; // milin kendi ekseni çizildi
      const o = big ? 3 : 2;
      if (a.c) {
        const [cx, cy] = at(a.c), r = a.r * k + Math.min(o, a.r * k * 0.6 + 0.6);
        if (a.r * k < 0.6) continue;
        const dash = r > 7 ? AXIS : null;
        line([[cx - r, cy], [cx + r, cy]], pen.fine, dash); line([[cx, cy - r], [cx, cy + r]], pen.fine, dash);
      } else {
        const p = at(a.a), q = at(a.b), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = [(q[0] - p[0]) / n * o, (q[1] - p[1]) / n * o];
        line([[p[0] - d[0], p[1] - d[1]], [q[0] + d[0], q[1] + d[1]]], pen.fine, AXIS);
      }
    }
    for (const l of v.hidden) line(l.map(at), pen.thin, HIDDEN);
    for (const l of v.smooth) line(l.map(at), pen.fine);
    for (const l of v.visible) line(l.map(at), pen.edge);
    text(name, x + (v.box[2] - v.box[0]) * k / 2, y - label - drop + (big ? 1.5 : 1.2), ts, 0.5);
    return at;
  };
  const { k } = plan;
  // Genel boyut: a ve b ölçülen uçlar, at ölçü çizgisinin yeri
  const across = (a, b, y, at, value, sign = '', gap = 1) => {
    for (const x of [a, b]) line([[x, y + gap], [x, at + 1.5]], pen.fine);
    const s = sign + num(value), mid = (a + b) / 2;
    if (b - a > 2 * tip + 2) { line([[a, at], [b, at]], pen.fine); arrow([a, at], [-1, 0]); arrow([b, at], [1, 0]); }
    else { line([[a - tip * 2, at], [b + tip * 2, at]], pen.fine); arrow([a, at], [1, 0]); arrow([b, at], [-1, 0]); }
    text(s, mid, at + 0.9, ts, 0.5);
  };
  const downward = (a, b, x, at, value, sign = '', gap = 1) => {
    for (const y of [a, b]) line([[x - gap, y], [at - 1.5, y]], pen.fine);
    if (b - a > 2 * tip + 2) { line([[at, a], [at, b]], pen.fine); arrow([at, a], [0, -1]); arrow([at, b], [0, 1]); }
    else { line([[at, a - tip * 2], [at, b + tip * 2]], pen.fine); arrow([at, a], [0, 1]); arrow([at, b], [0, -1]); }
    text(sign + num(value), at - 0.9, (a + b) / 2, ts, 0.5, true);
  };
  // Yer ölçüleri. chain: milin kademe boyları art arda; sığmazsa hepsi baştan ölçülür.
  let crowded = false;
  const ruler = (list, from, edge, depth, upright, chain, length, plain) => { // upright: üst kenarda, değilse sol kenarda
    const at = list.map(p => from + p * k), point = (a, b) => upright ? [a, b] : [b, a], dir = upright ? 1 : -1;
    if (chain && list.every((p, i) => !i || (p - list[i - 1]) * k > Math.max(width(num(+(p - list[i - 1]).toFixed(3)), ts) + 2, 2 * tip + 2))) {
      for (let i = 1; i < at.length; i++) (upright ? across : downward)(at[i - 1], at[i], edge, edge + dir * away * 0.8, +(list[i] - list[i - 1]).toFixed(3));
      return true;
    }
    const spread = apart(at, ts + 0.9, from - 3, from + length * k + 3);
    if (!spread) { crowded = true; return plain && plain.length < list.length && plain.length > 1 ? ruler(plain, from, edge, depth, upright, false, length) : undefined; } // sığmazsa yalnız delik ve cep yerleri
    list.forEach((p, i) => {
      const s = num(+p.toFixed(3)), foot = edge + dir * 1, bend = edge + dir * 2.2, head = edge + dir * 4.2;
      line([point(at[i], foot), point(at[i], bend), point(spread[i], head)], pen.fine);
      if (upright) text(s, spread[i] + ts * 0.36, head + 0.8, ts, 0, true); else text(s, head - 0.8, spread[i] - ts * 0.36, ts, 1);
    });
  };
  for (const n of flat) {
    const v = views[n], [x, y] = plan.at[n], [w, h] = size(v).map(l => l * k), at = put(v, x, y, k, t(NAMES[n]), under(n)), near = spots2[n];
    const chained = [near.tx && ruler(near.x, x, y + h, near.tx, true, near.chain, v.box[2] - v.box[0], near.plain?.[0]), near.ty && ruler(near.y, y, x, near.ty, false, near.chain, v.box[3] - v.box[1], near.plain?.[1])];
    if (total[n].across) across(x, x + w, y + h, y + h + away + near.tx, total[n].across, turned.has(`${n}/across`) ? 'Ø' : '', chained[0] ? 1 : near.tx + 1);
    if (total[n].down) downward(y, y + h, x, x - away - near.ty, total[n].down, turned.has(`${n}/down`) ? 'Ø' : '', chained[1] ? 1 : near.ty + 1);
    if (under(n)) {
      const list = steps.map(s => ({ s: 'Ø' + num(s.r * 2), p: at([(alongAxis(s.from) + alongAxis(s.to)) / 2, rim(s.r)]) })).concat(below.map(o => ({ s: o.s, p: at(o.low) }))).sort((a, b) => a.p[0] - b.p[0]), tx = abreast(list.map(o => [o.p[0], width(o.s, ts) + 2]), x - 8, x + w + 8);
      if (!tx) crowded = true;
      else list.forEach((o, i) => { const base = y - under(n) + ts; line([o.p, [o.p[0], y - 1.2], [tx[i], base + 0.2]], pen.fine); arrow(o.p, [0, 1]); text(o.s, tx[i], base - ts, ts, 0.5); });
    }
    // delik yazıları: sağda alt alta, çizgiler kesişmeyecek sırayla
    const list = notes[n].map(o => ({ ...o, c: at(o.at.c), r: o.at.r * k })).sort((a, b) => b.c[1] - a.c[1]), tx = x + w + 8, ex = tx - 1;
    const ty = [];
    list.forEach((o, i) => { ty[i] = Math.min(o.c[1], i ? ty[i - 1] - spacing : Infinity); });
    const slip = list.length ? Math.max(Math.min(0, y + h - ty[0]), Math.min(y - ty.at(-1), y + h + Math.max(0, (list.length * spacing - h) / 2) - ty[0])) : 0;
    if (slip > 0 || ty[0] > y + h) ty.forEach((_, i) => { ty[i] += slip; });
    const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const clash = (a, i, b, j) => { const p = [ex - 2.5, ty[i]], q = [ex - 2.5, ty[j]]; return side(a.c, p, b.c) * side(a.c, p, q) < 0 && side(b.c, q, a.c) * side(b.c, q, p) < 0; };
    for (let pass = 0; pass < 12; pass++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (clash(list[i], i, list[j], j)) [list[i], list[j]] = [list[j], list[i]];
    list.forEach((o, i) => {
      const e = [ex - 2.5, ty[i]], n = Math.hypot(e[0] - o.c[0], e[1] - o.c[1]) || 1, d = [(o.c[0] - e[0]) / n, (o.c[1] - e[1]) / n], p = [o.c[0] - d[0] * o.r, o.c[1] - d[1] * o.r];
      line([p, e, [ex, ty[i]]], pen.fine);
      arrow(p, d);
      text(o.text, tx, ty[i] - ts * 0.35, ts);
    });
  }
  if (iso) {
    const c = plan.cell, q = plan.isoScale[0] / plan.isoScale[1], [iw, ih] = size(iso).map(l => l * q);
    put(iso, (c[0] + c[2] - iw) / 2, (c[1] + c[3] - ih + label) / 2, q, plan.isoScale.join(':') === plan.scale ? t('İzometrik') : t('İzometrik ({olcek})', { olcek: plan.isoScale.join(':') }));
  }
  // çerçeve ve antet
  const rect = (x0, y0, x1, y1, w) => line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], w);
  rect(frame.x0, frame.y0, frame.x1, frame.y1, 0.5);
  const bx = frame.x1 - block.w, by = frame.y0;
  items.push({ clear: [bx, by, block.w, block.h] });
  rect(bx, by, frame.x1, by + block.h, 0.5);
  const cell = (x, y, w, h, title, value, size = 3.5) => {
    rect(bx + x, by + y, bx + x + w, by + y + h, 0.25);
    text(t(title), bx + x + 1.5, by + y + h - 3.2, 2.1);
    text(clip(value, size, w - 3), bx + x + 1.5, by + y + 2, size);
  };
  // Uzun ad önce küçülür, sığmazsa iki satıra bölünür.
  const named = (x, y, w, h, title, value, sizes) => {
    const room = w - 3, size = sizes.find(s => width(value, s) <= room);
    if (size) return cell(x, y, w, h, title, value, size);
    const last = sizes.at(-1), chars = [...value];
    let n = chars.length;
    while (n > 1 && width(chars.slice(0, n).join(''), last) > room) n--;
    if (h < 12) return cell(x, y, w, h, title, value, last);
    const at = chars.slice(0, n).join('').search(/[\s_-][^\s_-]*$/) + 1, cut = at > n * 0.4 ? at : n; // tire ya da boşluktan sonra bölünür
    cell(x, y, w, h, title, chars.slice(cut).join(''), last);
    text(chars.slice(0, cut).join(''), bx + x + 1.5, by + y + 2 + last * 1.15, last);
  };
  // Firma bilgisi varsa parça adının sağında kendi hücresini alır; antet büyümez, resme kalan yer değişmez.
  const { firm } = info, side = firm ? 46 : 0;
  if (firm) {
    const fx = bx + 110 - side, lines = [firm.name && [firm.name, 3], ...firm.lines.slice(-2).map(s => [s, 2])].filter(Boolean).slice(0, firm.logo ? 2 : 3), high = lines.reduce((h, l) => h + l[1] * 1.35, 0);
    rect(fx, by + 10, fx + side, by + 31, 0.25);
    if (firm.logo) { const [w, h] = fitted(firm.logo, side - 4, 18 - high); items.push({ image: firm.logo, x: fx + (side - w) / 2, y: by + 11.5 + high + (18 - high - h) / 2, w, h }); }
    let y = by + (firm.logo ? 11 + high : 20.5 + high / 2);
    for (const [s, size] of lines) { y -= size * 1.35; const short = clip(s, size, side - 3); text(short, fx + side / 2, y + size * 0.35, size, 0.5); }
  }
  named(0, 19, 110 - side, 12, 'Parça adı', info.name, [5, 4.3, 3.6, 3]);
  cell(110, 19, 30, 12, 'Ölçek', plan.scale, 5);
  cell(140, 19, 30, 12, 'Kâğıt boyutu', paper, 5);
  named(0, 10, 110 - side, 9, 'Dosya', info.file, [3.5, 3, 2.5, 2.1]);
  cell(110, 10, 30, 9, 'Tarih', info.date);
  cell(140, 10, 30, 9, 'Birim', 'mm');
  named(0, 0, 47, 10, 'Dış ölçü (X × Y × Z)', info.size.map(num).join(' × '), [3.5, 3, 2.5, 2.1]);
  named(47, 0, 33, 10, 'Malzeme', info.material || '', [3.5, 3, 2.5, 2.1]);
  named(80, 0, 22, 10, 'Ağırlık', info.weight || '', [3.5, 3, 2.5, 2.1]);
  cell(102, 0, 38, 10, 'Not', '');
  text(clip(t('Otomatik taslak.'), 2.5, 35), bx + 103.5, by + 4.2, 2.5); text(clip(t('Üretim öncesi doğrulayın.'), 2.5, 35), bx + 103.5, by + 1.4, 2.5);
  // birinci açı işareti: kesik koni ve soldan görünüşü
  rect(bx + 140, by, bx + 170, by + 10, 0.25);
  const sx = bx + 147, sy = by + 5;
  line([[sx, sy - 1.6], [sx + 6, sy - 3], [sx + 6, sy + 3], [sx, sy + 1.6], [sx, sy - 1.6]], 0.3);
  for (const r of [1.6, 3]) line(Array.from({ length: 49 }, (_, i) => [sx + 13 + r * Math.cos(i * Math.PI / 24), sy + r * Math.sin(i * Math.PI / 24)]), 0.3);
  line([[sx - 1.5, sy], [sx + 7.5, sy]], 0.13, [2, 0.6, 0.5, 0.6]); line([[sx + 8.8, sy], [sx + 17.2, sy]], 0.13, [2, 0.6, 0.5, 0.6]); line([[sx + 13, sy - 4.2], [sx + 13, sy + 4.2]], 0.13, [2, 0.6, 0.5, 0.6]);
  return { width: W, height: H, items, scale: plan.scale, isoScale: iso ? plan.isoScale.join(':') : '', crowded, omitted, title: info.name };
}

/* ---------- firma ---------- */
// Logoyu verilen kutuya oranını bozmadan sığdırır.
const fitted = (logo, w, h) => { const k = Math.min(w / logo.w, h / logo.h); return [logo.w * k, logo.h * k]; };
// Sayfa başına firma bilgisi: solda logo, yanında ad ve satırlar, altında çizgi. top: üst kenar.
export function heading({ name, lines, logo }, x0, x1, top) {
  const items = [], [lw, lh] = logo ? fitted(logo, 52, 18) : [0, 0], x = x0 + (logo ? lw + 5 : 0), room = x1 - x;
  let y = top;
  if (name) { items.push({ text: clip(name, 4.6, room), x, y: y - 4.2, size: 4.6 }); y -= 6.4; }
  for (const s of lines) {
    let left = s;
    for (let row = 0; left && row < 2; row++) { // uzun adres en çok iki satır
      let cut = left.length;
      while (cut > 1 && width(left.slice(0, cut), 2.8) > room) cut--;
      if (cut < left.length && !row) cut = left.lastIndexOf(' ', cut) > 0 ? left.lastIndexOf(' ', cut) : cut;
      items.push({ text: row ? clip(left, 2.8, room) : left.slice(0, cut).trim(), x, y: y - 2.8, size: 2.8 });
      y -= 3.9; left = left.slice(cut).trim();
    }
  }
  const height = Math.max(top - y, lh) + 2.5;
  if (logo) items.push({ image: logo, x: x0, y: top - lh, w: lw, h: lh });
  items.push({ pts: [[x0, top - height], [x1, top - height]], w: 0.35 });
  return { items, height };
}

/* ---------- önizleme ---------- */
export const fontFace = () => new FontFace('StepResim', Uint8Array.from(atob(FONT.data), c => c.charCodeAt(0)));
export function svg({ width: W, height: H, items }) {
  const f = v => Math.round(v * 100) / 100, path = pts => pts.map(([x, y], n) => `${n ? 'L' : 'M'}${f(x)} ${f(H - y)}`).join('');
  const safe = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), out = [], strokes = new Map();
  const flush = () => { for (const [k, d] of strokes) out.push(`<path d="${d.join('')}" ${k}/>`); strokes.clear(); };
  for (const i of items) {
    if (i.pts) { const k = `stroke-width="${i.w}"${i.dash ? ` stroke-dasharray="${i.dash.join(' ')}"` : ''}`; strokes.set(k, [...(strokes.get(k) || []), path(i.pts)]); continue; }
    if (i.image) { flush(); out.push(`<image x="${f(i.x)}" y="${f(H - i.y - i.h)}" width="${f(i.w)}" height="${f(i.h)}" href="data:image/jpeg;base64,${i.image.data}"/>`); continue; }
    if (i.clear) { flush(); const [x, y, w, h] = i.clear; out.push(`<rect x="${x}" y="${H - y - h}" width="${w}" height="${h}" fill="#fff" stroke="none"/>`); }
    if (i.fill) out.push(`<path d="${path(i.fill)}Z" fill="#000" stroke="none"/>`);
    if (i.text !== undefined) out.push(`<text ${i.turn ? `transform="translate(${f(i.x)} ${f(H - i.y)}) rotate(-90)"` : `x="${f(i.x)}" y="${f(H - i.y)}"`} font-size="${i.size}">${safe(i.text)}</text>`);
  }
  flush();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" font-family="StepResim,Arial,sans-serif"><rect width="${W}" height="${H}" fill="#fff" stroke="none"/><g>${out.join('')}</g></svg>`.replaceAll('<text ', '<text fill="#000" stroke="none" ');
}

/* ---------- PDF ---------- */
async function deflate(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
// page: tek sayfa ya da sayfa listesi
export async function pdf(page) {
  const MM = 72 / 25.4, f = v => (Math.round(v * 1000) / 1000).toString(), latin = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const pages = [page].flat(), used = new Map(), images = []; // images: sayfalardaki resimler, aynısı bir kez yazılır
  const drawn = pages.map(page => {
    const ops = [`${f(MM)} 0 0 ${f(MM)} 0 0 cm 1 J 1 j`];
    let state = '';
    for (const i of page.items) {
      if (i.image) {
        let n = images.findIndex(m => m.data === i.image.data);
        if (n < 0) n = images.push(i.image) - 1;
        ops.push(`q ${f(i.w)} 0 0 ${f(i.h)} ${f(i.x)} ${f(i.y)} cm /I${n} Do Q`);
        continue;
      }
      if (i.clear) { ops.push(`1 g ${i.clear.map(f).join(' ')} re f 0 g`); continue; }
      if (i.text !== undefined) {
        const hex = [...i.text].map(c => { const g = FONT.glyphs[c] || FONT.glyphs['?']; used.set(g[0], [c, g[1]]); return g[0].toString(16).padStart(4, '0'); }).join('');
        ops.push(`BT /F ${f(i.size)} Tf ${i.turn ? '0 1 -1 0' : '1 0 0 1'} ${f(i.x)} ${f(i.y)} Tm <${hex}> Tj ET`);
        continue;
      }
      if (i.fill) { ops.push(i.fill.map(([x, y], n) => `${f(x)} ${f(y)} ${n ? 'l' : 'm'}`).join(' ') + ' f'); continue; }
      const s = `${f(i.w)} w [${(i.dash || []).map(f).join(' ')}] 0 d ${i.dash ? 0 : 1} J`;
      if (s !== state) ops.push(state = s);
      ops.push(i.pts.map(([x, y], n) => `${f(x)} ${f(y)} ${n ? 'l' : 'm'}`).join(' ') + ' S');
    }
    return latin(ops.join('\n'));
  });
  const utf16 = s => '<FEFF' + [...s].flatMap(c => c.length > 1 ? [c.charCodeAt(0), c.charCodeAt(1)] : [c.charCodeAt(0)]).map(n => n.toString(16).padStart(4, '0')).join('') + '>';
  const glyphs = [...used].sort((a, b) => a[0] - b[0]), hex4 = n => n.toString(16).padStart(4, '0');
  const chunks = []; // ToUnicode: metin seçilip aranabilsin
  for (let i = 0; i < glyphs.length; i += 100) { const g = glyphs.slice(i, i + 100); chunks.push(`${g.length} beginbfchar\n${g.map(([id, [c]]) => `<${hex4(id)}> <${hex4(c.charCodeAt(0))}>`).join('\n')}\nendbfchar`); }
  const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /R def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${chunks.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`;
  const font = Uint8Array.from(atob(FONT.data), c => c.charCodeAt(0));
  const stream = async (bytes, extra = '') => { const z = await deflate(bytes); return [`<< /Length ${z.length} /Filter /FlateDecode ${extra}>>\nstream\n`, z, '\nendstream']; };
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    [`<< /Type /Pages /Kids [${pages.map((_, i) => `${9 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`],
    ['<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+StepResim /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 7 0 R >>'],
    [`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /AAAAAA+StepResim /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /CIDToGIDMap /Identity /DW 500 /W [${glyphs.map(([id, [, w]]) => `${id} [${w}]`).join(' ')}] >>`],
    [`<< /Type /FontDescriptor /FontName /AAAAAA+StepResim /Flags 4 /FontBBox [${FONT.box.join(' ')}] /ItalicAngle 0 /Ascent ${FONT.ascent} /Descent ${FONT.descent} /CapHeight 729 /StemV 80 /FontFile2 6 0 R >>`],
    await stream(font, `/Length1 ${font.length} `),
    await stream(latin(cmap)),
    [`<< /Title ${utf16(pages[0].title)} /Producer (STEP goruntuleyici) >>`],
  ];
  const pictures = images.length ? ` /XObject << ${images.map((_, n) => `/I${n} ${9 + pages.length * 2 + n} 0 R`).join(' ')} >>` : '';
  for (const [i, p] of pages.entries()) objects.push( // 9'dan başlar: sayfa ve içeriği
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.width * MM)} ${f(p.height * MM)}] /Contents ${10 + i * 2} 0 R /Resources << /Font << /F 3 0 R >>${pictures} >> >>`],
    await stream(drawn[i]),
  );
  for (const m of images) { const jpeg = latin(atob(m.data)); objects.push([`<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream']); }
  const out = [latin('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n')], at = [];
  let length = out[0].length;
  const push = p => { const b = typeof p === 'string' ? latin(p) : p; out.push(b); length += b.length; };
  objects.forEach((o, i) => { at.push(length); push(`${i + 1} 0 obj\n`); o.forEach(push); push('\nendobj\n'); });
  const start = length;
  push(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map(a => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length + 1} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(out, { type: 'application/pdf' });
}
