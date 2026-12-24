// Kesit görünüşü: modeli bir düzlemle keser, kesilen yeri taralı yüzeyle doldurur.
// Dolgu stencil ile bulunur: düzlemin arkasında kapanmayan her gövde, o noktada doludur.
import * as THREE from 'three';

const AXES = ['x', 'y', 'z'];
const count = (side, op) => new THREE.MeshBasicMaterial({
  side, colorWrite: false, depthWrite: false, depthTest: false,
  stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
});

function hatch() {
  const c = document.createElement('canvas'), p = c.getContext('2d');
  c.width = c.height = 64;
  p.fillStyle = '#f4dbe7'; p.fillRect(0, 0, 64, 64);
  p.strokeStyle = '#a3195b'; p.lineWidth = 7;
  for (const x of [-64, 0, 64]) { p.beginPath(); p.moveTo(x - 8, 72); p.lineTo(x + 72, -8); p.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Section {
  on = false; axis = 'x'; side = 1; at = 0; // side: hangi yarı kalır
  min = 0; max = 0;
  plane = new THREE.Plane();
  group = new THREE.Group();
  #back = count(THREE.BackSide, THREE.IncrementWrapStencilOp);
  #front = count(THREE.FrontSide, THREE.DecrementWrapStencilOp);
  #cap; #outline;

  constructor() {
    const map = hatch();
    this.#cap = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.ZeroStencilOp, stencilZPass: THREE.ZeroStencilOp,
    }));
    this.#cap.renderOrder = 2;
    this.#outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x17191b }));
    this.#outline.renderOrder = 3;
    this.#outline.frustumCulled = false;
  }

  // Düzlemi ekrana en çok bakan eksene koyar, bakan taraftaki yarıyı kaldırır.
  start(eye) {
    this.on = true;
    this.at = NaN;
    this.setAxis(AXES.reduce((a, b) => Math.abs(eye[b]) > Math.abs(eye[a]) + 0.01 ? b : a), eye);
  }
  setAxis(axis, eye) {
    this.axis = axis;
    this.at = NaN; // update ortaya alır
    this.side = eye[axis] > 0 ? -1 : 1;
  }
  stop() { this.on = false; this.#clear(); }
  #clear() { this.group.clear(); this.#outline.geometry.dispose(); }

  hides(p) { return this.on && this.plane.distanceToPoint(p) < 0; }

  // meshes: bütün parçalar (gizliler de, çubuğun aralığı değişmesin diye)
  update(meshes) {
    this.#clear();
    if (!this.on) return;
    const all = new THREE.Box3();
    for (const m of meshes) if (!m.userData.box.isEmpty()) all.union(m.userData.box);
    if (all.isEmpty()) return;
    const { axis, side } = this, size = all.getSize(new THREE.Vector3()).length() || 1, tiny = size * 1e-5;
    this.min = all.min[axis]; this.max = all.max[axis];
    this.at = Number.isNaN(this.at) ? (this.min + this.max) / 2 : THREE.MathUtils.clamp(this.at, this.min, this.max);
    this.plane.normal.set(0, 0, 0)[axis] = side;
    this.plane.constant = -side * this.at - tiny; // tam bir yüzeyin üstüne denk gelip titremesin
    const points = [];
    for (const m of meshes) {
      const b = m.userData.box;
      if (!m.visible || b.isEmpty() || b.min[axis] > this.at + tiny || b.max[axis] < this.at - tiny) continue;
      if (m.userData.picks.solid) for (const material of [this.#back, this.#front]) {
        const o = new THREE.Mesh(m.geometry, material);
        o.matrixAutoUpdate = false;
        o.matrix.copy(m.matrix);
        o.renderOrder = 1;
        this.group.add(o);
      }
      cut(m, this.plane, points);
    }
    const lift = this.plane.normal.clone().multiplyScalar(tiny); // kalan yarıya çok az girer, kendisi kesilmez
    const cap = this.#cap, mid = all.getCenter(new THREE.Vector3());
    this.plane.projectPoint(mid, cap.position).add(lift);
    cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.plane.normal);
    cap.scale.setScalar(size * 1.1);
    cap.material.map.repeat.setScalar(60);
    this.#outline.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.#outline.position.copy(lift);
    this.group.add(cap, this.#outline);
  }
}

// Parçanın üçgenlerini düzlemle keser, kesit çizgilerini out'a ekler.
function cut(mesh, plane, out) {
  const index = mesh.geometry.index.array, p = mesh.geometry.attributes.position.array, e = mesh.matrix.elements;
  const { x, y, z } = plane.normal;
  const a = x * e[0] + y * e[1] + z * e[2], b = x * e[4] + y * e[5] + z * e[6], c = x * e[8] + y * e[9] + z * e[10];
  const d = x * e[12] + y * e[13] + z * e[14] + plane.constant;
  const far = i => a * p[i] + b * p[i + 1] + c * p[i + 2] + d;
  const cross = (i, j, di, dj) => {
    const t = di / (di - dj), X = p[i] + (p[j] - p[i]) * t, Y = p[i + 1] + (p[j + 1] - p[i + 1]) * t, Z = p[i + 2] + (p[j + 2] - p[i + 2]) * t;
    out.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]);
  };
  for (let t = 0; t < index.length; t += 3) {
    const i = index[t] * 3, j = index[t + 1] * 3, k = index[t + 2] * 3, di = far(i), dj = far(j), dk = far(k);
    const si = di >= 0, sj = dj >= 0, sk = dk >= 0;
    if (si === sj && sj === sk) continue;
    if (si !== sj) cross(i, j, di, dj);
    if (sj !== sk) cross(j, k, dj, dk);
    if (sk !== si) cross(k, i, dk, di);
  }
}
