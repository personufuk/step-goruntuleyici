// Ağırlık ve hacim: hacim okuyucudan kesin geometriyle gelir, malzeme parçaya atanır.
import { t, LOCALE } from './dil.js?v=18';
import { MATERIALS, STEEL, settings, openSettings, kindName } from './ayar.js?v=10';

const $ = id => document.getElementById(id);
const fmt = (n, d) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const mass = g => g < 1000 ? `${fmt(g, g < 10 ? 2 : 1)} g` : `${fmt(g / 1000, 3)} kg`;
const volume = v => v < 1000 ? `${fmt(v, 1)} mm³` : `${fmt(v / 1000, 2)} cm³`;
const surface = a => a < 1e5 ? `${fmt(a, 1)} mm²` : `${fmt(a / 100, 1)} cm²`;

// Malzeme düğmeleri üç ekranda aynıdır: hazır malzemeler, kullanıcının ekledikleri ve ekleme düğmesi.
const boxes = [];
function button(name, press) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name; // hazır adlar sayfayla birlikte çevrilir
  b.dataset.name = name;
  b.onclick = () => press(b.getAttribute('aria-pressed') === 'true');
  return b;
}
export function materialButtons(box, choose) {
  box.append(...MATERIALS.map(([name, density]) => button(name, off => choose(off ? null : { density, name }))));
  const old = button(STEEL, () => choose(null)); // yalnız eski dosyadaki parçada, seçili malzeme olarak görünür
  old.dataset.old = '';
  box.append(old);
  boxes.push({ box, choose });
  ownMaterials();
}
// Ayarlardaki ya da açılan dosyadaki kendi malzemeleri değişince çağrılır.
export function ownMaterials() {
  for (const { box, choose } of boxes) {
    for (const b of box.querySelectorAll('[data-own]')) b.remove();
    const add = button('+', () => openSettings('setMaterial'));
    add.textContent = t('+ Malzeme ekle');
    const own = [...settings.own.material.map(name => button(name, off => choose(off ? null : { name, ...settings.stuff[name] }))), add];
    for (const b of own) b.dataset.own = '';
    box.append(...own);
  }
}

// Kesin hesap sürerken gösterilecek yaklaşık değer, ekrandaki üçgenlerden.
export function rough(mesh) {
  const p = mesh.geometry.attributes.position.array, t = mesh.geometry.index.array;
  let volume = 0, area = 0;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    volume += (p[a] * nx + p[a + 1] * ny + p[a + 2] * nz) / 6;
    area += Math.hypot(nx, ny, nz) / 2;
  }
  return { volume: Math.abs(volume), area, rough: true };
}

// app: { target() -> { name, meshes, one }, all() -> bütün parçalar, picked(), quantity(meshes), request(ids), track(değişiklik) }
export class Weight {
  constructor(app) {
    this.app = app;
    this.known = new Map(); // parça no -> { volume, area }
    this.asked = new Set();
    this.pending = null; // hepsine atanması onay bekleyen malzeme
    materialButtons($('materials'), m => this.assign(m));
    $('weightYes').onclick = () => this.assign(this.pending, true);
    $('weightNo').onclick = () => { this.pending = null; this.show(); };
    $('density').onchange = e => {
      const v = parseFloat(e.target.value.replace(',', '.'));
      if (v > 0 && v < 100) this.assign({ density: v, name: '' }); else this.show();
    };
  }
  clear() { this.pending = null; this.known.clear(); this.asked.clear(); }
  // Aynı parçanın bütün kopyaları aynı malzemeyi alır.
  // Seçili parça yokken birden çok parçaya atamadan önce sorulur.
  assign(material, sure = false) {
    const { meshes } = this.app.target(), ids = new Set(meshes.map(m => m.userData.picks.id));
    this.pending = !sure && material && !this.app.picked() && this.app.quantity(meshes) > 1 ? material : null;
    if (!this.pending) this.app.track(() => { for (const m of this.app.all()) if (ids.has(m.userData.picks.id)) m.userData.material = material; });
    this.show();
  }
  again() { for (const id of this.asked) if (this.known.get(id)?.rough !== false) this.asked.delete(id); } // okuyucu yeniden başladı: yarım kalanlar yeniden istenir
  receive({ id, volume, area }, visible) { this.known.set(id, { ...this.known.get(id), volume, area, rough: false }); if (visible) this.show(); }
  measured({ id, box, round, spun }) { this.known.set(id, { ...this.known.get(id), box, round, spun }); }
  // Yaklaşık değerleri hemen koyar, kesinleri okuyucudan ister.
  prepare(meshes, ids = [...new Set(meshes.map(m => m.userData.picks.id))].filter(id => !this.asked.has(id))) {
    for (const m of meshes) { const { id } = m.userData.picks; if (this.known.get(id)?.volume === undefined) this.known.set(id, { ...rough(m), ...this.known.get(id) }); }
    if (ids.length) { ids.forEach(id => this.asked.add(id)); this.app.request(ids); }
  }
  show() {
    const { name, meshes, one } = this.app.target();
    if (this.app.picked()) this.pending = null;
    const asked = $('weightAsk').hidden && this.pending;
    $('weightAsk').hidden = !this.pending;
    $('materials').hidden = $('densityRow').hidden = !!this.pending;
    if (this.pending) $('weightAskText').textContent = t('Parça seçilmedi. {malzeme}, görünen {n} parçanın tümüne atansın mı? Tek parça için Vazgeç’e dokunup modelden parça seçin.', { malzeme: this.pending.name ? kindName('material', this.pending.name) : `${fmt(this.pending.density, 3)} g/cm³`, n: this.app.quantity(meshes) });
    if (asked) $('weightAsk').scrollIntoView({ block: 'nearest' }); // yatay ekranda düğmeler panelin altında kalmasın
    const solid = meshes.filter(m => m.userData.picks.solid), open = meshes.length - solid.length;
    const ids = new Set(solid.map(m => m.userData.picks.id)), need = [...ids].filter(id => !this.asked.has(id));
    const first = one && solid.length && this.known.get(one.userData.picks.id)?.rough ? [one.userData.picks.id] : need; // bakılan parça öne geçer
    this.prepare(solid, first);
    const good = solid.filter(m => this.known.get(m.userData.picks.id).volume > 0), broken = solid.length - good.length;
    const waiting = [...ids].filter(id => this.known.get(id).rough).length, about = waiting ? '≈ ' : '';
    const given = good.filter(m => m.userData.material), sum = (list, f) => list.reduce((n, m) => n + f(m, this.known.get(m.userData.picks.id)), 0);
    const grams = sum(given, (m, k) => k.volume / 1000 * m.userData.material.density);
    $('weightName').textContent = name;
    $('weightLead').textContent = given.length ? about + mass(grams) : good.length ? t('Malzeme seçin') : '–';
    const rows = [];
    if (good.length) rows.push([t('Hacim'), about + volume(sum(good, (m, k) => k.volume))], [t('Yüzey alanı'), about + surface(sum(good, (m, k) => k.area))]);
    const same = one && given.length ? this.app.all().filter(m => m.userData.picks.id === one.userData.picks.id).length : 0;
    if (same > 1) rows.push([t('{n} adet toplam', { n: same }), about + mass(grams * same)]);
    $('weightRows').replaceChildren(...rows.flatMap(([k, v]) => {
      const a = document.createElement('dt'), b = document.createElement('dd');
      a.textContent = k; b.textContent = v;
      return [a, b];
    }));
    const notes = [], skipped = open + broken;
    if (waiting) notes.push(ids.size > 1 ? t('Hassas değerler hesaplanıyor: {biten} / {toplam}.', { biten: ids.size - waiting, toplam: ids.size }) : t('Hassas değer hesaplanıyor.'));
    if (given.length && given.length < good.length) notes.push(t('{n} gövdenin malzemesi tanımsız, ağırlığa dahil edilmedi.', { n: good.length - given.length }));
    if (skipped) notes.push(meshes.length === 1 ? t('Katı gövde değil, hacim hesaplanamaz.') : t('{n} gövde katı değil, hesaba dahil edilmedi.', { n: skipped }));
    if (!one && this.app.all().length > 1) notes.push(t('Tek parça için modelden seçim yapın.'));
    $('weightNote').textContent = notes.join(' ');
    const kinds = new Set(solid.map(m => m.userData.material ? `${m.userData.material.density}|${m.userData.material.name}` : ''));
    const [only] = kinds, single = kinds.size === 1 && only ? solid[0].userData.material : null;
    [...$('materials').children].forEach(b => { b.setAttribute('aria-pressed', single?.name === b.dataset.name); b.disabled = !solid.length; });
    $('density').value = single ? fmt(single.density, 3) : '';
    $('density').placeholder = kinds.size > 1 ? t('Karışık') : '';
    $('density').disabled = !solid.length;
    $('weightAll').hidden = !one && !this.app.picked();
  }
}
