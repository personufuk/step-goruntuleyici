// Not ve işaretleme: modelin üstüne ok, yazı ve ölçü. Notlar modele bağlıdır, model dönünce birlikte döner.
import * as THREE from 'three';
import { t } from './dil.js?v=14';

const $ = id => document.getElementById(id);
const RED = '#d0021b', FONT = '600 17px Sofia,system-ui,-apple-system,sans-serif';
const HINTS = { '': 'Önce modeli istediğin gibi çevir, sonra Ok, Yazı ya da Ölçü seç.', arrow: 'Parmağını sürükle: ok, parmağını kaldırdığın yeri gösterir.', text: 'Yazının göstereceği yere dokun.', dim: 'Bir delik, kenar ya da iki yer seç.' };
const near = ([x, y], [ax, ay], [bx, by]) => { // noktanın doğru parçasına uzaklığı
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
};

// app: { draw, toScreen(v), plane(x, y), shift(v, dx, dy), hit(x, y), pickDim(x, y), dim(), clearDim() }
export class Notes {
  constructor(app) {
    this.app = app;
    this.items = []; // ok: { from, to }  etiket: { text, at, point?, line? }
    this.past = []; // geri alma: her değişiklikten önceki notlar
    this.tool = '';
    this.chosen = this.drag = null;
    $('noteTools').onclick = e => { if (e.target.dataset.tool !== undefined) this.use(e.target.dataset.tool); };
    $('noteUndo').onclick = () => { this.items = this.past.pop() || []; this.chosen = null; this.show(); };
    $('noteDrop').onclick = () => { this.keep(); this.items = this.items.filter(i => i !== this.chosen); this.chosen = null; this.show(); };
    $('noteDim').onclick = () => this.addDim();
    $('noteForm').onsubmit = e => { e.preventDefault(); this.write(); };
    $('noteCancel').onclick = () => { this.writing = null; this.show(); };
  }
  use(tool) { this.tool = tool; this.chosen = this.writing = null; this.app.clearDim(); this.show(); }
  clear() { this.items = []; this.past = []; this.use(''); }
  copy() { return this.items.map(i => ({ ...i, ...Object.fromEntries(['from', 'to', 'at', 'point'].filter(k => i[k]).map(k => [k, { ...i[k] }])) })); }
  keep(before = this.copy()) { this.past.push(before); if (this.past.length > 30) this.past.shift(); }
  every() { return [...this.items, ...this.past.flat()]; }
  sift(test) { this.items = this.items.filter(test); this.past = this.past.map(list => list.filter(test)).filter((list, i, all) => list.length !== (all[i + 1] || this.items).length || list.some((n, k) => JSON.stringify(n) !== JSON.stringify((all[i + 1] || this.items)[k]))); }
  // Dosyadan gelen notlar: geri alınacak bir değişiklik sayılmaz.
  add(items) { this.items.push(...items); for (const list of this.past) list.push(...items); this.show(); }
  forget(move) { this.sift(i => ![i.from, i.to, i.at, i.point, ...(i.line || [])].some(p => p?.move?.file === move)); }
  moved() { this.sift(i => !i.line || i.line[0].move.file === i.line[1].move.file); } // dosyalar arası ölçü, yerleşim değişince geçersizdir
  show(message = '') {
    for (const b of $('noteTools').children) b.setAttribute('aria-pressed', b.dataset.tool === this.tool);
    const dim = this.tool === 'dim' ? this.app.dim() : null;
    $('noteHint').textContent = message || (this.chosen ? t('Seçili notu sürükleyerek taşıyabilirsin.') : dim?.hint || t(HINTS[this.tool]));
    $('noteDim').hidden = !dim?.text;
    $('noteDim').textContent = dim?.text ? t('{olcu} ekle', { olcu: dim.text }) : '';
    $('noteUndo').disabled = !this.past.length;
    $('noteShare').disabled = !this.items.length;
    $('noteDrop').hidden = !this.chosen;
    $('noteForm').hidden = !this.writing;
    $('notes').textContent = this.items.length ? t('Notlar ({n})', { n: this.items.length }) : t('Not ekle');
    this.app.draw();
  }
  // Nokta, bağlı olduğu parçanın kendi konumunda saklanır; parça ya da dosya taşınınca not da taşınır.
  pin(v, move) { return { v: move ? v.clone().applyMatrix4(move.clone().invert()) : v.clone(), move: move || null }; }
  world(p) { return p.move ? p.v.clone().applyMatrix4(p.move) : p.v.clone(); }
  screen(p) { return this.app.toScreen(this.world(p)); }
  aim(x, y) { const h = this.app.hit(x, y); return h ? this.pin(h.point, h.move) : this.pin(this.app.plane(x, y)); }
  slide(p, dx, dy) { Object.assign(p, this.pin(this.app.shift(this.world(p), dx, dy), p.move)); }

  box(i) { // etiketin ekrandaki kutusu
    const [x, y] = this.screen(i.at);
    this.ink.font = FONT;
    const w = this.ink.measureText(i.text).width + 18;
    return [x - w / 2, y - 15, w, 30];
  }
  find(x, y) {
    return [...this.items].reverse().find(i => {
      if (i.from) return near([x, y], this.screen(i.from), this.screen(i.to)) < 18;
      const [bx, by, w, h] = this.box(i);
      return x > bx - 6 && x < bx + w + 6 && y > by - 8 && y < by + h + 8;
    });
  }
  down(x, y) { // true: parmak notu taşıyor ya da ok çiziyor, model dönmesin
    const i = this.find(x, y);
    if (i && (!i.from || i === this.chosen || this.tool !== 'arrow')) {
      const ends = i.from ? ['from', 'to'].map(k => { const [a, b] = this.screen(i[k]); return [k, Math.hypot(a - x, b - y)]; }).sort((a, b) => a[1] - b[1])[0] : null;
      this.drag = { item: i, before: this.copy(), parts: !i.from ? ['at'] : ends[1] < 26 ? [ends[0]] : ['from', 'to'], x, y };
      return true;
    }
    if (this.tool !== 'arrow') return false;
    this.drag = { fresh: true, from: [x, y], x, y };
    return true;
  }
  move(x, y) {
    const d = this.drag;
    if (!d.fresh) { d.moved = true; for (const k of d.parts) this.slide(d.item[k], x - d.x, y - d.y); }
    d.x = x; d.y = y;
    this.app.draw();
  }
  up(tapped) {
    const d = this.drag;
    this.drag = null;
    if (d.moved && !tapped) this.keep(d.before);
    if (!d.fresh) this.chosen = tapped && this.chosen === d.item ? null : d.item;
    else if (Math.hypot(d.x - d.from[0], d.y - d.from[1]) > 16) {
      const to = this.aim(d.x, d.y), end = this.world(to);
      const from = this.pin(this.app.shift(end, d.from[0] - d.x, d.from[1] - d.y), to.move); // kuyruk, ucun derinliğinde kalır
      this.keep();
      this.items.push({ from, to });
      this.chosen = null;
    } else this.chosen = null;
    this.show();
  }
  cancel() { if (this.drag?.moved) this.keep(this.drag.before); this.drag = null; this.app.draw(); }
  tap(x, y) { // false: boş yere dokunuldu ve yapılacak iş yok
    if (this.chosen) { this.chosen = null; this.show(); return true; }
    if (this.tool === 'text') {
      const point = this.app.hit(x, y) ? this.aim(x, y) : null;
      const at = point ? this.pin(this.app.shift(this.world(point), x > innerWidth / 2 ? -40 : 40, -64), point.move) : this.aim(x, y);
      this.writing = { point, at };
      $('noteText').value = '';
      this.show();
      $('noteText').focus();
      return true;
    }
    if (this.tool === 'dim') { this.show(this.app.pickDim(x, y) || ''); return true; }
    return this.app.hit(x, y) != null;
  }
  write() {
    const text = $('noteText').value.trim();
    if (text && this.writing) this.keep();
    if (text && this.writing) this.items.push({ ...this.writing, text });
    this.writing = null;
    $('noteText').blur();
    this.show();
  }
  addDim() {
    const { text, row, line, point, move } = this.app.dim();
    const ends = line?.map(({ v, move }) => this.pin(v, move));
    const base = ends ? this.world(ends[0]).add(this.world(ends[1])).multiplyScalar(0.5) : point;
    const spot = ends ? ends[0].move : move;
    this.keep();
    this.items.push({ text, row, line: ends, point: ends ? null : this.pin(point, move), at: this.pin(this.app.shift(base, 0, ends ? -26 : -56), spot) });
    this.app.clearDim();
    this.show();
  }

  paint(ink) {
    this.ink = ink;
    ink.lineCap = ink.lineJoin = 'round';
    const path = (pts, width, color = RED) => {
      for (const [w, c] of [[width + 3, '#fff'], [width, color]]) {
        ink.beginPath();
        pts.forEach(([x, y], n) => n ? ink.lineTo(x, y) : ink.moveTo(x, y));
        ink.lineWidth = w; ink.strokeStyle = c; ink.stroke();
      }
    };
    const arrow = (a, b, width, heads) => {
      const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], size = Math.min(width * 4.5, n * 0.45);
      const head = ([x, y], s) => { const u = [d[0] * s, d[1] * s]; return [[x, y], [x - u[0] * size - u[1] * size * 0.45, y - u[1] * size + u[0] * size * 0.45], [x - u[0] * size + u[1] * size * 0.45, y - u[1] * size - u[0] * size * 0.45]]; };
      const all = heads === 2 ? [head(b, 1), head(a, -1)] : [head(b, 1)], cut = size * 0.7;
      const line = [heads === 2 ? [a[0] + d[0] * cut, a[1] + d[1] * cut] : a, [b[0] - d[0] * cut, b[1] - d[1] * cut]];
      path(line, width);
      for (const h of all) { ink.beginPath(); h.forEach(([x, y], n) => n ? ink.lineTo(x, y) : ink.moveTo(x, y)); ink.closePath(); ink.lineWidth = 3; ink.strokeStyle = '#fff'; ink.stroke(); ink.fillStyle = RED; ink.fill(); }
      path(line, width);
    };
    const glow = i => { ink.shadowColor = i === this.chosen ? '#0a6cff' : 'transparent'; ink.shadowBlur = i === this.chosen ? 14 : 0; };
    for (const i of this.items) {
      glow(i);
      if (i.from) { arrow(this.screen(i.from), this.screen(i.to), 4, 1); continue; }
      const at = this.screen(i.at);
      if (i.line) {
        const [a, b] = i.line.map(p => this.screen(p)), middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (Math.hypot(at[0] - middle[0], at[1] - middle[1]) > 34) path([middle, at], 1.2);
        arrow(a, b, 2.4, 2);
      }
      if (i.point) { const p = this.screen(i.point); path([p, at], 2); ink.beginPath(); ink.arc(...p, 4.5, 0, 7); ink.fillStyle = RED; ink.fill(); ink.lineWidth = 1.5; ink.strokeStyle = '#fff'; ink.stroke(); }
      const [x, y, w, h] = this.box(i);
      ink.beginPath(); ink.roundRect(x, y, w, h, 7); ink.fillStyle = '#fff'; ink.fill();
      ink.shadowColor = 'transparent';
      ink.lineWidth = 2; ink.strokeStyle = RED; ink.stroke();
      ink.fillStyle = RED; ink.textBaseline = 'middle'; ink.textAlign = 'center'; ink.fillText(i.text, x + w / 2, y + h / 2 + 0.5);
      ink.textAlign = 'start';
    }
    ink.shadowColor = 'transparent';
    if (this.drag?.fresh) arrow(this.drag.from, [this.drag.x, this.drag.y], 4, 1);
  }
}
