// Teklif için parça üzerinde seçim: seçilen yüzeylerin oyuk hacmi ve telin yönündeki kalınlık, ekrandaki üçgenlerden.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Verilen yüzeylerin üçgen köşeleri. faces: yüzey numaraları kümesi, null ise hepsi.
function* corners(mesh, faces) {
  const p = mesh.geometry.attributes.position.array, t = mesh.geometry.index.array, { faceRanges: f } = mesh.userData.picks;
  for (let g = 0; g < f.length; g += 3) if (!faces || faces.has(f[g + 2])) for (let i = f[g]; i < f[g] + f[g + 1]; i++) { const k = t[i] * 3; yield [p[k], p[k + 1], p[k + 2]]; }
}
// Seçilen yüzeylerin üçgen dizini, boyamak için.
export function indexOf(mesh, faces) {
  const t = mesh.geometry.index.array, { faceRanges: f } = mesh.userData.picks, parts = [];
  for (let g = 0; g < f.length; g += 3) if (faces.has(f[g + 2])) parts.push(t.subarray(f[g], f[g] + f[g + 1]));
  const out = new Uint32Array(parts.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of parts) { out.set(a, at); at += a.length; }
  return out;
}
// Kesim kalınlığı: telin yönünde (kontura dik) parçanın en üst ve en alt noktası arası, yani üst ve alt kafa arasında kalan boy.
// n: konturun düzleminin birim yönü, mesh'in kendi yerinde. meshes: parçanın bütün gövdeleri.
export function thickness(mesh, n, meshes) {
  if (!n) return null;
  const turn = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z], out = turn(mesh.matrix.elements, n);
  let from = Infinity, to = -Infinity;
  for (const { matrix: { elements: m }, geometry } of meshes) {
    const d = [0, 4, 8].map(k => m[k] * out[0] + m[k + 1] * out[1] + m[k + 2] * out[2]), shift = m[12] * out[0] + m[13] * out[1] + m[14] * out[2], p = geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const v = p[i] * d[0] + p[i + 1] * d[1] + p[i + 2] * d[2] + shift; if (v < from) from = v; if (v > to) to = v; }
  }
  return to > from ? Math.round((to - from) * 1000) / 1000 || null : null;
}
// Kayıttan gelen konturun düzlemi, çizgilerinin noktalarından. Tek düz kenarda belli olmaz: null.
export function across(mesh, edges) {
  const { edgeRanges: r, edgePoints: e } = mesh.userData.picks, mine = new Set(edges), points = [];
  for (let g = 0; g < r.length; g += 3) if (mine.has(r[g + 2])) for (let i = r[g]; i < r[g] + r[g + 1]; i++) points.push([e[i * 3], e[i * 3 + 1], e[i * 3 + 2]]);
  if (points.length < 3) return null;
  const from = (a, b) => b.map((v, k) => v - a[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], size = v => Math.hypot(...v);
  const far = f => points.reduce((best, p) => f(p) > f(best) ? p : best), o = points[0], a = from(o, far(p => size(from(o, p)))), n = cross(a, from(o, far(p => size(cross(a, from(o, p))))));
  return size(n) > size(a) ** 2 * 1e-4 ? n.map(v => v / size(n)) : null;
}
// Bir oyuğun hacmi (mm³): ağzı, yüzeylerinin baktığı yöndeki en uç düzlemdir. Tabanı ya da duvarları seçilmediyse 0.
export function cavity(mesh, faces) {
  const list = [...corners(mesh, new Set(faces))], sum = [0, 0, 0], parts = [];
  let size = 0;
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, c] = [list[i], list[i + 1], list[i + 2]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [(u[1] * w[2] - u[2] * w[1]) / 2, (u[2] * w[0] - u[0] * w[2]) / 2, (u[0] * w[1] - u[1] * w[0]) / 2];
    parts.push([a, n]); size += Math.hypot(...n);
    n.forEach((v, k) => { sum[k] += v; });
  }
  const mouth = Math.hypot(...sum);
  if (!(mouth > size * 0.01)) return 0; // iki yanı açık delik ya da kapalı yüzey
  const d = sum.map(v => v / mouth);
  let top = -Infinity;
  for (const p of list) top = Math.max(top, dot(p, d));
  const o = d.map(v => v * top), volume = -parts.reduce((s, [a, n]) => s + dot(a.map((v, k) => v - o[k]), n), 0) / 3;
  return volume > size * 1e-3 ? volume : 0;
}
