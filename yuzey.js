// Bazı CAD programları silindir, koni ve düzlemi serbest yüzey (spline) olarak yazar. Burada noktalarına ve diklerine bakılıp gerçek türü bulunur.
const arr = v => Array.isArray(v) ? v : [v.x, v.y, v.z], obj = ([x, y, z]) => ({ x, y, z });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k) => a.map((v, i) => v + b[i] * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = v => Math.hypot(...v), unit = v => { const n = len(v); return v.map(x => x / n); };
const KNOWN = ['plane', 'cylinder', 'cone', 'sphere', 'torus'], SAME = 1e-4; // SAME: dik yönlerdeki en çok sapma (radyan)

// { kind, data, uv, out }: data ve uv, okuyucunun surfaceData ve uvBounds yanıtıyla aynı biçimdedir. out: yüzey parçanın dışına mı bakıyor (delik değil).
export function surfaceOf(kernel, face) {
  const kind = kernel.surfaceType(face);
  if (KNOWN.includes(kind)) {
    const data = kernel.surfaceData(face);
    return { kind, data, uv: kind === 'plane' ? null : kernel.uvBounds(face), out: (kernel.shapeOrientation(face) === 'reversed') !== data.isDirect };
  }
  let found = null;
  try { found = fit(kernel, face); } catch {}
  return found || { kind, data: null, uv: null, out: true };
}

function fit(kernel, face) {
  const b = kernel.uvBounds(face), grid = [], all = [];
  if (![b.uMin, b.uMax, b.vMin, b.vMax].every(Number.isFinite)) return null;
  const at = (i, j, n) => { const u = b.uMin + (b.uMax - b.uMin) * i / n, v = b.vMin + (b.vMax - b.vMin) * j / n; return { p: arr(kernel.pointOnSurface(face, u, v)), n: unit(arr(kernel.surfaceNormal(face, u, v))) }; };
  // Önce seyrek bakılır: çoğu serbest yüzey burada elenir.
  for (const [i, j] of [[1, 1], [6, 2], [3, 7], [7, 6], [2, 5]]) all.push(at(i, j, 8));
  if (!shapeOf(all)) return null;
  for (let i = 0; i <= 8; i++) { grid.push([]); for (let j = 0; j <= 8; j++) { const s = at(i, j, 8); grid[i].push(s); if (s.n.every(Number.isFinite)) all.push(s); } }
  const s = shapeOf(all), reversed = kernel.shapeOrientation(face) === 'reversed';
  if (!s) return null;
  if (s.kind === 'plane') return { kind: 'plane', data: { kind: 'plane', location: obj(s.p), normal: obj(s.d), isDirect: !reversed }, uv: null, out: true };
  // Dönülen açı: iki yönden hangisi eksenin çevresinde dolanıyorsa onun toplamı.
  const side = unit(cross(s.d, Math.abs(s.d[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0])), other = cross(s.d, side), angle = q => { const v = sub(q.p, s.p); return Math.atan2(dot(v, other), dot(v, side)); };
  const swept = list => { let sum = 0; for (let i = 1; i < list.length; i++) { let a = angle(list[i]) - angle(list[i - 1]); a -= 2 * Math.PI * Math.round(a / 2 / Math.PI); sum += a; } return Math.abs(sum); };
  const sweep = Math.min(2 * Math.PI, Math.max(...grid.map(swept), ...grid.map((_, j) => swept(grid.map(row => row[j]))))), along = all.map(q => dot(sub(q.p, s.p), s.d) / Math.cos(s.half));
  const uv = { uMin: 0, uMax: sweep, vMin: Math.min(...along), vMax: Math.max(...along) }, data = { kind: s.kind, location: obj(s.p), axis: obj(s.d), isDirect: s.out !== reversed };
  return { kind: s.kind, data: s.kind === 'cylinder' ? { ...data, radius: s.r } : { ...data, refRadius: s.r, semiAngle: s.half }, uv, out: s.out };
}

// Noktalar ve dikleri tek bir düzleme, silindire ya da koniye uyuyor mu.
function shapeOf(list) {
  const [a] = list, size = Math.max(...list.map(q => len(sub(q.p, a.p)))), tol = Math.max(1e-4, size * 2e-5);
  if (list.every(q => len(sub(q.n, a.n)) < SAME)) return list.every(q => Math.abs(dot(sub(q.p, a.p), a.n)) < tol) ? { kind: 'plane', p: a.p, d: a.n } : null;
  // Dikler eksenle hep aynı açıyı yapar: uçları eksene dik bir düzlemdedir.
  let d = null, best = 0;
  for (let i = 1; i < list.length; i++) for (let j = i + 1; j < Math.min(list.length, i + 12); j++) { const c = cross(sub(list[i].n, a.n), sub(list[j].n, a.n)), n = len(c); if (n > best) { best = n; d = c.map(x => x / n); } }
  if (!d || best < 1e-3) return null;
  let tilt = dot(a.n, d);
  if (Math.abs(tilt) > 0.999 || list.some(q => Math.abs(dot(q.n, d) - tilt) > SAME)) return null;
  // Diklerin eksene dik parçaları eksende kesişir.
  const flat = v => add(v, d, -dot(v, d)), far = list.reduce((m, q) => len(sub(q.n, a.n)) > len(sub(m.n, a.n)) ? q : m), m1 = unit(flat(a.n)), m2 = unit(flat(far.n)), gap = flat(sub(far.p, a.p)), w = dot(cross(m1, m2), d);
  if (Math.abs(w) < 1e-6) { // karşılıklı iki nokta: orta yeri eksendir
    if (dot(m1, m2) > 0) return null;
  }
  const r = Math.abs(w) < 1e-6 ? -dot(gap, m1) / 2 : -dot(cross(gap, m2), d) / w, p = add(a.p, m1, -r), out = r > 0;
  const lean = -tilt / Math.sqrt(1 - tilt * tilt), slope = lean * (out ? 1 : -1); // yarıçapın eksen boyunca değişimi
  for (const q of list) {
    const v = sub(q.p, p), t = dot(v, d), radial = flat(v), want = Math.abs(r) + slope * t;
    if (want < -tol || Math.abs(len(radial) - want) > tol || want > tol && dot(radial, flat(q.n)) * r < 0) return null;
  }
  return Math.abs(tilt) < SAME ? { kind: 'cylinder', p, d, r: Math.abs(r), half: 0, out } : { kind: 'cone', p, d, r: Math.abs(r), half: Math.atan(slope), out };
}
