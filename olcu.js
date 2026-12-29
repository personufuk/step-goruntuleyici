// Ölçü hesapları. Üçgenlerden değil, STEP dosyasındaki kesin geometriden yapılır.
import { surfaceOf } from './yuzey.js?v=1';
const PAR = 1e-5; // paralellik toleransı (radyan)

const arr = v => [v.x, v.y, v.z];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a);
const unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
const vec = ([x, y, z]) => ({ x, y, z });
const deg = r => r * 180 / Math.PI;
const acute = (a, b) => Math.atan2(len(cross(a, b)), Math.abs(dot(a, b)));
const foot = (p, o, d) => add(o, d, dot(sub(p, o), d)); // p'nin (o, d) doğrusundaki izdüşümü

// Kenar üstünde p'ye en yakın nokta. Kenarın ucuna dokununca dik izdüşüm bulunmayabilir; o zaman yakın uçtur.
function onEdge(k, edge, p) {
  try { return arr(k.projectPointOnEdge(edge, vec(p)).point); }
  catch {
    const { first, last } = k.curveParameters(edge), [a, b] = [first, last].map(t => arr(k.curvePointAtParam(edge, t)));
    return len(sub(p, a)) <= len(sub(p, b)) ? a : b;
  }
}

// Bir seçimi tanır: nokta, doğru, daire, düzlem, silindir...
export function describe(k, shape, kind, hit) {
  if (kind === 'vertex') return { shape, kind, type: 'point', p: arr(k.vertexPosition(shape)) };
  if (kind === 'edge') {
    const c = k.curveData(shape), length = k.curveLength(shape);
    if (c.kind === 'line') return { shape, kind, type: 'line', p: onEdge(k, shape, hit), d: unit(arr(c.direction)), length, mid: arr(k.curvePointAtParam(shape, (c.first + c.last) / 2)) };
    if (c.kind === 'circle') return { shape, kind, type: 'circle', p: arr(c.center), d: unit(arr(c.axis)), r: c.radius, sweep: c.last - c.first, length };
    const fit = fitCircle(k, shape, length);
    if (fit) return { shape, kind, type: 'circle', approx: true, ...fit, length };
    return { shape, kind, type: 'curve', length };
  }
  const { kind: type, data: s, uv, out } = surfaceOf(k, shape), area = k.getSurfaceArea(shape);
  const base = { shape, kind, type, area };
  if (type === 'plane') return { ...base, p: arr(k.projectPointOnFace(shape, vec(hit))), d: unit(arr(s.normal)) };
  if (!['cylinder', 'cone', 'sphere', 'torus'].includes(type)) return { ...base, type: 'surface' };
  Object.assign(base, { p: arr(s.location), d: unit(arr(s.axis)), inner: !out, sweep: uv.uMax - uv.uMin });
  if (s.kind === 'cylinder') return { ...base, r: s.radius, height: uv.vMax - uv.vMin, mid: add(base.p, base.d, (uv.vMin + uv.vMax) / 2) };
  if (s.kind === 'cone') return { ...base, angle: Math.abs(s.semiAngle) * 2, radii: [uv.vMin, uv.vMax].map(v => Math.abs(s.refRadius + v * Math.sin(s.semiAngle))).sort((a, b) => b - a) };
  if (s.kind === 'sphere') return { ...base, r: s.radius };
  return { ...base, r: s.minorRadius, major: s.majorRadius };
}

// Bazı CAD programları daireleri spline olarak yazar; gerçekten daireyse öyle ölç.
export function fitCircle(k, edge, length) {
  const { first, last } = k.curveParameters(edge), n = 8, P = [];
  for (let i = 0; i <= n; i++) P.push(arr(k.curvePointAtParam(edge, first + (last - first) * i / n)));
  const a = P[0], u = sub(P[3], a), v = sub(P[6], a), w = cross(u, v), w2 = dot(w, w);
  if (w2 < 1e-12 * dot(u, u) * dot(v, v) || !w2) return null;
  const c = add(a, add(cross(w, u).map(x => x * dot(v, v)), cross(v, w).map(x => x * dot(u, u))).map(x => x / (2 * w2)));
  const r = len(sub(a, c)), d = unit(w), tol = Math.max(1e-4, r * 1e-5);
  if (P.some(p => Math.abs(len(sub(p, c)) - r) > tol || Math.abs(dot(sub(p, c), d)) > tol)) return null;
  return { p: c, d, r, sweep: length / r };
}

const mm = (label, value) => ({ label, value, unit: 'mm' });
const angle = (label, rad) => ({ label, value: deg(rad), unit: '°' });
const HALF = Math.PI - 1e-3;

function round(e) { // daire, silindir: tam ya da yarımsa çap, küçük yaysa yarıçap öne çıkar
  const dia = { ...mm(e.kind === 'face' ? (e.inner ? 'Delik çapı' : 'Dış çap') : 'Çap', e.r * 2), prefix: 'Ø' };
  const rad = { ...mm(e.kind === 'face' ? (e.inner ? 'İç radyüs' : 'Dış radyüs') : 'Yarıçap', e.r), prefix: 'R' };
  return e.sweep >= HALF ? [dia, rad] : [rad, dia];
}

export function single(e) {
  const area = { label: 'Alan', value: e.area, unit: 'mm²' };
  switch (e.type) {
    case 'point': return { title: 'Nokta', rows: ['X', 'Y', 'Z'].map((l, i) => mm(l, e.p[i])), at: e.p };
    case 'line': return { title: 'Kenar', rows: [mm('Uzunluk', e.length)] };
    case 'circle': {
      const full = e.sweep > 2 * Math.PI - 1e-3;
      return { title: full ? 'Daire' : 'Yay', approx: e.approx, center: e.p, rows: [...round(e), mm(full ? 'Çevre' : 'Yay uzunluğu', e.length), ...(full ? [] : [angle('Yay açısı', e.sweep)])] };
    }
    case 'curve': return { title: 'Eğri', rows: [mm('Uzunluk', e.length)] };
    case 'plane': return { title: 'Düz yüzey', rows: [area] };
    case 'cylinder': return { title: 'Silindir', rows: [...round(e), mm('Eksenel uzunluk', e.height), area] };
    case 'cone': return { title: 'Koni', rows: [angle('Koni açısı', e.angle), { ...mm('Büyük çap', e.radii[0] * 2), prefix: 'Ø' }, { ...mm('Küçük çap', e.radii[1] * 2), prefix: 'Ø' }, area] };
    case 'sphere': return { title: 'Küre', center: e.p, rows: [{ ...mm('Yarıçap', e.r), prefix: 'R' }, { ...mm('Çap', e.r * 2), prefix: 'Ø' }, area] };
    case 'torus': return { title: 'Torus', rows: [{ ...mm('Kesit yarıçapı', e.r), prefix: 'R' }, { ...mm('Ana çap', e.major * 2), prefix: 'Ø' }, area] };
    default: return { title: 'Serbest formlu yüzey', rows: [area] };
  }
}

// Hizalama için seçimin yeri ve yönü. Yalnız aynı türden iki yer birbirine oturtulur.
export function anchor(e) {
  const kind = isPoint(e) ? 'nokta' : e.type === 'plane' ? 'yüzey' : isAxis(e) ? 'eksen' : '';
  return { kind, p: e.mid || e.p, d: e.d };
}

const isPoint = e => e.type === 'point' || e.type === 'sphere';
const isRound = e => ['circle', 'cylinder', 'cone', 'torus'].includes(e.type);
const isAxis = e => e.type === 'line' || isRound(e);

export function pair(k, a, b, hits) {
  let swapped = false; // line'ın ilk ucu ikinci seçimde
  if (isPoint(b) && !isPoint(a) || a.type === 'plane' && isAxis(b)) { [a, b] = [b, a]; hits = [hits[1], hits[0]]; swapped = true; }
  const min = k.distanceBetween(a.shape, b.shape);
  const nearest = mm('En kısa mesafe', min);
  const withNearest = (lead, line, more = []) => ({ rows: [lead, ...more, ...(lead.unit === 'mm' && Math.abs(lead.value - min) < 5e-4 ? [] : [nearest])], line, swapped });
  const between = () => closest(k, a, b, hits, min);

  if (isPoint(a) && isPoint(b)) {
    const d = sub(b.p, a.p);
    const more = ['X', 'Y', 'Z'].map((l, i) => mm(l + ' farkı', Math.abs(d[i])));
    return withNearest(mm(a.type === 'point' && b.type === 'point' ? 'Mesafe' : 'Merkez mesafesi', len(d)), [a.p, b.p], more);
  }
  if (isPoint(a) && b.type === 'plane') {
    const h = dot(sub(a.p, b.p), b.d);
    return withNearest(mm('Dik mesafe', Math.abs(h)), [a.p, add(a.p, b.d, -h)]);
  }
  if (isPoint(a) && isAxis(b)) {
    const f = foot(a.p, b.p, b.d);
    return withNearest(mm(isRound(b) ? 'Eksene mesafe' : 'Dik mesafe', len(sub(a.p, f))), [a.p, f], b.type === 'circle' ? [mm('Merkeze mesafe', len(sub(a.p, b.p)))] : []);
  }
  if (a.type === 'plane' && b.type === 'plane') {
    const t = acute(a.d, b.d);
    if (t < PAR) {
      const h = dot(sub(b.p, a.p), a.d);
      return withNearest(mm('Yüzeyler arası', Math.abs(h)), [a.p, add(a.p, a.d, h)]);
    }
    return withNearest(angle('Açı', t), null, [angle('Bütünler açı', Math.PI - t)]);
  }
  if (isAxis(a) && b.type === 'plane') {
    const t = Math.PI / 2 - acute(a.d, b.d);
    if (Math.abs(t) < PAR) {
      const h = dot(sub(a.p, b.p), b.d);
      return withNearest(mm(isRound(a) ? 'Eksenden yüzeye' : 'Dik mesafe', Math.abs(h)), [a.p, add(a.p, b.d, -h)]);
    }
    return withNearest(angle(isRound(a) ? 'Eksen ile açı' : 'Açı', t), between());
  }
  if (isAxis(a) && isAxis(b)) {
    const t = acute(a.d, b.d), both = isRound(a) && isRound(b);
    if (t < PAR) {
      const f = foot(a.p, b.p, b.d), along = Math.abs(dot(sub(b.p, a.p), b.d));
      const more = a.type === 'circle' && b.type === 'circle' && along > 5e-4 ? [mm('Eksen yönünde', along), mm('Merkezler arası', len(sub(a.p, b.p)))] : [];
      if (more.length && len(sub(a.p, f)) < 5e-4) return withNearest(more[0], [a.p, b.p]); // aynı eksende iki daire
      return withNearest(mm(both ? 'Eksenler arası' : isRound(a) || isRound(b) ? 'Eksene mesafe' : 'Kenarlar arası', len(sub(a.p, f))), [a.p, f], more);
    }
    // Delik ya da mil ekseni, ona dik duran kenar: aranan ölçü eksenin kenara uzaklığıdır.
    if (!both && (isRound(a) || isRound(b)) && Math.PI / 2 - t < PAR) {
      const [c, e] = isRound(a) ? [a, b] : [b, a], way = cross(c.d, e.d), gap = dot(sub(e.p, c.p), way);
      if (Math.abs(gap) > 5e-4) return withNearest(mm(c.type === 'circle' ? 'Merkezden kenara' : 'Eksene mesafe', Math.abs(gap)), c === a ? [c.p, add(c.p, way, gap)] : [add(c.p, way, gap), c.p]);
    }
    return withNearest(angle(both ? 'Eksenler arası açı' : 'Açı', t), between());
  }
  return { rows: [nearest], line: between(), swapped };
}

// En yakın iki noktayı bulur; bulunan çizgi kesin mesafeyle uyuşmuyorsa hiç göstermez.
function closest(k, a, b, hits, min) {
  const onto = (e, p) => e.type === 'point' ? e.p : e.kind === 'edge' ? onEdge(k, e.shape, p) : arr(k.projectPointOnFace(e.shape, vec(p)));
  try {
    let p = onto(a, hits[0]), q = onto(b, p);
    for (let i = 0; i < 40; i++) {
      const p2 = onto(a, q), q2 = onto(b, p2), step = len(sub(p, p2)) + len(sub(q, q2));
      p = p2; q = q2;
      if (step < 1e-6) break;
    }
    return Math.abs(len(sub(p, q)) - min) < 1e-2 ? [p, q] : null;
  } catch { return null; }
}
