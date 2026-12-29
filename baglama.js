// Parçanın kaç bağlamada işleneceği: her yüzeye takımın girebildiği yönler bulunur, hepsine yeten en az yön sayılır.
// Karşılıklı iki yön ayrı bağlamadır; boydan boya delik ve yanından işlenen duvar ek bağlama istemez.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], same = (a, b) => dot(a, b) > 0.9999;
const DEEP = 120, WIDE = 60, MOST = 6, SAMPLES = 6, CHAMFER = 8; // mm. DEEP: takımın yanıyla, iki yüzden işlenen duvarın en çok derinliği; WIDE: parçanın en geniş yönündeki yüzeylerde. CHAMFER: bundan dar eğik yüzey pahtır, ayrı yön istemez

// Bir yöne giden ışınların önü açık mı: üçgenler o yöne dik düzlemde ızgaraya dizilir.
function sight({ positions: p, indices: t }, d) {
  const a = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], k = dot(a, d), n = Math.hypot(...a.map((v, i) => v - k * d[i])), u = a.map((v, i) => (v - k * d[i]) / n);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], q = new Float64Array(p.length);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const at = [p[i], p[i + 1], p[i + 2]], x = q[i] = dot(at, u), y = q[i + 1] = dot(at, v);
    q[i + 2] = dot(at, d);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const N = Math.max(4, Math.min(96, Math.round(Math.sqrt(t.length / 6)))), sx = N / (x1 - x0 || 1), sy = N / (y1 - y0 || 1), cells = Array.from({ length: N * N }, () => []);
  const cell = (w, w0, s) => Math.max(0, Math.min(N - 1, Math.floor((w - w0) * s)));
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3];
    if (Math.abs((q[b] - q[a]) * (q[c + 1] - q[a + 1]) - (q[c] - q[a]) * (q[b + 1] - q[a + 1])) < 1e-9) continue; // ışına koşut
    const right = cell(Math.max(q[a], q[b], q[c]), x0, sx), top = cell(Math.max(q[a + 1], q[b + 1], q[c + 1]), y0, sy);
    for (let y = cell(Math.min(q[a + 1], q[b + 1], q[c + 1]), y0, sy); y <= top; y++) for (let x = cell(Math.min(q[a], q[b], q[c]), x0, sx); x <= right; x++) cells[y * N + x].push(a, b, c);
  }
  return at => {
    const x = dot(at, u), y = dot(at, v), z = dot(at, d);
    if (x < x0 || x > x1 || y < y0 || y > y1) return true;
    const list = cells[cell(y, y0, sy) * N + cell(x, x0, sx)];
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [list[i], list[i + 1], list[i + 2]], all = (q[b] - q[a]) * (q[c + 1] - q[a + 1]) - (q[c] - q[a]) * (q[b + 1] - q[a + 1]);
      const s = ((x - q[a]) * (q[c + 1] - q[a + 1]) - (q[c] - q[a]) * (y - q[a + 1])) / all, r = ((q[b] - q[a]) * (y - q[a + 1]) - (x - q[a]) * (q[b + 1] - q[a + 1])) / all;
      if (s >= 0 && r >= 0 && s + r <= 1 && q[a + 2] + s * (q[b + 2] - q[a + 2]) + r * (q[c + 2] - q[a + 2]) > z) return false;
    }
    return true;
  };
}

// Yüzeyin en büyük üçgenlerinden örnek noktalar, dışa bakan yönleriyle.
function samples({ positions: p, indices: t, faceGroups }, groups, lift) {
  const list = [];
  for (const g of groups) for (let i = faceGroups[g * 3], end = i + faceGroups[g * 3 + 1]; i < end; i += 3) {
    const [a, b, c] = [t[i], t[i + 1], t[i + 2]].map(k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]), e = b.map((v, k) => v - a[k]), h = c.map((v, k) => v - a[k]);
    const n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], size = Math.hypot(...n);
    if (size > 1e-12) list.push({ size, n: n.map(v => v / size), at: a.map((v, k) => (v + b[k] + c[k]) / 3), ends: [a, b, c] });
  }
  const ends = list.flatMap(s => s.ends);
  return { points: list.sort((a, b) => b.size - a.size).slice(0, SAMPLES).map(({ n, at }) => ({ n, at: at.map((v, k) => v + n[k] * lift) })), deep: d => { let low = Infinity, high = -Infinity; for (const e of ends) { const v = dot(e, d); low = Math.min(low, v); high = Math.max(high, v); } return high - low; } };
}

// Yüzeyin en uzun kenarı: dış kutusunun köşegeni kadar.
function longest({ positions: p, indices: t, faceGroups }, groups) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const g of groups) for (let i = faceGroups[g * 3], end = i + faceGroups[g * 3 + 1]; i < end; i++) for (let k = 0; k < 3; k++) { const v = p[t[i] * 3 + k]; low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }
  return groups.length ? Math.hypot(...high.map((v, k) => v - low[k])) : 0;
}

// need: her yüzeyin yönleri. Hepsine yeten en az yön sayısı; MOST'tan çoksa yaklaşık.
function fewest(need) {
  const sets = [...new Map(need.map(s => [s.join(), s])).values()].sort((a, b) => a.length - b.length);
  const cover = (picked, left) => {
    const open = sets.find(s => !s.some(d => picked.includes(d)));
    if (!open) return picked;
    if (!left) return null;
    for (const d of open) { const found = cover([...picked, d], left - 1); if (found) return found; }
    return null;
  };
  for (let n = 0; n < MOST; n++) { const found = cover([], n); if (found) return found; }
  const picked = []; // çok yönlü parça: her seferinde en çok yüzeyi açan yön
  for (let left = sets; left.length; left = left.filter(s => !s.includes(picked.at(-1)))) {
    const count = new Map();
    for (const s of left) for (const d of s) count.set(d, (count.get(d) || 0) + 1);
    picked.push([...count].sort((a, b) => b[1] - a[1])[0][0]);
  }
  return picked;
}

// faces: { n, kind, d, hole, area, side }: yüzey sırası, türü, düzlemin dışa bakan ya da silindirin eksen yönü, tam delik mi, alanı, torna dışında mı kaldığı.
// { all, side }: bütün yüzeyler ve yalnız torna dışında kalanlar için bağlama yönleri.
export function setups(mesh, faces) {
  const total = faces.reduce((s, f) => s + f.area, 0), planes = faces.filter(f => f.kind === 'plane'), groups = [];
  for (const f of planes) { const g = groups.find(g => Math.abs(dot(g.d, f.d)) > 0.9999); if (g) g.area += f.area; else groups.push({ d: f.d, area: f.area }); }
  const wide = groups.sort((a, b) => b.area - a.area)[0]?.d, big = f => f.area > total * 0.02 && f.area > CHAMFER * (f.long || 0), straight = f => Math.abs(dot(f.d, wide)) > 0.9999 || Math.abs(dot(f.d, wide)) < 0.01;
  const ways = [], add = d => { if (ways.length < 40 && !ways.some(w => same(w, d))) ways.push(d); };
  const parts = new Map();
  mesh.faceGroupsIndexed.forEach((f, g) => parts.set(f, [...(parts.get(f) || []), g]));
  for (const f of planes) f.long = longest(mesh, parts.get(f.n) || []);
  for (const f of faces) if (f.hole) { add(f.d); add(f.d.map(v => -v)); }
  for (const f of [...planes].sort((a, b) => b.area - a.area)) if (straight(f) || big(f)) add(f.d);
  if (!ways.length) return { all: [], side: [] };
  let span = 0;
  for (let i = 0; i < mesh.positions.length; i++) span = Math.max(span, Math.abs(mesh.positions[i] - mesh.positions[i % 3]));
  const lift = Math.max(0.005, span * 1e-4), open = [], all = [], side = [];
  for (const f of faces) {
    const { points, deep } = samples(mesh, parts.get(f.n) || [], lift);
    if (!points.length || !f.hole && f.area < total * (f.kind === 'plane' ? 0.002 : 0.005)) continue; // kırıntı yüzey ve küçük kavis komşusuyla birlikte işlenir
    const fits = d => {
      const c = f.d ? dot(f.d, d) : 0;
      if (f.kind === 'plane') { if (c < -0.01 || c > 0.01 && c < 0.999 && big(f)) return false; }
      else if (f.hole ? Math.abs(c) < 0.9999 : points.some(p => dot(p.n, d) < -0.1)) return false;
      const way = ways.indexOf(d), clear = open[way] ||= sight(mesh, d);
      return points.filter(p => clear(p.at)).length >= points.length * 0.6;
    };
    const can = ways.filter(fits), most = f.kind === 'plane' && Math.abs(dot(f.d, wide)) > 0.9999 ? WIDE : DEEP, near = can.filter(d => f.hole || dot(f.d || d, d) > 0.999 || deep(d) <= most);
    if (!can.length) continue; // takımın hiç giremediği yüzey bağlama sayısını değiştirmez
    const list = (near.length ? near : can).map(d => ways.indexOf(d));
    all.push(list);
    if (f.side) side.push(list);
  }
  return { all: fewest(all).map(i => ways[i]), side: fewest(side).map(i => ways[i]) };
}
