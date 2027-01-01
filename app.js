import * as THREE from 'three';
import { Section } from './kesit.js?v=2';
import { openDrawing } from './cizim.js?v=21';
import { Weight, ownMaterials, materialButtons } from './agirlik.js?v=20';
import { PartList, materialName, measureUnit, dims } from './liste.js?v=20';
import { fill, finds, MANY } from './satir.js?v=2';
import { headOf, spread } from './ayir.js?v=2';
import { Notes } from './notlar.js?v=19';
import { send, safeName } from './paylas.js?v=14';
import { native, weak, connect } from './uygulama.js?v=13';
import { Quote, clean } from './teklif.js?v=11';
import { Saver, open as openRecord } from './kaydet.js?v=10';
import { recent, remember as keepRecent, take, clearRecent } from './son.js?v=1';
import { digits, READY, addMaterial, settings, kinds, addKind, prices, priced, setPrices, percent, WORKS, amount, openSettings, connectSettings, showSettings } from './ayar.js?v=10';
import { Undo } from './geri.js?v=2';
import { indexOf, thickness, across, cavity } from './secim.js?v=2';
import * as held from './tasi.js?v=3';
import { t, today, translatePage, setLanguage, language, LOCALE } from './dil.js?v=18';

const $ = id => document.getElementById(id);
const canvas = $('view');
const fmt = (n, d = 1) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const sec = ms => t('{n} sn', { n: fmt(ms / 1000, 1) });

/* ---------- sahne ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: 'low-power' });
} catch {
  fail(t('3B görünüm başlatılamadı'), t('WebGL kapalı veya desteklenmiyor. Safari ya da Chrome’un güncel sürümünü kullanın.'));
}
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
const headlight = new THREE.DirectionalLight(0xffffff, 2.1);
headlight.position.set(-0.5, 0.8, 1);
camera.add(headlight, headlight.target);
headlight.target.position.set(0, 0, -1);
camera.layers.enable(1); // 1: kenar çizgileri
scene.add(camera, new THREE.HemisphereLight(0xffffff, 0x8a8f96, 1.5));
let mode = '', fitted = false; // fitted: kullanıcı görünümü elle değiştirmedi
let model = new THREE.Group();
scene.add(model);
const faintEdges = new THREE.LineBasicMaterial({ color: 0x17191b, transparent: true, opacity: 0.22 }); // saydam parçaların kenarları
const section = new Section();
scene.add(section.group);
const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x17191b, transparent: true, opacity: 0.75 });

const box = new THREE.Box3();
const mid = new THREE.Vector3();
let radius = 1;
const cam = { q: new THREE.Quaternion(), c: new THREE.Vector3(), scale: 1 }; // scale: ekranın kısa kenarındaki mm

// Yalnızca bir şey değişince çizilir; durağan ekranda pil harcanmaz.
let queued = false;
function draw() {
  if (queued || !renderer) return;
  queued = true;
  asked = performance.now();
  requestAnimationFrame(() => { queued = false; pace(); place(); renderer.render(scene, camera); drawMarks(); });
}
// Telefon çizime yetişemiyorsa hareket boyunca daha az nokta çizilir; durunca görüntü yeniden netleşir.
let rough = false, slow = 0, asked = 0, calm = 0;
const ratio = () => rough ? Math.min(devicePixelRatio, 1) * 0.75 : Math.min(devicePixelRatio, weak ? 1.5 : 2);
function setRough(on) {
  if (rough === on) return;
  rough = on;
  if (on && model.children.length > 600) camera.layers.disable(1); else camera.layers.enable(1); // çok parçalı montaj dönerken kenar çizgileri çizilmez
  renderer.setPixelRatio(ratio());
}
function pace() { // istenen kare ne kadar geç geldi
  if (!fingers.size && !cutting) { slow = 0; return; }
  slow = slow * 0.7 + (performance.now() - asked) * 0.3;
  if (slow > 40) setRough(true);
  if (rough) { clearTimeout(calm); calm = setTimeout(() => { slow = 0; setRough(false); draw(); }, 250); }
}
function place() {
  const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, px = pixel();
  Object.assign(camera, { left: -w * px / 2, right: w * px / 2, top: h * px / 2, bottom: -h * px / 2 });
  const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.q);
  const depth = mid.clone().sub(cam.c).dot(back);
  camera.position.copy(cam.c).addScaledVector(back, depth + radius * 2);
  camera.quaternion.copy(cam.q);
  camera.near = 0;
  camera.far = radius * 4;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
const pixel = () => cam.scale / Math.min(canvas.clientWidth || 1, canvas.clientHeight || 1);

const size = new ResizeObserver(() => {
  if (!renderer) return;
  renderer.setPixelRatio(ratio());
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  if (!$('tapped').hidden) snug($('tappedName'));
  if (fitted) fit(); // telefon çevrilince parça yeni alana oturur
  draw();
});
size.observe(canvas);
canvas.addEventListener('webglcontextrestored', draw);
// Android 11'de başka ekrandan (dosya seçici) dönünce çizim ekrana yansımayabiliyor; yalnız alanın boyu değişince geliyor.
function wake() {
  if (!native || !renderer) return;
  canvas.style.height = 'calc(100% - 2px)';
  setTimeout(() => { canvas.style.height = ''; }, 300);
}

function measure() {
  const all = new THREE.Box3();
  for (const o of model.children) if (o.isMesh && o.visible && !o.userData.box.isEmpty()) all.union(o.userData.box);
  cutModel();
  if (all.isEmpty()) return; // her şey gizliyken son görünüm korunur
  box.copy(all);
  box.getCenter(mid);
  radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1e-3);
}

/* ---------- görünüşler (Z yukarı) ---------- */
const VIEWS = [['İzometrik', [1, -1, 0.8]], ['Ön', [0, -1, 0]], ['Üst', [0, 0, 1]], ['Sağ', [1, 0, 0]], ['Arka izometrik', [-1, 1, -0.8]], ['Arka', [0, 1, 0]], ['Alt', [0, 0, -1]], ['Sol', [-1, 0, 0]]];
function look([x, y, z]) {
  const eye = new THREE.Vector3(x, y, z), up = new THREE.Vector3(0, 0, 1);
  if (!x && !y) up.set(0, z > 0 ? 1 : -1, 0);
  cam.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, new THREE.Vector3(), up));
  fit();
}
// Modelin görünebildiği alan: çerçevenin içi, antetin ve açık panelin dışı. Antet sağdaysa yatık ekranda soluna, dik ekranda (tablet) üstüne bakılır.
function clearArea() {
  const f = $('frame'), left = f.offsetLeft, top = f.offsetTop, right = left + f.offsetWidth, bottom = top + f.offsetHeight;
  const a = [mode && $(mode), $('tapped'), $('name')].find(e => e && e.offsetHeight);
  if (!a) return { left, top, right, bottom };
  return a.offsetLeft > left + f.offsetWidth * 0.3 && f.offsetWidth > f.offsetHeight ? { left, top, right: a.offsetLeft, bottom } : { left, top, right, bottom: a.offsetTop };
}
function fit() {
  if (box.isEmpty()) return;
  fitted = true;
  const inv = cam.q.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid).applyQuaternion(inv);
    b.expandByPoint(v);
  }
  const s = b.getSize(v), w = canvas.clientWidth, h = canvas.clientHeight;
  const r = clearArea();
  const px = Math.max(s.x / Math.max(r.right - r.left - 28, 50), s.y / Math.max(r.bottom - r.top - 48, 50), 1e-6);
  cam.scale = px * Math.min(w, h);
  cam.c.copy(mid).add(new THREE.Vector3((w - r.left - r.right) / 2 * px, (r.top + r.bottom - h) / 2 * px, 0).applyQuaternion(cam.q));
  draw();
}
// Antet: hepsi tek satıra sığıyorsa yan yana üç hücre; sığmıyorsa ad üstte, ölçü ve parça sayısı altta durur.
// Yazı küçülür, yine sığmazsa satır eklenir ve antet yükselir. Hiçbir bilgi kesilmez.
function snug(el, steps = [[16, 1], [14, 2], [12.5, 3], [11.5, 99]]) {
  for (const [size, most] of steps) {
    el.style.fontSize = `${size}px`;
    if (Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)) <= most) return;
  }
}
function fitName() {
  if ($('name').hidden) return;
  const root = document.documentElement, values = ['fname', 'fsub', 'fcount'].map($), tall = () => getComputedStyle(root).getPropertyValue('--name'), was = tall();
  for (const e of values) e.style.fontSize = '';
  root.style.removeProperty('--name');
  root.dataset.lines = 1;
  if (values.some(e => e.scrollWidth > e.clientWidth)) {
    root.dataset.lines = 2;
    snug($('fname'), [[16, 1], [14.5, 2], [13, 99]]);
    snug($('fsub'), [[16, 1], [14.5, 1], [13, 99]]);
    root.style.setProperty('--name', `${$('name').offsetHeight}px`);
  }
  if (was !== tall() && fitted) fit();
}
document.fonts?.ready.then(fitName); // yazı tipi sonradan gelirse genişlikler değişir
new ResizeObserver(fitName).observe($('name'));
$('views').prepend(...VIEWS.map(([label, dir]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = () => { sheet(); look(dir); };
  return b;
}));

/* ---------- ölçü ---------- */
const COLORS = ['#c2186b', '#0a6cff'];
const marks = $('marks'), pen = marks.getContext('2d');
const tool = { kind: '', picks: [], result: null, ask: 0, seen: false }; // seen: ölçü dosyaların ekrandaki yerleriyle alındı

const local = new THREE.Matrix4(), tmp = new THREE.Vector3();
function toScreen(v) {
  v.project(camera);
  return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight];
}
// Işının ilk çarptığı yer. Kesilen yarı yok sayılır; ışın dolu kesit yüzeyinden girdiyse cap: true döner.
function firstHit(x, y, meshes = shown()) {
  ray.setFromCamera(new THREE.Vector2(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2), camera);
  const hits = ray.intersectObjects(meshes, false).filter(h => !section.hides(h.point)), hit = hits[0];
  if (!hit || !section.on || section.plane.normal.dot(ray.ray.direction) <= 0) return hit;
  // Işının ilk çarptığı yeri içeriden dışarı doğruysa, düzlem o gövdenin içinden geçiyordur.
  const met = new Set(), filled = hits.find(h => {
    if (met.has(h.object) || !h.object.userData.picks.solid) return false;
    met.add(h.object);
    return tmp.copy(h.face.normal).transformDirection(h.object.matrixWorld).dot(ray.ray.direction) > 0;
  });
  const point = filled && ray.ray.intersectPlane(section.plane, new THREE.Vector3());
  return point ? { cap: true, object: filled.object, point, distance: point.distanceTo(ray.ray.origin) } : hit;
}
// Parmağın altındaki nokta, kenar ya da yüzeyi bulur; arkada kalanları seçmez.
function pick(x, y) {
  place();
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const meshes = shown();
  const near = [];
  const reach = { vertex: tool.kind === 'vertex' ? 34 : 15, edge: tool.kind === 'edge' ? 30 : 13 };
  if (tool.kind !== 'face') for (const mesh of meshes) {
    const { vertices, vertexIds, edgeRanges, edgePoints } = mesh.userData.picks;
    local.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).premultiply(camera.projectionMatrix);
    const e = local.elements;
    const sx = (a, i) => (e[0] * a[i] + e[4] * a[i + 1] + e[8] * a[i + 2] + e[12] + 1) / 2 * w;
    const sy = (a, i) => (1 - (e[1] * a[i] + e[5] * a[i + 1] + e[9] * a[i + 2] + e[13])) / 2 * h;
    if (tool.kind !== 'edge') for (let i = 0; i < vertexIds.length; i++) {
      const d = Math.hypot(sx(vertices, i * 3) - x, sy(vertices, i * 3) - y);
      if (d >= reach.vertex) continue;
      const at = new THREE.Vector3().fromArray(vertices, i * 3).applyMatrix4(mesh.matrixWorld);
      if (!section.hides(at)) near.push({ mesh, kind: 'vertex', index: vertexIds[i], d, at });
    }
    if (tool.kind !== 'vertex') for (let g = 0; g < edgeRanges.length; g += 3) {
      let best = reach.edge, bi = -1, bt = 0;
      const along = (i, t) => new THREE.Vector3().fromArray(edgePoints, i * 3).lerp(tmp.fromArray(edgePoints, i * 3 + 3), t).applyMatrix4(mesh.matrixWorld);
      const from = edgeRanges[g], to = from + edgeRanges[g + 1] - 1;
      let ax = sx(edgePoints, from * 3), ay = sy(edgePoints, from * 3);
      for (let i = from; i < to; i++) {
        const bx = sx(edgePoints, i * 3 + 3), by = sy(edgePoints, i * 3 + 3), dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
        if (d < best && !(section.on && section.hides(along(i, t)))) { best = d; bi = i; bt = t; }
        ax = bx; ay = by;
      }
      if (bi >= 0) near.push({ mesh, kind: 'edge', index: edgeRanges[g + 2], range: g, d: best, at: along(bi, bt) });
    }
  }
  near.sort((a, b) => (a.kind === 'edge') - (b.kind === 'edge') || a.d - b.d);
  const depth = c => ray.ray.direction.dot(tmp.copy(c.at).sub(camera.position)); // ray yönü ekrana diktir
  const open = c => {
    const [px, py] = toScreen(c.at.clone()), wall = firstHit(px, py, meshes);
    return !wall || wall.distance > ray.ray.direction.dot(tmp.copy(c.at).sub(ray.ray.origin)) - radius * 2e-3 - pixel() * 1.5;
  };
  const c = near.slice(0, 24).find(open);
  if (c) {
    // Ön, üst ve yan görünüşte öndeki ve arkadaki kenar aynı yere düşer: ekranda aynı uzaklıktakilerden öndeki seçilir.
    ray.setFromCamera(new THREE.Vector2(), camera);
    const mine = depth(c), front = near.filter(o => (o.kind === 'edge') === (c.kind === 'edge') && o.d < c.d + 2.5).map(o => [depth(o), o]).filter(([d]) => d < mine - radius * 1e-4).sort((a, b) => a[0] - b[0]);
    return front.slice(0, 24).find(([, o]) => open(o))?.[1] || c;
  }
  if (tool.kind === 'vertex' || tool.kind === 'edge') return null;
  const hit = firstHit(x, y, meshes);
  if (!hit || hit.cap) return hit && { cap: true };
  const f = hit.object.userData.picks.faceRanges, at = hit.faceIndex * 3;
  for (let g = 0; g < f.length; g += 3) if (at >= f[g] && at < f[g] + f[g + 1]) return { mesh: hit.object, kind: 'face', index: f[g + 2], range: g, at: hit.point.clone(), normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld) };
  return null;
}
function tapPick(clientX, clientY) {
  const r = canvas.getBoundingClientRect(), kind = tool.kind;
  if (mode !== 'measure') tool.kind = '';
  const p = pick(clientX - r.left, clientY - r.top);
  tool.kind = kind;
  if (!p && mode !== 'note' && emptyAt(clientX, clientY)) return leave();
  if (mode === 'align') return tapAlign(p);
  if (!p || p.cap) { showMeasure(p ? t('Kesit yüzeyi ölçülemez. Parçaya ait bir kenar, köşe veya yüzey seçin.') : tool.kind === 'vertex' ? t('Köşe bulunamadı. Yakınlaştırıp yeniden seçin.') : tool.kind === 'edge' ? t('Kenar bulunamadı. Yakınlaştırıp yeniden seçin.') : t('Model üzerinde bir nokta seçin.')); return; }
  const same = tool.picks.findIndex(q => q.mesh === p.mesh && q.kind === p.kind && q.index === p.index);
  if (same >= 0) dropPick(same);
  else {
    if (tool.picks.length === 2) clearPicks();
    if (p.kind === 'face') p.glow = glow(p);
    tool.picks.push(p);
  }
  recolor();
  ask();
}
function tapAlign(p) {
  align.note = !p ? t('Model üzerinde bir nokta seçin.') : p.cap ? t('Kesit yüzeyi seçilemez. Parçaya ait bir delik veya yüzey seçin.') : '';
  if (p && !p.cap) {
    if (tool.picks.length === 2) clearPicks();
    if (tool.picks[0]?.mesh.userData.move === p.mesh.userData.move) { clearPicks(); align.note = t('Sabit dosyadaki seçim değişti. Taşınacak dosyada karşılık gelen öğeyi seçin.'); }
    if (p.kind === 'face') p.glow = glow(p);
    tool.picks.push(p);
    recolor();
    if (tool.picks.length === 2) ask();
  }
  showAlign();
  draw();
}
function glow(p) { // seçilen yüzeyi boyar
  const g = new THREE.BufferGeometry(), f = p.mesh.userData.picks.faceRanges, src = p.mesh.geometry;
  g.setAttribute('position', src.getAttribute('position'));
  g.setIndex(new THREE.BufferAttribute(src.index.array.slice(f[p.range], f[p.range] + f[p.range + 1]), 1));
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  o.matrixAutoUpdate = false;
  o.matrix.copy(p.mesh.matrix);
  scene.add(o);
  return o;
}
function recolor() { tool.picks.forEach((p, i) => p.glow?.material.color.set(COLORS[i])); }
function dropPick(i) {
  const [p] = tool.picks.splice(i, 1);
  if (p.glow) { scene.remove(p.glow); p.glow.geometry.dispose(); p.glow.material.dispose(); }
}
function clearPicks() { while (tool.picks.length) dropPick(0); tool.result = null; tool.ask++; }
// Ölçü dosyaların orijinal konumlarıyla alınır. Yalnız üst üste getirilmiş iki dosya arasında ekrandaki yerler geçerlidir.
function ask() {
  const [a, b] = tool.picks;
  tool.result = null;
  tool.seen = mode !== 'align' && !!b && a.mesh.userData.move !== b.mesh.userData.move && ['center', 'point'].includes(layout);
  const id = ++tool.ask;
  if (tool.picks.length && !worker) startWorker();
  if (tool.picks.length) worker.postMessage({ ask: id, items: tool.picks.map(p => ({
    part: p.mesh.userData.picks.id, kind: p.kind, index: p.index,
    matrix: tool.seen ? p.mesh.userData.move.clone().multiply(rowMajor(p.mesh.userData.matrix)).transpose().elements.slice(0, 12) : p.mesh.userData.matrix,
    hit: (tool.seen ? p.at.clone().sub(p.mesh.userData.shift) : p.at.clone().applyMatrix4(p.mesh.userData.place.clone().invert())).toArray(),
  })) });
  showMeasure();
}
function onMeasured(m) {
  if (m.ask !== tool.ask) return;
  if (mode === 'align') { if (tool.picks.length === 2) alignPicked(m); return; }
  tool.result = m;
  showMeasure(m.failed ? t('Seçim ölçülemedi. Başka bir öğe seçin.') : '');
}
function say(r) {
  const v = r.unit === 'mm²' ? fmt(r.value, 1) : fmt(Math.abs(r.value) < 5e-4 ? 0 : r.value, 3);
  return `${r.prefix || ''}${v}${r.unit === '°' ? '°' : ' ' + r.unit}`;
}
function showMeasure(note = '') {
  if (mode === 'align') return draw();
  const m = tool.result, n = tool.picks.length;
  const one = m && !m.failed && m.singles[0], rows = !one ? [] : m.pair ? m.pair.rows : one.rows;
  const xyz = one && !m.pair && one.title === 'Nokta';
  $('leadName').textContent = !rows.length ? '' : m.pair ? t(rows[0].label) : (s => one.approx ? t('{ad} (yaklaşık)', { ad: s }) : s)(t(one.title) + (xyz ? '' : ' · ' + t(rows[0].label)));
  $('lead').textContent = !rows.length ? '' : xyz ? rows.map(r => fmt(r.value, 3)).join(' ; ') : say(rows[0]);
  $('hint').textContent = note || (n === 0 ? t('Köşe, kenar, delik veya yüzey seçin.') : n === 1 && m ? t('Mesafe veya açı için ikinci öğeyi seçin.') : n && !m ? t('Hesaplanıyor…') : m?.pair && layout !== 'home' && tool.picks[0].mesh.userData.move !== tool.picks[1].mesh.userData.move ? (tool.seen ? t('Ölçü, hizalanmış konuma göredir.') : t('Ölçü, dosyaların orijinal konumuna göredir.')) : m?.pair && apart.at && tool.picks[0].mesh.userData.place !== tool.picks[1].mesh.userData.place ? t('Ölçü, parçaların montaj konumuna göredir.') : '');
  $('rows').replaceChildren(...(xyz ? [] : rows.slice(1)).flatMap(r => {
    const a = document.createElement('dt'), b = document.createElement('dd');
    a.textContent = t(r.label); b.textContent = say(r);
    return [a, b];
  }));
  $('clear').hidden = !n;
  if (mode === 'note') notes.show(note);
  draw();
}
// Okuyucunun verdiği noktanın ekrandaki yeri: parça taşınmışsa onunla gider.
const onScreen = (p, c) => { const { place, shift } = p.mesh.userData, v = new THREE.Vector3(...c); return tool.seen ? v.add(shift) : v.applyMatrix4(place); };
function drawMarks() {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (marks.width !== Math.round(w * dpr) || marks.height !== Math.round(h * dpr)) { marks.width = Math.round(w * dpr); marks.height = Math.round(h * dpr); }
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
  if (mode === 'note') notes.paint(pen);
  if (!['measure', 'align', 'note', 'aside'].includes(mode)) return;
  pen.lineCap = pen.lineJoin = 'round';
  const stroke = (pts, color, width, dash = []) => {
    pen.beginPath();
    pts.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
    pen.setLineDash([]); pen.strokeStyle = '#fff'; pen.lineWidth = width + 3; pen.stroke();
    pen.setLineDash(dash); pen.strokeStyle = color; pen.lineWidth = width; pen.stroke();
    pen.setLineDash([]);
  };
  const dot = ([x, y], color, r = 6) => { pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fillStyle = color; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = '#fff'; pen.stroke(); };
  if (mode === 'aside') {
    for (const { mesh, edges } of aside?.items || []) if (edges) {
      const { edgeRanges: r, edgePoints: e } = mesh.userData.picks, mine = new Set(edges);
      for (let g = 0; g < r.length; g += 3) if (mine.has(r[g + 2])) stroke(Array.from({ length: r[g + 1] }, (_, j) => toScreen(new THREE.Vector3().fromArray(e, (r[g] + j) * 3).applyMatrix4(mesh.matrixWorld))), COLORS[0], 4);
    }
    return;
  }
  const seat = (p, c) => toScreen(onScreen(p, c));
  tool.picks.forEach((p, i) => {
    if (p.kind === 'vertex') dot(toScreen(p.at.clone()), COLORS[i]);
    if (p.kind === 'edge') {
      const { edgeRanges: r, edgePoints: e } = p.mesh.userData.picks, pts = [];
      for (let j = r[p.range]; j < r[p.range] + r[p.range + 1]; j++) pts.push(toScreen(new THREE.Vector3().fromArray(e, j * 3).applyMatrix4(p.mesh.matrixWorld)));
      stroke(pts, COLORS[i], 4);
    }
    const c = tool.result?.singles?.[i]?.center;
    if (c) dot(seat(p, c), COLORS[i], 4);
  });
  const m = tool.result;
  if (!m || m.failed) return;
  const line = m.pair?.line?.map((p, i) => seat(tool.picks[m.pair.swapped ? 1 - i : i], p));
  if (line) { stroke(line, '#17191b', 2, [6, 5]); line.forEach(p => dot(p, '#17191b', 3.5)); }
  if (m.pair ? !line : m.singles[0].title === 'Nokta') return;
  const [x, y] = line ? [(line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2] : toScreen(tool.picks[0].at.clone());
  const text = say((m.pair || m.singles[0]).rows[0]);
  pen.font = '600 17px Sofia,system-ui,-apple-system,sans-serif';
  const tw = pen.measureText(text).width + 16, bx = Math.max(6, Math.min(w - tw - 6, x - tw / 2)), by = Math.max(6, y - 44);
  pen.fillStyle = '#fff'; pen.fillRect(bx - 1.5, by - 1.5, tw + 3, 31); pen.fillStyle = '#a3195b'; pen.fillRect(bx, by, tw, 28);
  pen.fillStyle = '#fff'; pen.textBaseline = 'middle'; pen.fillText(text, bx + 8, by + 14.5);
}

/* ---------- parçalar ---------- */
const tree = { nodes: [], kids: [], meshes: [], folded: new Set(), picked: -1, tapped: -1, glow: null }; // tapped: panel kapalıyken dokunulan parça
const shown = () => model.children.filter(o => o.isMesh && o.visible);

function clearTree() { Object.assign(tree, { nodes: [], kids: [], meshes: [], folded: new Set(), picked: -1, tapped: -1 }); }
function growTree(name, nodes) { // her dosya kendi satırının altına eklenir
  const root = tree.nodes.length, first = root + 1;
  for (const n of [{ parent: -1, name }, ...nodes.map(n => ({ body: n.body, name: n.body ? t('Gövde {n}', { n: n.body }) : n.name, part: n.part, parent: n.parent < 0 ? root : n.parent + first }))]) {
    const i = tree.nodes.push(n) - 1;
    tree.kids.push([]);
    tree.meshes.push([]);
    if (n.parent >= 0) tree.kids[n.parent].push(i);
  }
  if (nodes.length > 80) for (let i = first; i < tree.nodes.length; i++) if (tree.nodes[i].parent !== root && tree.kids[i].length) tree.folded.add(i);
  return root;
}
function under(i) { // bir satırın altındaki bütün parçalar
  const out = [], stack = [i];
  while (stack.length) { const n = stack.pop(); out.push(...tree.meshes[n]); stack.push(...tree.kids[n]); }
  return out;
}
// "Taban > (adsız gövde)" gibi tek çocuklu adsız satırları üst satırla birleştirir.
const leafOf = i => { const k = tree.kids[i]; return k.length === 1 && !tree.kids[k[0]].length && [tree.nodes[i].name, ''].includes(tree.nodes[k[0]].name); };

function show(meshes, on) {
  const edges = $('edges').getAttribute('aria-pressed') === 'true';
  for (const m of meshes) { m.visible = on; m.userData.lines.visible = on && edges; }
}
function visibilityChanged() {
  measure();
  const before = tool.picks.length;
  for (let i = before - 1; i >= 0; i--) if (!tool.picks[i].mesh.visible) dropPick(i);
  if (tool.picks.length !== before) { recolor(); ask(); }
  if (tree.picked >= 0 && !under(tree.picked).some(m => m.visible)) pickPart(-1);
  listParts();
  draw();
}
const ICON = { on: '<path d="M2 12 7 6.5h10l5 5.5-5 5.5H7ZM9.5 9.5h5v5h-5Z"/>', off: '<path d="M2 12 7 6.5h10l5 5.5-5 5.5H7ZM4 21 20 3"/>', fold: '<path d="m9 5 7 7-7 7"/>', drop: '<path d="M6 6l12 12M18 6 6 18"/>' };
function listParts() {
  const all = model.children.filter(o => o.isMesh), hidden = all.filter(m => !m.visible).length;
  const count = all.length ? counted(all) : '', single = !count.includes(',');
  $('partsTitle').textContent = count + (hidden ? `, ${t('{n} gizli', { n: hidden }).replace(' ', '\u00a0')}` : '');
  $('showAll').disabled = !hidden;
  $('hiddenCount').textContent = hidden === all.length ? (hidden === 1 ? t('Parça gizli') : t('Tüm parçalar gizli')) : single ? t('{n} parça gizli', { n: hidden }) : t('{n} gövde gizli', { n: hidden });
  $('hiddenNote').hidden = !hidden || mode === 'parts' || !!aside;
  showTapped();
  if (mode !== 'parts') return;
  $('arrange').hidden = docs.length < 2;
  $('arrangeText').textContent = t('{n} STEP dosyası açık, {yer}', { n: docs.length, yer: t(LAYOUT[layout]) });
  for (const b of $('layouts').children) b.setAttribute('aria-pressed', b.dataset.layout === layout);
  const rows = [];
  let unnamed = 0, at = 0; // at: seçili satır
  const query = $('partFind').value.trim();
  $('partFind').hidden = all.length <= MANY && !query;
  const add = (i, depth, doc) => {
    const meshes = under(i);
    if (!meshes.length) return;
    if (query) { // aramada ağaç açılmaz, bulunanlar alt alta yazılır
      if (finds(tree.nodes[i].name, query)) { rows.push(() => line(i, 0, doc, meshes, true, tree.nodes[i].name)); if (i === tree.picked) at = rows.length; }
      if (!leafOf(i)) tree.kids[i].forEach(k => add(k, 0));
      return;
    }
    const leaf = leafOf(i) || !tree.kids[i].length, name = tree.nodes[i].name || t('Adsız parça {n}', { n: ++unnamed });
    rows.push(() => line(i, depth, doc, meshes, leaf, name));
    if (i === tree.picked) at = rows.length;
    if (!leaf && !tree.folded.has(i)) tree.kids[i].forEach(k => add(k, depth + 1));
  };
  const line = (i, depth, doc, meshes, leaf, name) => {
    const on = meshes.some(m => m.visible), li = document.createElement('li');
    li.style.setProperty('--d', Math.min(depth, 6));
    li.dataset.i = i;
    if (!on) li.dataset.off = '';
    if (i === tree.picked) li.dataset.on = '';
    const button = (cls, label, html, text) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls;
      if (label) b.setAttribute('aria-label', label);
      if (html) b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${html}</svg>`; else b.textContent = text;
      li.append(b);
      return b;
    };
    if (!leaf) button('fold', t('{ad}: alt bileşenler', { ad: name }), ICON.fold).setAttribute('aria-expanded', !tree.folded.has(i));
    button('eye', t(on ? '{ad}: gizle' : '{ad}: göster', { ad: name }), on ? ICON.on : ICON.off);
    const seen = [...new Set(meshes.filter(m => m.userData.picks.solid || m.geometry.index.count).map(m => hex(m.userData.paint || m.userData.base.rgb)))].slice(0, 4);
    if (seen.length) {
      const i = document.createElement('i');
      i.style.background = seen.length === 1 ? seen[0] : `conic-gradient(${seen.map((c, n) => `${c} ${n / seen.length * 100}% ${(n + 1) / seen.length * 100}%`)})`;
      if (meshes.every(m => m.userData.alpha < 1)) i.style.opacity = 0.4;
      button('dot', t('{ad}: renk ve saydamlık', { ad: name }), '', '').append(i);
    }
    // Uzun adın sonu hep görünür: parça numaraları çoğu zaman yalnız sonda ayrılır.
    const label = button('nm', '', '', name), letters = [...name];
    if (letters.length > 14) { label.dataset.cut = ''; label.replaceChildren(...[letters.slice(0, -8), letters.slice(-8)].map(l => { const s = document.createElement('span'); s.textContent = l.join(''); return s; })); }
    if (doc) li.className = 'file';
    if (all.length > 1 && meshes.length < all.length) button('only', t('{ad}: izole et', { ad: name }), '', t('İzole et'));
    if (doc) button('drop', t('{ad}: kapat', { ad: name }), ICON.drop);
    return li;
  };
  if (docs.length > 1) docs.forEach(d => add(d.node, 0, d));
  else docs.forEach(d => tree.kids[d.node].forEach(i => add(i, 0)));
  fill($('list'), rows, at + 20);
  if (query && !rows.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = t('Eşleşen parça yok.'); $('list').append(li); }
}
$('partFind').oninput = () => { listParts(); $('list').scrollTop = 0; };
$('list').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.parentElement.dataset.i, meshes = under(i);
  if (b.className === 'fold') { tree.folded.has(i) ? tree.folded.delete(i) : tree.folded.add(i); listParts(); }
  if (b.className === 'eye') { view.run(() => show(meshes, !meshes.some(m => m.visible))); visibilityChanged(); }
  if (b.className === 'drop') closeDoc(docs.find(d => d.node === i));
  if (b.className === 'only') { view.run(() => { show(allParts(), false); show(meshes, true); }); visibilityChanged(); fit(); }
  if (b.className === 'dot') { painting = i; $('paintName').textContent = b.parentElement.querySelector('.nm').textContent; showPaint(); sheet('paint'); }
  if (b.className === 'nm') { pickPart(i === tree.picked ? -1 : i); listParts(); }
};
function pickPart(i) { // seçilen parçayı modelde parlatır
  if (tree.glow) scene.remove(tree.glow);
  tree.glow?.children[0]?.material.dispose();
  tree.glow = null;
  tree.picked = i;
  if (i >= 0) {
    const m = new THREE.MeshBasicMaterial({ color: COLORS[0], transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    tree.glow = new THREE.Group();
    for (const src of under(i)) if (src.visible) {
      const o = new THREE.Mesh(src.geometry, m);
      o.matrixAutoUpdate = false;
      o.matrix.copy(src.matrix);
      tree.glow.add(o);
    }
    scene.add(tree.glow);
  }
  showInfo();
  draw();
}
// Hiç panel açık değilken dokunulan parça için tek satır: gizle, göster, yalnız onu göster.
// Parça gizlenince satır kalır ki aynı yerden geri getirilebilsin.
function showTapped() {
  const i = tree.tapped, open = i >= 0 && !mode && ['opener', 'views', 'info', 'paint'].every(id => $(id).hidden);
  $('tapped').hidden = !open;
  if (!open) return;
  const meshes = under(i), on = meshes.some(m => m.visible);
  $('tappedState').textContent = on ? t('Seçilen parça') : t('Gizlenen parça');
  $('tappedName').textContent = partName(meshes[0]);
  snug($('tappedName'));
  $('tappedEye').textContent = on ? t('Gizle') : t('Göster');
  $('tappedOnly').hidden = allParts().length === meshes.length;
  // Yalnız o parça görünüyorken aynı düğme geri almaya döner.
  const alone = on && shown().length === meshes.filter(m => m.visible).length;
  $('tappedOnly').textContent = alone ? t('Geri al') : t('İzole et');
  $('tappedOnly').dataset.back = alone ? '1' : '';
  $('tappedOnly').disabled = alone && !view.ready;
}
$('tappedEye').onclick = () => {
  const i = tree.tapped, meshes = under(i), on = !meshes.some(m => m.visible);
  view.run(() => show(meshes, on));
  if (on) pickPart(i);
  visibilityChanged();
};
$('tappedOnly').onclick = () => { const i = tree.tapped; if ($('tappedOnly').dataset.back) return view.back(); view.run(() => { show(allParts(), false); show(under(i), true); }); pickPart(i); visibilityChanged(); fit(); };
function tapPart(clientX, clientY) {
  place();
  const r = canvas.getBoundingClientRect();
  const hit = firstHit(clientX - r.left, clientY - r.top);
  let i = hit ? hit.object.userData.node : -1;
  if (i >= 0) {
    if (tree.nodes[i].parent >= 0 && leafOf(tree.nodes[i].parent)) i = tree.nodes[i].parent;
    for (let p = tree.nodes[i].parent; p >= 0; p = tree.nodes[p].parent) tree.folded.delete(p);
  }
  pickPart(i === tree.picked ? -1 : i);
  $('partFind').value = ''; // modelde dokunulan parça listede görünsün
  listParts();
  $('list').querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' });
}

/* ---------- boş yere dokunma ---------- */
// Açık panel, modelin dışına dokununca kapanır; kesit ve gizlenenler olduğu gibi kalır.
function emptyAt(clientX, clientY) {
  place();
  const r = canvas.getBoundingClientRect();
  return !firstHit(clientX - r.left, clientY - r.top);
}
function leave() { setMode(''); }

/* ---------- geri alma ---------- */
// view: gizleme, renk, saydamlık. data: malzeme, hammadde ve teklif bilgileri. Her biri kendi panellerindeki "Geri al" ile döner.
const allParts = () => model.children.filter(o => o.isMesh);
const undoable = kind => on => { for (const b of document.querySelectorAll(`[data-undo=${kind}]`)) b.disabled = !on; if (kind === 'view') { view.ready = on; showTapped(); } };
const view = Object.assign(new Undo({
  take: () => ({ text: '', list: allParts().map(m => [m, m.visible, m.userData.paint, m.userData.alpha]) }),
  put({ list }) {
    const moved = list.some(([m, on]) => m.visible !== on);
    for (const [m, on, paint, alpha] of list) { show([m], on); Object.assign(m.userData, { paint, alpha }); dress(m); }
    visibilityChanged();
    if (!$('paint').hidden) showPaint();
    if (moved) fit();
  },
  changed: undoable('view'),
}), { ready: false });
const data = new Undo({
  take: () => ({ text: JSON.stringify([[...partList.own], partList.raw.block, partList.raw.round, [...quote.picks], quote.about]), list: allParts().map(m => [m, m.userData.material]) }),
  put({ text, list }) {
    const [own, block, round, picks, about] = JSON.parse(text);
    for (const [m, material] of list) m.userData.material = material;
    partList.own = new Map(own); Object.assign(partList.raw, { block, round }); quote.picks = new Map(picks); quote.about = about;
    weight.pending = null;
    if (mode === 'weight') weight.show();
    partList.show(); quote.show();
  },
  changed: undoable('data'),
});
const track = change => data.run(change);
// Yanına eklenen dosya eski durumlara da yazılır, kapatılan silinir: öbür dosyada yapılanlar geri alınabilir kalır.
function joinHistory(d) {
  const mine = new Set(under(d.node)), key = `${d.id}:`, fresh = map => [...map].filter(([k]) => k.startsWith(key)), added = undo => undo.list.filter(([m]) => mine.has(m));
  const looks = added(view.take()), stuff = added(data.take()), own = fresh(partList.own), picks = fresh(quote.picks);
  view.adjust(s => ({ ...s, list: [...s.list, ...looks] }));
  data.adjust(s => { const [o, block, round, p, about] = JSON.parse(s.text); return { text: JSON.stringify([[...o, ...own], block, round, [...p, ...picks], about]), list: [...s.list, ...stuff] }; });
}
function leaveHistory(d) {
  const left = new Set(allParts()), key = `${d.id}:`, others = ([k]) => !k.startsWith(key), keep = s => s.list.filter(([m]) => left.has(m));
  for (const map of [partList.own, quote.picks]) for (const k of [...map.keys()]) if (k.startsWith(key)) map.delete(k);
  view.adjust(s => ({ ...s, list: keep(s) }));
  data.adjust(s => { const [o, block, round, p, about] = JSON.parse(s.text); return { text: JSON.stringify([o.filter(others), block, round, p.filter(others), about]), list: keep(s) }; });
}
for (const b of document.querySelectorAll('[data-undo]')) b.onclick = () => { document.activeElement?.blur(); (b.dataset.undo === 'view' ? view : data).back(); };

/* ---------- ağırlık ---------- */
const compute = volumes => { if (!worker) startWorker(); worker.postMessage({ volumes }); };
const weight = new Weight({
  all: allParts, track,
  picked: () => tree.picked >= 0,
  quantity: meshes => partList.quantity(meshes.filter(drawable)),
  request: compute,
  target() {
    const meshes = tree.picked >= 0 ? under(tree.picked) : shown(), one = tree.picked >= 0 && meshes.length === 1 ? meshes[0] : null;
    const total = allParts().length;
    return { meshes, one, name: one || total === 1 && meshes[0] ? partName(meshes[0]) : tree.picked >= 0 ? `${tree.nodes[tree.picked].name || t('Seçili grup')}, ${counted(meshes)}` : meshes.length === total ? t('Tüm model, {sayim}', { sayim: counted(meshes) }) : t('Görünen: {sayim}', { sayim: counted(meshes) }) };
  },
});
$('weightBtn').onclick = () => { const picked = tree.picked; setMode('weight'); if (picked >= 0) pickPart(picked); weight.show(); };
$('weightAll').onclick = () => { pickPart(-1); weight.show(); };
$('weightClose').onclick = leave;

/* ---------- parça listesi ---------- */
const partList = new PartList({
  weight, request: compute, track, look: peek, made: key => quote.picks.get(key)?.qty,
  parts: () => allParts().filter(drawable),
  title: () => docs.map(d => d.name).join(', '),
  product: mesh => { const { name, part } = tree.nodes[mesh.userData.unit.node]; return part || name || partName(mesh); },
  // Çok gövdeli bir ürün tek satırdır; dosyada başka ürün yoksa gövdeler ayrı ayrı yazılır.
  group: mesh => lone(mesh) ? mesh.userData.picks.id : mesh.userData.unit.id,
  name(mesh) {
    if (lone(mesh)) return partName(mesh);
    const { name, part } = tree.nodes[mesh.userData.unit.node];
    if (!name || part && /^Instance_/i.test(name)) return part || partName(mesh);
    return name === part ? name : name.replace(/\.\d{1,2}$/, ''); // CATIA'nın eklediği kopya numarası: 014.1, 014.2
  },
});
// "60 parça, 81 gövde": CAD'de tek olan parçanın içinde birkaç ayrı gövde olabilir. İkisi aynıysa yalnız parça yazılır.
function counted(meshes) {
  const parts = partList.quantity(meshes.filter(drawable)), pieces = t('{n} parça', { n: parts || meshes.length });
  return parts && parts !== meshes.length ? `${pieces}, ${t('{n} gövde', { n: meshes.length })}` : pieces;
}
const loners = new WeakMap(); // dosya -> içinde tek ürün mü var
function lone(mesh) {
  const { move } = mesh.userData, doc = docs.find(d => d.move === move);
  if (!doc) return false; // dosya hâlâ açılıyor
  if (!loners.has(move)) loners.set(move, new Set(under(doc.node).filter(drawable).map(m => m.userData.unit.id)).size === 1);
  return loners.get(move);
}
let listing = 0, pause = 250;
function listSoon() { listing ||= setTimeout(() => { listing = 0; const from = performance.now(); partList.show(); quote.show(); if (docs.length && !job && outer().text !== $('fsub').textContent) describeDocs(); else if (!stuffOpen) showInfo(); pause = Math.min(5000, Math.max(250, (performance.now() - from) * 6)); }, pause); } // sonuçlar tek tek gelir, liste seyrek yenilenir; yenilemesi uzun süren liste daha seyrek
$('bomBtn').onclick = () => partList.open();

/* ---------- teklif ve ayarlar ---------- */
const quote = new Quote({
  list: partList, track, look: peek, choose,
  title: () => docs.map(d => d.name).join(', '),
  features: (unit, ids, only = false) => { if (!worker) startWorker(); worker.postMessage({ faces: { unit, ids, only } }); },
  // Parçanın kendi adları ve içinde olduğu montajların adları, yakından uzağa
  names(r) {
    const mesh = allParts().find(m => partList.app.group(m) === r.units[0].key), own = [r.name], above = [];
    if (!mesh) return { own, above };
    const start = mesh.userData.unit.node;
    for (let i = start; i >= 0; i = tree.nodes[i].parent) (i === start ? own : above).push(tree.nodes[i].name, tree.nodes[i].part);
    return { own, above };
  },
});
$('quoteBtn').onclick = () => { const picked = tree.picked >= 0 ? new Set(under(tree.picked).map(m => m.userData.picks.id)) : null; setMode(''); quote.open(picked); };
connectSettings({ changed() { rawChanged(); ownMaterials(); weight.show(); partList.show(); quote.show(); showRecent(); }, forget: () => clearRecent().then(showRecent), language: name => { if (name !== language()) { setLanguage(name); relabel(); } } });
// Ayarlardaki hammadde payı: dosyada elle değiştirilmediyse açık dosyaya da uygulanır.
let rawBase = JSON.stringify(settings.raw);
const rawNow = ({ block, round }) => JSON.stringify({ block, round });
function rawChanged() {
  const next = JSON.stringify(settings.raw), old = rawBase;
  if (next === old) return;
  const saved = docs.filter(d => !dirty(d)), follow = raw => rawNow(raw) === old ? structuredClone(settings.raw) : raw;
  Object.assign(partList.raw, follow(partList.raw));
  data.adjust(s => { const [own, block, round, ...rest] = JSON.parse(s.text), raw = follow({ block, round }); return { ...s, text: JSON.stringify([own, raw.block, raw.round, ...rest]) }; });
  rawBase = next;
  for (const d of saved) d.kept = JSON.stringify(recordOf(d)); // yalnız ayar değişti, dosyada kaydedilecek yeni bilgi yok
}
$('startSettings').onclick = $('infoSettings').onclick = () => openSettings();

/* ---------- teklif ve listeden parçaya bakma, parça üzerinde seçim ---------- */
// Yalnız o parça görünür; dönünce görünüm eskisi gibi olur. job yoksa yalnız bakılır.
// items: seçilen yüzeyler { mesh, face } ya da konturlar { mesh, edges, thick, n: düzleminin yönü, walls }. options: son dokunulan kenardan geçen konturlar.
let aside = null;
function lookAt(r, more) {
  const [{ key, ids }] = r.units, all = allParts().filter(m => drawable(m) && partList.app.group(m) === key), [first] = all;
  const before = { seen: allParts().map(m => [m, m.visible]), cam: { q: cam.q.clone(), c: cam.c.clone(), scale: cam.scale }, fitted, cut: section.on };
  setMode('');
  aside = { items: [], past: [], sum: null, ask: 0, single: false, own: null, before, ...more, name: r.name, key, ids, meshes: lone(first) ? [first] : all.filter(m => m.userData.unit.node === first.userData.unit.node) };
  section.on = false;
  show(allParts(), false);
  show(aside.meshes, true);
  document.documentElement.dataset.aside = ''; // araç çubuğu yerini panele bırakır
  setMode('aside');
  visibilityChanged();
  showAside();
  look(VIEWS[0][1]); // panelin yüksekliği sonra değişmez, seçerken parça yerinden oynamaz
}
// Dış yüzeyler, seçim ekranı açıldıktan sonra geldiyse.
function outerCame({ unit, outer }) {
  if (aside?.job !== 'grind' || aside.outer || aside.key !== unit || !outer) return;
  aside.outer = outer.list;
  if (aside.kept?.all && !aside.items.length && !aside.past.length) { aside.items = everyFace(); total(); } else showAside();
}
function peek(r, label, back) { lookAt(r, { label, back }); }
// outer: taşlamada "tümü" yalnız dış yüzeylerdir, gövde gövde yüzey numaraları.
function choose(r, job, title, sel, outer, done) {
  lookAt(r, { outer, job, title, back: done, edge: job === 'wire', kept: sel });
  const mesh = b => aside.meshes.find(m => m.userData.picks.id === aside.ids[b]);
  if (sel?.at) aside.items = sel.at.flatMap(([b, list, thick]) => !mesh(b) ? [] : aside.edge ? [{ mesh: mesh(b), edges: list, thick: thickness(mesh(b), across(mesh(b), list), aside.meshes) || thick }] : list.map(face => ({ mesh: mesh(b), face })));
  if (sel?.all) aside.items = everyFace();
  aside.own = sel?.thick ?? null;
  total();
}
function closeAside(result) {
  const { before, back } = aside;
  dropGlow();
  aside = null;
  delete document.documentElement.dataset.aside;
  for (const [m, on] of before.seen) show([m], on);
  section.on = before.cut;
  setMode('');
  visibilityChanged();
  Object.assign(cam, before.cam);
  fitted = before.fitted;
  draw();
  back(result);
}
const everyFace = () => aside.job === 'grind' ? (aside.outer || []).flatMap((list, b) => { const mesh = aside.meshes.find(m => m.userData.picks.id === aside.ids[b]); return mesh ? list.map(face => ({ mesh, face })) : []; }) : aside.meshes.flatMap(mesh => { const f = mesh.userData.picks.faceRanges, faces = new Set(); for (let g = 2; g < f.length; g += 3) faces.add(f[g]); return [...faces].map(face => ({ mesh, face })); });
const isAll = items => { const all = everyFace(), id = i => `${i.mesh.id}:${i.face}`, on = new Set(items.map(id)); return all.length === items.length && all.every(a => on.has(id(a))); };
const same = (a, b) => a.mesh === b.mesh && a.face === b.face && String(a.edges) === String(b.edges);
function change(items, options = null) { aside.past.push({ items: aside.items, own: aside.own, options: aside.options }); Object.assign(aside, { items, options, own: null }); total(); }
function dropGlow() { if (aside?.glow) { scene.remove(aside.glow); for (const o of aside.glow.children) { o.geometry.dispose(); o.material.dispose(); } aside.glow = null; } }
function paintAside() {
  dropGlow();
  aside.glow = new THREE.Group();
  if (!aside.edge) for (const mesh of aside.meshes) {
    const faces = new Set(aside.items.filter(i => i.mesh === mesh).map(i => i.face));
    if (!faces.size) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', mesh.geometry.getAttribute('position'));
    g.setIndex(new THREE.BufferAttribute(indexOf(mesh, faces), 1));
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COLORS[0], transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    o.matrixAutoUpdate = false;
    o.matrix.copy(mesh.matrix);
    aside.glow.add(o);
  }
  scene.add(aside.glow);
}
// Seçilenlerin kesin toplamını okuyucudan ister. Yüzeyler gövde gövde, konturlar tek tek toplanır.
function total() {
  const { items, edge } = aside;
  aside.sum = null;
  paintAside(); showAside(); draw();
  const by = new Map();
  if (!edge) for (const { mesh, face } of items) by.set(mesh, [...(by.get(mesh) || []), face]);
  aside.groups = edge ? items.map(i => [i.mesh, i.edges]) : [...by];
  if (items.length) asking({ sum: { kind: edge ? 'edge' : 'face', items: aside.groups.map(([m, list]) => [m.userData.picks.id, list]) } });
}
function asking(what, mesh = null) { if (!worker) startWorker(); aside.tapped = mesh; worker.postMessage({ choose: { ask: ++aside.ask, ...what } }); }
function onChosen(m) {
  if (!aside || m.ask !== aside.ask) return;
  if (m.sums) {
    const value = m.sums.reduce((n, s) => n + s.value, 0);
    aside.sum = aside.edge ? { length: value, area: m.sums.reduce((n, s, i) => n + s.value * (aside.items[i].thick || 0), 0) } : { area: value, volume: aside.job === 'sink' ? m.sums.reduce((n, s, i) => n + s.groups.reduce((v, g) => v + cavity(aside.groups[i][0], g), 0), 0) : 0 };
    return showAside();
  }
  const mesh = aside.tapped, options = (m.contours || []).map(c => cutOf(mesh, c));
  if (!options.length) return showAside(t('Kontur bulunamadı. Başka bir kenar seçin.'));
  // Tel hep aynı yöndedir: önceki konturlarla aynı düzleme bakan seçenek önce gelir, yoksa en büyük yüzeyinki.
  const n = aside.items.find(i => i.n)?.n, best = (n && options.find(o => parallel(o.n, n))) || options[0];
  const rest = aside.items.filter(i => !sameCut(i, best)), again = rest.length < aside.items.length;
  change(again ? rest : [...rest, best], again ? null : options);
}
const parallel = (a, b) => !!a && !!b && Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) > 0.9999;
const cutOf = (mesh, { edges, normal, walls }) => { const n = normal && new THREE.Vector3(...normal).normalize().toArray(); return { mesh, edges, n, walls, thick: thickness(mesh, n, aside.meshes) }; };
// Aynı kontur ya da aynı kesimin öbür yüzdeki konturu: aynı duvarlardan geçer, ikinci kez sayılmaz.
function sameCut(a, b) {
  if (a.mesh !== b.mesh) return false;
  if (same(a, b)) return true;
  const shared = parallel(a.n, b.n) && a.walls ? b.walls.filter(w => a.walls.includes(w)).length : 0;
  return shared > 0 && shared * 2 >= Math.max(a.walls.length, b.walls.length);
}
// Son dokunulan kenardan başka kontur da geçiyorsa sıradakine geçer.
function nextCut() {
  const { options, items } = aside, now = options.findIndex(o => items.includes(o)), next = options[(now + 1) % options.length];
  change(items.map(i => i === options[now] ? next : i).filter(i => i === next || !sameCut(i, next)), options);
}
// Dokunulan noktanın konturun ekrandaki çizgisine uzaklığı, piksel.
function reach({ mesh, edges }, x, y) {
  const { edgeRanges: r, edgePoints: e } = mesh.userData.picks, mine = new Set(edges);
  let best = Infinity;
  for (let g = 0; g < r.length; g += 3) if (mine.has(r[g + 2])) for (let i = r[g], last = null; i < r[g] + r[g + 1]; i++) {
    const [bx, by] = toScreen(new THREE.Vector3().fromArray(e, i * 3).applyMatrix4(mesh.matrixWorld));
    if (last) { const [ax, ay] = last, dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - ax - k * dx, y - ay - k * dy)); }
    last = [bx, by];
  }
  return best;
}
function tapAside(x, y) {
  if (!aside.job) return;
  tool.kind = aside.edge ? 'edge' : 'face';
  const p = pick(x, y);
  tool.kind = '';
  if (!p || p.cap) return showAside(aside.edge ? t('Kenar bulunamadı. Yakınlaştırıp yeniden seçin.') : t('Model üzerinde bir nokta seçin.'));
  // Seçili kontura dokunuldu mu: dokunulan kenar onun değilse bile çizgisi parmağın altındaysa odur.
  const near = aside.edge ? aside.items.map(i => [i, reach(i, x, y)]).sort((a, b) => a[1] - b[1])[0] : null, hit = near && near[1] < 12 && near[1] < reach({ mesh: p.mesh, edges: [p.index] }, x, y) + 5 ? near[0] : null;
  if (hit) return change(aside.items.filter(i => i !== hit)); // seçili kontura yeniden dokununca seçim kalkar
  if (aside.edge) return asking({ contour: { part: p.mesh.userData.picks.id, edge: p.index, single: aside.single } }, p.mesh);
  const item = { mesh: p.mesh, face: p.index }, rest = aside.items.filter(i => !same(i, item));
  change(rest.length < aside.items.length ? rest : [...aside.items, item]);
}
function showAside(note = '') {
  const { job, edge, items, sum, label, title, name } = aside, count = items.length;
  for (const id of ['asideUndo', 'asideLead', 'asideTools', 'asideBack']) $(id).hidden = !job;
  $('asideKinds').hidden = !edge;
  $('asideName').textContent = job ? `${title}: ${edge ? t('Kontur seç') : t('Yüzey seç')}` : name;
  $('asideDone').textContent = job ? t('Tamam') : label;
  if (!job) { $('asideText').textContent = t('Parça izole edildi. Döndürmek için sürükleyin.'); $('asideThick').hidden = true; return; }
  const flat = v => fmt(v, 2), some = v => fmt(v, digits(v, 2)), thick = !edge || !sum ? null : aside.own ?? (sum.area ? sum.area / sum.length : null);
  $('asideLead').textContent = !count ? '–' : !sum ? '…' : edge ? thick ? `${flat(sum.length * thick)} mm²` : '–' : job === 'sink' ? sum.volume ? `${some(sum.volume / 1000)} cm³` : '–' : job === 'coat' ? `${some(sum.area / 1e4)} dm²` : `${some(sum.area / 100)} cm²`;
  let text = note;
  if (!text && !count) text = edge ? t('Kesilecek konturun bir kenarını seçin. Seçimi kaldırmak için yeniden dokunun.') : job === 'sink' ? t('Cebin tabanını ve tüm yan yüzeylerini seçin.') : t('İşlenecek yüzeyleri seçin.');
  if (!text && !sum) text = t('Hesaplanıyor');
  if (!text && edge) text = thick ? t('Kontur {uzunluk} mm × kalınlık {kalinlik} mm. Kalınlık düzenlenebilir.', { uzunluk: fmt(sum.length, 1), kalinlik: flat(thick) }) : t('Kalınlık belirlenemedi, elle girin.');
  if (!text && job === 'sink' && !sum.volume) text = t('Hacim hesaplanamadı. Cebin tabanını ve tüm yan yüzeylerini seçin.');
  $('asideText').textContent = text || t('{n} yüzey seçildi', { n: count });
  $('asideThick').hidden = !edge;
  $('asideThickIn').disabled = !count;
  if ($('asideThickIn') !== document.activeElement) $('asideThickIn').value = thick ? flat(thick) : '';
  for (const b of $('asideKinds').children) b.setAttribute('aria-pressed', !!b.dataset.single === aside.single);
  $('asideAll').textContent = job === 'grind' ? t('Tüm dış yüzeyler') : t('Tüm yüzeyler');
  $('asideAll').disabled = job === 'grind' && !everyFace().length;
  $('asideAll').hidden = edge || job === 'sink';
  $('asideTools').classList.toggle('one', job === 'sink');
  $('asideNext').hidden = !edge;
  $('asideNext').disabled = !(aside.options?.length > 1 && items.some(i => aside.options.includes(i)));
  $('asideClear').disabled = !count;
  $('asideUndo').disabled = !aside.past.length;
  $('asideDone').disabled = count > 0 && (!sum || edge && !thick);
}
$('asideKinds').onclick = e => { const { single } = e.target.dataset; if (single !== undefined) { aside.single = !!single; showAside(); } };
$('asideThickIn').onchange = e => { const v = amount(e.target.value); e.target.blur(); if (aside) { aside.own = v > 0 && v < 1e5 ? v : null; showAside(); } };
$('asideAll').onclick = () => change(everyFace());
$('asideClear').onclick = () => change([]);
$('asideNext').onclick = nextCut;
$('asideUndo').onclick = () => { Object.assign(aside, aside.past.pop()); total(); };
$('asideBack').onclick = () => closeAside();
$('asideDone').onclick = () => {
  document.activeElement?.blur();
  const { job, items, sum, edge, own, ids, groups } = aside, body = m => ids.indexOf(m.userData.picks.id);
  if (!job) return closeAside();
  if (!items.length) return closeAside(null);
  if (!edge && job !== 'sink' && isAll(items)) return closeAside({ all: true });
  closeAside(edge ? { at: items.map(i => [body(i.mesh), i.edges, i.thick]), length: sum.length, area: sum.area, thick: own } : { at: groups.map(([m, list]) => [body(m), list]), area: sum.area, ...(job === 'sink' && { volume: sum.volume }) });
};

/* ---------- kaydetme ---------- */
// Dosyaya yazılacak kayıt. Parçalar, okuyucunun verdiği sıradaki yerleriyle (at) anılır; o sıra her açılışta aynıdır.
// root: yalnız o satırın altındakiler yazılır (tek parça farklı kaydedilirken).
function recordOf(d, withPrices = true, root = -1) {
  const first = root < 0 ? d.node + 1 : root, groups = new Map(), units = new Map();
  for (const m of under(root < 0 ? d.node : root)) {
    const { paint, alpha, material, node } = m.userData, look = { ...(paint && { c: hex(paint) }), ...(alpha < 1 && { a: alpha }), ...(material && { m: [material.density, material.name, ...(typeof material.soft === 'boolean' ? [material.mild ? 2 : +material.soft] : [])] }) };
    const key = JSON.stringify(look);
    if (key !== '{}') groups.set(key, [...(groups.get(key) || []), node - first]);
    if (!drawable(m)) continue;
    const unit = partList.app.group(m), own = partList.own.get(unit), pick = quote.picks.get(unit), std = typeof pick?.std === 'boolean' ? pick.std : undefined;
    const kept = pick && withPrices && { on: JOBS.map(k => pick.on[k] ?? null), qty: pick.qty, turn: pick.turn, mill: pick.mill, heat: pick.heat, coat: pick.coat, own: pick.own, sel: pick.sel, done: pick.done, ...(pick.bulk && { bulk: true }), ...(pick.buy && { buy: pick.buy }) };
    const priced = kept && Object.values(kept).some(v => v && (typeof v !== 'object' || Object.values(v).some(x => x !== null))); // yalnız standart parça seçimi fiyat bilgisi sayılmaz
    if (units.has(unit) || !own && !priced && std === undefined) continue;
    units.set(unit, { at: node - first, ...(own && { own: { block: own.block, round: own.round } }), ...(std !== undefined && { std }), ...(priced && { quote: kept }) });
  }
  if (root >= 0) return { v: 1, nodes: tree.nodes.filter((n, i) => i >= root && within(i, root)).length, looks: [...groups].map(([k, at]) => ({ ...JSON.parse(k), at })), units: [...units.values()] };
  const { block, round } = partList.raw, raw = { block, round }, marked = notesOf(d), offer = withPrices && d === docs[0] ? quote.about : {};
  return { v: 1, nodes: d.count, looks: [...groups].map(([k, at]) => ({ ...JSON.parse(k), at })), units: [...units.values()], ...(JSON.stringify(raw) !== rawBase && { raw }), ...(marked.length && { notes: marked }), ...(Object.keys(offer).length && { offer }) };
}
// Notların kaydı. Nokta: [parçanın sırası, x, y, z], parçanın kendi konumunda; parçaya bağlı değilse sıra -1.
function notesOf(d) {
  if (!notes.items.length) return [];
  const first = d.node + 1, at = new Map(under(d.node).map(m => [m.userData.place, m.userData.node - first])), files = i => new Set([i.from, i.to, i.at, i.point, ...(i.line || [])].map(p => p?.move?.file).filter(Boolean));
  const pin = p => p && [at.get(p.move) ?? -1, ...p.v.toArray().map(v => +v.toFixed(4))];
  return notes.items.filter(i => { const f = files(i); return f.size ? f.size === 1 && f.has(d.move) : d === docs[0]; }) // iki dosya arasındaki ölçü hiçbirine yazılmaz
    .map(i => i.from ? { f: pin(i.from), o: pin(i.to) } : { t: i.text, a: pin(i.at), ...(i.point && { p: pin(i.point) }), ...(i.line && { l: i.line.map(pin) }), ...(i.row && { r: [i.row.value, i.row.unit, i.row.prefix || ''] }) });
}
function readNotes(list, at) {
  const pin = a => { if (!Array.isArray(a) || a.length !== 4 || !a.every(v => Number.isFinite(v) && Math.abs(v) < 1e7) || a[0] >= 0 && !at.has(a[0])) throw 0; return { v: new THREE.Vector3(a[1], a[2], a[3]), move: at.get(a[0])?.userData.place || null }; };
  return list.slice(0, 200).flatMap(n => {
    try {
      if (n.f) return [{ from: pin(n.f), to: pin(n.o) }];
      const row = Array.isArray(n.r) && Number.isFinite(n.r[0]) && ['mm', 'mm²', '°'].includes(n.r[1]) ? { value: n.r[0], unit: n.r[1], prefix: ['Ø', 'R'].includes(n.r[2]) ? n.r[2] : '' } : undefined;
      if (typeof n.t !== 'string') return [];
      return [{ text: row ? say(row) : n.t.slice(0, 60), at: pin(n.a), point: n.p ? pin(n.p) : null, line: n.l ? [pin(n.l[0]), pin(n.l[1])] : undefined, ...(row && { row }) }];
    } catch { return []; }
  });
}
const JOBS = ['material', 'turn', 'mill', 'heat', 'coat', 'grind', 'wire', 'sink', 'polish']; // dosyadaki sıra; eski dosyalar ilk beşini taşır, yeni iş sona eklenir
const quoted = d => { const r = recordOf(d); return !!r.offer || r.units.some(u => u.quote); };
const dirty = d => JSON.stringify(recordOf(d)) !== d.kept;
// Dosyadaki kaydı parçalara uygular. Dosya başka yerde yapılmış ya da bozulmuş olabilir: her değer denetlenir.
function restore(d) {
  const note = d.cut?.note, first = d.node + 1, num = (v, most = 1e6) => typeof v === 'number' && v >= 0 && v < most ? v : null, three = (a, n) => Array.isArray(a) && a.length === n && a.every(v => num(v, 1000) !== null) ? a.slice() : null;
  d.count = tree.nodes.filter((n, i) => i >= first && within(i, d.node)).length;
  if (note?.nodes === d.count) {
    const at = new Map(under(d.node).map(m => [m.userData.node - first, m]));
    for (const { c, a, m, at: list } of [note.looks].flat().filter(Boolean)) for (const i of [list].flat()) {
      const mesh = at.get(i);
      if (!mesh) continue;
      if (/^#[0-9a-f]{6}$/.test(c)) mesh.userData.paint = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
      if (num(a, 1)) mesh.userData.alpha = a;
      if (Array.isArray(m) && num(m[0], 100)) {
        const ready = typeof m[1] === 'string' && READY.some(([n]) => n === m[1]) ? m[1] : '', own = !ready && typeof m[1] === 'string' && [0, 1, 2].includes(m[2]) && addMaterial(m[1], m[0], m[2] === 1, m[2] === 2); // 0 sert, 1 yumuşak, 2 yapı, imalat ya da ıslah çeliği
        mesh.userData.material = { density: m[0], name: ready || own || '', ...(own && !READY.some(([n]) => n === own) && { soft: m[2] === 1, ...(m[2] === 2 && { mild: true }) }) };
      }
      dress(mesh);
    }
    for (const u of [note.units].flat().filter(Boolean)) {
      const mesh = at.get(u.at), key = mesh && partList.app.group(mesh);
      if (!key) continue;
      if (u.own) { const o = { block: three(u.own.block, 3), round: three(u.own.round, 2) }; for (const k in o) if (!o[k]) delete o[k]; partList.own.set(key, o); }
      if (u.quote || typeof u.std === 'boolean') quote.picks.set(key, { std: typeof u.std === 'boolean' ? u.std : null, on: Object.fromEntries(JOBS.flatMap((k, i) => typeof u.quote?.on?.[i] === 'boolean' ? [[k, u.quote?.on[i]]] : [])), qty: num(u.quote?.qty) || null, turn: num(u.quote?.turn), mill: num(u.quote?.mill), ...Object.fromEntries(['heat', 'coat'].map(k => [k, typeof u.quote?.[k] === 'string' ? addKind(k, u.quote?.[k]) : null])), own: ownOf(u.quote?.own), sel: selOf(u.quote?.sel), done: !!u.quote?.done, bulk: u.quote?.bulk === true, buy: CASH.includes(u.quote?.buy?.c) && count(u.quote?.buy.v) !== null ? { v: u.quote?.buy.v, c: u.quote?.buy.c } : null });
    }
    if (docs.length === 1 && note.raw) for (const [k, n] of [['block', 3], ['round', 2]]) partList.raw[k] = three(note.raw[k], n) || partList.raw[k];
    if (docs.length === 1) quote.about = clean(note.offer);
    if (Array.isArray(note.notes)) notes.add(readNotes(note.notes, at));
    ownMaterials();
    offerPrices(note.prices);
  }
  d.kept = JSON.stringify(recordOf(d));
}
// Kayıttaki kendi fiyatlar ve parça üzerindeki seçimler; tanınmayan değer atılır.
const CASH = ['TRY', 'EUR', 'USD'], count = v => typeof v === 'number' && v >= 0 && v < 1e12 ? v : null, whole = a => Array.isArray(a) && a.length < 1e5 && a.every(v => Number.isInteger(v) && v >= 0);
const ownOf = o => Object.fromEntries(JOBS.filter(k => o?.[k] && CASH.includes(o[k].c)).map(k => [k, { v: count(o[k].v), c: o[k].c }]));
const selOf = o => Object.fromEntries(['grind', 'wire', 'sink', 'polish', 'coat'].flatMap(k => {
  const s = o?.[k];
  if (s?.all === true) return k === 'wire' || k === 'sink' ? [] : [[k, { all: true }]];
  if (!Array.isArray(s?.at) || !s.at.length || count(s.area) === null || !s.at.every(e => Array.isArray(e) && whole([e[0]]) && whole(e[1]))) return [];
  return [[k, { at: s.at.map(([b, list, thick]) => k === 'wire' ? [b, list, count(thick)] : [b, list]), area: s.area, ...(k === 'sink' && { volume: count(s.volume) || 0 }), ...(k === 'wire' && { length: count(s.length) || 0, thick: count(s.thick) }) }]];
}));
const within = (i, root) => { for (; i >= 0; i = tree.nodes[i].parent) if (i === root) return true; return false; };
// Dosyayla birim fiyat geldiyse: cihazda fiyat yoksa onlar kullanılır, varsa cihazdakiler kalır.
function offerPrices(p) {
  if (!p || !['TRY', 'EUR', 'USD'].includes(p.currency) || Object.values(settings.prices).some(priced)) return;
  const num = v => typeof v === 'number' && v >= 0 && v < 1e9 ? v : null, all = { material: {}, heat: {}, coat: {}, ...Object.fromEntries(Object.keys(WORKS).map(k => [k, num(p[k])])) };
  for (const k of ['material', 'heat', 'coat']) for (const [name, v] of Object.entries(p[k] || {}).slice(0, 60)) { const known = k === 'material' ? kinds('material').includes(name) && name : addKind(k, name); if (known && num(v)) all[k][known] = v; }
  if (Array.isArray(p.weighed)) settings.weighed = p.weighed.filter(n => kinds('coat').includes(n));
  Object.assign(settings, { profit: num(p.profit) || 0, vat: num(p.vat) || 0 });
  setPrices(p.currency, all);
}
const saver = new Saver({
  docs: () => docs, priced: quoted, safe: () => snap(),
  note: (d, withPrices) => ({ ...recordOf(d, withPrices), ...(withPrices && { prices: { currency: settings.currency, profit: settings.profit, vat: settings.vat, weighed: settings.weighed, ...prices() } }) }),
  async saved(d, file, handle) {
    Object.assign(d, { name: file.name, bytes: file.size, handle, kept: JSON.stringify(recordOf(d)) });
    tree.nodes[d.node].name = file.name;
    d.cut = await openRecord(file);
    if (settings.recent) keepRecent(file).then(showRecent);
    describeDocs(); listParts(); snap();
  },
});
// Kapanacak dosyalarda kaydedilmemiş bilgi varsa sırayla sorar. Vazgeçilirse false döner.
async function mayClose(list) {
  for (const d of list) if (dirty(d) && await saver.ask(d, { closing: true }) === 'cancel') return false;
  return true;
}
$('keepBtn').onclick = () => { forgetArrived(); sheet(); saver.ask(docs.find(dirty) || docs[0]); };
$('keepAsBtn').onclick = () => { forgetArrived(); sheet(); saver.ask(docs.find(dirty) || docs[0], { rename: true }); };
$('closeAll').onclick = async () => { forgetArrived(); sheet(); if (!await mayClose(docs)) return; run++; docs.length = 0; held.forget(); clear(); startWorker(); home(); };
// Sekme kapatılırken de sorulur. iPhone bu soruyu göstermez.
let warned = false; // soru gösterildi; yine de çıkılırsa bilgiler bırakılmış demektir
addEventListener('beforeunload', e => { if (!native && !job && docs.some(dirty)) { warned = true; e.preventDefault(); } });

/* ---------- kaldığı yerden açma ---------- */
// Açık dosyalar ve girilen bilgiler cihazda saklanır (tasi.js); telefon uygulamayı arkada kapatırsa buradan geri gelir.
let snapping = 0, cost = 0;
function snap() {
  if (job || queue.length || resuming || !docs.length) return;
  const from = performance.now();
  held.keep(docs.filter(d => d.copy).map(d => { const note = recordOf(d); return { id: d.copy, name: d.name, note, clean: JSON.stringify(note) === d.kept }; }), !$('keep').hidden);
  cost = performance.now() - from;
}
for (const what of ['change', 'pointerup', 'keyup']) addEventListener(what, () => { warned = false; snapping ||= setTimeout(later, Math.max(1500, cost * 20)); }, true);
function later() { snapping = rough ? setTimeout(later, 1000) : 0; if (!snapping) snap(); } // model dönerken beklenir
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return wake();
  const box = document.activeElement; // yazılıp henüz onaylanmamış değer de saklansın
  if (box?.matches('#quoteForm input, #quoteExtra input, #about input, #bomEdit input, #weight input')) box.dispatchEvent(new Event('change', { bubbles: true }));
  snap();
  held.calm();
});
// Sayfayı kişi kapatır ya da yenilerse: kaydedilmemiş bilgi yoksa ya da uyarıya rağmen çıktıysa kopya silinir. Bellek yüzünden kapanan sayfada bu olay gelmez.
addEventListener('pagehide', () => { if (native || !docs.length && !job || resuming && !warned) return; if (warned || !docs.some(dirty)) held.forget(); else { snap(); held.calm(); } });

/* ---------- son açılanlar ---------- */
function showRecent() {
  const list = settings.recent ? recent() : [];
  $('recent').hidden = !list.length;
  $('recentRows').replaceChildren(...list.map(e => {
    const b = document.createElement('button'), name = document.createElement('b'), about = document.createElement('span');
    b.type = 'button';
    name.textContent = e.name;
    about.textContent = `${bytesText(e.size)} · ${new Date(e.at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}`;
    b.append(name, about);
    b.onclick = async () => {
      const file = await take(e);
      if (file) return openFiles([file]);
      showRecent();
      fail(t('Dosya açılamadı'), t('“{ad}” dosyasının cihazdaki kopyası bulunamadı. Dosyayı yeniden seçin.', { ad: e.name }));
    };
    return b;
  }));
}
$('recentClear').onclick = () => clearRecent().then(showRecent);
const bytesText = n => n < 1e6 ? `${fmt(n / 1e3, 0)} KB` : `${fmt(n / 1e6)} MB`;

/* ---------- not ve işaretleme ---------- */
const notes = new Notes({
  draw, toScreen,
  plane: (x, y) => spotAt(x, y),
  shift: (v, dx, dy) => v.clone().addScaledVector(right(), dx * pixel()).addScaledVector(up(), -dy * pixel()),
  hit(x, y) { place(); const h = firstHit(x, y); return h ? { point: h.point, move: h.object.userData.place } : null; },
  pickDim(x, y) { const r = canvas.getBoundingClientRect(); tapPick(x + r.left, y + r.top); return $('hint').textContent && !tool.picks.length ? $('hint').textContent : ''; },
  clearDim() { clearPicks(); },
  dim() { // ölçü aracında o an seçili olanın notu
    const m = tool.result, [a, b] = tool.picks;
    if (!a) return null;
    if (!m) return { hint: t('Hesaplanıyor…') };
    if (m.failed) return { hint: t('Seçim ölçülemedi. Başka bir öğe seçin.') };
    if (!m.pair && m.singles[0].title === 'Nokta') return { hint: t('Mesafe için ikinci öğeyi seçin.') };
    const move = p => p.mesh.userData.place;
    const line = m.pair?.line?.map((c, i) => { const p = tool.picks[m.pair.swapped ? 1 - i : i], v = onScreen(p, c); return { v, move: move(p) }; });
    const row = (m.pair || m.singles[0]).rows[0];
    return { text: say(row), row, line, point: a.at, move: move(a), hint: b ? t('Seçimi değiştirmek için başka bir öğeye dokunun.') : t('Ölçüyü ekleyin veya mesafe için ikinci öğeyi seçin.') };
  },
});
$('notes').onclick = () => setMode('note');
$('noteClose').onclick = leave;
$('noteShare').onclick = () => {
  notes.chosen = null;
  notes.use('');
  setRough(false);
  place();
  renderer.render(scene, camera);
  drawMarks();
  // Başlığın altından panelin üstüne kadar olan bölüm paylaşılır; dışarıda kalan etiket varsa genişler.
  const k = canvas.width / canvas.clientWidth, labels = notes.items.filter(i => i.text).map(i => notes.box(i)),
    free = clearArea(), top = Math.max(0, Math.min(free.top + 4, ...labels.map(b => b[1] - 10))), height = Math.min(canvas.clientHeight, Math.max(free.bottom - 4, ...labels.map(b => b[1] + b[3] + 10))) - top, head = 44, w = canvas.clientWidth;
  const out = document.createElement('canvas'), ink = out.getContext('2d');
  out.width = canvas.width; out.height = Math.round((height + head) * k);
  ink.fillStyle = '#fff'; ink.fillRect(0, 0, out.width, out.height);
  for (const layer of [canvas, marks]) { const q = layer.width / w; ink.drawImage(layer, 0, top * q, layer.width, height * q, 0, head * k, out.width, height * k); }
  ink.scale(k, k);
  ink.fillStyle = '#fff'; ink.fillRect(0, 0, w, head);
  ink.fillStyle = '#17191b'; ink.textBaseline = 'middle';
  ink.font = '600 14px Sofia,system-ui,-apple-system,sans-serif';
  const date = today(), title = docs.map(d => d.name).join(', '), room = w - 32 - ink.measureText(date).width - 12;
  let shownTitle = title;
  while (shownTitle.length > 4 && ink.measureText(shownTitle).width > room) shownTitle = shownTitle.slice(0, -2).trimEnd() + '…';
  ink.fillText(shownTitle, 16, head / 2);
  ink.font = '14px Sofia,system-ui,-apple-system,sans-serif'; ink.fillStyle = '#5b6064';
  ink.fillText(date, w - 16 - ink.measureText(date).width, head / 2);
  // Paylaşma, dokunuşun hemen ardından açılmalı; resim bu yüzden beklemeden hazırlanır.
  const bytes = Uint8Array.from(atob(out.toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
  send(new File([bytes], `${safeName(docs[0].name.replace(/\.(stp|step)$/i, ''))}-${t('not#dosya')}.png`, { type: 'image/png' }));
};

/* ---------- teknik resim ---------- */
let copying = null; // okuyucudan beklenen parça kopyası
const drawable = m => m.userData.picks.solid || m.geometry.index.count > 0; // yalnız çizgiden oluşan parçanın resmi olmaz
function draftPart() { const all = tree.picked >= 0 ? under(tree.picked).filter(drawable) : []; return all.length === 1 ? all[0] : null; }
function partName(mesh) {
  const own = docs.find(d => d.move === mesh.userData.move);
  if (under(own.node).filter(drawable).length === 1) return own.name.replace(/\.(stp|step)$/i, '');
  for (let i = mesh.userData.node; i >= 0 && i !== own.node; i = tree.nodes[i].parent) if (tree.nodes[i].name) return tree.nodes[i].name;
  return t('Adsız parça');
}
function showDraft() {
  const mesh = draftPart();
  $('draftText').textContent = mesh ? partName(mesh) : tree.picked >= 0 ? t('Parça yüzey geometrisi içermiyor. Başka bir parça seçin.') : t('Teknik resmi oluşturulacak parçayı seçin.');
  $('draftGo').disabled = !mesh;
}
function drawPart(mesh) {
  const own = docs.find(d => d.move === mesh.userData.move);
  const brep = new Promise((resolve, reject) => { copying = { resolve, reject }; });
  worker.postMessage({ brep: mesh.userData.picks.id });
  const about = () => {
    const m = mesh.userData.material, k = weight.known.get(mesh.userData.picks.id), grams = m && k?.volume > 0 ? k.volume / 1000 * m.density : 0;
    return { material: materialName(m), weight: grams ? `${k.rough ? '≈ ' : ''}${fmt(grams / 1000, digits(grams / 1000, 3, 0.01))} kg` : '' };
  };
  weight.prepare([mesh]);
  openDrawing({ name: partName(mesh), file: own.name, brep, about });
}
$('drawing').onclick = () => {
  const all = shown().filter(drawable);
  if (all.length === 1) { sheet(); return drawPart(all[0]); }
  const picked = draftPart() ? tree.picked : -1;
  setMode('draft');
  if (picked >= 0) pickPart(picked);
  showDraft();
};
$('draftGo').onclick = () => { const mesh = draftPart(); setMode(''); drawPart(mesh); };
$('draftOff').onclick = () => setMode('');

/* ---------- kesit ---------- */
function cutModel() {
  if (!renderer) return;
  section.update(model.children.filter(o => o.isMesh));
  renderer.clippingPlanes = section.on ? [section.plane] : [];
  showCut();
  draw();
}
function showCut() {
  $('cutNote').hidden = !section.on || mode === 'section';
  if (!section.on) return;
  const long = section.max - section.min;
  for (const b of $('cutAxis').querySelectorAll('[data-axis]')) b.setAttribute('aria-pressed', b.dataset.axis === section.axis);
  $('cutAt').value = long ? (section.at - section.min) / long : 0;
  $('cutAt').style.setProperty('--p', `${$('cutAt').value * 100}%`);
  $('cutText').textContent = `${fmt(section.at - section.min, 1)} / ${fmt(long, 1)} mm`;
}
const eye = () => new THREE.Vector3(0, 0, 1).applyQuaternion(cam.q);
$('cut').onclick = () => { if (!section.on) section.start(eye()); setMode('section'); cutModel(); };
$('cutNote').onclick = () => setMode('section');
$('cutHide').onclick = () => setMode('');
$('cutOff').onclick = () => { section.stop(); setMode(''); cutModel(); };
$('cutFlip').onclick = () => { section.side *= -1; cutModel(); };
$('cutAxis').onclick = e => { const { axis } = e.target.dataset; if (axis) { section.setAxis(axis, eye()); cutModel(); } };
$('cutAt').oninput = e => { section.at = section.min + e.target.value * (section.max - section.min); cutSoon(); };
let cutting = false;
function cutSoon() { // çubuk sürüklenirken her karede en çok bir kez keser
  if (cutting) return;
  cutting = true;
  requestAnimationFrame(() => { cutting = false; cutModel(); });
}

/* ---------- yerleşim ---------- */
// Her dosya tek bütün olarak taşınır. doc.move: orijinal konumundan ekrandaki yerine götüren matris.
let layout = 'home', rowAxis = 'x', rowDir = 1;
const LAYOUT = { home: 'orijinal konumda', row: 'yan yana', center: 'merkezden hizalı', point: 'noktadan hizalı' };
const homeBox = d => under(d.node).reduce((b, o) => b.union(o.userData.home), new THREE.Box3());
function setLayout(next) {
  if (next === 'row') {
    const r = right(); // ekranda soldan sağa en yakın eksen, dosyalar birbirinin arkasında kalmasın
    rowAxis = Math.abs(r.y) > Math.abs(r.x) + 0.01 ? 'y' : 'x';
    rowDir = r[rowAxis] < 0 ? -1 : 1;
  }
  layout = next;
  placeDocs();
  measure();
  listParts();
  fit();
}
function placeDocs() {
  const homes = docs.map(homeBox), first = homes[0], mid = b => b.getCenter(new THREE.Vector3());
  const [near, far] = rowDir > 0 ? ['min', 'max'] : ['max', 'min'];
  const gap = 0.12 * Math.max(0, ...homes.map(b => b.max[rowAxis] - b.min[rowAxis])) * rowDir;
  let edge = first?.[far][rowAxis];
  if (layout !== 'point') docs.forEach((d, i) => { // noktadan hizalamada herkes yerinde kalır
    const b = homes[i], to = new THREE.Vector3();
    if (i && layout !== 'home') to.copy(mid(first)).sub(mid(b));
    if (i && layout === 'row') {
      to[rowAxis] = edge + gap - b[near][rowAxis];
      to.z = first.min.z - b.min.z; // hepsi aynı zemine oturur
      edge = to[rowAxis] + b[far][rowAxis];
    }
    d.move.makeTranslation(to);
  });
  applyMoves();
}
function applyMoves(files = true) { // files: dosyaların yeri de değişti
  if (files) { notes.moved(); planApart(); }
  clearPicks();
  for (const d of docs) {
    const e = d.move.elements, turned = Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[10] - 1) > 1e-12;
    for (const mesh of under(d.node)) {
      const { matrix, home, box, resting, picks, lines, place, shift } = mesh.userData;
      if (files) {
        mesh.matrix.multiplyMatrices(d.move, rowMajor(matrix));
        if (turned) resting.copy(exactBox(picks.positions.length ? picks.positions : picks.edgePoints, mesh.matrix));
        else resting.copy(home).translate(tmp.setFromMatrixPosition(d.move));
      }
      shift.copy(apart.way.get(mesh) || NOWHERE).multiplyScalar(apart.at);
      place.makeTranslation(shift).multiply(d.move);
      for (const o of [mesh, lines]) { o.matrix.multiplyMatrices(place, rowMajor(matrix)); o.matrixWorldNeedsUpdate = true; }
      box.copy(resting).translate(shift);
    }
  }
  pickPart(tree.picked);
}

/* ---------- parçaları ayırma ---------- */
// at: 0 birleşik, 1 tam ayrık. way: parça -> tam ayrıkken gideceği yer. Ölçüler hep birleşik haldeki yerlere göredir.
const apart = { at: 0, way: new Map() }, NOWHERE = new THREE.Vector3();
// Bir ürünün gövdeleri birlikte gider; dosyada tek ürün varsa gövdeleri ayrılır.
function pieces() {
  const all = new Map();
  for (const m of allParts()) {
    if (m.userData.home.isEmpty()) continue;
    const key = lone(m) ? m.userData.node : m.userData.unit.node, file = m.userData.move;
    const p = all.get(key) || { file, meshes: [], box: new THREE.Box3() };
    p.meshes.push(m); p.box.union(m.userData.home);
    all.set(key, p);
  }
  return [...all.values()];
}
function planApart() {
  apart.way.clear();
  const list = pieces();
  if (!apart.at) return;
  // Dosyalar kendi yerindeyse hepsi tek montaj sayılır, dizili ya da çakışıksa her dosya kendi içinde ayrılır.
  const groups = layout === 'home' ? [list] : docs.map(d => list.filter(p => p.file === d.move));
  const plain = b => [...b.min.toArray(), ...b.max.toArray()];
  const corners = function* (meshes) { const v = new THREE.Vector3(); for (const m of meshes) { const { matrix } = m.userData, p = m.geometry.attributes.position; m.matrixHome ??= rowMajor(matrix); for (let i = 0; i < p.count; i++) yield v.fromBufferAttribute(p, i).applyMatrix4(m.matrixHome).toArray(); } };
  for (const g of groups) spread(g.map(p => plain(p.box)), g.map(p => headOf(plain(p.box), () => corners(p.meshes)))).forEach((d, i) => {
    const way = new THREE.Vector3(...d), e = g[i].file.elements;
    way.set(e[0] * way.x + e[4] * way.y + e[8] * way.z, e[1] * way.x + e[5] * way.y + e[9] * way.z, e[2] * way.x + e[6] * way.y + e[10] * way.z); // dosya döndürülmüşse yön de döner
    for (const m of g[i].meshes) apart.way.set(m, way);
  });
}
function setApart(at) {
  const plan = !apart.at && at; // yerler ilk ayırmada bulunur
  apart.at = at;
  if (plan) planApart();
  applyMoves(false);
  measure();
  fit();
  showApart();
}
function showApart() {
  const on = apart.at > 0;
  $('apartNote').hidden = !on || mode === 'apart';
  $('apartAt').value = apart.at;
  $('apartAt').style.setProperty('--p', `${apart.at * 100}%`);
  $('apartText').textContent = on ? percent(Math.round(apart.at * 100)) : t('Toplu');
  $('apartOff').disabled = !on;
  $('cutNote').classList.toggle('second', !$('apartNote').hidden);
}
let parting = false;
$('apartBtn').onclick = () => { setMode('apart'); if (!apart.at) setApart(0.5); };
$('apartNote').onclick = () => setMode('apart');
$('apartHide').onclick = leave;
$('apartOff').onclick = () => { setApart(0); leave(); };
$('apartAt').oninput = () => { // çubuk sürüklenirken her karede en çok bir kez
  if (parting) return;
  parting = true;
  requestAnimationFrame(() => { parting = false; setApart(+$('apartAt').value); });
};

$('layouts').onclick = e => {
  const next = e.target.dataset.layout;
  if (next === 'point') { if (layout !== 'point') setLayout('row'); setMode('align'); } // seçerken dosyalar üst üste olmasın
  else if (next) setLayout(next);
};

/* ---------- noktadan hizalama ---------- */
// İlk seçilen dosya yerinde kalır, ikinci seçilen onun üstüne oturur.
const align = { first: null, undo: [], note: '' };
function showAlign() {
  $('alignText').textContent = align.note || (tool.picks.length ? t('2. Taşınacak dosyada karşılık gelen öğeyi seçin.') : t('1. Sabit kalacak dosyada bir delik, yüzey veya köşe seçin.'));
  $('alignBack').disabled = !align.undo.length;
}
function alignPicked(m) { // m: iki seçimin orijinal konumdaki yeri ve yönü
  const [a, b] = tool.picks, [A, B] = m.failed ? [{}, {}] : m.anchors;
  if (!A.kind || A.kind !== B.kind) {
    dropPick(1);
    align.note = t('Seçimler uyumsuz. Aynı türden öğe seçin: delik-delik veya düzlem-düzlem.');
    return showAlign();
  }
  const world = (q, f) => {
    const p = new THREE.Vector3(...f.p).applyMatrix4(q.mesh.userData.move), d = f.d && new THREE.Vector3(...f.d).transformDirection(q.mesh.userData.move);
    if (d && q.normal && f.kind === 'yüzey' && d.dot(q.normal) < 0) d.negate(); // yüzeyin dışa bakan yönü
    return { p, d };
  };
  const s = world(a, A), o = world(b, B), turn = new THREE.Quaternion(), move = b.mesh.userData.move;
  if (s.d && o.d) {
    if (A.kind === 'eksen' && s.d.dot(o.d) < 0) o.d.negate();
    if (s.d.distanceTo(o.d) > 1e-6) turn.setFromUnitVectors(o.d, s.d);
  }
  const step = s.p.clone().sub(o.p);
  if (A.kind === 'yüzey') step.copy(s.d).multiplyScalar(s.p.clone().sub(o.p).dot(s.d)); // yüzey yalnız kendi yönünde kayar
  align.undo.push({ layout, moves: docs.map(d => [d, d.move.clone()]) });
  move.premultiply(new THREE.Matrix4().makeTranslation(o.p.clone().negate()))
    .premultiply(new THREE.Matrix4().makeRotationFromQuaternion(turn))
    .premultiply(new THREE.Matrix4().makeTranslation(o.p.clone().add(step)));
  layout = 'point';
  applyMoves();
  measure();
  fit();
  align.note = t('Hizalama tamamlandı. Bitirin veya yeni bir referans seçin.');
  showAlign();
}
$('alignBack').onclick = () => {
  const last = align.undo.pop();
  for (const [d, m] of last.moves) d.move.copy(m);
  layout = last.layout;
  align.note = '';
  applyMoves();
  measure();
  fit();
  showAlign();
};
$('alignDone').onclick = () => setMode('parts');

/* ---------- renk ve saydamlık ---------- */
// Ölçü seçiminin mavi ve pembesine yakın renk yok.
const PAINTS = [['Açık gri', '#c3c8cd'], ['Koyu gri', '#565c63'], ['Sarı', '#f2c230'], ['Turuncu', '#ef8a34'], ['Kahverengi', '#8d6240'], ['Açık yeşil', '#a8cf45'], ['Yeşil', '#3f9b4f'], ['Turkuaz', '#1fb5ad']];
const hex = rgb => '#' + new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace).getHexString();
let painting = -1;
function dress(mesh) { // parçanın o anki rengini ve saydamlığını uygular
  const { paint, base, alpha, lines, layer } = mesh.userData;
  mesh.material = material(paint || base.rgb, !paint && base.vertex, layer, alpha);
  lines.material = alpha < 1 ? faintEdges : edgeMaterial;
}
function repaint(change) {
  view.run(() => { for (const m of under(painting)) { Object.assign(m.userData, change); dress(m); } });
  showPaint();
  listParts();
  draw();
}
function showPaint() {
  const all = under(painting).map(m => m.userData), same = (o, k, v) => o.setAttribute('aria-pressed', all.every(u => u[k] && (k === 'paint' ? hex(u.paint) : String(u.alpha)) === v));
  for (const b of $('swatches').children) same(b, 'paint', b.dataset.color);
  for (const b of $('alphas').children) same(b, 'alpha', b.dataset.alpha);
  $('paintBack').disabled = !all.some(u => u.paint);
}
$('swatches').append(...PAINTS.map(([name, color]) => {
  const b = document.createElement('button'), i = document.createElement('i');
  b.type = 'button'; b.dataset.color = color; b.setAttribute('aria-label', name);
  i.style.background = color;
  b.append(i);
  b.onclick = () => repaint({ paint: [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255) });
  return b;
}));
$('alphas').onclick = e => { if (e.target.dataset.alpha) repaint({ alpha: +e.target.dataset.alpha }); };
$('paintBack').onclick = () => repaint({ paint: null });
$('paintDone').onclick = () => sheet();

/* ---------- dokunma ---------- */
const fingers = new Map();
const pivot = new THREE.Vector3();
let lastTap = 0, moved = 0, noting = false; // noting: parmak bir notu çiziyor ya da taşıyor
const inside = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const right = () => new THREE.Vector3(1, 0, 0).applyQuaternion(cam.q);
const up = () => new THREE.Vector3(0, 1, 0).applyQuaternion(cam.q);

const spotAt = (x, y) => { const r = canvas.getBoundingClientRect(); return spot(x + r.left, y + r.top); };
function spot(x, y) { // ekran noktasının görüntü düzlemindeki karşılığı
  const px = pixel(), r = canvas.getBoundingClientRect();
  return cam.c.clone().addScaledVector(right(), (x - r.left - r.width / 2) * px).addScaledVector(up(), -(y - r.top - r.height / 2) * px);
}
function pan(dx, dy) { cam.c.addScaledVector(right(), -dx * pixel()).addScaledVector(up(), dy * pixel()); }
function zoom(f, x, y) {
  const before = spot(x, y);
  cam.scale = THREE.MathUtils.clamp(cam.scale * f, radius * 1e-3, radius * 30);
  cam.c.add(before.sub(spot(x, y)));
}
function turn(axis, angle) {
  const r = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  cam.q.premultiply(r).normalize();
  cam.c.sub(pivot).applyQuaternion(r).add(pivot);
}
const ray = new THREE.Raycaster();
function pickPivot(x, y) { // parmağın altındaki yüzey etrafında dön
  pivot.copy(mid);
  if (!model.children.length || !renderer) return;
  place();
  const r = canvas.getBoundingClientRect();
  const hit = firstHit(x - r.left, y - r.top);
  if (hit) pivot.copy(hit.point);
}
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) { moved = 0; if (e.button === 0) pickPivot(e.clientX, e.clientY); }
  sheet();
  if (noting) { notes.cancel(); noting = false; } // ikinci parmak: yakınlaştırma
  else if (mode === 'note' && fingers.size === 1 && e.button === 0) { place(); noting = notes.down(...inside(e)); }
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  if (moved > 8 && !noting) fitted = false;
  if (fingers.size === 1) {
    moved += Math.abs(dx) + Math.abs(dy);
    if (noting) notes.move(...inside(e));
    else if (e.buttons & 6 || e.shiftKey) pan(dx, dy);
    else {
      const k = Math.PI / Math.min(canvas.clientWidth, canvas.clientHeight, 700);
      if (dx) turn(up(), -dx * k);
      if (dy) turn(right(), -dy * k);
    }
  } else if (fingers.size === 2) {
    moved = 99;
    const o = [...fingers].find(([id]) => id !== e.pointerId)[1];
    const d0 = Math.hypot(f.x - o.x, f.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
    pan(dx / 2, dy / 2);
    if (d0 > 10 && d1 > 10) zoom(d0 / d1, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
  }
  f.x = e.clientX; f.y = e.clientY;
  draw();
});
function lift(e) {
  if (!fingers.delete(e.pointerId)) return;
  if (noting) { noting = false; return e.type === 'pointerup' ? notes.up(moved < 8) : notes.cancel(); }
  if (fingers.size === 1) { const [f] = fingers.values(); pickPivot(f.x, f.y); }
  if (!fingers.size && e.type === 'pointerup' && moved < 8) {
    if (mode === 'note') { place(); if (!notes.tap(...inside(e))) leave(); }
    else if (mode === 'aside') tapAside(...inside(e));
    else if (mode === 'measure' || mode === 'align') tapPick(e.clientX, e.clientY);
    else if (mode && emptyAt(e.clientX, e.clientY)) { leave(); lastTap = e.timeStamp; }
    else if (mode === 'weight') { tapPart(e.clientX, e.clientY); weight.show(); }
    else if (mode === 'parts') tapPart(e.clientX, e.clientY);
    else if (mode === 'draft') { tapPart(e.clientX, e.clientY); showDraft(); }
    else {
      const twice = e.timeStamp - lastTap < 320;
      lastTap = twice ? 0 : e.timeStamp;
      if (twice) pickPart(-1); else if (!job) tapPart(e.clientX, e.clientY);
      tree.tapped = tree.picked;
      showTapped();
      if (twice) fit();
    }
  }
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
// Yazı kutusu açıldıysa klavye onda kalsın: dokunuşun ardından gelen tıklama odağı modele geri vermesin.
canvas.addEventListener('touchend', e => { if (notes.writing) { e.preventDefault(); $('noteText').focus(); } });
canvas.addEventListener('click', () => { if (notes.writing) $('noteText').focus(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); fitted = false; zoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); draw(); }, { passive: false });
canvas.addEventListener('keydown', e => {
  const s = { ArrowLeft: [up, 0.1], ArrowRight: [up, -0.1], ArrowUp: [right, 0.1], ArrowDown: [right, -0.1] }[e.key];
  if (s) { pivot.copy(mid); turn(s[0](), s[1]); draw(); e.preventDefault(); }
  if (e.key === '+' || e.key === '-') { const r = canvas.getBoundingClientRect(); zoom(e.key === '+' ? 0.85 : 1.18, r.width / 2, r.height / 2); draw(); }
});

/* ---------- okuma ---------- */
const materials = new Map();
let worker, engineReady = false, engineRatio = 0, usedMB = 0;
let job = null;   // okunan dosya
let queue = [];   // sıradaki dosyalar
let docs = [];    // açık dosyalar
let problems = []; // iş bitince gösterilecek sorunlar
let working = 0;  // okuyucunun şu an işlediği dosya no (vazgeçilse de sürebilir)
let light = false, lost = 0; // light: bellek yetmediği için sade ayrıntıyla okunuyor. lost: açık dosyalarla okuyucu kaç kez kapandı
let lastId = 0, run = 0, batchStart = 0, adding = false;
// Büyük montajı okuyucuyla birlikte okuyan yardımcılar. Okuyucu ister, sayfa başlatır ve kapatır.
const helpers = new Map();
function helper({ start, end }) {
  if (end) { helpers.get(end)?.terminate(); helpers.delete(end); return; }
  const mine = worker, failed = detail => { if (mine === worker) mine.postMessage({ helper: start, detail }); };
  try {
    const w = new Worker(new URL('./worker.js?v=26', import.meta.url), { type: 'module', name: `pay ${weak ? 'zayif' : ''}` }), { port1, port2 } = new MessageChannel();
    helpers.set(start, w);
    w.onerror = e => { e.preventDefault(); failed(e.message); };
    w.postMessage({ port: port1 }, [port1]);
    mine.postMessage({ helper: start, port: port2 }, [port2]);
  } catch (e) { failed(String(e?.message || e)); }
}
function stopWorker() {
  worker?.terminate();
  worker = null;
  for (const w of helpers.values()) w.terminate();
  helpers.clear();
}
function startWorker(plain = false) {
  stopWorker();
  light = plain;
  engineReady = false; engineRatio = 0; usedMB = 0; working = 0;
  worker = new Worker(new URL('./worker.js?v=26', import.meta.url), { type: 'module', name: `${native ? 'uygulama' : ''} ${weak ? 'zayif' : ''} ${light ? 'hafif' : ''}` });
  const mine = worker;
  worker.onmessage = ({ data }) => { if (mine === worker) onWorker(data); };
  worker.onerror = e => { if (mine === worker) onWorker(!engineReady ? { type: 'error', code: 'motor', detail: e.message || '' } : job && working === job.id ? { type: 'error', code: 'bellek', file: job.id, detail: e.message } : { type: 'lost' }); };
}
// Okuyucunun belleği dosya açılırken bitti: temiz okuyucuyla ve sade ayrıntıyla bir kez daha denenir.
async function short() {
  const j = job, mine = run, retry = !light;
  dropJob();
  if (retry) queue.unshift({ file: j.source, nth: j.nth, of: j.of });
  else problems.push(t('“{ad}” için bellek yetersiz. Diğer uygulamaları kapatıp yalnızca bu dosyayı açın.', { ad: j.name }));
  if (docs.length) await revive(); else startWorker(retry);
  if (mine === run) next();
}
// Ekranda açık olan dosyaları yeni okuyucuya yeniden okutur ki ölçü ve hesaplar çalışmaya devam etsin.
let reviving = 0;
async function revive() {
  startWorker(true);
  const mine = worker;
  reviving = docs.length;
  working = -1;
  for (const d of [...docs]) {
    const buffer = await new Blob([d.cut.head, d.cut.tail]).arrayBuffer().catch(() => null);
    if (mine !== worker) return;
    if (!buffer || !docs.includes(d)) { revived(); continue; }
    usedMB += buffer.byteLength / 1e6;
    worker.postMessage({ buffer, file: d.id, again: true }, [buffer]);
  }
}
function revived() { if (--reviving <= 0 && working === -1) working = 0; }
// Okuyucu, dosyalar açıkken kapandı. Model ekranda durur; hesaplar bir kez daha denenir, yine olmazsa bırakılır.
async function gone() {
  if (job) return short();
  working = 0;
  copying?.reject('bellek'); copying = null;
  if (!docs.length) return startWorker();
  if (++lost > 2) {
    stopWorker();
    return fail(t('Bellek yetersiz'), t('Model görüntülenir ancak ölçüm yapılamaz. Verileri kaydedin, diğer uygulamaları kapatıp dosyayı yeniden açın.'));
  }
  await revive();
  if (tool.picks.length && !tool.result) ask(); // yarıda kalan ölçü
  if (lost > 1) return fail(t('Bellek yetersiz'), t('Ağırlık ve parça listesi hesabı kısmen tamamlandı. Görüntüleme ve ölçüm kullanılabilir.'));
  if (single && !single.file && !single.failed) single.rewrite();
  weight.again(); partList.again(); quote.again();
  partList.prepare();
}
function onWorker(m) {
  if (m.type === 'helper') return helper(m);
  if (m.type === 'engine') { engineRatio = m.ratio; if (job && !engineReady) stage(t('STEP modülü yükleniyor'), t('İlk kullanımda indirilir: %{n}', { n: Math.round(m.ratio * 100) }), m.ratio * 0.4); return; }
  if (m.type === 'ready') { engineReady = true; offlineReady(); if (job) { job.start = performance.now(); reading(); } return; }
  if (m.type === 'error' && m.code === 'motor') {
    console.warn(m.detail);
    stopWorker();
    working = 0;
    const waiting = job;
    if (!waiting) return;
    problems.push(native ? t('STEP modülü başlatılamadı. Uygulamayı yeniden açın. Sorun sürerse Play Store’dan “Android System WebView” bileşenini güncelleyin.') : t('STEP modülü başlatılamadı. İnternet bağlantısını kontrol edip yeniden deneyin. iPhone için iOS 17.2 veya üstü gerekir.'));
    queue = [];
    dropJob();
    return settle();
  }
  if (m.type === 'revived') return revived();
  if (m.type === 'lost') return gone();
  if (m.type === 'error' && m.code === 'bellek') { console.warn(m.detail); return job && m.file === job.id ? short() : gone(); }
  if (m.type === 'error' && m.again) { console.warn(m.detail); return revived(); }
  if (m.type === 'measured') return onMeasured(m);
  if (m.type === 'chosen') return onChosen(m);
  if (m.type === 'faces' || m.type === 'outline') { quote.learn(m); outerCame(m); return listSoon(); }
  if (m.type === 'oriented') { partList.learn(m); if (docs.length && allParts().length === 1) describeDocs(); return listSoon(); }
  if (m.type === 'size') return weight.measured(m);
  if (m.type === 'volume') { weight.receive(m, mode === 'weight'); return listSoon(); }
  if (m.type === 'single') { if (single?.ask === m.ask) single.done(m.step); return; }
  if (m.type === 'brep') { m.brep ? copying?.resolve(m.brep) : copying?.reject(m.detail); copying = null; return; }
  if (m.type === 'done' || m.type === 'error') working = 0;
  if (m.type === 'error') console.warn(m.detail);
  if (!job || m.file !== job.id) return; // vazgeçilen dosya
  if (m.type === 'error') {
    problems.push(t('“{ad}” açılamadı. Dosya bozuk, eksik veya cihaz belleği için fazla büyük olabilir.', { ad: job.name }));
    dropJob();
    if (!docs.length) startWorker(); // hata sonrası belleği boşalt
    return next();
  }
  if (m.type === 'read') { Object.assign(job, { parts: m.parts, unique: m.unique, outside: m.outside, node: growTree(job.name, m.nodes) }); stage(t('Model oluşturuluyor'), t('{n} gövde', { n: m.parts }), 0.7); return; }
  if (m.type === 'part') { addPart(m); stage(t('Model oluşturuluyor'), `${m.done} / ${m.total}`, 0.7 + 0.3 * m.done / m.total); return; }
  if (m.type === 'done') finish(m);
}
function stage(title, detail, ratio) {
  $('busy').hidden = false;
  $('stage').textContent = title;
  $('detail').textContent = job && job.of > 1 ? t('Dosya {sira}/{n}: {is}', { sira: job.nth, n: job.of, is: detail }) : detail;
  $('fill').style.transform = `scaleX(${ratio})`;
}
// Okuma tek parça bir iştir ve ara bilgi vermez; geçen süre, takılmadığını gösterir.
function reading() {
  const mine = job;
  clearInterval(reading.timer);
  const tick = () => {
    if (job !== mine || mine.parts) return clearInterval(reading.timer);
    const s = (performance.now() - mine.start) / 1000;
    stage(t('Dosya okunuyor'), t('{mb} MB, {s} sn', { mb: fmt(mine.bytes / 1e6), s: fmt(s, 0) }), 0.4 + 0.3 * (1 - Math.exp(-s / (1 + mine.bytes / 2e6))));
  };
  tick();
  reading.timer = setInterval(tick, 500);
}
// add: açık dosyaların yanına ekler; değilse onların yerine açar.
// again: sayfa yeniden başladıktan sonra geri yüklenen iş (tasi.js, unfinished).
async function openFiles(files, add = false, again = null) {
  files = [...files];
  if (!files.length) return;
  sheet();
  $('fail').hidden = true;
  const good = [], bad = [];
  for (const f of files) {
    try {
      const head = new TextDecoder('latin1').decode(await f.slice(0, 2048).arrayBuffer());
      if (head.includes('ISO-10303-21')) good.push(f); else bad.push(t('“{ad}” STEP dosyası değil. .stp veya .step uzantılı bir dosya seçin.', { ad: f.name }));
    } catch { bad.push(t('“{ad}” okunamadı. Dosya iCloud veya Drive’daysa önce cihaza indirin.', { ad: f.name })); }
  }
  if (!good.length) return fail(t('Dosya açılamadı'), bad.join(' '));
  if (job && add) return; // okuma sürerken ekleme seçeneği zaten çıkmaz
  add = add && docs.length > 0;
  if (!add && !job && !await mayClose(docs)) return;
  if (!add) {
    run++;
    lost = 0;
    resuming = again;
    if (!worker || working || light || again?.light || usedMB > 25) startWorker(!!again?.light); // dosya açılırken kapanan sayfada yeni deneme sade ayrıntıyla yapılır
    job = null;
    clear();
    docs = []; problems = [];
  }
  problems.push(...bad);
  adding = add;
  batchStart = performance.now();
  queue = good.map((file, i) => ({ file, nth: i + 1, of: good.length }));
  setMode('');
  ready(false);
  $('start').hidden = true;
  $('tools').hidden = $('name').hidden = false;
  const mine = run;
  if (!again) await held.begin(good, add);
  if (mine !== run) return;
  if (!add) { $('fname').textContent = good.length > 1 ? t('{n} dosya', { n: good.length }) : good[0].name; $('fsub').textContent = $('fcount').textContent = ''; fitName(); }
  next();
}
async function next() {
  const mine = run, item = queue.shift();
  if (!item) return settle();
  const { file, nth, of } = item;
  const me = job = { id: ++lastId, source: file, name: file.name, bytes: file.size, start: performance.now(), nth, of, move: new THREE.Matrix4() };
  if (engineReady) reading();
  else stage(t('STEP modülü yükleniyor'), t('İlk kullanımda indirilir: %{n}', { n: Math.round(engineRatio * 100) }), engineRatio * 0.4);
  let buffer;
  try { me.cut = await openRecord(file); buffer = await file.arrayBuffer(); } catch {}
  if (mine !== run || job !== me) return;
  if (!buffer) { problems.push(t('“{ad}” okunamadı.', { ad: file.name })); job = null; return next(); }
  if (!worker) startWorker();
  usedMB += buffer.byteLength / 1e6;
  working = me.id;
  worker.postMessage({ buffer, file: me.id, fresh: !docs.length }, [buffer]);
}
function finish(m) {
  const j = job;
  job = null;
  if (under(j.node).length) {
    docs.push(Object.assign(j, m, { copy: held.copyOf(j.source) }));
    try { restore(j); } catch (e) { console.warn('kayıt uygulanamadı', e); j.kept = JSON.stringify(recordOf(j)); }
    if (resuming?.opened && !resuming.clean.has(j.copy)) j.kept = null; // bilgiler henüz dosyada değil
    joinHistory(j);
    if (light) plainly = true;
    if (settings.recent && !resuming?.opened) keepRecent(j.source).then(showRecent);
    delete j.source;
  }
  else problems.push(j.outside?.length ? t('“{ad}” yalnızca montaj yapısını içeriyor, parçalar harici dosyalarda: {adlar}. Bu dosyaları da seçin veya montajı tek STEP dosyası olarak dışa aktarın.', { ad: j.name, adlar: j.outside.slice(0, 4).join(', ') + (j.outside.length > 4 ? '…' : '') }) : t('“{ad}” görüntülenebilir geometri içermiyor.', { ad: j.name }));
  if (m.failed) problems.push(t('“{ad}”: {n} parça oluşturulamadı, diğerleri açıldı.', { ad: j.name, n: m.failed }));
  next();
}
function dropMeshes(node) {
  for (const o of under(node)) {
    o.geometry.dispose();
    o.userData.lines.geometry.dispose();
    model.remove(o, o.userData.lines);
  }
  const stack = [node];
  while (stack.length) { const n = stack.pop(); tree.meshes[n] = []; stack.push(...tree.kids[n]); }
}
function dropJob() { // yarım kalan dosyayı temizler
  if (job?.node >= 0) dropMeshes(job.node);
  job = null;
}
async function closeDoc(d) {
  if (!await mayClose([d]) || !docs.includes(d)) return;
  clearPicks();
  tree.tapped = -1;
  pickPart(-1);
  dropMeshes(d.node);
  leaveHistory(d);
  docs = docs.filter(o => o !== d);
  notes.forget(d.move);
  worker?.postMessage({ forget: d.id });
  if (!docs.length) { held.forget(); clear(); return home(); }
  snap();
  if (docs.length < 2) layout = 'home';
  placeDocs();
  describeDocs();
  visibilityChanged();
  fit();
}
// Kuyruk bitti: görünümü, bilgiyi ve varsa sorunları göster.
let plainly = false; // son açılan dosyalardan biri sade ayrıntıyla okundu
let resuming = null; // kapanan sayfanın dosyaları geri yükleniyor
function settle() {
  wake();
  const back = resuming;
  resuming = null;
  if (docs.length) { snap(); const mine = run; setTimeout(() => { if (mine === run) held.calm(); }, 20e3); }
  else if (back) held.pause(); else held.forget();
  $('busy').hidden = true;
  if (docs.length) {
    if (layout !== 'home' || apart.at) placeDocs(); // yeni eklenen dosya da sıraya girer
    measure();
    if (adding) fit(); else look(VIEWS[0][1]);
    describeDocs(performance.now() - batchStart);
    ready(true);
    if (docs.length > 1) setMode('parts');
    partList.prepare();
  } else { clear(); home(); }
  const plain = plainly && t('Bellek sınırlı olduğu için eğrisel yüzeyler köşeli görünebilir. Ölçüm hassasiyeti etkilenmez.');
  if (back?.missed.length) problems.push(t('“{ad}” için bellek yetersiz. Diğer uygulamaları kapatıp yalnızca bu dosyayı açın.', { ad: back.missed.join(', ') }));
  if (docs.length && back?.opened && (back.saving || back.unsaved)) fail(t('Oturum geri yüklendi'), [back.saving ? t('Kaydetme sırasında sayfa yeniden başlatıldı. Verileriniz korundu. Dosya hedef klasörde yoksa yeniden kaydedin.') : t('Model ve kaydedilmemiş veriler geri yüklendi.'), plain].filter(Boolean).join(' '));
  else if (docs.length && plain) fail(t('Model düşük detayla açıldı'), plain);
  plainly = false;
  if (problems.length) fail(docs.length ? t('Bazı öğeler açılamadı') : t('Dosya açılamadı'), problems.join(' '));
  problems = [];
  if (arrived) offerArrived();
}
let took = 0;
// Bütün modelin ya da verilen parçaların dış ölçüsü. Okuyucunun kesin kutusu geldikçe üçgenlerden bulunanın yerini alır: yuvarlak yüzeyin üçgenleri biraz içeride kalır.
function outer(parts = allParts()) {
  const all = new THREE.Box3(), one = new THREE.Box3();
  let exact = true;
  for (const o of parts) if (!o.userData.box.isEmpty()) {
    const { matrix: m, home, picks } = o.userData, b = weight.known.get(picks.id)?.box, straight = b && [0, 1, 2, 4, 5, 6, 8, 9, 10].every(i => Math.abs(m[i]) < 1e-9 || Math.abs(m[i]) > 1 - 1e-9);
    if (!straight) exact = false;
    all.union(straight ? one.set(one.min.set(b[0], b[1], b[2]), one.max.set(b[3], b[4], b[5])).applyMatrix4(o.matrixHome ??= rowMajor(m)) : home); // dizili olsa da orijinal konumdaki ölçü
  }
  const turn = parts.length === 1 && allParts().length === 1 && partList.turnOf(parts); // tek parça eğikse kendi yönündeki ölçüsü
  const s = turn?.turned ? new THREE.Vector3(...[0, 1, 2].map(i => turn.box[i + 3] - turn.box[i])) : all.getSize(new THREE.Vector3());
  return { exact: exact || !!turn?.turned, text: `${[s.x, s.y, s.z].map(v => fmt(v, v < 1 ? 3 : 1)).join(' × ')}\u00a0mm` };
}
function describeDocs(ms) {
  if (ms) took = ms;
  const sum = k => docs.reduce((n, d) => n + d[k], 0), { exact, text: size } = outer(), bytes = sum('bytes');
  $('fname').textContent = docs.length > 1 ? t('{n} dosya', { n: docs.length }) : docs[0].name;
  $('fsub').textContent = size;
  $('fcount').textContent = fmt(partList.quantity(allParts().filter(drawable)) || allParts().length);
  fitName();
  const rows = [
    ...(docs.length > 1 ? [[t('Dosya#adet'), fmt(docs.length)]] : []),
    [exact ? t('Dış ölçü') : t('Dış ölçü (yaklaşık)'), size],
    [t('Parça'), counted(allParts())],
    [t('Dosya boyutu'), bytesText(bytes)],
    [adding ? t('Son açılış süresi') : t('Açılış süresi'), sec(took)],
  ];
  general = rows;
  showInfo();
}

/* ---------- bilgi: seçili parça ---------- */
let general = [], stuffOpen = false; // general: parça seçili değilken görünen satırlar. stuffOpen: malzeme seçenekleri açık
let single = null; // seçili parçanın ayrı dosyası: { key, ask, file, failed }
const INFO = ['dt', 'dd'];
function showInfo() {
  if ($('info').hidden || !docs.length) return;
  const i = tree.picked, doc = i >= 0 && docs.find(d => within(i, d.node)), one = partList.quantity(allParts().filter(drawable)) === 1;
  const meshes = (doc ? under(i) : one ? allParts() : []).filter(drawable), rows = doc ? partRows(i, doc) : [...general];
  if (!doc) single = null;
  if (meshes.length) rows.splice(doc ? 2 : 1, 0, [t('Malzeme'), stuffButton(meshes)]); else stuffOpen = false;
  $('facts').replaceChildren(...rows.flatMap(row => row.map((v, k) => { const e = document.createElement(INFO[k]); e.append(v); return e; })));
  $('infoStuff').hidden = !stuffOpen;
  $('infoSave').hidden = !doc || stuffOpen;
  $('infoSaveAs').disabled = doc && !isWhole(i, doc) && !single?.file;
}
// Gövdelerin hepsinde aynıysa malzemesi, değilse "Karışık"; hiç yoksa "Belirtilmemiş". Dokununca seçenekler açılır.
function stuffButton(meshes) {
  const all = meshes.map(m => m.userData.material || null), [first] = all, same = all.every(m => m?.name === first?.name && m?.density === first?.density), b = document.createElement('button');
  b.type = 'button'; b.id = 'infoMaterial';
  b.textContent = same ? materialName(first) || t('Belirtilmemiş') : t('Karışık');
  b.setAttribute('aria-label', t('Malzeme: {ad}, değiştir', { ad: b.textContent }));
  b.setAttribute('aria-expanded', stuffOpen);
  b.onclick = () => { stuffOpen = !stuffOpen; showInfo(); $('infoMaterial').focus({ preventScroll: true }); if (stuffOpen) $('infoStuff').scrollIntoView({ block: 'nearest' }); };
  for (const o of $('infoMaterials').children) o.setAttribute('aria-pressed', same && !!first && first.name === o.dataset.name);
  return b;
}
materialButtons($('infoMaterials'), material => {
  const meshes = (tree.picked >= 0 ? under(tree.picked) : allParts()).filter(drawable);
  stuffOpen = false;
  partList.material(material, [{ ids: meshes.map(m => m.userData.picks.id) }]);
  showInfo();
});
const isWhole = (i, doc) => i === doc.node || under(i).length === under(doc.node).length;
// Montajdaki adı. Adsız alt şekil ve gövde, içinde olduğu parçanın adını taşır.
function pickedName(i) {
  const doc = docs.find(d => within(i, d.node)), { name, body } = tree.nodes[i], meshes = under(i);
  if (i === doc.node || meshes.length === 1 && !body) return i === doc.node ? doc.name.replace(/\.(stp|step)$/i, '') : partName(meshes[0]);
  let up = body || !name ? tree.nodes[i].parent : -1;
  while (up > doc.node && (tree.nodes[up].body || !tree.nodes[up].name)) up = tree.nodes[up].parent;
  return [up > doc.node && tree.nodes[up].name, name].filter(Boolean).join(' ') || t('Seçili grup');
}
function partRows(i, doc) {
  const meshes = under(i), count = partList.quantity(meshes.filter(drawable)), size = sizeOf(meshes), whole = isWhole(i, doc);
  if (!whole) alone(i, doc);
  return [
    [t('Parça adı'), pickedName(i)],
    [size.exact ? t('Dış ölçü') : t('Dış ölçü (yaklaşık)'), size.text],
    ...(count > 1 ? [[t('Parça'), counted(meshes)]] : []),
    [t('Parça boyutu'), whole ? bytesText(doc.bytes) : single.file ? bytesText(single.file.size) : single.failed ? t('Hesaplanamadı') : t('Hesaplanıyor…')],
  ];
}
// Tek ürünün ölçüsü parça listesindekiyle aynıdır (milde çap × boy); alt montajın ve tek gövdenin kutusu modeldeki duruşuyla verilir.
function sizeOf(meshes) {
  const solid = meshes.filter(drawable), unit = solid[0] && partList.app.group(solid[0]), ids = new Set(solid.map(m => m.userData.picks.id));
  const all = solid[0] && new Set(allParts().filter(m => drawable(m) && partList.app.group(m) === unit).map(m => m.userData.picks.id));
  if (!unit || solid.some(m => partList.app.group(m) !== unit) || all.size !== ids.size || ids.size !== solid.length || solid.some(m => String(m.userData.matrix) !== String(solid[0].userData.matrix))) return outer(meshes);
  const turn = partList.turnOf(solid), infos = [...ids].map(id => weight.known.get(id));
  if (!turn || !infos.every(k => k?.box)) return outer(meshes);
  const s = measureUnit(solid, infos, turn), r = { type: s.guess, bar: s.bar, size: s.size };
  return { exact: true, text: `${dims(r)}\u00a0mm` };
}
// Seçili parçanın ayrı dosyası. Önce dosyadaki kayıtları olduğu gibi alınır (tek.js), olmazsa okuyucu geometriyi yeniden yazar.
let singles = 0;
function alone(i, doc) {
  const key = `${doc.id}:${i}`;
  if (single?.key === key) return;
  const mine = single = { key, ask: ++singles, file: null, failed: false }, meshes = under(i), name = pickedName(i);
  const done = bytes => { if (single !== mine) return; if (bytes) mine.file = new Blob([bytes]); else mine.failed = true; showInfo(); };
  mine.done = done;
  mine.rewrite = () => {
    if (single !== mine) return;
    if (!worker || lost > 2) return done(null);
    worker.postMessage({ single: { ask: mine.ask, name, parts: meshes.map(m => ({ id: m.userData.picks.id, matrix: m.userData.matrix, color: m.userData.base.rgb, name: partName(m) })) } });
  };
  const ids = new Map(meshes.map(m => [m.userData.picks.id, m])), root = meshes.length && meshes[0].userData.unit.node, body = meshes.length === 1 && tree.nodes[i].body ? tree.nodes[i].body - 1 : -1;
  const owner = body >= 0 ? tree.nodes[i].parent : i, { name: shown, part } = tree.nodes[owner], title = part || shown;
  const points = [...ids.values()].length === 1 ? sample(meshes[0]) : [];
  let w = null;
  try { if (title) w = new Worker(new URL('./tek.js?v=1', import.meta.url), { type: 'module' }); } catch (e) { console.warn(e); }
  if (!w || !meshes.length || body < 0 && meshes.length === 1 && root !== owner && within(owner, root)) { w?.terminate(); return mine.rewrite(); } // ürünün adsız alt şekli dosyada ayrı durmaz
  const end = out => { w.terminate(); out ? done(out) : mine.rewrite(); };
  w.onmessage = ({ data }) => end(data.out);
  w.onerror = e => { e.preventDefault(); end(null); };
  w.postMessage({ file: new Blob([doc.cut.head, doc.cut.tail]), want: { name: title, faces: [...ids.values()].reduce((n, m) => n + facesOf(m), 0), points, body, bodies: body >= 0 ? tree.kids[owner].length : 0 } });
}
const facesOf = m => { const { faceRanges: f } = m.userData.picks, all = new Set(); for (let g = 2; g < f.length; g += 3) all.add(f[g]); return all.size; };
const sample = m => { const { vertices: v } = m.userData.picks, n = v.length / 3; return n ? [0, 1, 2, 3].map(k => [...v.subarray(Math.floor(k * n / 4) * 3, Math.floor(k * n / 4) * 3 + 3)]) : []; };
$('infoSaveAs').onclick = async () => {
  const i = tree.picked, doc = docs.find(d => within(i, d.node));
  if (!doc) return;
  if (isWhole(i, doc)) { sheet(); return saver.ask(doc, { rename: true }); }
  const { file } = single, name = `${safeName(pickedName(i))}.stp`, note = recordOf(doc, false, i);
  const cut = await openRecord(file);
  sheet();
  saver.ask({ single: true, name, cut, note }, { rename: true });
};
function clear() {
  if (aside) { dropGlow(); aside = null; delete document.documentElement.dataset.aside; }
  lost = 0;
  single = null;
  view.clear(); data.clear();
  section.stop();
  notes.clear();
  weight.clear();
  partList.clear();
  rawBase = JSON.stringify(settings.raw);
  quote.clear();
  saver.end('cancel');
  layout = 'home';
  Object.assign(apart, { at: 0, way: new Map() });
  setMode('');
  clearTree();
  $('hiddenNote').hidden = true;
  scene.remove(model);
  model.traverse(o => o.geometry?.dispose());
  materials.forEach(m => m.dispose());
  materials.clear();
  model = new THREE.Group();
  scene.add(model);
  box.makeEmpty();
  draw();
}
const rowMajor = m => new THREE.Matrix4().set(...m, 0, 0, 0, 1);
// layer: üst üste gelen dosyalarda çakışan yüzeyler titremesin diye her dosya bir tık geriden çizilir, saydam olan önde kalır.
function material(rgb, vertex, layer, alpha = 1) {
  const key = [vertex ? 'v' : rgb.map(c => c.toFixed(3)), alpha, layer].join('/'), back = alpha < 1 ? layer * 0.2 : 1 + layer;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide, vertexColors: vertex, polygonOffset: true, polygonOffsetFactor: back, polygonOffsetUnits: back });
    if (!vertex) m.color.setRGB(...rgb, THREE.SRGBColorSpace);
    if (alpha < 1) Object.assign(m, { transparent: true, opacity: alpha, depthWrite: false, forceSinglePass: true });
    materials.set(key, m);
  }
  return m;
}
function exactBox(a, matrix) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < a.length; i += 3) b.expandByPoint(v.fromArray(a, i).applyMatrix4(matrix));
  return b;
}
function addPart(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3));
  g.setIndex(new THREE.BufferAttribute(p.indices, 1));
  if (p.colors) {
    const c = new THREE.Color();
    for (let i = 0; i < p.colors.length; i += 3) { c.setRGB(p.colors[i], p.colors[i + 1], p.colors[i + 2], THREE.SRGBColorSpace); c.toArray(p.colors, i); }
    g.setAttribute('color', new THREE.BufferAttribute(p.colors, 3));
  }
  const e = new THREE.BufferGeometry();
  e.setAttribute('position', new THREE.BufferAttribute(p.edgePoints, 3));
  e.setIndex(new THREE.BufferAttribute(p.edgeIndices, 1));
  for (const i of p.instances) {
    const own = !i.color && !!p.colors;
    const mesh = new THREE.Mesh(g, material(i.color || p.color, own, job.id % 4));
    const lines = new THREE.LineSegments(e, edgeMaterial);
    lines.visible = $('edges').getAttribute('aria-pressed') === 'true';
    lines.layers.set(1);
    const m = i.matrix;
    for (const o of [mesh, lines]) {
      o.matrixAutoUpdate = false;
      o.matrix.copy(rowMajor(m));
    }
    const node = job.node + 1 + i.node, home = exactBox(p.positions.length ? p.positions : p.edgePoints, mesh.matrix);
    mesh.userData = { node, unit: { id: i.unit.id, node: job.node + 1 + i.unit.node }, matrix: m, picks: p, lines, move: job.move, place: Object.assign(new THREE.Matrix4(), { file: job.move }), shift: new THREE.Vector3(), home, resting: home.clone(), box: home.clone(), base: { rgb: i.color || p.color, vertex: own }, paint: null, alpha: 1, layer: job.id % 4 };
    tree.meshes[node].push(mesh);
    model.add(mesh, lines);
  }
  if (!job.shown || performance.now() - job.shown > 600 + model.children.length / 2) {
    job.shown = performance.now();
    measure();
    if (adding) fit(); else look(VIEWS[0][1]);
  }
}
/* ---------- arayüz ---------- */
// mode: açık kalan çalışma paneli (ölçü, parçalar). sheet: geçici panel (aç, görünüş, bilgi).
function sheet(id) {
  for (const [panel, button] of [['opener', 'open'], ['views', 'viewBtn'], ['info', 'infoBtn'], ['paint', 'partsBtn']]) {
    const open = panel === id && $(panel).hidden;
    $(panel).hidden = !open;
    $(button).setAttribute('aria-expanded', open);
    if (open) id = 'open';
  }
  const PANELS = { measure: 'measureBtn', parts: 'partsBtn', section: 'viewBtn', draft: 'viewBtn', note: 'viewBtn', weight: 'infoBtn', align: 'partsBtn', apart: 'viewBtn', aside: 'infoBtn' };
  for (const panel in PANELS) $(panel).hidden = mode !== panel || id === 'open';
  for (const button of new Set(Object.values(PANELS))) $(button).setAttribute('aria-pressed', PANELS[mode] === button);
  showTapped();
}
function setMode(next) {
  if (aside && next !== 'aside') return closeAside();
  mode = next;
  $('partFind').value = '';
  tree.tapped = -1;
  clearPicks();
  pickPart(-1);
  sheet();
  if (mode === 'measure') showMeasure();
  if (mode === 'note') notes.use('');
  if (mode === 'align' && apart.at) setApart(0);
  if (mode === 'align') { align.undo = []; align.note = ''; showAlign(); }
  listParts();
  showCut();
  showApart();
  if (fitted) fit(); // panel modelin üstünü kapatmasın
  draw();
}
function ready(on) { for (const id of ['partsBtn', 'measureBtn', 'fit', 'viewBtn', 'infoBtn']) $(id).disabled = !on; }
function home() { $('fail').hidden = true; showRecent(); $('start').hidden = false; $('tools').hidden = $('name').hidden = true; }
function fail(title, text) { $('failTitle').textContent = title; $('failText').textContent = text; $('fail').hidden = false; }
$('failClose').onclick = () => { $('fail').hidden = true; };
// Açık dosya varsa önce sorulur; okuma sürerken ekleme yapılamadığı için doğrudan dosya seçilir.
$('open').onclick = () => { forgetArrived(); if (docs.length && !job) sheet('opener'); else $('file').click(); };
$('openBig').onclick = () => $('file').click();
$('openNew').onclick = () => { sheet(); const files = forgetArrived(); files ? openFiles(files) : $('file').click(); };
$('openAdd').onclick = () => { sheet(); const files = forgetArrived(); files ? openFiles(files, true) : $('fileAdd').click(); };
// Android'de başka uygulamadan gelen dosya: model açıksa aynı soru sorulur, okuma sürüyorsa bitmesi beklenir.
let arrived = null;
function forgetArrived() { const files = arrived; arrived = null; $('openerName').hidden = true; $('keepers').hidden = $('closeAll').hidden = false; return files; }
function offerArrived() {
  if (job || queue.length || resuming) return;
  if (!docs.length) return openFiles(forgetArrived());
  $('openerName').textContent = arrived.map(f => f.name).join(', ');
  $('openerName').hidden = false;
  $('keepers').hidden = $('closeAll').hidden = true;
  if ($('opener').hidden) sheet('opener');
}
$('file').onchange = e => { openFiles(e.target.files); e.target.value = ''; };
$('fileAdd').onchange = e => { openFiles(e.target.files, true); e.target.value = ''; };
// Dil değişince açık dosya ve paneller yerinde kalır, yalnız yazılar yenilenir.
function relabel() {
  ownMaterials();
  translatePage();
  for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', b.dataset.lang === language());
  for (const n of tree.nodes) if (n.body) n.name = t('Gövde {n}', { n: n.body });
  for (const i of notes.every()) if (i.row) i.text = say(i.row);
  if (docs.length) describeDocs();
  align.note = '';
  $('fail').hidden = true; // eski dilde kalmasın
  showAlign(); showDraft(); showMeasure(); showEdges(); showCut(); showApart(); notes.show(); listParts(); partList.show(); showSettings(); quote.show(); showRecent();
  if (mode === 'weight') weight.show();
}
for (const b of document.querySelectorAll('.lang button')) b.onclick = () => { setLanguage(b.dataset.lang); relabel(); };
$('legalBtn').onclick = () => { $('legal').hidden = false; $('legal').scrollTop = 0; $('legalClose').focus(); };
$('legalClose').onclick = () => { $('legal').hidden = true; $('legalBtn').focus(); };
$('cancel').onclick = () => {
  run++;
  queue = [];
  const id = job?.id;
  resuming = null;
  dropJob();
  if (docs.length) worker?.postMessage({ forget: id }); // açık dosyalar kalır, okuyucu işini arkada bitirir
  else startWorker();
  settle();
};
$('measureBtn').onclick = () => setMode(mode === 'measure' ? '' : 'measure');
$('partsBtn').onclick = () => setMode(mode === 'parts' ? '' : 'parts');
$('showAll').onclick = $('hiddenNote').onclick = () => { view.run(() => show(allParts(), true)); visibilityChanged(); fit(); };
$('clear').onclick = () => { clearPicks(); showMeasure(); };
$('kinds').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  tool.kind = b.dataset.kind;
  for (const o of $('kinds').children) o.setAttribute('aria-pressed', o === b);
};
$('fit').onclick = () => { sheet(); fit(); };
$('viewBtn').onclick = () => { $('apartBtn').disabled = pieces().length < 2; sheet('views'); };
$('infoBtn').onclick = () => { stuffOpen = false; sheet('info'); showInfo(); };
function showEdges() { $('edges').textContent = $('edges').getAttribute('aria-pressed') === 'true' ? t('Kenar çizgilerini gizle') : t('Kenar çizgilerini göster'); }
$('edges').onclick = e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  showEdges();
  for (const o of shown()) o.userData.lines.visible = on;
  draw();
};
addEventListener('dragover', e => { e.preventDefault(); $('drop').hidden = false; });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', e => { e.preventDefault(); $('drop').hidden = true; openFiles(e.dataTransfer.files); });

/* ---------- internetsiz kullanım ---------- */
let pageSaved = false;
async function offlineReady() { // hem sayfa hem okuyucu cihazdaysa söyle
  if (!pageSaved || !engineReady) return;
  try { $('offline').hidden = !(await (await caches.open('step-motor-1')).keys()).length; } catch {}
}
if (native) $('offline').hidden = false; // her şey uygulamanın içinde
else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    pageSaved = true;
    navigator.storage?.persist?.().catch(() => {});
    return offlineReady();
  }).catch(e => console.warn('internetsiz kullanım açılamadı', e));
}

// Sayfa büyütülürse çerçeve ve antet ekrandan taşar: iki parmak yalnız modeli yakınlaştırır. Sayfa bir şekilde büyüdüyse geri küçültülebilir.
const enlarged = () => (visualViewport?.scale || 1) > 1.01;
document.addEventListener('gesturestart', e => { if (!enlarged()) e.preventDefault(); });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable && !enlarged()) e.preventDefault(); }, { passive: false });
addEventListener('focusout', () => { if (!enlarged()) scrollTo(0, 0); }); // klavye kapanınca iPhone sayfayı kaymış bırakabilir

relabel();
startWorker(); // dosya seçilirken okuyucu arka planda hazırlanır
const app = connect({
  arrived: files => { arrived = files; offerArrived(); },
  open: () => !!mode || tree.tapped >= 0 || ['opener', 'views', 'info', 'paint'].some(id => !$(id).hidden),
  leave() { // açık paneli kapatır
    if (['opener', 'views', 'info', 'paint'].some(id => !$(id).hidden)) { forgetArrived(); sheet(); return true; }
    if (!mode && tree.tapped < 0) return false;
    if (mode) leave(); else { tree.tapped = -1; pickPart(-1); showTapped(); }
    return true;
  },
});
const left = await held.unfinished();
if (left?.files.length) { resuming = left; openFiles(left.files, false, left); }
else if (left) fail(t('Dosya açılamadı'), t('“{ad}” için bellek yetersiz kaldı, sayfa yeniden başlatıldı. Diğer uygulama ve sekmeleri kapatıp yalnızca bu dosyayı açın.', { ad: left.names.join(', ') }) + (left.kept ? ' ' + t('Kaydedilmemiş veriler saklanıyor. Uygulamayı yeniden açtığınızda tekrar denenir.') : ''));
else if (app?.oldu) fail(t('Model kapandı'), t('Android, bellek açmak için modeli kapattı. Dosyayı yeniden açın.'));
delete document.documentElement.dataset.yarim;
if (app?.gelen.length) uygulama.gelen(app.gelen);
