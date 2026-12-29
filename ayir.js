// Patlatılmış görünüm: montajın parçalarını birbirinden ayıran yerleri bulur.
// STEP dosyasında montaj sırası yoktur. Her parça, içinde ya da üstünde durduğu büyük parçaya göre X, Y, Z eksenlerinden birinde
// önünü en kısa yoldan açan yöne çekilir; o parçaya bağlı küçükler (cıvata, pim) onunla birlikte gider.
const AXES = [0, 1, 2], WAYS = AXES.flatMap(axis => [{ axis, sign: 1 }, { axis, sign: -1 }]);
const size = (b, i) => b[i + 3] - b[i];
const shared = (a, b, i) => Math.min(a[i + 3], b[i + 3]) - Math.max(a[i], b[i]);
const moved = (b, d) => b.map((v, i) => v + d[i % 3]);

// Mil, cıvata, pul: kesiti kareye yakın, boyu kesitinden belirgin farklı olan parça kendi ekseninde çekilir.
function shaft(b) {
  return AXES.find(i => { const [p, q] = AXES.filter(k => k !== i).map(k => size(b, k)); return Math.abs(p - q) <= 0.1 * Math.max(p, q) && (size(b, i) > 1.5 * Math.max(p, q) || size(b, i) < Math.min(p, q) / 1.5); });
}

// boxes: [x0, y0, z0, x1, y1, z1] listesi. Aynı sırayla, tam ayrıkken gidilecek yer: [dx, dy, dz]
// heads: başlı parçada (cıvata, flanşlı burç) baş tarafı: { axis, sign }. Böyle parça yalnız başının olduğu yöne çıkar.
export function spread(boxes, heads = []) {
  const whole = boxes.reduce((a, b) => a.map((v, i) => i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i])), [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  const long = Math.hypot(...AXES.map(i => size(whole, i))) || 1, gap = long * 0.08, thin = long * 1e-4;
  const bulk = b => AXES.reduce((n, i) => n * Math.max(size(b, i), thin), 1), middle = (b, i) => (b[i] + b[i + 3]) / 2;
  const order = boxes.map((_, i) => i).sort((a, b) => bulk(boxes[b]) - bulk(boxes[a]) || a - b), out = boxes.map(() => [0, 0, 0]), placed = [];
  for (const n of order) {
    const box = boxes[n];
    // Üstünde durduğu parça: kutusuyla en çok kesişen, eşitse en küçük olan.
    let host = null, most = 0;
    for (const p of placed) {
      const part = AXES.reduce((v, i) => v * Math.max(0, shared(box, boxes[p.n], i) + thin * 2) / (Math.max(size(box, i), thin) + thin * 2), 1);
      if (part > 1e-6 && part >= most - 0.05 && (host === null || part > most + 0.05 || bulk(boxes[p.n]) < bulk(boxes[host]))) { host = p.n; most = part; }
    }
    const from = host === null ? [0, 0, 0] : out[host], ground = host === null ? whole : boxes[host], own = shaft(box), head = heads[n];
    let best = null;
    for (const { axis, sign } of !placed.length ? [] : head ? [head] : WAYS) {
      const d = [...from];
      let hit = true;
      for (let turn = 0; hit && turn <= placed.length; turn++) {
        hit = false;
        const here = moved(box, d);
        for (const p of placed) if (AXES.every(i => shared(here, p.box, i) > (i === axis ? -gap * 0.99 : -thin))) { // birbirine değen parçalar da ayrılır
          d[axis] += sign > 0 ? p.box[axis + 3] + gap - here[axis] : p.box[axis] - gap - here[axis + 3];
          hit = true;
          break;
        }
      }
      const lean = (middle(box, axis) - middle(ground, axis)) / (size(ground, axis) / 2 || 1) * sign; // parçanın durduğu yana doğru çekmek daha doğaldır
      const cost = (Math.abs(d[axis] - from[axis]) + gap) * (1.6 - 0.6 * Math.max(-1, Math.min(1, lean))) * (axis === own ? 0.3 : 1);
      if (!best || cost < best.cost - thin) best = { cost, d };
    }
    if (best) out[n] = best.d;
    placed.push({ n, box: moved(box, out[n]) });
  }
  return out;
}

// Baş tarafını noktalardan bulur: iki uçtan birinde kesit belirgin genişse (en az 1,15 kat) o uç baştır. Yoksa null.
export function headOf(box, points) {
  const w = Math.max(...AXES.map(i => size(box, i)));
  for (const axis of AXES) {
    const [p, q] = AXES.filter(i => i !== axis), a = size(box, p), b = size(box, q), long = size(box, axis);
    if (Math.abs(a - b) > 0.1 * Math.max(a, b) || long < 0.25 * w || long < 1e-6) continue;
    const mid = [p, q].map(i => (box[i] + box[i + 3]) / 2), wide = [0, 0];
    for (const v of points()) {
      const at = (v[axis] - box[axis]) / long, r = Math.hypot(v[p] - mid[0], v[q] - mid[1]);
      if (at < 0.02) wide[0] = Math.max(wide[0], r); else if (at > 0.98) wide[1] = Math.max(wide[1], r);
    }
    const [low, high] = wide;
    if (Math.max(low, high) > 1.15 * Math.min(low, high) && Math.min(low, high) > 0) return { axis, sign: high > low ? 1 : -1 };
  }
  return null;
}
