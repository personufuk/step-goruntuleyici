// Parça listesi: aynı parçaları toplar, hammadde ölçüsünü hesaplar, PDF ve Excel tablosu yazar.
import { send, safeName } from './paylas.js?v=15';
import { materialButtons } from './agirlik.js?v=21';
import { pdf, width, clip, heading } from './resim.js?v=21';
import { t, today, LOCALE } from './dil.js?v=19';
import { xlsx, STYLE, column, firmRows } from './excel.js?v=4';
import { digits, settings, firm, openSettings, kindName } from './ayar.js?v=11';
import { fill, finds, MANY } from './satir.js?v=2';

const $ = id => document.getElementById(id);
const fmt = (n, d = 2) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const fixed = (n, d) => n.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const kg = g => fixed(g / 1000, digits(g / 1000, 3, 0.01));
const AXES = [0, 1, 2], LOOSE = 'Parça yönü belirlenemedi, dış ölçü en küçük sınırlayıcı kutuya göredir.';
const number = text => { const v = parseFloat(String(text).replace(',', '.')); return v >= 0 && v < 1000 ? v : null; };

/* ---------- geometri ---------- */
const place = (axes, p) => axes ? axes.map(a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2]) : p; // parçanın kendi eksenlerine geçirir
const points = function* (meshes, axes) { for (const m of meshes) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) yield place(axes, [a[i], a[i + 1], a[i + 2]]); } };
function roughBox(meshes) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of points(meshes)) for (const i of AXES) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i]); }
  return b;
}
// d yönündeki eksene en uzak nokta ve eksen boyunca uzunluk
function around(meshes, axes, p, d) {
  let far = 0, from = Infinity, to = -Infinity;
  for (const q of points(meshes, axes)) {
    const v = AXES.map(i => q[i] - p[i]), t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    far = Math.max(far, Math.hypot(...AXES.map(i => v[i] - d[i] * t))); from = Math.min(from, t); to = Math.max(to, t);
  }
  return { far, length: to - from };
}
// En dıştaki noktalar eksenin çevresini boşluksuz dolanıyor mu: koni, küre, halka ve serbest dönel yüzeyli parçalar. Altıgen ve karede köşeler arası 60 ve 90 derecedir.
function circular(meshes, axes, p, i, far) {
  const [a, b] = AXES.filter(k => k !== i), turns = [];
  for (const q of points(meshes, axes)) { const x = q[a] - p[a], y = q[b] - p[b]; if (Math.hypot(x, y) > far * 0.999) turns.push(Math.atan2(y, x)); }
  turns.sort((x, y) => x - y);
  return turns.length > 7 && turns.every((v, n) => (n ? v - turns[n - 1] : v + 2 * Math.PI - turns.at(-1)) < 0.76);
}
// turn: parçanın kendi yönü (yon.js). Eğik modellenmiş parça o yönde ölçülür.
export function measureUnit(meshes, infos, turn) {
  const exact = infos.every(k => k.box), axes = turn?.turned ? turn.axes : null;
  const box = axes ? turn.box : exact ? infos.map(k => k.box).reduce((a, b) => a.map((v, i) => i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i]))) : roughBox(meshes);
  const size = AXES.map(i => box[i + 3] - box[i]);
  const bars = infos.flatMap(k => k.round || []).sort((a, b) => b.r - a.r);
  for (const { p, d: way, r } of bars) {
    const d = place(axes, way), { far, length } = around(meshes, axes, place(axes, p), d);
    if (far > r * 1.001 + 0.01) continue;
    const i = d.findIndex(v => Math.abs(v) > 1 - 1e-7);
    return { size, bar: [r * 2, i < 0 ? length : size[i]], guess: 'round', loose: false };
  }
  // Kesiti kareye en yakın eksen, eşitse en uzun olan.
  const skew = AXES.map(i => { const [a, b] = AXES.filter(k => k !== i).map(k => size[k]); return Math.abs(a - b) / Math.max(a, b, 1e-9); });
  const axis = AXES.reduce((a, b) => skew[b] < skew[a] - 1e-3 || Math.abs(skew[b] - skew[a]) <= 1e-3 && size[b] > size[a] ? b : a);
  const middle = AXES.map(i => (box[i] + box[i + 3]) / 2), reach = i => around(meshes, axes, middle, AXES.map(k => +(k === i))).far;
  for (const i of [axis, ...AXES.filter(k => k !== axis)]) if (skew[i] < 0.005) { const far = reach(i); if (circular(meshes, axes, middle, i, far)) return { size, bar: [Math.max(...AXES.filter(k => k !== i).map(k => size[k])), size[i]], guess: 'round', loose: false }; }
  // Yan yüzeylerinin çoğu tek eksen etrafında dönen parça (kare flanşlı mil gibi): hammaddesi bloktan çok artmıyorsa ya da boyu çapından uzunsa mil sayılır.
  const spun = infos.length === 1 && infos[0].spun;
  if (spun?.share >= 0.5) {
    const d = place(axes, spun.d), { far, length } = around(meshes, axes, place(axes, spun.p), d), n = d.findIndex(v => Math.abs(v) > 1 - 1e-7), long = n < 0 ? length : size[n];
    if (long >= far * 2 || Math.PI * far * far * long < size[0] * size[1] * size[2] * 1.25) return { size, bar: [far * 2, long], guess: 'round', loose: false };
  }
  return { size, bar: [reach(axis) * 2, size[axis]], guess: 'block', loose: turn?.sure === false };
}

/* ---------- liste ---------- */
// app: { made(parça) -> teklifte yazılan adet ya da boş, parts() -> yüzeyi olan bütün parçalar, name(mesh), group(mesh), title() -> dosya adları, weight, look(satır, düğme yazısı, dönüş), track(değişiklik) }
export class PartList {
  constructor(app) {
    this.app = app;
    this.only = false;
    this.raw = { on: false, ...structuredClone(settings.raw) }; // toplam paylar, mm; başlangıç değerleri ayarlardan
    this.own = new Map(); // parça -> { block, round }
    this.sizes = new Map();
    this.turns = new Map(); // parça -> kendi yönü
    this.asked = new Set();
    this.editing = null;
    this.turn = 0;
    $('bomClose').onclick = () => this.close();
    $('bomFilter').onclick = e => { if (e.target.dataset.only !== undefined) { this.only = !!e.target.dataset.only; this.show(); } };
    $('bomFind').oninput = () => { this.show(); $('bomRows').scrollTop = 0; };
    $('bomRaw').onchange = e => { this.raw.on = e.target.checked; this.show(); };
    $('bomPads').onchange = e => { const { kind, at } = e.target.dataset, v = number(e.target.value); if (v !== null) this.app.track(() => { this.raw[kind][at] = v; }); this.show(); };
    $('bomRows').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.see) return this.see(this.rows[b.dataset.see]); if (b) { this.denied = null; this.editing = this.rows[b.dataset.i].units; this.show(); $('bomEdit').scrollTop = 0; } };
    $('bomDone').onclick = () => { this.editing = null; this.show(); };
    materialButtons($('bomMaterials'), m => this.material(m));
    $('bomDensity').onchange = e => { const v = number(e.target.value); if (v > 0 && v < 100) this.material({ density: v, name: '' }); else if (!e.target.value.trim()) this.material(null); else this.show(); };
    $('bomType').onclick = e => { const { type } = e.target.dataset; if (type) { const r = this.current(); if (r) this.refuse(r, type); } };
    $('bomOwn').onchange = e => { const { kind, at } = e.target.dataset, v = number(e.target.value); if (v === null) return this.show(); this.adjust(o => { o[kind] = [...(o[kind] || this.raw[kind])]; o[kind][at] = v; }); };
    $('bomReset').onclick = () => this.adjust(o => { delete o.block; delete o.round; });
    $('bomFirm').onclick = () => openSettings('setFirm');
    $('bomShare').onclick = () => { if (this.file) send(this.file); };
    $('bomExcel').onclick = () => { if (this.excel) send(this.excel); };
  }
  clear() { Object.assign(this.raw, structuredClone(settings.raw)); this.own.clear(); this.sizes.clear(); this.turns.clear(); this.asked.clear(); this.close(); }
  open() { $('bom').hidden = false; this.editing = null; $('bomFind').value = ''; this.show(); $('bomRows').scrollTop = 0; }
  close() { $('bom').hidden = true; this.editing = this.file = this.excel = null; this.turn++; }
  material(material, units = this.editing) {
    const ids = new Set(units.flatMap(u => u.ids));
    this.app.track(() => { for (const m of this.app.parts()) if (ids.has(m.userData.picks.id)) m.userData.material = material; });
    this.show();
  }
  current() { return this.rows?.find(r => r.units.some(u => this.editing?.some(e => e.key === u.key))); }
  // Parçanın türü geometrisinden bellidir; başka tür seçilirse nedeni yazılır.
  refuse(r, type) { this.denied = type === r.type ? null : r.units[0].key; this.show(); }
  typeNote(r, quote) {
    if (this.denied !== r.units[0].key) return '';
    if (!r.sized) return t('Parça geometrisi inceleniyor. Kısa süre sonra yeniden deneyin.');
    const round = r.type === 'round';
    return `${round ? t('Bu parça, geometrisi gereği mil parçadır. Blok seçilemez.') : t('Bu parça, geometrisi gereği blok parçadır. Mil seçilemez.')} ${quote ? round ? t('İlave freze işçiliği varsa Frezeleme işlemini seçip süreyi elle girin.') : t('İlave torna işçiliği varsa Tornalama işlemini seçip süreyi elle girin.') : round ? t('İlave freze işçiliği teklif ekranında elle girilir.') : t('İlave torna işçiliği teklif ekranında elle girilir.')}`;
  }
  typeButtons(box, note, r, quote) {
    for (const b of box.children) { b.setAttribute('aria-pressed', b.dataset.type === r.type); b.setAttribute('aria-disabled', b.dataset.type !== r.type); }
    note.textContent = this.typeNote(r, quote);
  }
  adjust(change, units = this.editing) { this.app.track(() => { for (const u of units) { const o = this.own.get(u.key) || {}; change(o); this.own.set(u.key, o); } }); this.show(); }
  // Listeyi kapatıp yalnız o parçayı gösterir, dönünce liste kaldığı yerden açılır.
  see(r) { const y = $('bomRows').scrollTop; $('bom').hidden = true; this.app.look(r, t('Parça listesine dön'), () => { $('bom').hidden = false; this.show(); $('bomRows').scrollTop = y; }); }

  // Bir parçanın gövdeleri; yönü bilinmiyorsa okuyucudan ister.
  turnOf(meshes) {
    this.ask(meshes);
    return this.turns.get(this.app.group(meshes[0]));
  }
  ask(meshes) {
    const units = new Map();
    for (const m of meshes) {
      const unit = this.app.group(m);
      if (this.asked.has(unit)) continue;
      const u = units.get(unit) || { ids: new Set(), load: 0 };
      if (!u.ids.has(m.userData.picks.id)) { u.ids.add(m.userData.picks.id); u.load += m.geometry.index.count; }
      units.set(unit, u);
    }
    if (!units.size) return;
    for (const unit of units.keys()) this.asked.add(unit);
    this.app.request([...units].sort((a, b) => a[1].load - b[1].load).map(([unit, { ids }]) => ({ unit, ids: [...ids] }))); // hafif parçalar önce
  }
  // Dosya açılınca hesap arkada başlar: ağırlıklar sıraya girer, ölçüler onların önüne geçer.
  prepare() {
    const parts = this.app.parts();
    this.app.weight.prepare([...parts].sort((a, b) => a.geometry.index.count - b.geometry.index.count));
    this.ask(parts);
  }
  again() { for (const unit of this.asked) if (!this.turns.has(unit)) this.asked.delete(unit); }
  learn(turn) { if (this.asked.has(turn.unit)) this.turns.set(turn.unit, turn); }
  // Verilen gövdeler listede kaç adet parça eder. Çok gövdeli parça bir sayılır.
  quantity(meshes) {
    const units = new Map();
    for (const m of meshes) { const key = this.app.group(m), id = m.userData.picks.id, u = units.get(key) || new Map(); u.set(id, (u.get(id) || 0) + 1); units.set(key, u); }
    return [...units.values()].reduce((n, u) => n + Math.max(...u.values()), 0);
  }
  // Listedeki her satır: bir ya da birkaç özdeş parça.
  collect() {
    const { parts, group, name, product, weight } = this.app, units = new Map();
    for (const m of parts()) {
      const key = group(m), id = m.userData.picks.id, u = units.get(key) || { key, name: name(m), bodies: new Map(), count: new Map() };
      if (u.name !== name(m)) u.name = product(m); // kopyaların adı farklıysa (M8 cıvata 1, 2) ürünün adı yazılır
      u.bodies.set(id, u.bodies.get(id) || m);
      u.count.set(id, (u.count.get(id) || 0) + 1);
      units.set(key, u);
    }
    const rows = new Map();
    this.units = { all: units.size, waiting: 0 };
    for (const u of units.values()) {
      const meshes = [...u.bodies.values()], infos = [...u.bodies.keys()].map(id => weight.known.get(id)), turn = this.turnOf(meshes), sized = !!turn, ready = sized && infos.every(k => !k.rough);
      if (!turn) this.units.waiting++;
      const saved = this.sizes.get(u.key), shape = saved?.sized === sized ? saved.shape : measureUnit(meshes, infos, turn);
      this.sizes.set(u.key, { sized, shape });
      const own = this.own.get(u.key) || {}, type = shape.guess, solid = meshes.every(m => m.userData.picks.solid) && infos.every(k => k.volume > 0);
      const materials = meshes.map(m => m.userData.material), first = materials[0], same = materials.every(m => m?.density === first?.density && m?.name === first?.name);
      const sum = f => infos.reduce((n, k, i) => n + f(k, i), 0), volume = solid ? sum(k => k.volume) : null, count = Math.max(...u.count.values());
      const row = {
        name: u.name, count, type, sized, ready, volume, area: sum(k => k.area), size: shape.size, bar: shape.bar, loose: shape.loose && type === 'block',
        material: same ? first || null : { name: 'Karışık', mixed: true },
        grams: solid && materials.every(Boolean) ? sum((k, i) => k.volume / 1000 * materials[i].density) : null,
        pads: own[type] || this.raw[type], special: !!own[type], units: [{ key: u.key, ids: [...u.bodies.keys()] }],
      };
      row.stock = (type === 'round' ? row.bar : row.size).map((v, i) => v + row.pads[i]);
      const mm3 = type === 'round' ? Math.PI / 4 * row.stock[0] ** 2 * row.stock[1] : row.stock[0] * row.stock[1] * row.stock[2];
      row.stockGrams = same && first ? mm3 / 1000 * first.density : null;
      const key = [row.name, type, ...row.size.map(v => v.toFixed(2)), row.volume?.toPrecision(5), row.area.toPrecision(5), JSON.stringify(row.material), row.pads].join('|');
      const twin = rows.get(key);
      if (twin) { twin.count += count; twin.units.push(...row.units); } else rows.set(key, row);
    }
    // Teklifte adet değiştirildiyse liste de onu yazar. model: modeldeki adet.
    for (const r of rows.values()) { r.model = r.count; r.count = this.app.made(r.units[0].key) || r.count; }
    return [...rows.values()];
  }
  show() {
    if ($('bom').hidden) return;
    const { parts, weight, title } = this.app;
    this.prepare();
    const all = this.collect(), ids = new Set(parts().map(m => m.userData.picks.id)), unweighed = [...ids].filter(id => weight.known.get(id).rough).length, unsized = this.units.waiting, left = unweighed + unsized;
    this.rows = this.only ? all.filter(r => r.material) : all;
    const sum = f => this.rows.reduce((n, r) => n + (f(r) || 0) * r.count, 0), count = sum(() => 1);
    this.total = { count, grams: sum(r => r.grams), stock: sum(r => r.stockGrams), weighed: this.rows.filter(r => r.grams !== null).length, stocked: this.rows.filter(r => r.stockGrams !== null).length };
    for (const b of $('bomFilter').children) b.setAttribute('aria-pressed', !!b.dataset.only === this.only);
    $('bomRaw').checked = this.raw.on;
    $('bomPads').hidden = !this.raw.on;
    for (const i of $('bomPads').querySelectorAll('input')) if (i !== document.activeElement) i.value = fmt(this.raw[i.dataset.kind][i.dataset.at]);
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
    const query = $('bomFind').value.trim();
    $('bomFind').hidden = this.rows.length <= MANY && !query;
    fill($('bomRows'), this.rows.map((r, i) => query && !finds(r.name, query) ? null : () => {
      const b = el('button', '', ''), head = el('span', 'top', '');
      b.type = 'button'; b.dataset.i = i;
      head.append(el('b', '', r.name), el('span', '', t('{n} adet', { n: r.count })));
      b.append(head, el('span', 'soft', `${r.sized ? '' : '≈ '}${dims(r)} mm${r.loose ? ' *' : ''}`), el('span', r.material ? 'soft' : 'soft none', `${materialName(r.material) || t('Malzeme seçin')}${r.grams !== null ? ` · ${r.ready ? '' : '≈ '}${kg(r.grams)} kg` : r.material && r.volume === null ? ` · ${t('hacim hesaplanamadı')}` : ''}`));
      if (this.raw.on) b.append(el('span', 'soft', [t('Hammadde: {olcu} mm', { olcu: stock(r) }), r.stockGrams !== null && `${kg(r.stockGrams)} kg`, r.special && t('özel işleme payı')].filter(Boolean).join(' · ')));
      if (r.model !== r.count) b.append(el('span', 'soft', t('Adet teklifte değiştirildi (modelde {n})', { n: r.model })));
      return seeable(b, i);
    }).filter(Boolean));
    if (query && !$('bomRows').childElementCount) $('bomRows').replaceChildren(el('p', 'empty', t('Eşleşen parça yok.')));
    if (!this.rows.length) $('bomRows').replaceChildren(el('p', 'empty', t('Malzemesi tanımlı parça yok. “Tüm parçalar” listesinden parça seçip malzeme atayın.')));
    const notes = [unsized ? t('Hassas ölçüler hesaplanıyor: {biten} / {toplam}.', { biten: this.units.all - unsized, toplam: this.units.all }) : unweighed ? t('Ölçüler tamamlandı. Ağırlıklar hesaplanıyor: {biten} / {toplam}.', { biten: ids.size - unweighed, toplam: ids.size }) : [t('{cesit} kalem, {adet} adet', { cesit: this.rows.length, adet: count }), this.total.weighed && `${kg(this.total.grams)} kg`, this.raw.on && this.total.stocked && t('hammadde {kg} kg', { kg: kg(this.total.stock) })].filter(Boolean).join(', ') + '.'];
    if (this.rows.some(r => r.loose)) notes.push('* ' + t(LOOSE));
    $('bomNote').textContent = notes.join(' ');
    this.edit(all);
    this.build(left || !this.rows.length ? null : title());
  }
  edit(all) {
    const keys = this.editing?.map(u => u.key), r = keys && all.find(r => r.units.some(u => keys.includes(u.key)));
    $('bomEdit').hidden = !r;
    $('bomMain').inert = !!r;
    if (!r) return;
    $('bomName').textContent = r.name;
    [...$('bomMaterials').children].forEach(b => b.setAttribute('aria-pressed', r.material?.name === b.dataset.name));
    $('bomDensity').value = r.material?.density ? fmt(r.material.density, 3) : '';
    $('bomDensity').placeholder = r.material?.mixed ? t('Karışık') : '';
    $('bomStock').hidden = !this.raw.on;
    this.typeButtons($('bomType'), $('bomTypeNote'), r, false);
    for (const l of $('bomOwn').children) { const i = l.querySelector('input'); l.hidden = i.dataset.kind !== r.type; if (!l.hidden) i.value = fmt(r.pads[i.dataset.at]); }
    $('bomResult').textContent = t('Parça {parca} mm, min. hammadde {ham} mm', { parca: dims(r), ham: stock(r) });
    $('bomReset').hidden = !r.special;
  }
  async build(title) {
    const mine = ++this.turn;
    this.file = this.excel = null;
    $('bomShare').disabled = $('bomExcel').disabled = true;
    if (!title) return;
    const about = { title, date: today(), raw: this.raw.on, only: this.only, firm: firm() }, name = `${safeName(title.split(', ')[0].replace(/\.(stp|step)$/i, ''))}-${t('parca-listesi#dosya')}`;
    const table = book(this.rows, this.total, about), blob = await pdf(pages(this.rows, this.total, about));
    if (mine !== this.turn) return;
    this.file = new File([blob], `${name}.pdf`, { type: 'application/pdf' });
    this.excel = new File([table], `${name}.xlsx`, { type: table.type });
    $('bomShare').disabled = $('bomExcel').disabled = false;
  }
}
// Liste satırı ve kenarındaki "Parçayı gör" düğmesi
export function seeable(b, i) {
  const row = document.createElement('div'), see = document.createElement('button');
  row.className = 'item'; see.className = 'see'; see.type = 'button'; see.dataset.see = i; see.textContent = t('Görüntüle');
  row.append(b, see);
  return row;
}
export const dims = r => r.type === 'round' ? `Ø${fmt(r.bar[0])} × ${fmt(r.bar[1])}` : r.size.map(v => fmt(v)).join(' × ');
export const stock = r => r.type === 'round' ? `Ø${fmt(r.stock[0])} × ${fmt(r.stock[1])}` : r.stock.map(v => fmt(v)).join(' × ');
export const materialName = m => !m ? '' : m.name ? kindName('material', m.name) : `${fmt(m.density, 3)} g/cm³`;

/* ---------- PDF ---------- */
export function wrap(text, size, room) { // en çok iki satır
  if (width(text, size) <= room) return [text];
  let cut = text.length;
  while (cut > 1 && width(text.slice(0, cut), size) > room) cut--;
  const gap = Math.max(text.lastIndexOf(' ', cut), text.lastIndexOf('-', cut - 1) + 1, text.lastIndexOf('_', cut - 1) + 1);
  if (gap > cut / 2) cut = gap;
  return [text.slice(0, cut).trimEnd(), clip(text.slice(cut).trimStart(), size, room)];
}
// PDF sütunları: [başlık, genişlik, yazı, sağa dayalı]
function columns(raw) {
  return [
    ['No', 9, (r, i) => String(i + 1), 1], ['Parça adı', 0, r => r.name], ['Adet', 11, r => String(r.count), 1], ['Malzeme', 25, r => materialName(r.material)],
    ['Dış ölçü (mm)\nX × Y × Z veya Ø × boy', 42, r => dims(r) + (r.loose ? ' *' : '')],
    ['Ağırlık\n(kg / adet)', 19, r => r.grams === null ? '' : kg(r.grams), 1], ['Toplam\nağırlık (kg)', 20, r => r.grams === null ? '' : kg(r.grams * r.count), 1],
    ['Yüzey alanı\n(cm² / adet)', 21, r => fixed(r.area / 100, digits(r.area / 100, 2, 0.1)), 1], ['Hacim\n(cm³ / adet)', 21, r => r.volume === null ? '' : fixed(r.volume / 1000, digits(r.volume / 1000, 2, 0.1)), 1],
    ...(raw ? [['Min. hammadde\nölçüsü (mm)', 40, r => stock(r)], ['Hammadde\n(kg / adet)', 20, r => r.stockGrams === null ? '' : kg(r.stockGrams), 1]] : []),
  ];
}
function remarks(rows, total, raw) {
  const notes = [];
  if (raw) notes.push(t('Hammadde ölçüleri minimum değerdir; stokta yoksa bir üst ölçü kullanılır. Hammadde ağırlığı minimum ölçüye göre hesaplanır.'));
  const names = test => rows.flatMap((r, i) => test(r) ? t('{ad} (No {no})', { ad: r.name, no: i + 1 }) : []).join(', ');
  const open = names(r => r.volume === null), loose = names(r => r.loose);
  if (open) notes.push(t('Katı gövde olmayan, hacim ve ağırlığı hesaplanamayan parçalar: {adlar}.', { adlar: open }));
  if (loose) notes.push(t('* Yönü belirlenemeyen, dış ölçüsü en küçük sınırlayıcı kutuya göre verilen parçalar: {adlar}.', { adlar: loose }));
  if (total.weighed && total.weighed < rows.length) notes.push(t('Toplam ağırlık, {toplam} kalemden ağırlığı hesaplanan {bilinen} kalemi kapsar.', { bilinen: total.weighed, toplam: rows.length }));
  notes.push(t('Değerler otomatik hesaplanmıştır. Sipariş ve üretim öncesi doğrulayın.'));
  return notes;
}

// Notu satırlara böler; fits: yazı bir satıra sığıyor mu.
export function fold(text, fits) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (fits(next) || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
  }
  return lines;
}

/* ---------- Excel ---------- */
// Ölçüler ayrı hücrelerde, ağırlıklar ve hammadde formüldür: bir ölçü ya da yoğunluk değişince gerisi kendiliğinden değişir.
export function book(rows, total, { title, date, raw, only, firm }) {
  const top = firmRows(firm), HEAD = top.length + 5, last = HEAD + rows.length, S = STYLE, r3 = v => +v.toFixed(3), round = v => typeof v === 'number' ? +v.toFixed(6) : v;
  const cols = [], at = {}; // cols: { head, width, cell(satır, sıra, Excel satır no) }; at: ad -> sütun harfi
  const add = (key, head, width, cell) => { at[key] = column(cols.length); cols.push({ head, width, cell }); };
  // Formülün sonucu da dosyaya yazılır: hesap yapmayan önizleyiciler boş göstermesin.
  const known = rows.map(() => ({})), put = (key, s, value, formula) => (r, i, y) => { const v = known[i][key] = round(value(r, known[i])); return { v, s, f: formula?.(r, k => `${at[k]}${y}`) }; };
  const full = (...v) => v.every(x => x !== ''), product = (a, b, by) => (r, k) => full(k[a], k[b]) ? k[a] * k[b] / by : '', times = (a, b, by) => (r, c) => `IF(OR(${c(a)}="",${c(b)}=""),"",${c(a)}*${c(b)}${by > 1 ? '/' + by : ''})`;
  const sides = r => r.type === 'round' ? r.bar : r.size;
  add('no', 'No', 6, (r, i) => ({ v: i + 1, s: S.whole }));
  add('name', 'Parça adı', 38, r => ({ v: r.name, s: S.text }));
  add('count', 'Adet', 8, put('count', S.wholeIn, r => r.count));
  add('material', 'Malzeme', 22, r => ({ v: materialName(r.material), s: S.text }));
  add('density', 'Yoğunluk\n(g/cm³)', 11, put('density', S.anyIn, r => r.material?.density ?? ''));
  add('type', 'Tür', 9, r => ({ v: t(r.type === 'round' ? 'Mil' : 'Blok'), s: S.text }));
  ['Dış ölçü (mm)\nX veya Ø', 'Dış ölçü (mm)\nY veya boy', 'Dış ölçü (mm)\nZ'].forEach((head, n) => add('size' + n, head, 13, put('size' + n, S.anyIn, r => n in sides(r) ? r3(sides(r)[n]) : '')));
  add('volume', 'Hacim\n(cm³ / adet)', 13, put('volume', S.small, r => r.volume === null ? '' : r.volume / 1000));
  add('area', 'Yüzey alanı\n(cm² / adet)', 13, put('area', S.small, r => r.area / 100));
  const mixed = r => r.material?.mixed && r.grams !== null; // gövdeleri ayrı malzemeden: tek yoğunluk yoktur, ağırlık sayı olarak yazılır
  add('weight', 'Ağırlık\n(kg / adet)', 12, (r, i, y) => mixed(r) ? put('weight', S.three, r => r.grams / 1000)(r, i, y) : put('weight', S.three, product('volume', 'density', 1000), times('volume', 'density', 1000))(r, i, y));
  add('weights', 'Toplam\nağırlık (kg)', 13, put('weights', S.three, product('count', 'weight', 1), times('count', 'weight', 1)));
  if (raw) {
    ['İşleme payı (mm)\nX veya Ø', 'İşleme payı (mm)\nY veya boy', 'İşleme payı (mm)\nZ'].forEach((head, n) => add('pad' + n, head, 11, put('pad' + n, S.anyIn, r => n in sides(r) ? r.pads[n] : '')));
    ['Hammadde (mm)\nX veya Ø', 'Hammadde (mm)\nY veya boy', 'Hammadde (mm)\nZ'].forEach((head, n) => add('raw' + n, head, 17, (r, i, y) => n in sides(r) ? put('raw' + n, S.any, (r, k) => k['size' + n] + k['pad' + n], (r, c) => `${c('size' + n)}+${c('pad' + n)}`)(r, i, y) : { v: '', s: S.any }));
    const bar = r => r.type === 'round', [a, b, c] = ['raw0', 'raw1', 'raw2'];
    add('rawVolume', 'Hammadde\nhacmi (cm³)', 13, put('rawVolume', S.small, (r, k) => (bar(r) ? Math.PI / 4 * k[a] ** 2 * k[b] : k[a] * k[b] * k[c]) / 1000, (r, x) => bar(r) ? `PI()/4*${x(a)}^2*${x(b)}/1000` : `${x(a)}*${x(b)}*${x(c)}/1000`));
    add('rawArea', 'Hammadde\nalanı (cm²)', 13, put('rawArea', S.small, (r, k) => (bar(r) ? Math.PI / 2 * k[a] ** 2 + Math.PI * k[a] * k[b] : 2 * (k[a] * k[b] + k[a] * k[c] + k[b] * k[c])) / 100, (r, x) => bar(r) ? `(PI()/2*${x(a)}^2+PI()*${x(a)}*${x(b)})/100` : `2*(${x(a)}*${x(b)}+${x(a)}*${x(c)}+${x(b)}*${x(c)})/100`));
    add('rawWeight', 'Hammadde\n(kg / adet)', 13, put('rawWeight', S.three, product('rawVolume', 'density', 1000), times('rawVolume', 'density', 1000)));
    add('rawWeights', 'Toplam\nhammadde (kg)', 14, put('rawWeights', S.three, product('count', 'rawWeight', 1), times('count', 'rawWeight', 1)));
  }
  const body = rows.map((r, i) => cols.map(c => c.cell(r, i, HEAD + 1 + i)));
  rows.forEach((r, i) => { if (r.loose) body[i][cols.findIndex((_, n) => column(n) === at.size2)].s = S.starIn; });
  const sum = (key, s) => ({ v: round(known.reduce((n, k) => n + (k[key] || 0), 0)), f: `SUM(${at[key]}${HEAD + 1}:${at[key]}${last})`, s });
  const sums = { name: { v: t('Toplam'), s: S.sumText }, count: sum('count', S.sumWhole), weights: sum('weights', S.sumThree), ...(raw && { rawWeights: sum('rawWeights', S.sumThree) }) };
  const byColumn = Object.fromEntries(Object.entries(sums).map(([k, v]) => [at[k], v])), line = cols.map((_, n) => byColumn[column(n)] || { v: '', s: S.sumText });
  const how = [t('Mavi değerler düzenlenebilir; ağırlıklar ve toplamlar otomatik güncellenir.'), ...(raw ? [t('Hammadde ölçüsü = dış ölçü + işleme payı. Hücreye doğrudan farklı bir ölçü girilebilir.')] : []), t('Parça hacmi ve yüzey alanı modelden alınır; dış ölçü değişikliğinden etkilenmez.')];
  const plain = v => [{ v, s: S.plain }], room = 130;
  return xlsx({
    name: t('Parça listesi'), widths: cols.map(c => c.width), head: HEAD, last, logo: firm?.logo,
    rows: [...top, [{ v: t('Parça listesi'), s: S.title }], plain(title + (only ? ` · ${t('yalnızca malzemesi tanımlı parçalar')}` : '')), plain(date), [], cols.map(c => ({ v: t(c.head), s: S.head })), ...body, line, [], ...[...how, ...remarks(rows, total, raw)].flatMap(s => fold(s, x => x.length < room)).map(plain)],
  });
}

/* ---------- PDF sayfaları ---------- */
export function pages(rows, total, { title, date, raw, only, firm }) {
  const W = 297, H = 210, x0 = 10, x1 = W - 10, ts = 2.7, hs = 2.4, pad = 1.4;
  const cols = columns(raw), notes = remarks(rows, total, raw).flatMap(s => fold(s, x => width(x, 2.6) <= x1 - x0));
  cols[1][1] = x1 - x0 - cols.reduce((n, c) => n + c[1], 0);

  const out = [];
  let items, y;
  const line = (pts, w = 0.13) => items.push({ pts, w }), text = (s, x, y, size) => items.push({ text: s, x, y, size });
  const cell = (s, c, x, y, size) => text(s, c[3] ? x + c[1] - pad - width(s, size) : x + pad, y, size);
  const rule = (top, bottom) => { let x = x0; for (const c of cols) { line([[x, top], [x, bottom]]); x += c[1]; } line([[x1, top], [x1, bottom]]); };
  const start = (table = true) => {
    items = [];
    let top = H - 10;
    if (!out.length && firm) { const h = heading(firm, x0, x1, top); items.push(...h.items); top -= h.height + 3; } // yalnız ilk sayfada
    out.push({ width: W, height: H, items, title: `${t('Parça listesi')}, ${title}` });
    text(t('Parça listesi'), x0, top - 5, 5.5);
    text(clip(title + (only ? ` · ${t('yalnızca malzemesi tanımlı parçalar')}` : ''), 3, 200), x0, top - 10.5, 3);
    text(date, x1 - width(date, 3), top - 10.5, 3);
    y = top - 14;
    if (!table) { y -= 4; return; }
    line([[x0, y], [x1, y]], 0.35);
    let x = x0;
    for (const c of cols) { t(c[0]).split('\n').forEach((s, i) => cell(clip(s, i && !c[3] ? 2.1 : hs, c[1] - pad * 2), c, x, y - 3.6 - i * 3.3, i && !c[3] ? 2.1 : hs)); x += c[1]; }
    rule(y, y - 9);
    y -= 9;
    line([[x0, y], [x1, y]], 0.35);
  };
  start();
  const foot = 16;
  rows.forEach((r, i) => {
    const name = wrap(r.name, ts, cols[1][1] - pad * 2), stuff = wrap(cols[3][2](r), ts, cols[3][1] - pad * 2), h = name.length > 1 || stuff.length > 1 ? 8.6 : 5.6;
    if (y - h < foot) start();
    let x = x0;
    cols.forEach((c, n) => {
      if (n === 1 || n === 3) (n === 1 ? name : stuff).forEach((s, k) => cell(s, c, x, y - 3.8 - k * 3.2, ts));
      else {
        const s = c[2](r, i), room = c[1] - pad * 2, size = Math.min(ts, ts * room / (width(s, ts) || 1)); // uzun ölçü kırpılmaz, küçülür
        cell(s, c, x, y - 3.8, size);
      }
      x += c[1];
    });
    rule(y, y - h);
    y -= h;
    line([[x0, y], [x1, y]]);
  });
  if (y - 8 - Math.min(notes.length, 30) * 4 < foot) start();
  // genel toplam
  let x = x0;
  const sums = { 1: t('Toplam'), 2: String(total.count), 6: total.weighed ? kg(total.grams) : '' };
  cols.forEach((c, n) => { if (sums[n]) cell(sums[n], c, x, y - 4.4, 3); x += c[1]; });
  if (raw && total.stocked) { const s = t('Toplam hammadde {kg} kg', { kg: kg(total.stock) }); text(s, x1 - pad - width(s, 3), y - 4.4, 3); }
  y -= 6.6;
  line([[x0, y], [x1, y]], 0.35);
  y -= 4.6;
  for (const s of notes) {
    if (y < foot - 3) start(false);
    text(s, x0, y, 2.6);
    y -= 4;
  }
  out.forEach((p, i) => { const s = t('Sayfa {i} / {n}', { i: i + 1, n: out.length }); p.items.push({ text: s, x: x1 - width(s, 2.6), y: 9, size: 2.6 }); });
  return out;
}
