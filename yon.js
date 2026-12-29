// Parçanın kendi yönü: eğik modellenmiş parçanın gerçek dış ölçüsü, eksenlere değil parçaya paralel kutudan alınır.
import { surfaceOf } from './yuzey.js?v=1';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
const SAME = 1 - 1e-7, SQUARE = 1e-5, STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const volume = b => (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);

// axes: parçanın X, Y, Z yönleri (dosyanın eksenlerinde). Nokta kutunun eksenlerine böyle geçer: [p·X, p·Y, p·Z]
export const matrix = axes => axes.flatMap(a => [...a, 0]);
const EMPTY = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
export const join = (a, b) => a.map((v, i) => i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i]));
const inside = (a, b, slack) => a.every((v, i) => i < 3 ? v - slack >= b[i] : v + slack <= b[i]);
function measured(kernel, shape, axes, options) {
  const placed = axes ? kernel.located(shape, matrix(axes)) : shape, b = kernel.getBoundingBox(placed, options);
  if (axes) kernel.release(placed);
  return [b.xmin, b.ymin, b.zmin, b.xmax, b.ymax, b.zmax];
}
// Kesin kutu yüzey yüzey bulunur. Eğri yüzeylerin kesin kutusu uzun sürer: üçgenlerine göre kutunun iyice içinde kalanlar atlanır.
const QUICK = new Set(['plane', 'cylinder', 'cone', 'extrusion']);
function exactBox(kernel, { shape, faces, loose }, axes) {
  if (!faces?.length || loose) return measured(kernel, shape, axes, { precise: true });
  const curved = [];
  let out = EMPTY, seen = EMPTY;
  for (const { face } of faces) {
    const near = measured(kernel, face, axes, { precise: false, useTriangulation: true });
    seen = join(seen, near);
    if (QUICK.has(kernel.surfaceType(face))) out = join(out, measured(kernel, face, axes, { precise: true })); else curved.push({ face, near });
  }
  const slack = Math.hypot(...[0, 1, 2].map(i => seen[i + 3] - seen[i])) * 0.01; // üçgenlerin yüzeyden sapma payının beş katı
  for (const { face, near } of curved) if (!inside(near, out, slack)) out = join(out, measured(kernel, face, axes, { precise: true }));
  return out;
}
export function boxOf(kernel, bodies, axes = null, precise = true) {
  return bodies.map(b => precise ? exactBox(kernel, b, axes) : measured(kernel, b.shape, axes, { precise })).reduce(join, EMPTY);
}
// Düz yüzeylerin dik yönleri ve silindirlerin eksenleri, alanlarıyla. Büyükten küçüğe.
function directions(kernel, bodies) {
  const found = [], list = bodies.flatMap(b => b.faces || kernel.getSubShapes(b.shape, 'face').map(face => ({ face, area: kernel.getSurfaceArea(face) })));
  const total = list.reduce((n, f) => n + f.area, 0);
  for (const { face: f, area, known } of list) {
    if (area < total * 1e-5) continue;
    const { kind: type, data } = known || surfaceOf(kernel, f);
    if (type === 'plane' || type === 'cylinder' || (type === 'cone' || type === 'torus') && data?.axis) {
      const d = unit(arr(type === 'plane' ? data.normal : data.axis)), old = found.find(o => Math.abs(dot(o.d, d)) > SAME);
      if (old) old.area += area; else found.push({ d, area });
    }
  }
  if (!bodies[0].faces) for (const { face } of list) kernel.release(face);
  return { found: found.sort((a, b) => b.area - a.area), total };
}
// Üç yönü X, Y, Z'ye en yakın olacak sırayla ve sağ el kuralıyla dizer.
function settle(axes) {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], near = o => o.reduce((n, a, i) => n + Math.abs(axes[a][i]), 0);
  const out = orders.reduce((a, b) => near(b) > near(a) + 1e-9 ? b : a).map((a, i) => axes[a][i] < 0 ? axes[a].map(v => -v) : axes[a]);
  if (dot(cross(out[0], out[1]), out[2]) < 0) { const i = [0, 1, 2].reduce((a, b) => out[b][b] < out[a][a] ? b : a); out[i] = out[i].map(v => -v); }
  return out;
}
// Bir yön belliyken ona dik düzlemde en dar dikdörtgenin yönü.
function around(points, d) {
  const u = unit(cross(d, Math.abs(d[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u);
  const flat = points.map(p => [dot(p, u), dot(p, w)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const h = []; for (const p of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(flat), ...half([...flat].reverse())];
  let best = { size: Infinity, side: u };
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (n < 1e-9) return;
    const x = (b[0] - a[0]) / n, y = (b[1] - a[1]) / n;
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of hull) { const s = p[0] * x + p[1] * y, t = p[1] * x - p[0] * y; x0 = Math.min(x0, s); x1 = Math.max(x1, s); y0 = Math.min(y0, t); y1 = Math.max(y1, t); }
    if ((x1 - x0) * (y1 - y0) < best.size) best = { size: (x1 - x0) * (y1 - y0), side: u.map((v, k) => v * x + w[k] * y) };
  });
  let low = Infinity, high = -Infinity;
  for (const p of points) { const t = dot(p, d); low = Math.min(low, t); high = Math.max(high, t); }
  return { volume: best.size * (high - low), axes: [d, best.side, cross(d, best.side)] };
}
function sample(kernel, shapes) {
  const out = [];
  for (const s of shapes) {
    const b = kernel.getBoundingBox(s, { precise: false }), p = kernel.meshShape(s, { linearDeflection: Math.hypot(b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin) * 0.005 || 1, angularDeflection: 0.5 }).positions;
    const step = Math.max(1, Math.floor(p.length / 3 / 3000)) * 3;
    for (let i = 0; i < p.length; i += step) out.push([p[i], p[i + 1], p[i + 2]]);
  }
  return out;
}
// Düz yüzeyi ve silindiri olmayan parçada en küçük kutu denenerek aranır.
function smallest(points) {
  let best = { volume: Infinity };
  const seek = d => { const b = around(points, d); if (b.volume < best.volume) best = b; };
  for (let i = 0; i < 300; i++) { const z = 1 - (i + 0.5) / 300, r = Math.sqrt(1 - z * z), a = i * 2.399963; seek([r * Math.cos(a), r * Math.sin(a), z]); }
  for (let step = 0.06; step > 0.0005; step *= 0.6) { const [d, u, w] = best.axes; for (let i = 0; i < 8; i++) seek(unit(d.map((v, k) => v + step * (Math.cos(i * Math.PI / 4) * u[k] + Math.sin(i * Math.PI / 4) * w[k])))); }
  return best.axes;
}

// bodies: [{ shape, box?, faces?: [{ face, area }], loose? }]; box ve faces önceden biliniyorsa yeniden hesaplanmaz.
// loose: şekilde hiçbir yüzeye ait olmayan çizgi ya da nokta var.
// { axes, box, turned: dosya eksenlerinden farklı mı, sure: yön yüzeylerden mi bulundu }
export function orient(kernel, bodies) {
  const shapes = bodies.map(b => b.shape), known = bodies.every(b => b.box) && bodies.map(b => b.box).reduce(join);
  const plain = { axes: STRAIGHT, box: known || boxOf(kernel, bodies), turned: false, sure: true }, { found, total } = directions(kernel, bodies);
  const along = axes => found.filter(o => axes.some(a => Math.abs(dot(a, o.d)) > SAME)), sum = list => list.reduce((n, o) => n + o.area, 0);
  const use = (axes, sure) => { const settled = settle(axes); return { axes: settled, box: boxOf(kernel, bodies, settled), turned: true, sure }; };
  const smaller = (axes, ratio) => volume(boxOf(kernel, bodies, axes, false)) < volume(boxOf(kernel, bodies, null, false)) * (ratio + 0.01); // kesin kutu uzun sürer, önce kabaca bakılır
  let best = null;
  for (const a of found.slice(0, 6)) for (const b of found.filter(o => Math.abs(dot(o.d, a.d)) < SQUARE).slice(0, 12)) {
    const y = unit(b.d.map((v, i) => v - a.d[i] * dot(a.d, b.d))), axes = [a.d, y, cross(a.d, y)], area = sum(along(axes));
    if (!best || area > best.area * (1 + 1e-6)) best = { axes, area };
  }
  // Tek yönü belli olan parça (mil, pul): ikinci yön en dar dikdörtgenden bulunur.
  if (!best && found.length && found[0].area > total * 0.12) {
    if (STRAIGHT.some(a => Math.abs(dot(a, found[0].d)) > SAME)) return plain;
    best = { axes: around(sample(kernel, shapes), found[0].d).axes, area: found[0].area };
  }
  if (best && best.area > total * 0.12) {
    // Dosyanın eksenleri de parçaya uyuyorsa dokunulmaz: yalnız yeni yönde kalan yüzey belirgin çoksa ve kutu küçülüyorsa döndürülür.
    const mine = along(best.axes), file = along(STRAIGHT), gained = sum(mine.filter(o => !file.includes(o))), lost = sum(file.filter(o => !mine.includes(o)));
    if (gained <= lost * 1.5 || gained < total * 0.001 || !smaller(best.axes, 0.999)) return plain;
    const turned = use(best.axes, true);
    return volume(turned.box) < volume(plain.box) * 0.999 ? turned : plain;
  }
  const axes = smallest(sample(kernel, shapes));
  if (!smaller(axes, 0.9)) return plain;
  const loose = use(axes, false);
  return volume(loose.box) < volume(plain.box) * 0.9 ? loose : plain;
}
