// Geri alma: her değişiklikten önceki durum saklanır, "Geri al" son değişikliği eski haline getirir.
const MOST = 30;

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
    if (before.text === now.text && before.list.every((a, i) => a.every((v, n) => v === now.list[i][n]))) return;
    this.#past.push(before);
    if (this.#past.length > MOST) this.#past.shift();
    this.#app.changed(true);
  }
  back() {
    const last = this.#past.pop();
    if (last) this.#app.put(last);
    this.#app.changed(this.#past.length > 0);
  }
  clear() { this.#past.length = 0; this.#app.changed(false); }
}
