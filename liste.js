// Parça listesi: aynı parçaları toplar, hammadde ölçüsünü hesaplar, PDF ve Excel tablosu yazar.
import { share, safeName } from './paylas.js?v=1';
import { materialButtons } from './agirlik.js?v=3';
import { pdf, width, clip } from './resim.js?v=3';
import { t, today, LOCALE } from './dil.js?v=1';
import { xlsx, STYLE } from './excel.js?v=1';

const $ = id => document.getElementById(id);
const fmt = (n, d = 2) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const fixed = (n, d) => n.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const kg = g => fixed(g / 1000, 3);
const AXES = [0, 1, 2], TILT = 'Eğik modellenmiş: dış ölçü parçanın gerçek ölçüsünden büyük olabilir.';
const number = text => { const v = parseFloat(String(text).replace(',', '.')); return v >= 0 && v < 1000 ? v : null; };

/* ---------- geometri ---------- */
const points = function* (meshes) { for (const m of meshes) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) yield [a[i], a[i + 1], a[i + 2]]; } };
function roughBox(meshes) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of points(meshes)) for (const i of AXES) { b[i] = Math.min(b[i], p[i]); b[i + 3] = Math.max(b[i + 3], p[i]); }
  return b;
}
// d yönündeki eksene en uzak nokta ve eksen boyunca uzunluk
function around(meshes, p, d) {
  let far = 0, from = Infinity, to = -Infinity;
  for (const q of points(meshes)) {
    const v = AXES.map(i => q[i] - p[i]), t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    far = Math.max(far, Math.hypot(...AXES.map(i => v[i] - d[i] * t))); from = Math.min(from, t); to = Math.max(to, t);
  }
  return { far, length: to - from };
}
// En geniş düz yüzey eksenlere paralel değilse parça eğik modellenmiştir.
function tilted(meshes) {
  const bins = new Map();
  let total = 0;
  for (const m of meshes) {
    const p = m.geometry.attributes.position.array, t = m.geometry.index.array;
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], u = AXES.map(k => p[b + k] - p[a + k]), v = AXES.map(k => p[c + k] - p[a + k]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const area = Math.hypot(...n);
      if (!area) continue;
      total += area;
      n = n.map(x => x / area);
      if ((n.find(x => Math.abs(x) > 0.005) ?? 1) < 0) n = n.map(x => -x);
      const key = n.map(x => Math.round(x * 100)).join(), h = bins.get(key) || { area: 0, n };
      h.area += area;
      bins.set(key, h);
    }
  }
  const top = [...bins.values()].reduce((a, b) => b.area > a.area ? b : a, { area: 0, n: [1, 0, 0] });
  return top.area > total * 0.12 && Math.max(...top.n.map(Math.abs)) < 0.99998;
}
export function measureUnit(meshes, infos) {
  const exact = infos.every(k => k.box);
  const box = exact ? infos.map(k => k.box).reduce((a, b) => a.map((v, i) => i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i]))) : roughBox(meshes);
  const size = AXES.map(i => box[i + 3] - box[i]);
  const bars = infos.flatMap(k => k.round || []).sort((a, b) => b.r - a.r);
  for (const { p, d, r } of bars) {
    const { far, length } = around(meshes, p, d);
    if (far > r * 1.001 + 0.01) continue;
    const i = d.findIndex(v => Math.abs(v) > 1 - 1e-9);
    return { size, bar: [r * 2, i < 0 ? length : size[i]], guess: 'round', tilted: false };
  }
  // Elle Mil seçilirse: kesiti kareye en yakın eksen, eşitse en uzun olan.
  const skew = AXES.map(i => { const [a, b] = AXES.filter(k => k !== i).map(k => size[k]); return Math.abs(a - b) / Math.max(a, b, 1e-9); });
  const axis = AXES.reduce((a, b) => skew[b] < skew[a] - 1e-3 || Math.abs(skew[b] - skew[a]) <= 1e-3 && size[b] > size[a] ? b : a);
  const { far } = around(meshes, AXES.map(i => (box[i] + box[i + 3]) / 2), AXES.map(i => +(i === axis)));
  return { size, bar: [far * 2, size[axis]], guess: 'block', tilted: tilted(meshes) };
}

/* ---------- liste ---------- */
// app: { parts() -> yüzeyi olan bütün parçalar, name(mesh), group(mesh), title() -> dosya adları, weight }
export class PartList {
  constructor(app) {
    this.app = app;
    this.only = false;
    this.raw = { on: false, block: [5, 5, 5], round: [5, 10] }; // toplam paylar, mm
    this.own = new Map(); // parça -> { type, block, round }
    this.sizes = new Map();
    this.editing = null;
    this.turn = 0;
    $('bomClose').onclick = () => this.close();
    $('bomFilter').onclick = e => { if (e.target.dataset.only !== undefined) { this.only = !!e.target.dataset.only; this.show(); } };
    $('bomRaw').onchange = e => { this.raw.on = e.target.checked; this.show(); };
    $('bomPads').onchange = e => { const { kind, at } = e.target.dataset, v = number(e.target.value); if (v !== null) this.raw[kind][at] = v; this.show(); };
    $('bomRows').onclick = e => { const b = e.target.closest('button'); if (b) { this.editing = this.rows[b.dataset.i].units; this.show(); $('bomEdit').scrollTop = 0; } };
    $('bomDone').onclick = () => { this.editing = null; this.show(); };
    $('bomMaterials').append(...materialButtons((density, name, off) => this.material(off ? null : { density, name })));
    $('bomDensity').onchange = e => { const v = number(e.target.value); if (v > 0 && v < 100) this.material({ density: v, name: '' }); else if (!e.target.value.trim()) this.material(null); else this.show(); };
    $('bomType').onclick = e => { const { type } = e.target.dataset; if (type) { this.adjust(o => { o.type = type; }); } };
    $('bomOwn').onchange = e => { const { kind, at } = e.target.dataset, v = number(e.target.value); if (v === null) return this.show(); this.adjust(o => { o[kind] = [...(o[kind] || this.raw[kind])]; o[kind][at] = v; }); };
    $('bomReset').onclick = () => this.adjust(o => { delete o.block; delete o.round; });
    $('bomShare').onclick = () => { if (this.file) share(this.file); };
    $('bomExcel').onclick = () => { if (this.excel) share(this.excel); };
  }
  clear() { this.own.clear(); this.sizes.clear(); this.close(); }
  open() { $('bom').hidden = false; this.editing = null; this.show(); $('bomRows').scrollTop = 0; }
  close() { $('bom').hidden = true; this.editing = this.file = this.excel = null; this.turn++; }
  material(material) {
    const ids = new Set(this.editing.flatMap(u => u.ids));
    for (const m of this.app.parts()) if (ids.has(m.userData.picks.id)) m.userData.material = material;
    this.show();
  }
  adjust(change) { for (const u of this.editing) { const o = this.own.get(u.key) || {}; change(o); this.own.set(u.key, o); } this.show(); }

  // Verilen gövdeler listede kaç adet parça eder. Çok gövdeli parça bir sayılır.
  quantity(meshes) {
    const units = new Map();
    for (const m of meshes) { const key = this.app.group(m), id = m.userData.picks.id, u = units.get(key) || new Map(); u.set(id, (u.get(id) || 0) + 1); units.set(key, u); }
    return [...units.values()].reduce((n, u) => n + Math.max(...u.values()), 0);
  }
  // Listedeki her satır: bir ya da birkaç özdeş parça.
  collect() {
    const { parts, group, name, weight } = this.app, units = new Map();
    for (const m of parts()) {
      const key = group(m), id = m.userData.picks.id, u = units.get(key) || { key, name: name(m), bodies: new Map(), count: new Map() };
      u.bodies.set(id, u.bodies.get(id) || m);
      u.count.set(id, (u.count.get(id) || 0) + 1);
      units.set(key, u);
    }
    const rows = new Map();
    for (const u of units.values()) {
      const meshes = [...u.bodies.values()], infos = [...u.bodies.keys()].map(id => weight.known.get(id)), ready = infos.every(k => !k.rough);
      const saved = this.sizes.get(u.key), shape = saved?.ready === ready ? saved.shape : measureUnit(meshes, infos);
      this.sizes.set(u.key, { ready, shape });
      const own = this.own.get(u.key) || {}, type = own.type || shape.guess, solid = meshes.every(m => m.userData.picks.solid) && infos.every(k => k.volume > 0);
      const materials = meshes.map(m => m.userData.material), first = materials[0], same = materials.every(m => m?.density === first?.density && m?.name === first?.name);
      const sum = f => infos.reduce((n, k, i) => n + f(k, i), 0), volume = solid ? sum(k => k.volume) : null, count = Math.max(...u.count.values());
      const row = {
        name: u.name, count, type, ready, volume, area: sum(k => k.area), size: shape.size, bar: shape.bar, tilted: shape.tilted && type === 'block',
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
    return [...rows.values()];
  }
  show() {
    if ($('bom').hidden) return;
    const { parts, weight, title } = this.app;
    weight.prepare(parts());
    const all = this.collect(), ids = new Set(parts().map(m => m.userData.picks.id)), left = [...ids].filter(id => weight.known.get(id).rough).length;
    this.rows = this.only ? all.filter(r => r.material) : all;
    const sum = f => this.rows.reduce((n, r) => n + (f(r) || 0) * r.count, 0), count = sum(() => 1);
    this.total = { count, grams: sum(r => r.grams), stock: sum(r => r.stockGrams), weighed: this.rows.filter(r => r.grams !== null).length, stocked: this.rows.filter(r => r.stockGrams !== null).length };
    for (const b of $('bomFilter').children) b.setAttribute('aria-pressed', !!b.dataset.only === this.only);
    $('bomRaw').checked = this.raw.on;
    $('bomPads').hidden = !this.raw.on;
    for (const i of $('bomPads').querySelectorAll('input')) if (i !== document.activeElement) i.value = fmt(this.raw[i.dataset.kind][i.dataset.at]);
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
    const y = $('bomRows').scrollTop;
    $('bomRows').replaceChildren(...this.rows.map((r, i) => {
      const b = el('button', '', ''), head = el('span', 'top', '');
      b.type = 'button'; b.dataset.i = i;
      head.append(el('b', '', r.name), el('span', '', t('{n} adet', { n: r.count })));
      b.append(head, el('span', 'soft', `${dims(r)} mm${r.tilted ? ' *' : ''}`), el('span', r.material ? 'soft' : 'soft none', `${materialName(r.material) || t('Malzeme seç')}${r.grams !== null ? ` · ${r.ready ? '' : '≈ '}${kg(r.grams)} kg` : r.material && r.volume === null ? ` · ${t('hacim yok')}` : ''}`));
      if (this.raw.on) b.append(el('span', 'soft', [t('Hammadde: {olcu} mm', { olcu: stock(r) }), r.stockGrams !== null && `${kg(r.stockGrams)} kg`, r.special && t('özel pay')].filter(Boolean).join(' · ')));
      return b;
    }));
    if (!this.rows.length) $('bomRows').append(el('p', 'empty', t('Malzemesi girilmiş parça yok. “Tüm liste”de bir parçaya dokunup malzemesini seç.')));
    $('bomRows').scrollTop = y;
    const notes = [left ? t('Kesin ölçüler hesaplanıyor: {biten} / {toplam}.', { biten: ids.size - left, toplam: ids.size }) : [t('{cesit} çeşit, {adet} adet', { cesit: this.rows.length, adet: count }), this.total.weighed && `${kg(this.total.grams)} kg`, this.raw.on && this.total.stocked && t('hammadde {kg} kg', { kg: kg(this.total.stock) })].filter(Boolean).join(', ') + '.'];
    if (this.rows.some(r => r.tilted)) notes.push('* ' + t(TILT));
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
    for (const b of $('bomType').children) b.setAttribute('aria-pressed', b.dataset.type === r.type);
    for (const l of $('bomOwn').children) { const i = l.querySelector('input'); l.hidden = i.dataset.kind !== r.type; if (!l.hidden) i.value = fmt(r.pads[i.dataset.at]); }
    $('bomResult').textContent = t('{parca} mm parça için en az {ham} mm', { parca: dims(r), ham: stock(r) });
    $('bomReset').hidden = !r.special;
  }
  async build(title) {
    const mine = ++this.turn;
    this.file = this.excel = null;
    $('bomShare').disabled = $('bomExcel').disabled = true;
    if (!title) return;
    const about = { title, date: today(), raw: this.raw.on, only: this.only }, name = `${safeName(title.split(', ')[0].replace(/\.(stp|step)$/i, ''))}-${t('parca-listesi#dosya')}`;
    const table = book(this.rows, this.total, about), blob = await pdf(pages(this.rows, this.total, about));
    if (mine !== this.turn) return;
    this.file = new File([blob], `${name}.pdf`, { type: 'application/pdf' });
    this.excel = new File([table], `${name}.xlsx`, { type: table.type });
    $('bomShare').disabled = $('bomExcel').disabled = false;
  }
}
const dims = r => r.type === 'round' ? `Ø${fmt(r.bar[0])} × ${fmt(r.bar[1])}` : r.size.map(v => fmt(v)).join(' × ');
const stock = r => r.type === 'round' ? `Ø${fmt(r.stock[0])} × ${fmt(r.stock[1])}` : r.stock.map(v => fmt(v)).join(' × ');
const materialName = m => !m ? '' : m.name ? t(m.name) : `${fmt(m.density, 3)} g/cm³`;

/* ---------- PDF ---------- */
function wrap(text, size, room) { // en çok iki satır
  if (width(text, size) <= room) return [text];
  let cut = text.length;
  while (cut > 1 && width(text.slice(0, cut), size) > room) cut--;
  const gap = Math.max(text.lastIndexOf(' ', cut), text.lastIndexOf('-', cut - 1) + 1, text.lastIndexOf('_', cut - 1) + 1);
  if (gap > cut / 2) cut = gap;
  return [text.slice(0, cut).trimEnd(), clip(text.slice(cut).trimStart(), size, room)];
}
// PDF ve Excel'in ortak sütunları: [başlık, PDF genişliği, yazı, sağa dayalı, sayı, Excel biçimi, Excel genişliği]
function columns(raw) {
  return [
    ['No', 9, (r, i) => String(i + 1), 1, (r, i) => i + 1, 'whole', 6], ['Parça adı', 0, r => r.name, 0, null, 'text', 38], ['Adet', 11, r => String(r.count), 1, r => r.count, 'whole', 8], ['Malzeme', 23, r => materialName(r.material), 0, null, 'text', 14],
    ['Dış ölçü (mm)\nX × Y × Z ya da Ø × boy', 42, r => dims(r) + (r.tilted ? ' *' : ''), 0, null, 'text', 26],
    ['Ağırlık\n(kg / adet)', 19, r => r.grams === null ? '' : kg(r.grams), 1, r => r.grams === null ? null : r.grams / 1000, 'three', 12], ['Toplam\nağırlık (kg)', 20, r => r.grams === null ? '' : kg(r.grams * r.count), 1, r => r.grams === null ? null : r.grams * r.count / 1000, 'three', 13],
    ['Yüzey alanı\n(cm² / adet)', 21, r => fixed(r.area / 100, 2), 1, r => r.area / 100, 'two', 13], ['Hacim\n(cm³ / adet)', 21, r => r.volume === null ? '' : fixed(r.volume / 1000, 2), 1, r => r.volume === null ? null : r.volume / 1000, 'two', 13],
    ...(raw ? [['Min. hammadde\nölçüsü (mm)', 40, r => stock(r), 0, null, 'text', 26], ['Hammadde\n(kg / adet)', 20, r => r.stockGrams === null ? '' : kg(r.stockGrams), 1, r => r.stockGrams === null ? null : r.stockGrams / 1000, 'three', 13]] : []),
  ];
}
function remarks(rows, total, raw) {
  const notes = [];
  if (raw) notes.push(t('Hammadde ölçüleri minimumdur. Piyasada bu ölçü yoksa bir üst ölçü kullanılır. Hammadde ağırlığı minimum ölçüye göredir.'));
  const names = test => rows.flatMap((r, i) => test(r) ? t('{ad} (No {no})', { ad: r.name, no: i + 1 }) : []).join(', ');
  const open = names(r => r.volume === null), tilt = names(r => r.tilted);
  if (open) notes.push(t('Kapalı gövde olmayan parçalar, hacim ve ağırlıkları hesaplanamaz: {adlar}.', { adlar: open }));
  if (tilt) notes.push(t('* Eğik modellenmiş parçalar, dış ölçüleri gerçek ölçüden büyük olabilir: {adlar}.', { adlar: tilt }));
  if (total.weighed && total.weighed < rows.length) notes.push(t('Toplam ağırlık, ağırlığı bilinen {bilinen} çeşit parçayı kapsar (listede {toplam} çeşit var).', { bilinen: total.weighed, toplam: rows.length }));
  notes.push(t('Otomatik hesaptır. Sipariş ve üretimden önce kontrol et.'));
  return notes;
}

// Notu satırlara böler; fits: yazı bir satıra sığıyor mu.
function fold(text, fits) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (fits(next) || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
  }
  return lines;
}

/* ---------- Excel ---------- */
export function book(rows, total, { title, date, raw, only }) {
  const cols = columns(raw), HEAD = 5, last = HEAD + rows.length, round = v => +v.toFixed(6), S = STYLE;
  const line = cells => cols.map((_, n) => cells[n] || { v: '', s: S.sumText });
  const body = rows.map((r, i) => cols.map(([, , text, , value, style], n) => {
    const v = value ? value(r, i) : text(r, i);
    if (v === null) return { v: '', s: S[style] };
    return { v: value ? round(v) : v, s: S[style], f: n === 6 && `C${HEAD + 1 + i}*F${HEAD + 1 + i}` }; // toplam = adet × ağırlık
  }));
  const range = c => `${c}${HEAD + 1}:${c}${last}`;
  const sums = { 1: { v: t('Toplam'), s: S.sumText }, 2: { v: total.count, f: `SUM(${range('C')})`, s: S.sumWhole } };
  if (total.weighed) sums[6] = { v: round(total.grams / 1000), f: `SUM(${range('G')})`, s: S.sumThree };
  if (raw && total.stocked) Object.assign(sums, { 9: { v: t('Toplam hammadde (kg)'), s: S.sumText }, 10: { v: round(total.stock / 1000), f: `SUMPRODUCT(${range('C')},${range('K')})`, s: S.sumThree } });
  const plain = v => [{ v, s: S.plain }], room = cols.reduce((n, c) => n + c[6], 0) * 0.95; // sütun genişliği yaklaşık harf sayısıdır
  return xlsx({
    name: t('Parça listesi'), widths: cols.map(c => c[6]), head: HEAD, last,
    rows: [[{ v: t('Parça listesi'), s: S.title }], plain(title + (only ? ` · ${t('yalnızca malzemesi girilen parçalar')}` : '')), plain(date), [], cols.map(c => ({ v: t(c[0]), s: S.head })), ...body, line(sums), [], ...remarks(rows, total, raw).flatMap(s => fold(s, x => x.length < room)).map(plain)],
  });
}

/* ---------- PDF sayfaları ---------- */
export function pages(rows, total, { title, date, raw, only }) {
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
    out.push({ width: W, height: H, items, title: `${t('Parça listesi')}, ${title}` });
    text(t('Parça listesi'), x0, H - 15, 5.5);
    text(clip(title + (only ? ` · ${t('yalnızca malzemesi girilen parçalar')}` : ''), 3, 200), x0, H - 20.5, 3);
    text(date, x1 - width(date, 3), H - 20.5, 3);
    y = H - 24;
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
    const name = wrap(r.name, ts, cols[1][1] - pad * 2), h = name.length > 1 ? 8.6 : 5.6;
    if (y - h < foot) start();
    let x = x0;
    cols.forEach((c, n) => {
      if (n === 1) name.forEach((s, k) => cell(s, c, x, y - 3.8 - k * 3.2, ts));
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
