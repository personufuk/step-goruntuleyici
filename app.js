import * as THREE from 'three';
import { Section } from './kesit.js?v=1';

const $ = id => document.getElementById(id);
const canvas = $('view');
const fmt = (n, d = 1) => n.toLocaleString('tr-TR', { maximumFractionDigits: d });
const sec = ms => fmt(ms / 1000, 1) + ' sn';

/* ---------- sahne ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: 'low-power' });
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
let mode = '', fitted = false; // fitted: kullanıcı görünümü elle değiştirmedi
let model = new THREE.Group();
scene.add(model);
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
  requestAnimationFrame(() => { queued = false; place(); renderer.render(scene, camera); drawMarks(); });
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
  const all = new THREE.Box3();
  for (const o of model.children) if (o.isMesh && o.visible && !o.userData.box.isEmpty()) all.union(o.userData.box);
  cutModel();
  if (all.isEmpty()) return; // her şey gizliyken son görünüm korunur
  box.copy(all);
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
  fitted = true;
  const inv = cam.q.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid).applyQuaternion(inv);
    b.expandByPoint(v);
  }
  const s = b.getSize(v), w = canvas.clientWidth, h = canvas.clientHeight;
  const top = 72, bottom = 84 + (mode ? $(mode).offsetHeight + 8 : 0); // başlık, araç çubuğu, açık panel
  const px = Math.max(s.x / Math.max(w - 40, 50), s.y / Math.max(h - top - bottom - 24, 50), 1e-6);
  cam.scale = px * Math.min(w, h);
  cam.c.copy(mid).add(new THREE.Vector3(0, (top - bottom) / 2 * px, 0).applyQuaternion(cam.q));
  draw();
}
$('views').prepend(...VIEWS.map(([label, dir]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = () => { sheet(); look(dir); };
  return b;
}));

/* ---------- ölçü ---------- */
const COLORS = ['#0a6cff', '#d6006c'];
const marks = $('marks'), pen = marks.getContext('2d');
const tool = { kind: '', picks: [], result: null, ask: 0 };

const local = new THREE.Matrix4(), tmp = new THREE.Vector3();
function toScreen(v) {
  v.project(camera);
  return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight];
}
// Işının ilk çarptığı yer. Kesilen yarı yok sayılır; ışın dolu kesit yüzeyinden girdiyse cap: true döner.
function firstHit(x, y, meshes = shown()) {
  ray.setFromCamera(new THREE.Vector2(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2), camera);
  const hit = ray.intersectObjects(meshes, false).find(h => !section.hides(h.point));
  if (!hit || !section.on || !hit.object.userData.picks.solid || section.plane.normal.dot(ray.ray.direction) <= 0) return hit;
  const inside = tmp.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).dot(ray.ray.direction) > 0; // gövdenin içinden çıkıyor
  const point = inside && ray.ray.intersectPlane(section.plane, new THREE.Vector3());
  return point ? { cap: true, object: hit.object, point, distance: point.distanceTo(ray.ray.origin) } : hit;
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
  for (const c of near.slice(0, 24)) {
    const [px, py] = toScreen(c.at.clone()), wall = firstHit(px, py, meshes);
    if (!wall || wall.distance > ray.ray.direction.dot(tmp.copy(c.at).sub(ray.ray.origin)) - radius * 2e-3 - pixel() * 1.5) return c;
  }
  if (tool.kind === 'vertex' || tool.kind === 'edge') return null;
  const hit = firstHit(x, y, meshes);
  if (!hit || hit.cap) return hit && { cap: true };
  const f = hit.object.userData.picks.faceRanges, at = hit.faceIndex * 3;
  for (let g = 0; g < f.length; g += 3) if (at >= f[g] && at < f[g] + f[g + 1]) return { mesh: hit.object, kind: 'face', index: f[g + 2], range: g, at: hit.point.clone() };
  return null;
}
function tapPick(clientX, clientY) {
  const r = canvas.getBoundingClientRect(), p = pick(clientX - r.left, clientY - r.top);
  if (!p || p.cap) { showMeasure(p ? 'Burası kesit yüzeyi. Ölçü için parçanın kendi kenarına, köşesine ya da yüzeyine dokun.' : tool.kind === 'vertex' ? 'Burada köşe noktası yok. Biraz yakınlaştırıp yeniden dene.' : tool.kind === 'edge' ? 'Burada kenar yok. Biraz yakınlaştırıp yeniden dene.' : 'Modelin üstüne dokun.'); return; }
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
function ask() { // dosyalar yan yana dizili olsa da ölçü orijinal konumlarla alınır
  tool.result = null;
  const id = ++tool.ask;
  if (tool.picks.length && !worker) startWorker();
  if (tool.picks.length) worker.postMessage({ ask: id, items: tool.picks.map(p => ({ part: p.mesh.userData.picks.id, matrix: p.mesh.userData.matrix, kind: p.kind, index: p.index, hit: p.at.clone().sub(p.mesh.userData.shift).toArray() })) });
  showMeasure();
}
function onMeasured(m) {
  if (m.ask !== tool.ask) return;
  tool.result = m;
  showMeasure(m.failed ? 'Bu seçim ölçülemedi. Başka bir yer seç.' : '');
}
function say(r) {
  const v = r.unit === 'mm²' ? fmt(r.value, 1) : fmt(Math.abs(r.value) < 5e-4 ? 0 : r.value, 3);
  return `${r.prefix || ''}${v}${r.unit === '°' ? '°' : ' ' + r.unit}`;
}
function showMeasure(note = '') {
  const m = tool.result, n = tool.picks.length;
  const one = m && !m.failed && m.singles[0], rows = !one ? [] : m.pair ? m.pair.rows : one.rows;
  const xyz = one && !m.pair && one.title === 'Nokta';
  $('leadName').textContent = !rows.length ? '' : m.pair ? rows[0].label : `${one.title}${xyz ? '' : ' · ' + rows[0].label}${one.approx ? ' (yaklaşık)' : ''}`;
  $('lead').textContent = !rows.length ? '' : xyz ? rows.map(r => fmt(r.value, 3)).join(' ; ') : say(rows[0]);
  $('hint').textContent = note || (n === 0 ? 'Bir nokta, kenar, delik ya da yüzeye dokun.' : n === 1 && m ? 'Mesafe veya açı için ikinci yere dokun.' : n && !m ? 'Ölçülüyor…' : m?.pair && arranged && tool.picks[0].mesh.userData.shift !== tool.picks[1].mesh.userData.shift ? 'Dosyalar yan yana dizili. Bu ölçü orijinal konumlarına göredir.' : '');
  $('rows').replaceChildren(...(xyz ? [] : rows.slice(1)).flatMap(r => {
    const a = document.createElement('dt'), b = document.createElement('dd');
    a.textContent = r.label; b.textContent = say(r);
    return [a, b];
  }));
  $('clear').hidden = !n;
  draw();
}
function drawMarks() {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (marks.width !== Math.round(w * dpr) || marks.height !== Math.round(h * dpr)) { marks.width = Math.round(w * dpr); marks.height = Math.round(h * dpr); }
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
  if (mode !== 'measure') return;
  pen.lineCap = pen.lineJoin = 'round';
  const stroke = (pts, color, width, dash = []) => {
    pen.beginPath();
    pts.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
    pen.setLineDash([]); pen.strokeStyle = '#fff'; pen.lineWidth = width + 3; pen.stroke();
    pen.setLineDash(dash); pen.strokeStyle = color; pen.lineWidth = width; pen.stroke();
    pen.setLineDash([]);
  };
  const dot = ([x, y], color, r = 6) => { pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fillStyle = color; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = '#fff'; pen.stroke(); };
  tool.picks.forEach((p, i) => {
    if (p.kind === 'vertex') dot(toScreen(p.at.clone()), COLORS[i]);
    if (p.kind === 'edge') {
      const { edgeRanges: r, edgePoints: e } = p.mesh.userData.picks, pts = [];
      for (let j = r[p.range]; j < r[p.range] + r[p.range + 1]; j++) pts.push(toScreen(new THREE.Vector3().fromArray(e, j * 3).applyMatrix4(p.mesh.matrixWorld)));
      stroke(pts, COLORS[i], 4);
    }
    const c = tool.result?.singles?.[i]?.center;
    if (c) dot(toScreen(new THREE.Vector3(...c).add(p.mesh.userData.shift)), COLORS[i], 4);
  });
  const m = tool.result;
  if (!m || m.failed) return;
  const line = m.pair?.line?.map((p, i) => toScreen(new THREE.Vector3(...p).add(tool.picks[m.pair.swapped ? 1 - i : i].mesh.userData.shift)));
  if (line) { stroke(line, '#17191b', 2, [6, 5]); line.forEach(p => dot(p, '#17191b', 3.5)); }
  if (m.pair ? !line : m.singles[0].title === 'Nokta') return;
  const [x, y] = line ? [(line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2] : toScreen(tool.picks[0].at.clone());
  const text = say((m.pair || m.singles[0]).rows[0]);
  pen.font = '600 15px system-ui,-apple-system,sans-serif';
  const tw = pen.measureText(text).width + 16, bx = Math.max(6, Math.min(w - tw - 6, x - tw / 2)), by = Math.max(6, y - 44);
  pen.fillStyle = '#17191b'; pen.beginPath(); pen.roundRect(bx, by, tw, 28, 8); pen.fill();
  pen.fillStyle = '#fff'; pen.textBaseline = 'middle'; pen.fillText(text, bx + 8, by + 14.5);
}

/* ---------- parçalar ---------- */
const tree = { nodes: [], kids: [], meshes: [], folded: new Set(), picked: -1, glow: null };
const shown = () => model.children.filter(o => o.isMesh && o.visible);

function clearTree() { Object.assign(tree, { nodes: [], kids: [], meshes: [], folded: new Set(), picked: -1 }); }
function growTree(name, nodes) { // her dosya kendi satırının altına eklenir
  const root = tree.nodes.length, first = root + 1;
  for (const n of [{ parent: -1, name }, ...nodes.map(n => ({ name: n.name, parent: n.parent < 0 ? root : n.parent + first }))]) {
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
const ICON = { on: '<path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', off: '<path d="M3 3l18 18M10 5.7A9.6 9.6 0 0 1 12 5.500c6 0 10 6.500 10 6.500a17 17 0 0 1-3.300 3.900M6.200 7.300A17 17 0 0 0 2 12s4 6.500 10 6.500a9.500 9.500 0 0 0 4-.900"/>', fold: '<path d="m9 5 7 7-7 7"/>', drop: '<path d="M6 6l12 12M18 6 6 18"/>' };
function listParts() {
  const all = model.children.filter(o => o.isMesh), hidden = all.filter(m => !m.visible).length;
  $('partsTitle').textContent = `${fmt(all.length)} parça${hidden ? `, ${fmt(hidden)} gizli` : ''}`;
  $('showAll').disabled = !hidden;
  $('hiddenCount').textContent = hidden === all.length ? (hidden === 1 ? 'Parça gizli' : 'Tüm parçalar gizli') : `${fmt(hidden)} parça gizli`;
  $('hiddenNote').hidden = !hidden || mode === 'parts';
  if (mode !== 'parts') return;
  $('arrange').hidden = docs.length < 2;
  $('arrange').children[0].textContent = arranged ? 'Orijinal konum' : 'Yan yana diz';
  $('arrange').children[1].textContent = arranged ? `Açık ${fmt(docs.length)} farklı STEP dosyasını orijinal konuma alır` : `Açık ${fmt(docs.length)} farklı STEP dosyasını yan yana dizer`;
  const rows = [];
  let unnamed = 0;
  const add = (i, depth, doc) => {
    const meshes = under(i);
    if (!meshes.length) return;
    const leaf = leafOf(i) || !tree.kids[i].length, name = tree.nodes[i].name || `Adsız parça ${++unnamed}`;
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
    if (!leaf) button('fold', `${name}: alt parçalar`, ICON.fold).setAttribute('aria-expanded', !tree.folded.has(i));
    button('eye', `${name}: ${on ? 'gizle' : 'göster'}`, on ? ICON.on : ICON.off);
    button('nm', '', '', name);
    if (doc) li.className = 'file';
    if (all.length > 1 && meshes.length < all.length) button('only', `Yalnız ${name}`, '', 'Yalnız');
    if (doc) button('drop', `${name}: kapat`, ICON.drop);
    rows.push(li);
    if (!leaf && !tree.folded.has(i)) tree.kids[i].forEach(k => add(k, depth + 1));
  };
  if (docs.length > 1) docs.forEach(d => add(d.node, 0, d));
  else docs.forEach(d => tree.kids[d.node].forEach(i => add(i, 0)));
  const y = $('list').scrollTop;
  $('list').replaceChildren(...rows);
  $('list').scrollTop = y;
}
$('list').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.parentElement.dataset.i, meshes = under(i);
  if (b.className === 'fold') { tree.folded.has(i) ? tree.folded.delete(i) : tree.folded.add(i); listParts(); }
  if (b.className === 'eye') { show(meshes, !meshes.some(m => m.visible)); visibilityChanged(); }
  if (b.className === 'drop') closeDoc(docs.find(d => d.node === i));
  if (b.className === 'only') { show(model.children.filter(o => o.isMesh), false); show(meshes, true); visibilityChanged(); fit(); }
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
  draw();
}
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
  listParts();
  $('list').querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' });
}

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

/* ---------- yan yana dizme ---------- */
// Her dosya tek bütün olarak kayar. doc.shift: orijinal konumundan ne kadar kaydığı.
let arranged = false, rowAxis = 'x', rowDir = 1;
function placeDocs() {
  clearPicks();
  const other = rowAxis === 'x' ? 'y' : 'x', mid = b => (b.min[other] + b.max[other]) / 2;
  const [near, far] = rowDir > 0 ? ['min', 'max'] : ['max', 'min'];
  const homes = docs.map(d => under(d.node).reduce((b, o) => b.union(o.userData.box), new THREE.Box3()).translate(tmp.copy(d.shift).negate()));
  const gap = 0.12 * Math.max(0, ...homes.map(b => b.max[rowAxis] - b.min[rowAxis])) * rowDir, first = homes[0];
  let edge = first?.[far][rowAxis];
  docs.forEach((d, i) => {
    const b = homes[i], to = new THREE.Vector3();
    if (arranged && i) {
      to[rowAxis] = edge + gap - b[near][rowAxis];
      to[other] = mid(first) - mid(b);
      to.z = first.min.z - b.min.z; // hepsi aynı zemine oturur
      edge = to[rowAxis] + b[far][rowAxis];
    }
    const step = to.clone().sub(d.shift);
    for (const mesh of under(d.node)) {
      const m = mesh.userData.matrix;
      for (const o of [mesh, mesh.userData.lines]) { o.matrix.setPosition(m[3] + to.x, m[7] + to.y, m[11] + to.z); o.matrixWorldNeedsUpdate = true; }
      mesh.userData.box.translate(step);
    }
    d.shift.copy(to);
  });
  pickPart(tree.picked);
}
$('arrange').onclick = () => {
  arranged = !arranged;
  const r = right(); // ekranda soldan sağa en yakın eksen, dosyalar birbirinin arkasında kalmasın
  rowAxis = Math.abs(r.y) > Math.abs(r.x) + 0.01 ? 'y' : 'x';
  rowDir = r[rowAxis] < 0 ? -1 : 1;
  placeDocs();
  measure();
  listParts();
  fit();
};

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
  const hit = firstHit(x - r.left, y - r.top);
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
  if (moved > 8) fitted = false;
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
    if (mode === 'measure') tapPick(e.clientX, e.clientY);
    else if (mode === 'parts') tapPart(e.clientX, e.clientY);
    else if (e.timeStamp - lastTap < 320) { fit(); lastTap = 0; } else lastTap = e.timeStamp;
  }
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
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
let lastId = 0, run = 0, batchStart = 0, adding = false;
function startWorker() {
  worker?.terminate();
  engineReady = false; engineRatio = 0; usedMB = 0; working = 0;
  worker = new Worker(new URL('./worker.js?v=9', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => onWorker(data);
  worker.onerror = e => onWorker({ type: 'error', code: 'motor', detail: e.message || '' });
}
function onWorker(m) {
  if (m.type === 'engine') { engineRatio = m.ratio; if (job && !engineReady) stage('Okuyucu hazırlanıyor', `İlk açılışta indirilir: %${Math.round(m.ratio * 100)}`, m.ratio * 0.4); return; }
  if (m.type === 'ready') { engineReady = true; offlineReady(); if (job) { job.start = performance.now(); reading(); } return; }
  if (m.type === 'error' && m.code === 'motor') {
    console.warn(m.detail);
    worker.terminate();
    worker = null;
    working = 0;
    const waiting = job;
    if (!waiting) return;
    problems.push('Okuyucu başlatılamadı. İnternet bağlantını kontrol edip yeniden dene. iPhone’da iOS 17.2 veya üstü gerekir.');
    queue = [];
    dropJob();
    return settle();
  }
  if (m.type === 'measured') return onMeasured(m);
  if (m.type === 'done' || m.type === 'error') working = 0;
  if (m.type === 'error') console.warn(m.detail);
  if (!job || m.file !== job.id) return; // vazgeçilen dosya
  if (m.type === 'error') {
    problems.push(`“${job.name}” açılamadı. Dosya bozuk, eksik ya da bu telefon için fazla büyük olabilir.`);
    dropJob();
    if (!docs.length) startWorker(); // hata sonrası belleği boşalt
    return next();
  }
  if (m.type === 'read') { Object.assign(job, { parts: m.parts, unique: m.unique, node: growTree(job.name, m.nodes) }); stage('Parçalar çiziliyor', `${m.parts} parça`, 0.7); return; }
  if (m.type === 'part') { addPart(m); stage('Parçalar çiziliyor', `${m.done} / ${m.total}`, 0.7 + 0.3 * m.done / m.total); return; }
  if (m.type === 'done') finish(m);
}
function stage(title, detail, ratio) {
  $('busy').hidden = false;
  $('stage').textContent = title;
  $('detail').textContent = job && job.of > 1 ? `${job.nth}. dosya (toplam ${job.of}): ${detail}` : detail;
  $('fill').style.transform = `scaleX(${ratio})`;
}
// Okuma tek parça bir iştir ve ara bilgi vermez; geçen süre, takılmadığını gösterir.
function reading() {
  const mine = job;
  clearInterval(reading.timer);
  const tick = () => {
    if (job !== mine || mine.parts) return clearInterval(reading.timer);
    const s = (performance.now() - mine.start) / 1000;
    stage('Dosya okunuyor', `${fmt(mine.bytes / 1e6)} MB, ${fmt(s, 0)} sn`, 0.4 + 0.3 * (1 - Math.exp(-s / (1 + mine.bytes / 2e6))));
  };
  tick();
  reading.timer = setInterval(tick, 500);
}
// add: açık dosyaların yanına ekler; değilse onların yerine açar.
async function openFiles(files, add = false) {
  files = [...files];
  if (!files.length) return;
  sheet();
  $('fail').hidden = true;
  const good = [], bad = [];
  for (const f of files) {
    try {
      const head = new TextDecoder('latin1').decode(await f.slice(0, 2048).arrayBuffer());
      if (head.includes('ISO-10303-21')) good.push(f); else bad.push(`“${f.name}” bir STEP dosyası değil. Uzantısı .stp veya .step olan bir dosya seç.`);
    } catch { bad.push(`“${f.name}” okunamadı. Dosya iCloud veya Drive’daysa önce telefona indir, sonra yeniden dene.`); }
  }
  if (!good.length) return fail('Dosya açılamadı', bad.join(' '));
  if (job && add) return; // okuma sürerken ekleme seçeneği zaten çıkmaz
  add = add && docs.length > 0;
  if (!add) {
    run++;
    if (!worker || working || usedMB > 25) startWorker();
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
  if (!add) { $('fname').textContent = good.length > 1 ? `${good.length} dosya` : good[0].name; $('fsub').textContent = ''; }
  next();
}
async function next() {
  const mine = run, item = queue.shift();
  if (!item) return settle();
  const { file, nth, of } = item;
  const me = job = { id: ++lastId, name: file.name, bytes: file.size, start: performance.now(), triangles: 0, nth, of, shift: new THREE.Vector3() };
  if (engineReady) reading();
  else stage('Okuyucu hazırlanıyor', `İlk açılışta indirilir: %${Math.round(engineRatio * 100)}`, engineRatio * 0.4);
  let buffer;
  try { buffer = await file.arrayBuffer(); } catch {}
  if (mine !== run || job !== me) return;
  if (!buffer) { problems.push(`“${file.name}” okunamadı.`); job = null; return next(); }
  if (!worker) startWorker();
  usedMB += buffer.byteLength / 1e6;
  working = me.id;
  worker.postMessage({ buffer, file: me.id, fresh: !docs.length }, [buffer]);
}
function finish(m) {
  const j = job;
  job = null;
  if (under(j.node).length) docs.push(Object.assign(j, m));
  else problems.push(`“${j.name}” içinde gösterilecek parça yok.`);
  if (m.failed) problems.push(`“${j.name}” içindeki ${m.failed} parça çizilemedi, diğerleri açık.`);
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
function closeDoc(d) {
  clearPicks();
  pickPart(-1);
  dropMeshes(d.node);
  docs = docs.filter(o => o !== d);
  worker?.postMessage({ forget: d.id });
  if (!docs.length) { clear(); return home(); }
  arranged = arranged && docs.length > 1;
  placeDocs();
  describeDocs();
  visibilityChanged();
  fit();
}
// Kuyruk bitti: görünümü, bilgiyi ve varsa sorunları göster.
function settle() {
  $('busy').hidden = true;
  if (docs.length) {
    if (arranged) placeDocs(); // yeni eklenen dosya da sıraya girer
    measure();
    if (adding) fit(); else look(VIEWS[0][1]);
    describeDocs(performance.now() - batchStart);
    ready(true);
    if (docs.length > 1) setMode('parts');
  } else { clear(); home(); }
  if (problems.length) fail(docs.length ? 'Bazı şeyler açılamadı' : 'Dosya açılamadı', problems.join(' '));
  problems = [];
}
const tmpBox = new THREE.Box3();
let took = 0;
function describeDocs(ms) {
  if (ms) took = ms;
  const all = new THREE.Box3(), sum = k => docs.reduce((n, d) => n + d[k], 0);
  for (const o of model.children) if (o.isMesh && !o.userData.box.isEmpty()) all.union(tmpBox.copy(o.userData.box).translate(tmp.copy(o.userData.shift).negate())); // dizili olsa da orijinal konumdaki ölçü
  const s = all.getSize(new THREE.Vector3()), size = `${fmt(s.x)} × ${fmt(s.y)} × ${fmt(s.z)} mm`, parts = sum('parts'), unique = sum('unique'), bytes = sum('bytes');
  $('fname').textContent = docs.length > 1 ? `${docs.length} dosya` : docs[0].name;
  $('fsub').textContent = size;
  const rows = [
    ...(docs.length > 1 ? [['Dosya', fmt(docs.length)]] : []),
    ['Dış ölçü (yaklaşık)', size],
    ['Parça', parts === unique ? fmt(parts) : `${fmt(parts)} adet, ${fmt(unique)} çeşit`],
    ['Dosya boyutu', bytes < 1e6 ? `${fmt(bytes / 1e3, 0)} KB` : `${fmt(bytes / 1e6)} MB`],
    [adding ? 'Son açılış süresi' : 'Açılış süresi', sec(took)],
    ['Okuma / çizim', `${sec(sum('readMs'))} / ${sec(sum('meshMs'))}`],
    ['Üçgen', fmt(sum('triangles'), 0)],
  ];
  $('facts').replaceChildren(...rows.flatMap(([k, v]) => {
    const a = document.createElement('dt'), b = document.createElement('dd');
    a.textContent = k; b.textContent = v;
    return [a, b];
  }));
}
function clear() {
  section.stop();
  arranged = false;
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
    const own = !i.color && p.colors;
    const mesh = new THREE.Mesh(g, material(i.color || p.color, !!own));
    const lines = new THREE.LineSegments(e, edgeMaterial);
    lines.visible = $('edges').getAttribute('aria-pressed') === 'true';
    const m = i.matrix;
    for (const o of [mesh, lines]) {
      o.matrixAutoUpdate = false;
      o.matrix.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1);
    }
    const node = job.node + 1 + i.node;
    mesh.userData = { node, matrix: m, picks: p, lines, shift: job.shift, box: exactBox(p.positions.length ? p.positions : p.edgePoints, mesh.matrix) };
    tree.meshes[node].push(mesh);
    model.add(mesh, lines);
    job.triangles += p.indices.length / 3;
  }
  if (!job.shown || performance.now() - job.shown > 600) {
    job.shown = performance.now();
    measure();
    if (adding) fit(); else look(VIEWS[0][1]);
  }
}
/* ---------- arayüz ---------- */
// mode: açık kalan çalışma paneli (ölçü, parçalar). sheet: geçici panel (aç, görünüş, bilgi).
function sheet(id) {
  for (const [panel, button] of [['opener', 'open'], ['views', 'viewBtn'], ['info', 'infoBtn']]) {
    const open = panel === id && $(panel).hidden;
    $(panel).hidden = !open;
    $(button).setAttribute('aria-expanded', open);
    if (open) id = 'open';
  }
  for (const [panel, button] of [['measure', 'measureBtn'], ['parts', 'partsBtn'], ['section', 'viewBtn']]) {
    $(panel).hidden = mode !== panel || id === 'open';
    $(button).setAttribute('aria-pressed', mode === panel);
  }
}
function setMode(next) {
  mode = next;
  clearPicks();
  pickPart(-1);
  sheet();
  if (mode === 'measure') showMeasure();
  listParts();
  showCut();
  if (fitted) fit(); // panel modelin üstünü kapatmasın
  draw();
}
function ready(on) { for (const id of ['partsBtn', 'measureBtn', 'fit', 'viewBtn', 'infoBtn']) $(id).disabled = !on; }
function home() { $('start').hidden = false; $('tools').hidden = $('name').hidden = true; }
function fail(title, text) { $('failTitle').textContent = title; $('failText').textContent = text; $('fail').hidden = false; }
$('failClose').onclick = () => { $('fail').hidden = true; };
// Açık dosya varsa önce sorulur; okuma sürerken ekleme yapılamadığı için doğrudan dosya seçilir.
$('open').onclick = () => { if (docs.length && !job) sheet('opener'); else $('file').click(); };
$('openBig').onclick = () => $('file').click();
$('openNew').onclick = () => { sheet(); $('file').click(); };
$('openAdd').onclick = () => { sheet(); $('fileAdd').click(); };
$('file').onchange = e => { openFiles(e.target.files); e.target.value = ''; };
$('fileAdd').onchange = e => { openFiles(e.target.files, true); e.target.value = ''; };
$('sample').onclick = async () => {
  try {
    const r = await fetch('./ornek-stp.txt');
    if (!r.ok) throw 0;
    openFiles([new File([await r.blob()], 'Örnek bağlama aparatı.stp')]);
  } catch { fail('Örnek açılamadı', 'İnternet bağlantını kontrol edip yeniden dene.'); }
};
$('cancel').onclick = () => {
  run++;
  queue = [];
  const id = job?.id;
  dropJob();
  if (docs.length) worker?.postMessage({ forget: id }); // açık dosyalar kalır, okuyucu işini arkada bitirir
  else startWorker();
  settle();
};
$('measureBtn').onclick = () => setMode(mode === 'measure' ? '' : 'measure');
$('partsBtn').onclick = () => setMode(mode === 'parts' ? '' : 'parts');
$('showAll').onclick = $('hiddenNote').onclick = () => { show(model.children.filter(o => o.isMesh), true); visibilityChanged(); fit(); };
$('clear').onclick = () => { clearPicks(); showMeasure(); };
$('kinds').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  tool.kind = b.dataset.kind;
  for (const o of $('kinds').children) o.setAttribute('aria-pressed', o === b);
};
$('fit').onclick = () => { sheet(); fit(); };
$('viewBtn').onclick = () => sheet('views');
$('infoBtn').onclick = () => sheet('info');
$('edges').onclick = e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Kenar çizgilerini gizle' : 'Kenar çizgilerini göster';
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
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    pageSaved = true;
    navigator.storage?.persist?.().catch(() => {});
    return offlineReady();
  }).catch(e => console.warn('internetsiz kullanım açılamadı', e));
}

startWorker(); // dosya seçilirken okuyucu arka planda hazırlanır
