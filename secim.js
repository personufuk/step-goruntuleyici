// Teklif için parça üzerinde seçim: seçilen yüzeylerin oyuk hacmi ve kontura dik kalınlık, ekrandaki üçgenlerden.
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
function extent(mesh, faces, normal) {
  let from = Infinity, to = -Infinity;
  for (const p of corners(mesh, faces)) { const d = dot(p, normal); from = Math.min(from, d); to = Math.max(to, d); }
  return to > from ? to - from : 0;
}
// Kesim kalınlığı: kontura dik duvarların boyu. Kontur pahlı ya da yuvarlatılmış bir kenardaysa duvar çok kısadır, parçanın boyu alınır.
export function thickness(mesh, { normal, walls }) {
  if (!normal) return null;
  const n = normal.map(v => v / Math.hypot(...normal)), wall = extent(mesh, new Set(walls), n), all = extent(mesh, null, n);
  return Math.round((wall > all * 0.2 ? wall : all) * 1000) / 1000 || null;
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
