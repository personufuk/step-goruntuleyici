// Teklif: parça için gereken işler işaretlenir, birim fiyatlar ayarlardan gelir, fiyat hesaplanır. PDF ve Excel çıktısı verir.
import { share, safeName } from './paylas.js?v=5';
import { materialButtons } from './agirlik.js?v=11';
import { dims, stock, materialName, wrap, fold } from './liste.js?v=11';
import { settings, prices, amount, money, percent, openSettings, firm, SYMBOL, kinds, kindName, perKg } from './ayar.js?v=1';
import { estimate } from './sure.js?v=1';
import { pdf, width, clip, heading } from './resim.js?v=11';
import { xlsx, STYLE, firmRows } from './excel.js?v=2';
import { t, today, LOCALE } from './dil.js?v=9';

const $ = id => document.getElementById(id);
const fmt = (n, d = 2) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const cent = v => Math.round(v * 100) / 100, price = v => `${money(v)} ${SYMBOL[settings.currency]}`;
const JOBS = { material: 'Malzeme', turn: 'Tornalama', mill: 'Frezeleme', heat: 'Isıl işlem', coat: 'Kaplama' };
const minutes = v => fmt(v, v < 10 ? 1 : 0);

// app: { list: PartList, features(birim, gövdeler), changed() }
export class Quote {
  constructor(app) {
    this.app = app;
    this.picks = new Map(); // parça -> { on, qty, turn, mill, heat, coat, done }; heat, coat: seçilen tür; yalnız kullanıcının değiştirdikleri
    this.faces = new Map(); // parça -> yüzey dökümü
    this.asked = new Set();
    this.editing = null; // bakılan parça, toplu seçimde parçalar
    this.marked = null; // toplu seçim açıksa işaretlenen parçalar
    this.turn = 0;
    $('quoteClose').onclick = () => this.close();
    $('quoteSettings').onclick = () => openSettings('setQuote');
    $('quoteFirm').onclick = () => openSettings('setFirm');
    $('quoteRows').onclick = e => { const b = e.target.closest('button'); if (!b) return; const r = this.rows[b.dataset.i], { key } = r.units[0]; if (!this.marked) return this.edit([r]); if (!this.marked.delete(key)) this.marked.add(key); this.show(); };
    $('quoteMany').onclick = () => { this.marked = this.marked ? null : new Set(); this.show(); };
    $('quoteAll').onclick = () => { const all = this.rows.map(r => r.units[0].key); this.marked = new Set(this.marked.size === all.length ? [] : all); this.show(); };
    $('quotePicked').onclick = () => this.edit(this.rows.filter(r => this.marked.has(r.units[0].key)));
    $('quoteBack').onclick = () => { document.activeElement?.blur(); this.editing = null; this.show(); };
    $('quoteMaterials').append(...materialButtons((density, name, off) => { this.app.list.material(off ? null : { density, name }, this.editing); this.show(); }));
    $('quoteType').onclick = e => { const { type } = e.target.dataset; if (type) { this.app.list.adjust(o => { o.type = type; }, this.editing); this.change(p => { delete p.on.turn; delete p.on.mill; p.turn = p.mill = null; }); } };
    $('quoteForm').addEventListener('change', e => {
      const { on, min, kind } = e.target.dataset, v = amount(e.target.value);
      if (on) this.change(p => { p.on[on] = e.target.checked; });
      else if (kind) this.change(p => { p[kind] = e.target.value || null; });
      else if (min) this.change(p => { p[min] = v; }); // boş bırakılırsa hesaplanan süreye dönülür
      else if (e.target.id === 'quoteQty') this.change(p => { p.qty = v >= 1 ? Math.min(Math.round(v), 1e6) : null; });
    });
    $('quoteForm').addEventListener('click', e => { const { reset, price } = e.target.dataset; if (reset) this.change(p => { p[reset] = null; }); if (price !== undefined) openSettings('setQuote'); });
    $('quoteGo').onclick = () => { document.activeElement?.blur(); this.change(p => { p.done = true; }); if (this.many) { this.editing = this.marked = null; return this.show(); } $('quoteResult').scrollIntoView({ block: 'nearest' }); };
    $('quotePdf').onclick = () => { if (this.file) share(this.file); };
    $('quoteExcel').onclick = () => { if (this.excel) share(this.excel); };
  }
  clear() { this.picks.clear(); this.faces.clear(); this.asked.clear(); this.close(); }
  close() { $('quote').hidden = true; this.marked = this.editing = this.file = this.excel = null; this.turn++; }
  // ids: seçili parçanın gövdeleri; doğrudan onun fiyatı açılır.
  open(ids = null) {
    $('quote').hidden = false;
    this.editing = this.marked = null;
    this.app.list.prepare();
    const rows = this.app.list.collect(), one = rows.length === 1 ? rows[0] : ids && rows.find(r => r.units.some(u => u.ids.some(id => ids.has(id))));
    if (one) this.edit([one]); else this.show();
    $('quoteRows').scrollTop = 0;
  }
  edit(rows) { this.editing = rows.flatMap(r => r.units); this.many = rows.length > 1; this.show(); $('quoteForm').scrollTop = 0; }
  change(how) {
    for (const u of this.editing) { const p = this.picks.get(u.key) || { on: {}, qty: null, turn: null, mill: null, heat: null, coat: null, done: false }; how(p); this.picks.set(u.key, p); }
    this.show();
  }
  learn({ unit, main, side }) { this.faces.set(unit, { main, side }); }

  /* ---------- hesap ---------- */
  work(r) {
    const key = r.units[0].key, pick = this.picks.get(key), faces = this.faces.get(key);
    if (!faces && !this.asked.has(key)) { this.asked.add(key); this.app.features(key, r.units[0].ids); }
    const time = faces && r.volume !== null ? estimate({ type: r.type, stock: r.stock, volume: r.volume, material: r.material?.mixed ? null : r.material, ...faces }) : null;
    const auto = { material: true, turn: r.type === 'round', mill: r.type === 'block' || !!time?.mill, heat: false, coat: false };
    const on = Object.fromEntries(Object.keys(JOBS).map(k => [k, pick?.on[k] ?? auto[k]]));
    const min = Object.fromEntries(['turn', 'mill'].map(k => [k, pick?.[k] ?? time?.[k]?.min ?? null]));
    return { r, pick, on, min, time, waiting: !faces || !r.ready, qty: pick?.qty || r.count, done: !!pick?.done };
  }
  // Satır satır maliyet. problems: eksik bilgi; eksik varken fiyat sıfır sayılmaz, gösterilmez.
  cost(w) {
    const { r, on, min } = w, p = prices(), lines = [], problems = [], unpriced = [];
    const name = r.material && !r.material.mixed ? r.material.name || 'Diğer' : '';
    const add = (key, quantity, unit, rate, none, kind) => {
      if (!on[key]) return;
      if (quantity === null) return problems.push(none);
      if (!(rate > 0)) return unpriced.push(kind || t(JOBS[key]));
      lines.push({ key, name: kind && key !== 'material' ? `${t(JOBS[key])}: ${kind}` : t(JOBS[key]), note: `${fmt(quantity, 3)} ${unit === 'saat' ? t('saat') : unit} × ${price(rate)}`, value: quantity * rate });
    };
    const heavy = r.material ? t('Bu parçanın ağırlığı hesaplanamıyor.') : t('Önce malzemesini seç.');
    add('material', r.stockGrams === null ? null : r.stockGrams / 1000, 'kg', p.material?.[name], r.material?.mixed ? t('Bu parçanın gövdeleri ayrı malzemeden. Tek malzeme seç.') : heavy, name && t(name));
    for (const k of ['turn', 'mill']) add(k, min[k] === null ? null : min[k] / 60, 'saat', p[k], t('{is} için süre gir.', { is: t(JOBS[k]) }));
    for (const [k, none] of [['heat', t('Isıl işlem türünü seç.')], ['coat', t('Kaplama türünü seç.')]]) {
      const kind = w.pick?.[k], kilo = kind && perKg(k, kind);
      add(k, !kind ? null : kilo ? r.grams === null ? null : r.grams / 1000 : r.area / 10000, kilo ? 'kg' : 'dm²', p[k]?.[kind], kind ? heavy : none, kind && kindName(k, kind));
    }
    if (unpriced.length) problems.push(t('Birim fiyatı girilmemiş: {adlar}.', { adlar: unpriced.join(', ') }));
    if (!Object.values(on).some(Boolean)) problems.push(t('En az bir iş seç.'));
    const base = lines.reduce((n, l) => n + l.value, 0), profit = base * settings.profit / 100, unit = cent(base + profit), total = cent(unit * w.qty), vat = cent(total * settings.vat / 100);
    return { lines, problems: [...new Set(problems)], missing: unpriced.length > 0, base, profit, unit, total, vat, grand: total + vat };
  }

  /* ---------- ekran ---------- */
  show() {
    if ($('quote').hidden) return;
    const all = this.app.list.collect(), keys = this.editing?.map(u => u.key), row = keys && all.find(r => r.units.some(u => keys.includes(u.key)));
    if (row && !this.many) this.editing = row.units;
    this.rows = all;
    $('quoteForm').hidden = !row;
    $('quoteMain').inert = !!row;
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
    const { marked } = this;
    $('quoteMany').hidden = all.length < 2;
    $('quoteMany').textContent = marked ? t('Vazgeç') : t('Birden çok seç');
    $('quoteAll').hidden = !marked;
    $('quoteTip').textContent = marked ? t('Aynı işlemi göreceklere dokun.') : t('Fiyatını istediğin parçaya dokun.');
    $('quoteFoot').hidden = !!marked;
    $('quotePickFoot').hidden = !marked;
    $('quotePicked').disabled = !marked?.size;
    $('quotePicked').textContent = t('{n} çeşit parça için işlem seç', { n: marked?.size || 0 });
    const ready = [], y = $('quoteRows').scrollTop;
    let sum = 0, pending = false;
    $('quoteRows').replaceChildren(...all.map((r, i) => {
      const done = r.units.some(u => this.picks.get(u.key)?.done), w = done ? this.work(r) : null, c = w && this.cost(w), good = c && !c.problems.length && !w.waiting;
      if (good) { ready.push({ ...w, ...c }); sum += c.total; }
      if (c && w.waiting) pending = true;
      const b = el('button', '', ''), head = el('span', 'top', '');
      b.type = 'button'; b.dataset.i = i;
      if (marked) b.setAttribute('aria-pressed', marked.has(r.units[0].key));
      head.append(el('b', '', r.name), el('span', '', t('{n} adet', { n: w?.qty || this.picks.get(r.units[0].key)?.qty || r.count })));
      b.append(head, el('span', 'soft', [materialName(r.material), `${dims(r)} mm`].filter(Boolean).join(' · ')), el('span', good ? 'price' : 'soft none', good ? t('Birim {birim}, toplam {toplam}', { birim: price(c.unit), toplam: price(c.total) }) : !c ? t('Fiyat hesapla') : w.waiting ? t('Hesaplanıyor') : t('Eksik bilgi var')));
      return b;
    }));
    $('quoteRows').scrollTop = y;
    const vat = cent(sum * settings.vat / 100);
    $('quoteNote').textContent = !ready.length ? pending ? t('Hesaplanıyor') : t('Henüz fiyat hesaplanmadı.') : t('{n} çeşit parçanın toplamı', { n: ready.length }) + (ready.length < all.length ? ` (${t('listede {n} çeşit var', { n: all.length })})` : '') + (settings.vat ? `, ${t('KDV dahil')}` : '');
    $('quoteSum').textContent = ready.length ? price(sum + vat) : '';
    if (row) this.form(this.work(row));
    this.build(ready);
  }
  form(w) {
    const { r } = w, { many } = this, c = w.done && !many ? this.cost(w) : null, put = (e, v) => { if (e !== document.activeElement) e.value = v; };
    $('quoteName').textContent = many ? t('{n} çeşit parça', { n: new Set(this.editing.map(u => u.key)).size }) : r.name;
    $('quoteForm').classList.toggle('many', many); // toplu seçimde ölçü, adet ve süre parçaya göre kalır
    for (const b of $('quoteMaterials').children) b.setAttribute('aria-pressed', r.material?.name === b.dataset.name);
    for (const b of $('quoteType').children) b.setAttribute('aria-pressed', b.dataset.type === r.type);
    $('quoteStock').textContent = t('Parça {parca} mm, hammadde {ham} mm', { parca: dims(r), ham: stock(r) });
    put($('quoteQty'), String(w.qty));
    const take = { material: r.stockGrams === null ? '' : `${fmt(r.stockGrams / 1000, 3)} kg`, heat: r.grams === null ? '' : `${fmt(r.grams / 1000, 3)} kg` };
    take.coat = w.pick?.coat && perKg('coat', w.pick.coat) ? take.heat : `${fmt(r.area / 10000, 2)} dm²`;
    if (many) take.material = take.heat = take.coat = '';
    for (const s of $('quoteForm').querySelectorAll('[data-kind]')) {
      const k = s.dataset.kind, now = w.pick?.[k] || '', p = prices()[k] || {}, options = [...new Set([...kinds(k), ...(now ? [now] : [])])].map(n => new Option(p[n] > 0 ? `${kindName(k, n)} · ${price(p[n])}/${perKg(k, n) ? 'kg' : 'dm²'}` : `${kindName(k, n)} · ${t('fiyat girilmemiş')}`, n));
      s.hidden = !w.on[k];
      if (s !== document.activeElement) { s.replaceChildren(new Option(t('Türünü seç'), ''), ...options); s.value = now; }
    }
    for (const i of $('quoteForm').querySelectorAll('[data-on]')) i.checked = w.on[i.dataset.on];
    for (const o of $('quoteForm').querySelectorAll('[data-take]')) o.textContent = (take[o.dataset.take] && !r.ready ? '≈ ' : '') + take[o.dataset.take];
    for (const i of $('quoteForm').querySelectorAll('[data-min]')) { const v = w.min[i.dataset.min]; put(i, v === null ? '' : minutes(v)); i.placeholder = w.waiting && r.volume !== null ? '…' : ''; }
    for (const b of $('quoteForm').querySelectorAll('[data-reset]')) b.hidden = w.pick?.[b.dataset.reset] == null || !w.time?.[b.dataset.reset];
    // Sürenin nereden geldiği: elle değiştirilmediyse bölümleri yazılır.
    const why = ['turn', 'mill'].filter(k => w.on[k] && w.time?.[k] && w.pick?.[k] == null).map(k => { const p = w.time[k]; return t('{is}: kaba {kaba}, ince {ince}, delik {delik}, bağlama ve takım {bos} dk', { is: t(JOBS[k]), kaba: minutes(p.rough), ince: minutes(p.finish), delik: minutes(p.holes), bos: minutes(p.idle) }); });
    $('quoteWhy').textContent = many ? t('Torna ve freze her parçanın şekline göre seçilir. Listede parçaya dokunup değiştirebilirsin.') : r.volume === null ? t('Bu parça kapalı bir gövde değil, süresi hesaplanamaz. Süreyi elle gir.') : [...why, why.length ? t('Süre kesme değerlerinden tahmin edilir, kendi süreni yazabilirsin.') : ''].filter(Boolean).join('. ').replace('..', '.') + (why.length && !r.material ? ' ' + t('Malzeme seçilmediği için çelik sayıldı.') : '');
    $('quoteResult').hidden = !c;
    $('quoteGo').hidden = !!c;
    $('quoteGo').textContent = many ? t('Hepsini hesapla') : t('Hesapla');
    if (!c) return;
    const bad = c.problems.length > 0, late = !bad && w.waiting, rows = [];
    $('quoteLead').textContent = bad ? t('Fiyat hesaplanamadı') : late ? t('Hesaplanıyor') : price(c.total);
    $('quoteTag').textContent = bad || late ? '' : settings.vat ? t('Tahmini toplam, KDV hariç') : t('Tahmini toplam');
    $('quoteBad').textContent = c.problems.join(' ');
    $('quoteFix').hidden = !c.missing;
    if (!bad && !late) {
      for (const l of c.lines) rows.push([l.name, l.note, price(l.value)]);
      if (settings.profit) rows.push([t('Kâr'), percent(settings.profit), price(c.profit)]);
      rows.push([t('Birim fiyat'), '', price(c.unit), 1]);
      if (w.qty > 1 || settings.vat) rows.push([t('Toplam'), t('{n} adet', { n: w.qty }), price(c.total), 1]);
      if (settings.vat) rows.push([t('KDV'), percent(settings.vat), price(c.vat)], [t('KDV dahil'), '', price(c.grand), 1]);
    }
    $('quoteLines').replaceChildren(...rows.flatMap(([a, n, v, strong]) => {
      const k = document.createElement('dt'), d = document.createElement('dd');
      k.textContent = a; d.textContent = v;
      if (n) { const s = document.createElement('small'); s.textContent = n; k.append(s); }
      if (strong) k.className = d.className = 'strong';
      return [k, d];
    }));
  }
  // Çıktılar önceden hazırlanır: paylaşma, dokunuşun hemen ardından açılmalı. İçlerinde maliyet ve kâr yazmaz.
  async build(rows) {
    const mine = ++this.turn;
    this.file = this.excel = null;
    $('quotePdf').disabled = $('quoteExcel').disabled = true;
    if (!rows.length) return;
    const title = this.app.title(), about = { title, date: today(), firm: firm(), vat: settings.vat, currency: settings.currency }, name = `${safeName((rows.length === 1 ? rows[0].r.name : title.split(', ')[0]).replace(/\.(stp|step)$/i, ''))}-${t('teklif#dosya')}`;
    const table = book(rows, about), blob = await pdf(pages(rows, about));
    if (mine !== this.turn) return;
    this.file = new File([blob], `${name}.pdf`, { type: 'application/pdf' });
    this.excel = new File([table], `${name}.xlsx`, { type: table.type });
    $('quotePdf').disabled = $('quoteExcel').disabled = false;
  }
}

/* ---------- çıktılar ---------- */
const jobs = w => Object.keys(JOBS).filter(k => w.on[k] && k !== 'material').map(k => w.pick?.[k] && ['heat', 'coat'].includes(k) ? kindName(k, w.pick[k]) : t(JOBS[k])).join(', ');
const NOTE = 'Fiyatlar modelden otomatik hesaplanan tahmindir, yazılı onaydan sonra kesinleşir.';
// rows: { r, on, qty, unit, total }
export function book(rows, { title, date, firm, vat, currency }) {
  const top = firmRows(firm), HEAD = top.length + 5, last = HEAD + rows.length, S = STYLE, sign = SYMBOL[currency];
  const heads = [t('No'), t('Parça adı'), t('Malzeme'), t('İşlemler'), t('Dış ölçü (mm)'), t('Adet'), `${t('Birim fiyat')} (${sign})`, `${t('Toplam')} (${sign})`];
  const body = rows.map(({ r, on, pick, qty, unit, total }, i) => [{ v: i + 1, s: S.whole }, { v: r.name, s: S.text }, { v: on.material ? materialName(r.material) : '', s: S.text }, { v: jobs({ on, pick }), s: S.text }, { v: dims(r), s: S.text }, { v: qty, s: S.wholeIn }, { v: unit, s: S.twoIn }, { v: total, s: S.two, f: `F${HEAD + 1 + i}*G${HEAD + 1 + i}` }]);
  const sum = cent(rows.reduce((n, w) => n + w.total, 0)), tax = cent(sum * vat / 100), blank = n => Array.from({ length: n }, () => ({ v: '', s: S.sumText }));
  const ends = [[...blank(6), { v: t('Toplam'), s: S.sumText }, { v: sum, s: S.sumTwo, f: `SUM(H${HEAD + 1}:H${last})` }]];
  if (vat) ends.push([...blank(5), { v: vat, s: S.anyIn }, { v: t('KDV %'), s: S.sumText }, { v: tax, s: S.sumTwo, f: `ROUND(H${last + 1}*F${last + 2}/100,2)` }], [...blank(6), { v: t('Genel toplam'), s: S.sumText }, { v: cent(sum + tax), s: S.sumTwo, f: `H${last + 1}+H${last + 2}` }]);
  const plain = v => [{ v, s: S.plain }];
  return xlsx({
    name: t('Teklif'), widths: [6, 38, 16, 30, 24, 9, 18, 18], head: HEAD, last, logo: firm?.logo,
    rows: [...top, [{ v: t('Teklif'), s: S.title }], plain(title), plain(date), [], heads.map(v => ({ v, s: S.head })), ...body, ...ends, [], plain(t('Mavi değerleri değiştirebilirsin, toplamlar kendiliğinden yeniden hesaplanır.')), plain(t(NOTE))],
  });
}
export function pages(rows, { title, date, firm, vat, currency }) {
  const W = 210, H = 297, x0 = 12, x1 = W - 12, ts = 3, pad = 1.6, foot = 18, sign = currency === 'TRY' ? 'TL' : SYMBOL[currency]; // yazı tipinde ₺ yok
  const cash = v => `${money(v)} ${sign}`, out = [];
  const cols = [['No', 9, 1], ['Parça adı', 0], ['Malzeme', 24], ['Dış ölçü (mm)', 38], ['Adet', 14, 1], ['Birim fiyat', 28, 1], ['Toplam', 30, 1]];
  cols[1][1] = x1 - x0 - cols.reduce((n, c) => n + c[1], 0);
  let items, y;
  const line = (pts, w = 0.13) => items.push({ pts, w }), text = (s, x, y, size) => items.push({ text: s, x, y, size });
  const cell = (s, c, x, y, size = ts) => { const room = c[1] - pad * 2; size = Math.min(size, size * room / (width(s, size) || 1)); text(s, c[2] ? x + c[1] - pad - width(s, size) : x + pad, y, size); };
  const rule = (top, bottom) => { let x = x0; for (const c of cols) { line([[x, top], [x, bottom]]); x += c[1]; } line([[x1, top], [x1, bottom]]); };
  const start = () => {
    items = [];
    y = H - 12;
    if (!out.length && firm) { const h = heading(firm, x0, x1, y); items.push(...h.items); y -= h.height + 5; }
    out.push({ width: W, height: H, items, title: `${t('Teklif')}, ${title}` });
    text(t('Teklif'), x0, y - 5, 6);
    text(clip(title, 3, 130), x0, y - 11, 3);
    text(date, x1 - width(date, 3), y - 11, 3);
    y -= 15;
    line([[x0, y], [x1, y]], 0.35);
    let x = x0;
    for (const c of cols) { cell(t(c[0]), c, x, y - 4.2, 2.7); x += c[1]; }
    rule(y, y - 6.4);
    y -= 6.4;
    line([[x0, y], [x1, y]], 0.35);
  };
  start();
  rows.forEach((w, i) => {
    const { r } = w, name = wrap(r.name, ts, cols[1][1] - pad * 2), work = jobs(w), h = 3 + name.length * 3.6 + (work ? 3.4 : 0);
    if (y - h < foot) start();
    let x = x0;
    [String(i + 1), '', w.on.material ? materialName(r.material) : '', dims(r), String(w.qty), cash(w.unit), cash(w.total)].forEach((s, n) => {
      if (n === 1) { name.forEach((s, k) => cell(s, cols[1], x, y - 4 - k * 3.6)); if (work) text(clip(work, 2.4, cols[1][1] - pad * 2), x + pad, y - 4 - name.length * 3.6, 2.4); } else cell(s, cols[n], x, y - 4);
      x += cols[n][1];
    });
    rule(y, y - h);
    y -= h;
    line([[x0, y], [x1, y]]);
  });
  const sum = cent(rows.reduce((n, w) => n + w.total, 0)), tax = cent(sum * vat / 100);
  const ends = vat ? [[t('Toplam'), sum, 3.2], [`${t('KDV')} ${percent(vat)}`, tax, 3.2], [t('Genel toplam'), sum + tax, 4]] : [[t('Toplam'), sum, 4]];
  if (y - ends.length * 7 - 12 < foot) start();
  y -= 2;
  for (const [name, v, size] of ends) { y -= 5.4; const s = cash(v); text(s, x1 - pad - width(s, size), y, size); text(name, x1 - 62, y, size); y -= 1.2; }
  line([[x1 - 64, y - 1], [x1, y - 1]], 0.35);
  y -= 9;
  for (const s of fold(t(NOTE), s => width(s, 2.7) <= x1 - x0)) { text(s, x0, y, 2.7); y -= 4; }
  out.forEach((p, i) => { const s = t('Sayfa {i} / {n}', { i: i + 1, n: out.length }); p.items.push({ text: s, x: x1 - width(s, 2.6), y: 9, size: 2.6 }); });
  return out;
}
