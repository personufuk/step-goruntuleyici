// Teklif: parça için gereken işler işaretlenir, birim fiyatlar ayarlardan gelir, fiyat hesaplanır. PDF ve Excel çıktısı verir.
import { send, safeName } from './paylas.js?v=14';
import { materialButtons } from './agirlik.js?v=20';
import { dims, stock, materialName, wrap, fold, seeable } from './liste.js?v=20';
import { digits, STEEL, settings, prices, amount, money, percent, openSettings, firm, SYMBOL, WORKS, kinds, kindName, perKg } from './ayar.js?v=10';
import { estimate } from './sure.js?v=7';
import { fill, finds, MANY } from './satir.js?v=2';
import { byName, byShape } from './tani.js?v=2';
import { pdf, width, clip, heading } from './resim.js?v=20';
import { xlsx, STYLE, firmRows } from './excel.js?v=4';
import { t, today, LOCALE } from './dil.js?v=18';

const $ = id => document.getElementById(id);
const fmt = (n, d = 2) => n.toLocaleString(LOCALE, { maximumFractionDigits: d });
const cent = v => Math.round(v * 100) / 100, price = v => `${money(v)} ${SYMBOL[settings.currency]}`;
const rateText = v => `${v.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${SYMBOL[settings.currency]}`;
// İş akışı sırası; ekranda ve çıktılarda bu sırayla yazılır.
const JOBS = { material: 'Malzeme', turn: 'Tornalama', mill: 'Frezeleme', heat: 'Isıl işlem', grind: 'Taşlama', wire: 'Tel erozyon', sink: 'Dalma erozyon', polish: 'Polisaj', coat: 'Kaplama' };
const PICKED = ['grind', 'wire', 'sink', 'polish', 'coat']; // miktarı parça üzerinde seçilen işler
const EMPTY = () => ({ on: {}, qty: null, turn: null, mill: null, heat: null, coat: null, own: {}, sel: {}, done: false, bulk: false, std: null, buy: null });
// Bükümlü sac: hacmin yüzeye oranı ince bir kalınlık verir ve parça kutusunun çok azını doldurur. Kalınlığı döndürür, değilse 0.
const sheet = r => {
  if (r.type !== 'block' || !(r.volume > 0) || !(r.area > 0)) return 0;
  const [x, y, z] = r.size, thick = 2 * r.volume / r.area;
  return thick <= 6 && Math.min(x, y, z) >= thick * 4 && r.volume < x * y * z * 0.2 ? thick < 1 ? thick : Math.round(thick * 2) / 2 : 0;
};
const minutes = v => fmt(v, 1);

// app: { list: PartList, names(satır) -> { own, above }, features(birim, gövdeler, yalnız şekil), look(satır, düğme yazısı, dönüş), choose(satır, iş, seçim, dönüş), track(değişiklik) }
export class Quote {
  constructor(app) {
    this.app = app;
    // parça -> { on, qty, turn, mill, heat, coat, own, sel, done }: yalnız kullanıcının değiştirdikleri. heat, coat: seçilen tür.
    // own: iş -> { v, c }: kullanıcının yazdığı adet fiyatı ve para birimi. sel: iş -> { all } ya da { at, area, volume, length, thick }.
    // bulk: fiyatı toplu hesapta istendi; olası standart parçalar o zaman hesaba girmez.
    // std: standart parça mı (null: tanımaya göre). buy: { v, c }: standart parçanın satın alma fiyatı.
    this.picks = new Map();
    this.forms = new Map(); // parça -> şeklinden tanınan, yoksa null
    this.named = new Map(); // parça -> adından tanınan, yoksa null
    this.faces = new Map(); // parça -> yüzey dökümü
    this.asked = new Set();
    this.editing = null; // bakılan parça, toplu seçimde parçalar
    this.marked = null; // toplu seçim açıksa işaretlenen parçalar
    this.turn = 0;
    this.about = {}; // müşteri, teklif no, geçerlilik, teslim süresi; assembly: { v: saat }, shipping: { v: tutar, c }, teklifin tamamına bir kez eklenir; profit: { p: yüzde } ya da { v: tutar, c }, vat: { on, p }; yoksa ayarlardaki oranlar
    $('quoteAbout').onclick = () => { for (const i of $('about').querySelectorAll('input')) i.value = this.about[i.dataset.about] || ''; $('about').hidden = false; };
    $('aboutDone').onclick = () => { document.activeElement?.blur(); $('about').hidden = true; };
    $('about').onkeydown = e => { if (e.key === 'Enter') $('aboutDone').click(); };
    $('about').addEventListener('change', e => { this.app.track(() => { this.about = clean({ ...this.about, [e.target.dataset.about]: e.target.value }); }); this.show(); });
    for (const [name, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) $('quote').addEventListener(name, () => { this.held = on; }, true);
    $('quoteExtra').addEventListener('click', e => {
      e.stopPropagation();
      const gain = e.target.closest('[data-gain]')?.dataset.gain;
      if (!gain || gain === this.gain().kind) return;
      const about = { ...this.about };
      if (gain === 'p') delete about.profit; else about.profit = { v: null, c: settings.currency };
      this.app.track(() => { this.about = about; });
      this.show();
    });
    $('quoteExtra').addEventListener('change', e => {
      e.stopPropagation();
      const { extra, value } = e.target.dataset, key = extra || value, v = extra ? null : amount(e.target.value), about = { ...this.about };
      if (key === 'vat') about.vat = { on: extra ? e.target.checked : true, p: extra ? about.vat?.p ?? null : v === null ? null : Math.min(v, 100) };
      else if (extra && !e.target.checked) delete about[key]; else if (key === 'profit' && this.gain().kind === 'p') { if (v === null) delete about[key]; else about[key] = { p: Math.min(v, 1000) }; } else about[key] = { v, ...(key !== 'assembly' && { c: settings.currency }) };
      this.app.track(() => { this.about = about; });
      this.later();
    });
    $('quoteFind').oninput = () => { this.show(); $('quoteRows').scrollTop = 0; };
    $('quoteClose').onclick = () => this.close();
    $('quoteSettings').onclick = () => openSettings('setQuote', this.need);
    $('quoteFirm').onclick = () => openSettings('setFirm');
    $('quoteRows').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.see) return this.see(this.rows[b.dataset.see]); const r = this.rows[b.dataset.i], { key } = r.units[0]; if (!this.marked) return this.edit([r]); if (!this.marked.delete(key)) this.marked.add(key); this.show(); };
    $('quoteMany').onclick = () => { this.marked = this.marked ? null : new Set(); this.show(); };
    $('quoteAll').onclick = () => { const all = this.rows.filter(r => this.found(r)).map(r => r.units[0].key), off = all.every(k => this.marked.has(k)); for (const k of all) if (off) this.marked.delete(k); else this.marked.add(k); this.show(); };
    $('quotePicked').onclick = () => this.edit(this.rows.filter(r => this.marked.has(r.units[0].key)));
    $('quoteBack').onclick = () => { document.activeElement?.blur(); this.editing = null; this.show(); };
    materialButtons($('quoteMaterials'), m => { this.app.list.material(m, this.editing); this.show(); });
    $('quoteSee').onclick = () => this.see(this.current());
    $('quoteType').onclick = e => { const { type } = e.target.dataset, r = this.current(); if (type && r) { this.app.list.refuse(r, type); this.show(); } };
    $('quoteForm').addEventListener('change', e => {
      const { on, min, kind, self, cost, buy } = e.target.dataset, v = amount(e.target.value);
      if (on) this.change(p => { p.on[on] = e.target.checked; });
      else if (kind) this.change(p => { p[kind] = e.target.value || null; });
      else if (self) this.change(p => { if (e.target.checked) p.own[self] = { v: null, c: settings.currency }; else delete p.own[self]; });
      else if (buy !== undefined) this.change(p => { p.buy = v === null ? null : { v, c: settings.currency }; });
      else if (cost) this.change(p => { p.own[cost] = { v, c: settings.currency }; });
      else if (min) this.change(p => { p[min] = v; }); // boş bırakılırsa hesaplanan süreye dönülür
      else if (e.target.id === 'quoteQty') this.change(p => { p.qty = v >= 1 ? Math.min(Math.round(v), 1e6) : null; });
    });
    $('quoteForm').addEventListener('click', e => { const { reset, price, choose, every, std } = e.target.dataset; if (std !== undefined) this.change(p => { p.std = !!std; }); if (choose) this.choose(choose); if (every) this.change(p => { p.sel[every] = { all: true }; }); if (reset) this.change(p => { p[reset] = null; }); if (price !== undefined) openSettings('setQuote', this.short); });
    $('quoteGo').onclick = () => { document.activeElement?.blur(); this.change((p, key) => { if (!this.standard(key)) Object.assign(p, { done: true, bulk: this.many }); }); if (this.many) { this.editing = this.marked = null; return this.show(); } $('quoteResult').scrollIntoView({ block: 'nearest' }); };
    $('quotePdf').onclick = () => { if (this.file) send(this.file); };
    $('quoteExcel').onclick = () => { if (this.excel) send(this.excel); };
  }
  found(r) { const q = $('quoteFind').value.trim(); return !q || finds(r.name, q); }
  clear() { this.about = {}; this.picks.clear(); this.faces.clear(); this.forms.clear(); this.named.clear(); this.asked.clear(); this.close(); }
  close() { $('quote').hidden = $('about').hidden = true; this.marked = this.editing = this.file = this.excel = null; this.turn++; }
  // ids: seçili parçanın gövdeleri; doğrudan onun fiyatı açılır.
  open(ids = null) {
    $('quote').hidden = false;
    this.editing = this.marked = null;
    $('quoteFind').value = '';
    this.app.list.prepare();
    const rows = this.app.list.collect(), one = rows.length === 1 ? rows[0] : ids && rows.find(r => r.units.some(u => u.ids.some(id => ids.has(id))));
    if (one) this.edit([one]); else this.show();
    $('quoteRows').scrollTop = 0;
  }
  edit(rows) { this.app.list.denied = null; this.editing = rows.flatMap(r => r.units); this.many = rows.length > 1; this.show(); $('quoteForm').scrollTop = 0; }
  change(how) {
    this.app.track(() => { for (const u of this.editing) { const p = { ...EMPTY(), ...this.picks.get(u.key) }; p.on = { ...p.on }; p.own = { ...p.own }; p.sel = { ...p.sel }; how(p, u.key); this.picks.set(u.key, p); } });
    this.show();
  }
  // Kutudan çıkaran dokunuş başka bir kutuya gidiyorsa ekran o dokunuş bitince yenilenir; yoksa satırlar kayar ve dokunuş boşa gider.
  later() {
    this.file = this.excel = null; // eski tutarlı çıktı bu arada paylaşılmasın
    this.turn++;
    const go = () => setTimeout(() => this.show());
    if (this.held) addEventListener('pointerup', go, { once: true }); else go();
  }
  current() { const keys = this.editing.map(u => u.key); return this.rows.find(r => r.units.some(u => keys.includes(u.key))); }
  // Teklifi kapatıp modele döner; dönünce ekran kaldığı yerden açılır.
  away() {
    document.activeElement?.blur();
    const box = this.editing ? $('quoteForm') : $('quoteRows'), y = box.scrollTop;
    $('quote').hidden = true;
    return () => { $('quote').hidden = false; this.show(); box.scrollTop = y; };
  }
  see(r) { this.app.look(r, this.editing ? t('Teklife dön') : t('Teklif listesine dön'), this.away()); }
  choose(job) {
    const r = this.current(), back = this.away();
    this.app.choose(r, job, t(JOBS[job]), this.picks.get(r.units[0].key)?.sel[job] || null, job === 'grind' ? this.faces.get(r.units[0].key)?.outer?.list : null, sel => { back(); if (sel !== undefined) this.change(p => { if (sel) p.sel[job] = sel; else delete p.sel[job]; }); });
  }
  learn({ unit, main, side, form, outer }) { if (main) this.faces.set(unit, { main, side, outer }); this.forms.set(unit, byShape(form)); }

  /* ---------- standart parça ---------- */
  // Parça neye benziyor: { sure, why } ya da null.
  guess(r) {
    const { key } = r.units[0];
    if (!this.named.has(key)) { const { own, above } = this.app.names(r); this.named.set(key, byName(own, above)); }
    const name = this.named.get(key), form = this.forms.get(key);
    return name || form && { sure: false, why: `${form.size} ${t(form.what)}` } || null;
  }
  // Kullanıcı seçmediyse yalnız adından kesin tanınan parça standarttır; daha önce fiyatı hesaplanmışsa öyle kalır.
  // Toplu hesapta adı ya da şekli standart parçaya benzeyenler de dışarıda kalır: kullanıcı satın alma fiyatını girer ya da imalat parçası seçer.
  standard(key) { const p = this.picks.get(key), name = this.named.get(key); return p?.std ?? (p?.done ? !!p.bulk && !!(name || this.forms.get(key)) : !!name?.sure); }
  again() { for (const key of this.asked) if (!this.faces.has(key)) this.asked.delete(key); for (const [key, form] of this.forms) if (!form) this.forms.delete(key); }
  // Adı bir şey söylemeyen küçük parçaların şekline arkada bakılır.
  look(rows) {
    for (const r of rows) { const { key, ids } = r.units[0]; if (this.forms.has(key) || this.guess(r) || ids.length > 1) continue; this.forms.set(key, null); this.app.features(key, ids, true); }
  }

  /* ---------- hesap ---------- */
  work(r) {
    const key = r.units[0].key, pick = this.picks.get(key), faces = this.faces.get(key), guess = this.guess(r);
    if (this.standard(key)) return { r, pick, guess, std: true, on: {}, min: {}, time: null, waiting: false, qty: pick?.qty || r.count, done: !!pick?.buy };
    if (!faces && !this.asked.has(key)) { this.asked.add(key); this.app.features(key, r.units[0].ids); }
    const time = faces && r.volume !== null ? estimate({ type: r.type, stock: r.stock, size: r.size, volume: r.volume, material: r.material?.mixed ? null : r.material, scale: { turn: settings.pace.turn / 100, mill: settings.pace.mill / 100 }, ...faces }) : null;
    const auto = { material: true, turn: r.type === 'round', mill: r.type === 'block' || !!time?.mill };
    const on = Object.fromEntries(Object.keys(JOBS).map(k => [k, pick?.on[k] ?? auto[k] ?? false]));
    const min = Object.fromEntries(['turn', 'mill'].map(k => [k, pick?.[k] ?? time?.[k]?.min ?? null]));
    return { r, pick, guess, std: false, on, min, time, waiting: !faces || !r.ready, qty: pick?.qty || r.count, done: !!pick?.done };
  }
  // Parça üzerinde seçilen miktar; seçilmediyse null. Kaplama seçilmediyse bütün yüzeylerdir.
  amountOf(r, pick, job) {
    const s = pick?.sel?.[job] || (job === 'coat' ? { all: true } : null);
    if (!s) return null;
    if (job === 'wire') return s.thick === null ? s.area : s.length * s.thick;
    if (job === 'sink') return s.volume > 0 ? s.volume / 1000 : null;
    if (job === 'grind' && s.all) { const f = this.faces.get(r.units[0].key); return !f ? 0 : f.outer?.area > 0 ? f.outer.area / 100 : null; } // yüzeyler bulunana kadar sonuç zaten beklemededir
    return (s.all ? r.area : s.area) / (job === 'coat' ? 1e4 : 100);
  }
  // Satır satır maliyet. problems: eksik bilgi; eksik varken fiyat sıfır sayılmaz, gösterilmez.
  cost(w) {
    const { r, on, min } = w, p = prices(), lines = [], problems = [], unpriced = [], need = []; // need: ayarlarda eksik olan fiyat kutuları
    const name = r.material && !r.material.mixed ? r.material.name || 'Diğer' : '';
    const add = (key, quantity, unit, rate, none, kind, sort) => {
      if (!on[key]) return;
      const own = w.pick?.own?.[key];
      if (own) {
        if (own.v === null || own.c !== settings.currency) return problems.push(t('{is}: birim fiyat girin.', { is: t(JOBS[key]) }));
        return lines.push({ key, name: kind && key !== 'material' ? `${t(JOBS[key])}: ${kind}` : t(JOBS[key]), note: t('elle girildi'), value: own.v });
      }
      if (quantity === null) return problems.push(none);
      if (!(rate > 0)) { need.push(sort ? `${key}/${sort}` : key); return unpriced.push(kind || t(JOBS[key])); }
      lines.push({ key, name: kind && key !== 'material' ? `${t(JOBS[key])}: ${kind}` : t(JOBS[key]), note: `${fmt(quantity, unit === 'saat' ? 3 : digits(quantity, 3, 0.1))} ${unit === 'saat' ? t('saat') : unit} × ${rateText(rate)}`, value: quantity * rate });
    };
    const heavy = r.material ? t('Parça ağırlığı hesaplanamadı.') : t('Malzeme seçin.');
    add('material', r.stockGrams === null ? null : r.stockGrams / 1000, 'kg', p.material?.[name], r.material?.mixed ? t('Gövdelere farklı malzemeler atanmış. Tek malzeme seçin.') : heavy, name && kindName('material', name), name);
    if (on.material && name === STEEL && need.at(-1) === `material/${STEEL}`) { need.pop(); unpriced.pop(); problems.push(t('Çelik sınıfını seçin.')); } // eski dosya: fiyatı sınıfı belirler
    for (const k of ['turn', 'mill']) add(k, min[k] === null ? null : min[k] / 60, 'saat', p[k], t('{is}: süre girin.', { is: t(JOBS[k]) }));
    const typed = (k, none) => {
      const kind = w.pick?.[k], kilo = kind && perKg(k, kind);
      add(k, !kind ? null : kilo ? r.grams === null ? null : r.grams / 1000 : this.amountOf(r, w.pick, k), kilo ? 'kg' : 'dm²', p[k]?.[kind], kind ? heavy : none, kind && kindName(k, kind), kind);
    };
    typed('heat', t('Isıl işlem: tür seçin.'));
    for (const k of ['grind', 'wire', 'sink', 'polish']) add(k, this.amountOf(r, w.pick, k), WORKS[k], p[k], k === 'wire' ? t('Tel erozyon: kontur seçin.') : t('{is}: yüzey seçin.', { is: t(JOBS[k]) }));
    typed('coat', t('Kaplama: tür seçin.'));
    if (unpriced.length) problems.push(t('Birim fiyatı tanımsız: {adlar}.', { adlar: unpriced.join(', ') }));
    if (w.std) {
      if (w.pick?.buy?.c === settings.currency) lines.push({ key: 'buy', name: t('Satın alma'), note: t('standart parça'), value: w.pick.buy.v });
      else problems.push(t('Satın alma fiyatını {para} olarak girin.', { para: SYMBOL[settings.currency] }));
    } else if (!Object.values(on).some(Boolean)) problems.push(t('En az bir işlem seçin.'));
    const base = lines.reduce((n, l) => n + l.value, 0);
    return { lines, problems: [...new Set(problems)], need, base, cost: cent(base * w.qty) };
  }

  // Teklifin kârı: { kind: 'p', v: yüzde } ya da { kind: 'v', v: tutar }. Tutar girilmediyse null.
  gain() { const g = this.about.profit; return !g ? { kind: 'p', v: settings.profit } : 'p' in g ? { kind: 'p', v: g.p } : { kind: 'v', v: g.c === settings.currency ? g.v : null }; }
  // KDV oranı; işaretli değilse 0, işaretli ama oran yoksa null.
  vat() { const { on = settings.vat > 0, p } = this.about.vat || {}, v = p ?? settings.vat; return !on ? 0 : v > 0 ? v : null; }
  // Montaj ve sevkiyat: teklifin tamamına bir kez eklenir, adetle çarpılmaz. Eksik bilgi varken toplam ve çıktı verilmez.
  extras() {
    const { assembly, shipping } = this.about, lines = [], problems = [], rate = prices().assembly;
    if (assembly) {
      if (!(assembly.v > 0)) problems.push(t('{is}: süre girin.', { is: t('Montaj') }));
      if (!(rate > 0)) problems.push(t('Birim fiyatı tanımsız: {adlar}.', { adlar: t('Montaj saat ücreti') }));
      if (!problems.length) lines.push({ key: 'assembly', name: t('Montaj'), note: `${fmt(assembly.v, 3)} ${t('saat')} × ${rateText(rate)}`, value: cent(assembly.v * rate) });
    }
    if (shipping) {
      if (shipping.v > 0 && shipping.c === settings.currency) lines.push({ key: 'shipping', name: t('Sevkiyat'), note: '', value: cent(shipping.v) });
      else problems.push(t('Sevkiyat: tutarı {para} olarak girin.', { para: SYMBOL[settings.currency] }));
    }
    if (this.gain().v === null) problems.push(t('Kâr: tutarı {para} olarak girin.', { para: SYMBOL[settings.currency] }));
    if (this.vat() === null) problems.push(t('KDV: oran girin.'));
    return { lines, problems, need: assembly && !(rate > 0) ? ['assembly'] : [] };
  }

  /* ---------- ekran ---------- */
  show() {
    if ($('quote').hidden) return;
    const all = this.app.list.collect(), keys = this.editing?.map(u => u.key), row = keys && all.find(r => r.units.some(u => keys.includes(u.key)));
    if (row && !this.many) this.editing = row.units;
    this.rows = all;
    this.look(all);
    $('quoteForm').hidden = !row;
    $('quoteMain').inert = !!row;
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
    const { marked } = this;
    $('quoteMany').hidden = all.length < 2;
    $('quoteMany').textContent = marked ? t('Vazgeç') : t('Çoklu seçim');
    $('quoteAll').hidden = !marked;
    $('quoteTip').textContent = marked ? t('Parçaları seçin.') : t('Parça seçin.');
    $('quoteFoot').hidden = !!marked;
    $('quotePickFoot').hidden = !marked;
    $('quotePicked').disabled = !marked?.size;
    $('quotePicked').textContent = t('İşlem seç ({n} kalem)', { n: marked?.size || 0 });
    const ready = [], need = new Set();
    let pending = false;
    $('quoteFind').hidden = all.length <= MANY && !$('quoteFind').value;
    const list = all.map((r, i) => {
      const guess = this.guess(r), std = this.standard(r.units[0].key), done = std ? !!this.picks.get(r.units[0].key)?.buy : r.units.some(u => this.picks.get(u.key)?.done), w = done ? this.work(r) : null, maybe = guess && !(std && guess.sure) && this.picks.get(r.units[0].key)?.std == null, c = w && this.cost(w), good = c && !c.problems.length && !w.waiting && { ...w, ...c };
      if (good) ready.push(good);
      if (c && w.waiting) pending = true;
      for (const k of c?.need || []) need.add(k);
      return this.found(r) && (() => {
        const b = el('button', '', ''), head = el('span', 'top', '');
        b.type = 'button'; b.dataset.i = i;
        if (marked) b.setAttribute('aria-pressed', marked.has(r.units[0].key));
        head.append(el('b', '', r.name), el('span', '', t('{n} adet', { n: w?.qty || this.picks.get(r.units[0].key)?.qty || r.count })));
        b.append(head, el('span', 'soft', [materialName(r.material), `${dims(r)} mm`].filter(Boolean).join(' · ')), el('span', good ? 'price' : 'soft none', good ? t('Birim {birim}, toplam {toplam}', { birim: price(good.unit), toplam: price(good.total) }) : !c ? std ? t('Standart parça, hesaba dahil değil') : t('Fiyat hesapla') : w.waiting ? t('Hesaplanıyor') : t('Eksik bilgi')));
        if (good && split(good.cost, good.total)) b.append(el('span', 'soft', split(good.cost, good.total)));
        if (maybe) b.append(el('span', 'soft', t('Olası standart parça: {ad}', { ad: guess.why })));
        else if (!std && sheet(r)) b.append(el('span', 'soft', t('Olası sac parça')));
        return seeable(b, i);
      });
    }).filter(Boolean), extra = this.extras(), gain = this.gain(), rate = this.vat() || 0, sum = share(ready, extra.lines, gain, settings.gainRow);
    fill($('quoteList'), list);
    if (all.length && !$('quoteList').childElementCount) $('quoteList').replaceChildren(el('p', 'empty', t('Eşleşen parça yok.')));
    this.need = [...need, ...extra.need];
    const bad = extra.problems.length > 0, vat = cent(sum.total * rate / 100), alone = all.length === 1 && !!row;
    this.extraForm(extra, alone, all.length && !marked, alone || !ready.length || bad ? null : sum);
    $('quoteNote').textContent = !ready.length ? pending ? t('Hesaplanıyor') : t('Fiyatlandırılmış parça yok.') : t('{n} kalem toplamı', { n: ready.length }) + extra.lines.map(l => ` + ${l.name}`).join('') + (ready.length < all.length ? ` (${t('listede {n} kalem', { n: all.length })})` : '') + (rate ? `, ${t('KDV dahil')}` : '') + (ready.length < all.length ? `. ${t('Çıktılara yalnızca fiyatlandırılmış parçalar dahil edilir.')}` : '');
    const out = new Set(all.map(r => r.units[0].key).filter(k => this.standard(k) && !this.picks.get(k)?.buy)).size;
    if (ready.length && out) $('quoteNote').textContent += ` ${t('{n} kalem standart parça toplama dahil değil, satın alma fiyatı girilirse eklenir.', { n: out })}`;
    if (ready.length && bad) $('quoteNote').textContent = extra.problems.join(' ');
    $('quoteSum').textContent = ready.length && !bad ? price(sum.total + vat) : '';
    if (row) this.form(this.work(row), all.length === 1 ? extra : null, sum, ready.find(w => w.r === row));
    this.build(bad ? [] : ready, extra.lines, settings.gainRow && sum.profit ? { value: sum.profit, rate: gain.kind === 'p' ? gain.v : null } : null);
  }
  // Tek parçalı dosyada parça ekranında, kaplamadan sonra; montajda listenin sonunda durur.
  // sum: listede gösterilecek teklif toplamı
  extraForm({ lines, problems }, inForm, shown, sum) {
    const box = $('quoteExtra'), home = $(inForm ? 'quoteOnce' : 'quoteRows');
    if (box.parentElement !== home) home.append(box);
    box.hidden = !shown;
    for (const i of box.querySelectorAll('[data-extra]')) { i.checked = i.dataset.extra === 'vat' ? this.vat() !== 0 : !!this.about[i.dataset.extra]; i.closest('.job').nextElementSibling.hidden = !i.checked; }
    const gain = this.gain();
    for (const b of $('quoteGain').children) b.setAttribute('aria-pressed', b.dataset.gain === gain.kind);
    $('quoteGainName').textContent = gain.kind === 'p' ? t('Kâr oranı, %') : t('Kâr tutarı, {para}', { para: SYMBOL[settings.currency] });
    $('quoteGainNote').textContent = settings.gainRow ? t('Kâr; parça, montaj ve sevkiyat toplamına eklenir, çıktılarda ayrı satırda gösterilir. Gösterim, teklif ayarlarından değiştirilir.') : t('Kâr; parça, montaj ve sevkiyat maliyetlerine dağıtılır, müşteri görmez. Gösterim, teklif ayarlarından değiştirilir.');
    for (const i of box.querySelectorAll('[data-value]')) { if (i.dataset.value === 'vat') { const v = this.vat(); if (i !== document.activeElement) i.value = v ? fmt(v, 4) : ''; i.classList.toggle('lack', v === null); continue; } if (i.dataset.value === 'profit') { if (i !== document.activeElement) i.value = gain.v === null ? '' : gain.kind === 'p' ? fmt(gain.v, 4) : money(gain.v); i.classList.toggle('lack', gain.v === null); continue; } const k = i.dataset.value, { v = null, c = settings.currency } = this.about[k] || {}; if (i !== document.activeElement) i.value = v === null || c !== settings.currency ? '' : k === 'assembly' ? fmt(v, 3) : money(v); i.classList.toggle('lack', !!this.about[k] && !i.value); }
    const fit = lines.find(l => l.key === 'assembly');
    box.querySelector('[data-sum]').textContent = fit ? price(fit.cost ?? fit.value) : '';
    for (const u of box.querySelectorAll('.unit')) u.textContent = SYMBOL[settings.currency];
    for (const p of box.querySelectorAll('[data-split]')) { const l = lines.find(l => l.key === p.dataset.split), s = l && split(l.cost, l.value); p.textContent = s ? `${price(l.value)}: ${s}` : ''; }
    $('quoteExtraBad').textContent = problems.join(' ');
    list($('quoteTotals'), sum ? totals(sum, gain, this.vat()) : []);
  }
  // extra: tek parçalı dosyada sonuca eklenen montaj ve sevkiyat. sum: teklifin toplamı. priced: parçanın kâr dahil fiyatı.
  form(w, extra, sum, priced) {
    const { r } = w, { many } = this, c = w.done && !many ? this.cost(w) : null, put = (e, v) => { if (e !== document.activeElement) e.value = v; };
    $('quoteName').textContent = many ? t('{n} kalem', { n: new Set(this.editing.map(u => u.key)).size }) : r.name;
    // Standart parça: seçim, uyarı ve satın alma fiyatı
    const kept = many ? new Set(this.editing.map(u => u.key).filter(k => this.standard(k))).size : 0, std = many ? kept === new Set(this.editing.map(u => u.key)).size : w.std, own = w.pick?.std;
    $('quoteForm').classList.toggle('std', std);
    for (const b of $('quoteStd').children) b.setAttribute('aria-pressed', many && kept && !std ? false : !!b.dataset.std === std);
    $('quoteStdNote').textContent = many ? kept ? t('Seçimdeki {n} kalem standart parça, hesaba dahil edilmez.', { n: kept }) : '' : std ? `${own ? t('Standart parça olarak işaretlendi.') : (w.guess.sure ? t('Parça adına göre standart parça: {ad}.', { ad: w.guess.why }) : t('Olası standart parça: {ad}.', { ad: w.guess.why }))} ${t('Süre ve işçilik hesaplanmaz. Teklife dahil etmek için satın alma fiyatını girin.')}` : w.guess && own == null ? t('Olası standart parça ({ad}). Hesaplanan süre ve fiyat yanıltıcı olabilir.', { ad: w.guess.why }) : sheet(r) ? t('Olası sac parça (kalınlık ≈ {n} mm). Malzeme ve süre dolu bloktan işlemeye göre hesaplanır, yanıltıcı olabilir. Fiyatı elle girebilirsiniz.', { n: fmt(sheet(r), 1) }) : '';
    $('quoteStdNote').classList.toggle('none', !many && !std);
    $('quoteBuy').hidden = !std || many;
    put($('quoteBuy').querySelector('input'), w.pick?.buy?.c === settings.currency ? money(w.pick.buy.v) : '');
    $('quoteForm').classList.toggle('many', many); // toplu seçimde ölçü, adet ve süre parçaya göre kalır
    for (const b of $('quoteMaterials').children) b.setAttribute('aria-pressed', r.material?.name === b.dataset.name);
    this.app.list.typeButtons($('quoteType'), $('quoteTypeNote'), r, true);
    $('quoteSee').hidden = many;
    $('quoteStock').textContent = t('Parça {parca} mm, hammadde {ham} mm', { parca: dims(r), ham: stock(r) });
    put($('quoteQty'), String(w.qty));
    const take = { material: r.stockGrams === null ? '' : `${fmt(r.stockGrams / 1000, digits(r.stockGrams / 1000, 3, 0.01))} kg`, heat: r.grams === null ? '' : `${fmt(r.grams / 1000, digits(r.grams / 1000, 3, 0.01))} kg` };
    const heavy = w.pick?.coat && perKg('coat', w.pick.coat);
    for (const k of PICKED) {
      const n = this.amountOf(r, w.pick, k), s = w.pick?.sel?.[k];
      take[k] = k === 'coat' && heavy ? take.heat : n === null || k === 'grind' && s.all && !n ? '' : `${fmt(n, digits(n, 2))} ${k === 'coat' ? 'dm²' : WORKS[k]}`;
      const every = s?.all || k === 'coat' && !s, note = $('quoteForm').querySelector(`[data-chosen=${k}]`);
      note.textContent = k === 'coat' && heavy ? '' : every ? k !== 'grind' ? t('Tüm yüzeyler') : n === null && !many ? t('Düz dış yüzey bulunamadı. Yüzeyleri seçin.') : t('Tüm dış yüzeyler') : !s ? many && ['wire', 'sink'].includes(k) ? t('Seçimi listeden parça bazında yapın veya fiyatı elle girin.') : k === 'wire' ? t('Kontur seçilmedi') : t('Yüzey seçilmedi') : k === 'wire' ? t('Kontur {uzunluk} mm, kalınlık {kalinlik} mm', { uzunluk: fmt(s.length, 1), kalinlik: fmt(s.thick ?? s.area / s.length, 2) }) : k === 'sink' && !(s.volume > 0) ? t('Hacim hesaplanamadı. Cebin tabanını ve tüm yan yüzeylerini seçin.') : t('{n} yüzey seçildi', { n: s.at.reduce((n, [, f]) => n + f.length, 0) });
      note.classList.toggle('none', n === null && (!every || k === 'grind' && !many));
      for (const b of $('quoteForm').querySelectorAll(`[data-choose=${k}]`)) { b.hidden = many || k === 'coat' && !!heavy; b.textContent = s && !s.all ? t('Seçimi değiştir') : k === 'wire' ? t('Kontur seç') : t('Yüzey seç'); }
      for (const b of $('quoteForm').querySelectorAll(`[data-every=${k}]`)) b.hidden = every || k === 'coat' && !!heavy;
    }
    if (many) for (const k in take) take[k] = '';
    // İşaretli işin ayrıntısı açılır; kendi fiyatı yazılan işte miktar sorulmaz.
    for (const d of $('quoteForm').querySelectorAll('[data-more]')) {
      const k = d.dataset.more, own = w.pick?.own?.[k];
      d.hidden = !w.on[k];
      d.querySelector('[data-self]').checked = !!own;
      d.querySelector('[data-paid]').hidden = !own;
      const i = d.querySelector('[data-cost]');
      put(i, own?.c === settings.currency && own.v !== null ? money(own.v) : '');
      i.classList.toggle('lack', !!own && !i.value);
      for (const e of d.querySelectorAll('[data-ask]')) e.hidden = !!own;
      if (own) take[k] = '';
    }
    for (const u of $('quoteForm').querySelectorAll('.unit')) u.textContent = SYMBOL[settings.currency];
    for (const s of $('quoteForm').querySelectorAll('[data-kind]')) {
      const k = s.dataset.kind, now = w.pick?.[k] || '', p = prices()[k] || {}, options = [...new Set([...kinds(k), ...(now ? [now] : [])])].map(n => new Option(p[n] > 0 ? `${kindName(k, n)} · ${rateText(p[n])}/${perKg(k, n) ? 'kg' : 'dm²'}` : `${kindName(k, n)} · ${t('fiyat tanımsız')}`, n));
      if (s !== document.activeElement) { s.replaceChildren(new Option(t('Tür seçin'), ''), ...options); s.value = now; }
    }
    for (const i of $('quoteForm').querySelectorAll('[data-on]')) i.checked = w.on[i.dataset.on];
    for (const o of $('quoteForm').querySelectorAll('[data-take]')) o.textContent = (take[o.dataset.take] && !r.ready ? '≈ ' : '') + take[o.dataset.take];
    for (const i of $('quoteForm').querySelectorAll('[data-min]')) { const v = w.min[i.dataset.min] ?? null; put(i, v === null ? '' : minutes(v)); i.placeholder = w.waiting && r.volume !== null ? '…' : ''; }
    for (const b of $('quoteForm').querySelectorAll('[data-reset]')) b.hidden = !!w.pick?.own?.[b.dataset.reset] || w.pick?.[b.dataset.reset] == null || !w.time?.[b.dataset.reset];
    // Sürenin dökümü: elle değiştirilen sürede gösterilmez.
    const timed = many || std || r.volume === null ? [] : ['turn', 'mill'].filter(k => w.on[k] && w.time?.[k] && w.pick?.[k] == null && !w.pick?.own?.[k]);
    $('quoteTimes').replaceChildren(...timed.flatMap(k => {
      const title = document.createElement('b'), list = document.createElement('dl'), p = w.time[k];
      title.textContent = k === 'turn' ? t('Tornalama süresi') : t('Frezeleme süresi');
      for (const [name, v] of [[t('Kaba operasyonlar'), p.rough], [t('Finiş operasyonlar'), p.finish], [t('Delik operasyonları'), p.holes], [t('Bağlama ve sıfırlama ({n} × {dk} dk)', { n: p.loads, dk: p.clamp }), p.setup], [t('Diğer (tesviye, diş/kılavuz çekme, kontrol/ölçme, markalama, paketleme vb.)'), p.other], [t('TOPLAM'), p.min]]) {
        const a = document.createElement('dt'), b = document.createElement('dd');
        a.textContent = name; b.textContent = `${minutes(v)} ${t('dk')}`;
        list.append(a, b);
      }
      return [title, list];
    }));
    $('quoteWhy').textContent = many ? t('Tornalama ve frezeleme, parça geometrisine göre otomatik atanır. Listeden parça bazında değiştirilebilir.') : r.volume === null ? t('Katı gövde değil, süre hesaplanamaz. Süreyi elle girin.') : timed.length ? (r.material ? '' : t('Malzeme tanımsız, hesap çeliğe göre yapıldı.') + ' ') + t('Süre, malzeme ve kesme parametrelerine göre hesaplanan tahmini değerdir. Gerçek süre farklı olabilir, yukarıdan düzenlenebilir.') : '';
    $('quoteResult').hidden = !c;
    $('quoteGo').hidden = !!c || std;
    $('quoteGo').textContent = many ? t('Tümünü hesapla') : t('Hesapla');
    if (!c) return;
    if (extra) { c.problems.push(...extra.problems); c.need.push(...extra.need); }
    const more = extra?.lines || [], all = extra ? sum.total : priced?.total || 0, gain = this.gain(), rate = this.vat() || 0, apart = settings.gainRow;
    const bad = c.problems.length > 0, late = !bad && w.waiting, rows = [];
    $('quoteLead').textContent = bad ? t('Fiyat hesaplanamadı') : late ? t('Hesaplanıyor') : price(all);
    $('quoteTag').textContent = bad || late ? '' : rate ? t('Tahmini toplam, KDV hariç') : t('Tahmini toplam');
    $('quoteBad').textContent = c.problems.join(' ');
    this.short = c.need;
    $('quoteFix').hidden = !c.need.length;
    if (!bad && !late) {
      const part = (cost, sold) => gain.v ? split(cost, sold) : '';
      // Dağıtılan kârda her maliyet satırı kârlı tutarı ve payını gösterir; ayrı satırda kâr, ara toplamdan sonra gelir.
      const k = !apart && c.base > 0 ? priced.unit / c.base : 1, sold = c.lines.map(l => k === 1 ? l.value : cent(l.value * k)), rest = k === 1 ? 0 : cent(priced.unit - sold.reduce((n, v) => n + v, 0)), top = sold.indexOf(Math.max(...sold));
      if (rest) sold[top] = cent(sold[top] + rest);
      c.lines.forEach((l, i) => rows.push([l.name, [l.note, k === 1 ? '' : part(cent(l.value), sold[i])], sold[i] > 0 && sold[i] < 0.01 ? rateText(sold[i]) : price(sold[i])]));
      const many = w.qty > 1, cost = apart ? priced.total : c.cost;
      if (many) rows.push([t('Birim fiyat'), k === 1 ? '' : part(cent(c.base), priced.unit), price(priced.unit)]);
      if (extra && (many || more.length)) rows.push([t('Parça toplamı'), [t('{n} adet', { n: w.qty }), part(cost, priced.total)], price(priced.total)]);
      for (const l of more) rows.push([l.name, [l.note, part(l.cost, l.value)], price(l.value)]);
      if (extra) rows.push(...totals(sum, gain, rate));
      else {
        rows.push([t('Toplam'), [many ? t('{n} adet', { n: w.qty }) : '', apart && sum.profit ? t('kâr hariç') : part(cost, priced.total)], price(all), 1]);
        if (rate && !(apart && sum.profit)) { const tax = cent(all * rate / 100); rows.push([t('KDV'), percent(rate), price(tax)], [t('KDV dahil'), '', price(all + tax), 1]); }
      }
    }
    list($('quoteLines'), rows);
  }
  // Çıktılar önceden hazırlanır: paylaşma, dokunuşun hemen ardından açılmalı. İçlerinde maliyet yazmaz; kâr yalnız ayarlarda seçildiyse yazar.
  // gain: müşteriye gösterilecek kâr satırı { value, rate }, gizliyse null; gizli kâr buraya hiç verilmez.
  async build(rows, extra, gain) {
    const mine = ++this.turn;
    this.file = this.excel = null;
    $('quotePdf').disabled = $('quoteExcel').disabled = true;
    if (!rows.length) return;
    const title = this.app.title(), about = { title, offer: ABOUT.filter(([k]) => this.about[k]).map(([k, name]) => [t(name), this.about[k]]), date: today(), firm: firm(), vat: this.vat() || 0, currency: settings.currency, extra, gain }, name = `${safeName((rows.length === 1 ? rows[0].r.name : title.split(', ')[0]).replace(/\.(stp|step)$/i, ''))}-${t('teklif#dosya')}`;
    const table = book(rows, about), blob = await pdf(pages(rows, about));
    if (mine !== this.turn) return;
    this.file = new File([blob], `${name}.pdf`, { type: 'application/pdf' });
    this.excel = new File([table], `${name}.xlsx`, { type: table.type });
    $('quotePdf').disabled = $('quoteExcel').disabled = false;
  }
}

// Kârı bütün fiyatlara oranla dağıtır: parçalara unit ve total, montaj ve sevkiyata value yazar. Toplam, yazılan satırların toplamıdır.
// Birim fiyat kuruşa yuvarlanınca kalan fark, adedi az olan satırda giderilir; adetli tek satırda birkaç kuruş kalabilir.
// apart: kâr ayrı satırda gösterilir, fiyatlar kârsız kalır.
export function share(parts, extra, gain, apart = false) {
  if (apart || !gain.v) { // kâr yoksa yuvarlama farkı kâr gibi görünmesin
    for (const w of parts) { w.unit = cent(w.base); w.total = w.cost = cent(w.unit * w.qty); }
    for (const l of extra) l.cost = l.value = cent(l.value);
    const cost = cent([...parts.map(w => w.total), ...extra.map(l => l.value)].reduce((n, v) => n + v, 0)), profit = cost > 0 ? cent(gain.kind === 'p' ? cost * (gain.v || 0) / 100 : gain.v || 0) : 0;
    return { cost, profit, total: cent(cost + profit) };
  }
  const cost = cent(parts.reduce((n, w) => n + w.cost, 0) + extra.reduce((n, l) => n + (l.cost = l.cost ?? l.value), 0));
  const aim = cent(cost + (gain.kind === 'p' ? cost * (gain.v || 0) / 100 : gain.v || 0)), k = cost > 0 ? aim / cost : 1;
  for (const w of parts) { w.unit = cent(w.base * k); w.total = cent(w.unit * w.qty); }
  for (const l of extra) l.value = cent(l.cost * k);
  const sum = () => cent(parts.reduce((n, w) => n + w.total, 0) + extra.reduce((n, l) => n + l.value, 0));
  let left = cent(aim - sum());
  if (extra.length) { const l = extra.reduce((a, b) => b.value > a.value ? b : a); if (l.value + left > 0) { l.value = cent(l.value + left); left = 0; } }
  for (const w of left ? [...parts].sort((a, b) => b.qty - a.qty || b.unit - a.unit) : []) {
    const most = Math.max(1, Math.floor(w.unit * 0.5)), d = cent(Math.max(-most, Math.min(most, Math.round(left * 100 / w.qty))) / 100); // en çok binde beş
    if (!d || w.unit + d <= 0) continue;
    w.unit = cent(w.unit + d); w.total = cent(w.unit * w.qty); left = cent(aim - sum());
    if (!left) break;
  }
  return { cost, profit: cent(sum() - cost), total: sum() };
}
// Bir maliyetin kâr payı, yalnız ekranda; kâr eklenmediyse boş.
const split = (cost, sold) => cent(sold - cost) ? t('maliyet {maliyet} + kâr {kar}', { maliyet: price(cost), kar: price(cent(sold - cost)) }).replace(/ (?=[\d.,]+ )| (?=\D$)| (?=\D \+)/g, '\u00a0') : ''; // dar ekranda tutar bölünmesin
// Teklifin son satırları: [ad, açıklama, tutar, kalın]
function totals({ cost, profit, total }, gain, vat) {
  const tax = cent(total * (vat || 0) / 100), rows = [];
  if (profit && settings.gainRow) rows.push([t('Ara toplam'), '', price(cost)], [t('Kâr'), gain.kind === 'p' ? percent(gain.v) : '', price(profit)]);
  rows.push([t('Toplam'), settings.gainRow ? '' : split(cost, total), price(total), 1]);
  if (vat) rows.push([t('KDV'), percent(vat), price(tax)], [t('KDV dahil'), '', price(total + tax), 1]);
  return rows;
}
function list(box, rows) {
  box.replaceChildren(...rows.flatMap(([a, n, v, strong]) => {
    const k = document.createElement('dt'), d = document.createElement('dd');
    k.textContent = a; d.textContent = v;
    for (const line of [n].flat().filter(Boolean)) { const s = document.createElement('small'); s.style.display = 'block'; s.textContent = line; k.append(s); }
    if (strong) k.className = d.className = 'strong';
    return [k, d];
  }));
}

/* ---------- teklif bilgileri ---------- */
const ABOUT = [['to', 'Müşteri'], ['no', 'Teklif no'], ['valid', 'Geçerlilik süresi'], ['lead', 'Teslim süresi']];
// Boş ve tanınmayan değerleri atar; dosyadan gelen kayıt da buradan geçer.
export const clean = o => {
  const sum = e => typeof e?.v === 'number' && e.v >= 0 && e.v < 1e9 ? e.v : null;
  return {
    ...Object.fromEntries(ABOUT.map(([k]) => [k, typeof o?.[k] === 'string' ? o[k].replace(/\s+/g, ' ').trim().slice(0, 80) : '']).filter(([, v]) => v)),
    ...(o?.assembly && { assembly: { v: sum(o.assembly) } }), ...(o?.shipping && { shipping: { v: sum(o.shipping), c: SYMBOL[o.shipping.c] ? o.shipping.c : settings.currency } }),
    ...(typeof o?.vat?.on === 'boolean' && { vat: { on: o.vat.on, p: o.vat.p > 0 && o.vat.p <= 100 ? o.vat.p : null } }),
    ...(o?.profit && (typeof o.profit.p === 'number' && o.profit.p >= 0 && o.profit.p <= 1000 ? { profit: { p: o.profit.p } } : 'v' in o.profit && SYMBOL[o.profit.c] ? { profit: { v: sum(o.profit), c: o.profit.c } } : {})),
  };
};

/* ---------- çıktılar ---------- */
const jobs = w => w.std ? t('Standart parça') : Object.keys(JOBS).filter(k => w.on[k] && k !== 'material').map(k => w.pick?.[k] && ['heat', 'coat'].includes(k) ? kindName(k, w.pick[k]) : t(JOBS[k])).join(', ');
const NOTE = 'Fiyatlar 3B modelden hesaplanan tahmini değerlerdir, yazılı onay ile kesinleşir.';
const once = extra => t('{adlar}: teklifin tamamına bir kez eklenir, adetle çarpılmaz.', { adlar: extra.map(l => l.name).join(', ') });
// rows: { r, on, qty, unit, total }, extra: montaj ve sevkiyat satırları { name, value }
export function book(rows, { title, offer, date, firm, vat, currency, extra, gain }) {
  const top = firmRows(firm), HEAD = top.length + offer.length + 5, last = HEAD + rows.length, S = STYLE, sign = SYMBOL[currency];
  const heads = [t('No'), t('Parça adı'), t('Malzeme'), t('İşlemler'), t('Dış ölçü (mm)'), t('Adet'), `${t('Birim fiyat')} (${sign})`, `${t('Toplam')} (${sign})`];
  const body = rows.map(({ r, on, pick, std, qty, unit, total }, i) => [{ v: i + 1, s: S.whole }, { v: r.name, s: S.text }, { v: on.material ? materialName(r.material) : '', s: S.text }, { v: jobs({ on, pick, std }), s: S.text }, { v: dims(r), s: S.text }, { v: qty, s: S.wholeIn }, { v: unit, s: S.twoIn }, { v: total, s: S.two, f: `F${HEAD + 1 + i}*G${HEAD + 1 + i}` }]);
  const parts = cent(rows.reduce((n, w) => n + w.total, 0)), sum = cent(parts + extra.reduce((n, l) => n + l.value, 0) + (gain?.value || 0)), tax = cent(sum * vat / 100), blank = n => Array.from({ length: n }, () => ({ v: '', s: S.sumText }));
  const ends = [[...blank(6), { v: extra.length || gain ? t('Parça toplamı') : t('Toplam'), s: S.sumText }, { v: parts, s: S.sumTwo, f: `SUM(H${HEAD + 1}:H${last})` }]];
  for (const l of extra) ends.push([...blank(6), { v: l.name, s: S.sumText }, { v: l.value, s: S.twoIn }]);
  const before = last + ends.length; // kârdan önceki son satır
  if (gain && extra.length) ends.push([...blank(6), { v: t('Ara toplam'), s: S.sumText }, { v: cent(sum - gain.value), s: S.sumTwo, f: `SUM(H${last + 1}:H${before})` }]);
  const sub = last + ends.length; // kârın hesaplandığı satır
  if (gain) ends.push(gain.rate === null ? [...blank(6), { v: t('Kâr'), s: S.sumText }, { v: gain.value, s: S.twoIn }] : [...blank(5), { v: gain.rate, s: S.anyIn }, { v: t('Kâr %'), s: S.sumText }, { v: gain.value, s: S.sumTwo, f: `ROUND(H${sub}*F${sub + 1}/100,2)` }]);
  const all = last + ends.length + (extra.length || gain ? 1 : 0); // KDV'nin hesaplandığı toplam satırı
  if (extra.length || gain) ends.push([...blank(6), { v: t('Toplam'), s: S.sumText }, { v: sum, s: S.sumTwo, f: gain ? `H${sub}+H${sub + 1}` : `SUM(H${last + 1}:H${all - 1})` }]);
  if (vat) ends.push([...blank(5), { v: vat, s: S.anyIn }, { v: t('KDV %'), s: S.sumText }, { v: tax, s: S.sumTwo, f: `ROUND(H${all}*F${all + 1}/100,2)` }], [...blank(6), { v: t('Genel toplam'), s: S.sumText }, { v: cent(sum + tax), s: S.sumTwo, f: `H${all}+H${all + 1}` }]);
  const plain = v => [{ v, s: S.plain }];
  return xlsx({
    name: t('Teklif'), widths: [6, 38, 24, 30, 24, 9, 18, 18], head: HEAD, last, logo: firm?.logo,
    rows: [...top, [{ v: t('Teklif'), s: S.title }], plain(title), plain(date), ...offer.map(([name, v]) => plain(`${name}: ${v}`)), [], heads.map(v => ({ v, s: S.head })), ...body, ...ends, [], plain(t('Mavi değerler düzenlenebilir; toplamlar otomatik güncellenir.')), ...(extra.length ? [plain(once(extra))] : []), plain(t(NOTE))],
  });
}
export function pages(rows, { title, offer, date, firm, vat, currency, extra, gain }) {
  const W = 210, H = 297, x0 = 12, x1 = W - 12, ts = 3, pad = 1.6, foot = 18, sign = currency === 'TRY' ? 'TL' : SYMBOL[currency]; // yazı tipinde ₺ yok
  const cash = v => `${money(v)} ${sign}`, out = [];
  const cols = [['No', 9, 1], ['Parça adı', 0], ['Malzeme', 27], ['Dış ölçü (mm)', 38], ['Adet', 14, 1], ['Birim fiyat', 28, 1], ['Toplam', 30, 1]];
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
    if (out.length === 1 && offer.length) { // yalnız ilk sayfada
      for (const [name, v] of offer) { text(name, x0, y - 2.6, 3); text(clip(v, 3, x1 - x0 - 34), x0 + 34, y - 2.6, 3); y -= 5; }
      y -= 2;
    }
    line([[x0, y], [x1, y]], 0.35);
    let x = x0;
    for (const c of cols) { cell(t(c[0]), c, x, y - 4.2, 2.7); x += c[1]; }
    rule(y, y - 6.4);
    y -= 6.4;
    line([[x0, y], [x1, y]], 0.35);
  };
  start();
  rows.forEach((w, i) => {
    const { r } = w, name = wrap(r.name, ts, cols[1][1] - pad * 2), work = jobs(w), steps = work ? wrap(work, 2.4, cols[1][1] - pad * 2) : [], stuff = w.on.material ? wrap(materialName(r.material), ts, cols[2][1] - pad * 2) : [], h = 3 + Math.max(name.length * 3.6 + steps.length * 3.4, stuff.length * 3.6);
    if (y - h < foot) start();
    let x = x0;
    [String(i + 1), '', '', dims(r), String(w.qty), cash(w.unit), cash(w.total)].forEach((s, n) => {
      if (n === 1) { name.forEach((s, k) => cell(s, cols[1], x, y - 4 - k * 3.6)); steps.forEach((s, k) => text(s, x + pad, y - 4 - name.length * 3.6 - k * 3.4, 2.4)); } else if (n === 2) stuff.forEach((s, k) => cell(s, cols[2], x, y - 4 - k * 3.6)); else cell(s, cols[n], x, y - 4);
      x += cols[n][1];
    });
    rule(y, y - h);
    y -= h;
    line([[x0, y], [x1, y]]);
  });
  const parts = cent(rows.reduce((n, w) => n + w.total, 0)), sum = cent(parts + extra.reduce((n, l) => n + l.value, 0) + (gain?.value || 0)), tax = cent(sum * vat / 100), notes = [...(extra.length ? [once(extra)] : []), t(NOTE)].flatMap(s => fold(s, s => width(s, 2.7) <= x1 - x0));
  const ends = [...(extra.length || gain ? [[t('Parça toplamı'), parts, 3.2], ...extra.map(l => [l.name, l.value, 3.2])] : []), ...(gain ? [...(extra.length ? [[t('Ara toplam'), cent(sum - gain.value), 3.2]] : []), [gain.rate === null ? t('Kâr') : `${t('Kâr')} ${percent(gain.rate)}`, gain.value, 3.2]] : []), ...(vat ? [[t('Toplam'), sum, 3.2], [`${t('KDV')} ${percent(vat)}`, tax, 3.2], [t('Genel toplam'), sum + tax, 4]] : [[t('Toplam'), sum, 4]])];
  if (y - ends.length * 7 - 4 - notes.length * 4 < foot) start();
  y -= 2;
  for (const [name, v, size] of ends) { y -= 5.4; const s = cash(v); text(s, x1 - pad - width(s, size), y, size); text(name, x1 - 62, y, size); y -= 1.2; }
  line([[x1 - 64, y - 1], [x1, y - 1]], 0.35);
  y -= 9;
  for (const s of notes) { text(s, x0, y, 2.7); y -= 4; }
  out.forEach((p, i) => { const s = t('Sayfa {i} / {n}', { i: i + 1, n: out.length }); p.items.push({ text: s, x: x1 - width(s, 2.6), y: 9, size: 2.6 }); });
  return out;
}
