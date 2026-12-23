import * as THREE from 'three';

const $ = id => document.getElementById(id);
const canvas = $('view');
const fmt = (n, d = 1) => n.toLocaleString('tr-TR', { maximumFractionDigits: d });
const sec = ms => fmt(ms / 1000, 1) + ' sn';

/* ---------- sahne ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
} catch {
  fail('3B görüntü açılamadı', 'Bu tarayıcı WebGL desteklemiyor ya da kapalı. Safari veya Chrome’un güncel sürümünü dene.');
}
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
const headlight = new THREE.DirectionalLight(0xffffff, 2.1);
headlight.position.set(-0.5, 0.8, 1);
camera.add(headlight, headlight.target);
headlight.target.position.set(0, 0, -1);
scene.add(camera, new THREE.HemisphereLight(0xffffff, 0x8a8f96, 1.5));
let model = new THREE.Group();
scene.add(model);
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
  requestAnimationFrame(() => { queued = false; place(); renderer.render(scene, camera); });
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  draw();
});
size.observe(canvas);
canvas.addEventListener('webglcontextrestored', draw);

function measure() {
  model.updateMatrixWorld(true);
  box.setFromObject(model, true);
  if (box.isEmpty()) return;
  box.getCenter(mid);
  radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1e-3);
}

/* ---------- görünüşler (Z yukarı) ---------- */
const VIEWS = [['İzometrik', [1, -1, 0.8]], ['Ön', [0, -1, 0]], ['Üst', [0, 0, 1]], ['Sağ', [1, 0, 0]], ['Ters izo', [-1, 1, -0.8]], ['Arka', [0, 1, 0]], ['Alt', [0, 0, -1]], ['Sol', [-1, 0, 0]]];
function look([x, y, z]) {
  const eye = new THREE.Vector3(x, y, z), up = new THREE.Vector3(0, 0, 1);
  if (!x && !y) up.set(0, z > 0 ? 1 : -1, 0);
  cam.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, new THREE.Vector3(), up));
  fit();
}
function fit() {
  if (box.isEmpty()) return;
  const inv = cam.q.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid).applyQuaternion(inv);
    b.expandByPoint(v);
  }
  const s = b.getSize(v), w = canvas.clientWidth, h = canvas.clientHeight;
  const top = 72, bottom = 84; // başlık ve araç çubuğu
  const px = Math.max(s.x / Math.max(w - 40, 50), s.y / Math.max(h - top - bottom - 24, 50), 1e-6);
  cam.scale = px * Math.min(w, h);
  cam.c.copy(mid).add(new THREE.Vector3(0, (top - bottom) / 2 * px, 0).applyQuaternion(cam.q));
  draw();
}
$('views').append(...VIEWS.map(([label, dir]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = () => { look(dir); sheet(); };
  return b;
}));

/* ---------- dokunma ---------- */
const fingers = new Map();
const pivot = new THREE.Vector3();
let lastTap = 0, moved = 0;
const right = () => new THREE.Vector3(1, 0, 0).applyQuaternion(cam.q);
const up = () => new THREE.Vector3(0, 1, 0).applyQuaternion(cam.q);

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
  ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), camera);
  const hit = ray.intersectObjects(model.children.filter(o => o.isMesh), false)[0];
  if (hit) pivot.copy(hit.point);
}
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) { moved = 0; if (e.button === 0) pickPivot(e.clientX, e.clientY); }
  sheet();
});
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  if (fingers.size === 1) {
    moved += Math.abs(dx) + Math.abs(dy);
    if (e.buttons & 6 || e.shiftKey) pan(dx, dy);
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
  if (fingers.size === 1) { const [f] = fingers.values(); pickPivot(f.x, f.y); }
  if (!fingers.size && e.type === 'pointerup' && moved < 8) {
    if (e.timeStamp - lastTap < 320) { fit(); lastTap = 0; } else lastTap = e.timeStamp;
  }
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); draw(); }, { passive: false });
canvas.addEventListener('keydown', e => {
  const s = { ArrowLeft: [up, 0.1], ArrowRight: [up, -0.1], ArrowUp: [right, 0.1], ArrowDown: [right, -0.1] }[e.key];
  if (s) { pivot.copy(mid); turn(s[0](), s[1]); draw(); e.preventDefault(); }
  if (e.key === '+' || e.key === '-') { const r = canvas.getBoundingClientRect(); zoom(e.key === '+' ? 0.85 : 1.18, r.width / 2, r.height / 2); draw(); }
});

/* ---------- okuma ---------- */
const materials = new Map();
let worker, engineReady = false, engineRatio = 0, job = null, usedMB = 0;
function startWorker() {
  worker?.terminate();
  engineReady = false; engineRatio = 0; usedMB = 0;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => onWorker(data);
  worker.onerror = e => onWorker({ type: 'error', code: 'motor', detail: e.message || '' });
}
function onWorker(m) {
  if (m.type === 'engine') { engineRatio = m.ratio; if (job && !engineReady) stage('Okuyucu hazırlanıyor', `İlk açılışta indirilir: %${Math.round(m.ratio * 100)}`, m.ratio * 0.4); return; }
  if (m.type === 'ready') { engineReady = true; if (job) { job.start = performance.now(); stage('Dosya okunuyor', job.name, 0.45); } return; }
  if (m.type === 'error') {
    const had = job;
    job = null;
    $('busy').hidden = true;
    if (m.code === 'motor') { worker.terminate(); worker = null; }
    else startWorker(); // hata sonrası belleği boşalt
    if (had) {
      if (m.code === 'motor') fail('Okuyucu başlatılamadı', 'İnternet bağlantını kontrol edip yeniden dene. iPhone’da iOS 17.2 veya üstü gerekir (Ayarlar › Genel › Yazılım Güncelleme).');
      else fail('Dosya açılamadı', 'Dosya bozuk, eksik ya da bu telefon için fazla büyük olabilir.');
      if (!model.children.length) home();
    }
    console.warn(m.code, m.detail);
    return;
  }
  if (!job) return;
  if (m.type === 'read') { Object.assign(job, { parts: m.parts, unique: m.unique }); stage('Parçalar çiziliyor', `${m.parts} parça`, 0.6); return; }
  if (m.type === 'part') { addPart(m); stage('Parçalar çiziliyor', `${m.done} / ${m.total}`, 0.6 + 0.4 * m.done / m.total); return; }
  if (m.type === 'done') finish(m);
}
function stage(title, detail, ratio) {
  $('busy').hidden = false;
  $('stage').textContent = title;
  $('detail').textContent = detail;
  $('fill').style.transform = `scaleX(${ratio})`;
}
async function openFile(file) {
  if (!file) return;
  sheet();
  $('fail').hidden = true;
  let buffer;
  try { buffer = await file.arrayBuffer(); } catch { return fail('Dosya okunamadı', 'Dosya iCloud veya Drive’daysa önce telefona indir, sonra yeniden dene.'); }
  const head = new TextDecoder('latin1').decode(buffer.slice(0, 2048));
  if (!head.includes('ISO-10303-21')) return fail('Bu bir STEP dosyası değil', `“${file.name}” açılamadı. Uzantısı .stp veya .step olan bir dosya seç.`);
  if (!worker || job || usedMB > 25) startWorker();
  usedMB += buffer.byteLength / 1e6;
  clear();
  job = { name: file.name, bytes: buffer.byteLength, start: performance.now(), triangles: 0 };
  $('start').hidden = true;
  $('tools').hidden = $('name').hidden = false;
  $('fname').textContent = file.name;
  $('fsub').textContent = '';
  ready(false);
  if (engineReady) stage('Dosya okunuyor', file.name, 0.45);
  else stage('Okuyucu hazırlanıyor', `İlk açılışta indirilir: %${Math.round(engineRatio * 100)}`, engineRatio * 0.4);
  worker.postMessage({ buffer }, [buffer]);
}
function clear() {
  scene.remove(model);
  model.traverse(o => o.geometry?.dispose());
  materials.forEach(m => m.dispose());
  materials.clear();
  model = new THREE.Group();
  scene.add(model);
  box.makeEmpty();
  draw();
}
function material(rgb, vertex) {
  const key = vertex ? 'v' : rgb.map(c => c.toFixed(3)).join();
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide, vertexColors: vertex, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    if (!vertex) m.color.setRGB(...rgb, THREE.SRGBColorSpace);
    materials.set(key, m);
  }
  return m;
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
    const own = !i.color && p.colors;
    const mesh = new THREE.Mesh(g, material(i.color || p.color, !!own));
    const lines = new THREE.LineSegments(e, edgeMaterial);
    lines.visible = $('edges').getAttribute('aria-pressed') === 'true';
    const m = i.matrix;
    for (const o of [mesh, lines]) {
      o.matrixAutoUpdate = false;
      o.matrix.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1);
      o.userData.path = i.path;
    }
    model.add(mesh, lines);
    job.triangles += p.indices.length / 3;
  }
  if (!job.shown || performance.now() - job.shown > 600) {
    job.shown = performance.now();
    measure();
    look(VIEWS[0][1]);
  }
}
function finish(m) {
  const j = job;
  job = null;
  $('busy').hidden = true;
  if (!model.children.length) { home(); return fail('Gösterilecek parça yok', 'Dosya okundu ama içinde katı ya da yüzey bulunamadı.'); }
  measure();
  look(VIEWS[0][1]);
  ready(true);
  const s = box.getSize(new THREE.Vector3()), total = performance.now() - j.start;
  $('fsub').textContent = `${fmt(s.x)} × ${fmt(s.y)} × ${fmt(s.z)} mm`;
  const rows = [
    ['Dış ölçü (yaklaşık)', `${fmt(s.x)} × ${fmt(s.y)} × ${fmt(s.z)} mm`],
    ['Parça', j.parts === j.unique ? fmt(j.parts) : `${fmt(j.parts)} (${fmt(j.unique)} farklı)`],
    ['Dosya boyutu', j.bytes < 1e6 ? `${fmt(j.bytes / 1e3, 0)} KB` : `${fmt(j.bytes / 1e6)} MB`],
    ['Açılış süresi', sec(total)],
    ['Okuma / çizim', `${sec(m.readMs)} / ${sec(m.meshMs)}`],
    ['Üçgen', fmt(j.triangles, 0)],
  ];
  if (m.failed) rows.push(['Çizilemeyen parça', fmt(m.failed)]);
  $('facts').replaceChildren(...rows.flatMap(([k, v]) => {
    const a = document.createElement('dt'), b = document.createElement('dd');
    a.textContent = k; b.textContent = v;
    return [a, b];
  }));
  if (m.failed) fail('Bazı parçalar çizilemedi', `${m.failed} parça gösterilemiyor. Diğerleri açık.`);
}

/* ---------- arayüz ---------- */
function sheet(id) {
  for (const [panel, button] of [['views', 'viewBtn'], ['info', 'infoBtn']]) {
    const show = panel === id && $(panel).hidden;
    $(panel).hidden = !show;
    $(button).setAttribute('aria-expanded', show);
  }
}
function ready(on) { for (const id of ['fit', 'viewBtn', 'edges', 'infoBtn']) $(id).disabled = !on; }
function home() { $('start').hidden = false; $('tools').hidden = $('name').hidden = true; }
function fail(title, text) { $('failTitle').textContent = title; $('failText').textContent = text; $('fail').hidden = false; }
$('failClose').onclick = () => { $('fail').hidden = true; };
$('open').onclick = $('openBig').onclick = () => $('file').click();
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
$('sample').onclick = async () => {
  try {
    const r = await fetch('./ornek-stp.txt');
    if (!r.ok) throw 0;
    openFile(new File([await r.blob()], 'Örnek bağlama aparatı.stp'));
  } catch { fail('Örnek açılamadı', 'İnternet bağlantını kontrol edip yeniden dene.'); }
};
$('cancel').onclick = () => { job = null; $('busy').hidden = true; clear(); home(); startWorker(); };
$('fit').onclick = () => { sheet(); fit(); };
$('viewBtn').onclick = () => sheet('views');
$('infoBtn').onclick = () => sheet('info');
$('edges').onclick = e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  model.children.forEach(o => { if (o.isLineSegments) o.visible = on; });
  draw();
};
addEventListener('dragover', e => { e.preventDefault(); $('drop').hidden = false; });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', e => { e.preventDefault(); $('drop').hidden = true; openFile(e.dataTransfer.files[0]); });

startWorker(); // dosya seçilirken okuyucu arka planda hazırlanır
