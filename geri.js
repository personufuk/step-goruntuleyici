// Geri alma: her değişiklikten önceki durum saklanır, "Geri al" son değişikliği eski haline getirir.
const MOST = 30;
const same = (a, b) => a.text === b.text && a.list.length === b.list.length && a.list.every((e, i) => e.every((v, n) => v === b.list[i][n]));

// take() -> { list: [[nesne, değer...]], text }: o anki durum. put(durum) uygular. changed(var mı): düğmeler için.
export class Undo {
  #past = []; #app; #inside = false;
  constructor(app) { this.#app = app; }
  // Bir değişikliği yapar; gerçekten bir şey değiştiyse geri alınabilir.
  run(change) {
    if (this.#inside) return change();
    const before = this.#app.take();
    this.#inside = true;
    try { change(); } finally { this.#inside = false; }
    const now = this.#app.take();
    if (same(before, now)) return;
    this.#past.push(before);
    if (this.#past.length > MOST) this.#past.shift();
    this.#app.changed(true);
  }
  back() {
    const last = this.#past.pop();
    if (last) this.#app.put(last);
    this.#app.changed(this.#past.length > 0);
  }
  take() { return this.#app.take(); }
  // Dosya eklenince ya da kapanınca saklanan durumlar da ona göre düzeltilir; değişiklik bırakmayanlar atılır.
  adjust(change) {
    this.#past = this.#past.map(change);
    this.#past = this.#past.filter((s, i) => !same(s, this.#past[i + 1] || this.#app.take()));
    this.#app.changed(this.#past.length > 0);
  }
  clear() { this.#past.length = 0; this.#app.changed(false); }
}
