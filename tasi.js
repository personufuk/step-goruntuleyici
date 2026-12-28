// Telefonun belleği büyük dosyaya yetmezse tarayıcı sayfayı uyarmadan yeniden başlatır.
// Büyük dosyalar açılmadan önce cihazda saklanır: sayfa yeniden başlarsa dosya temiz bellekle bir kez daha açılır.
const STORE = 'step-yarim', KEY = 'yarim', FRESH = 3 * 60e3, HELD = 30 * 60e3, BIG = 5e6;
let holding = 0; // kaydetme ekranı açık

const note = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export function forget() {
  try { localStorage.removeItem(KEY); } catch {}
  globalThis.caches?.delete(STORE).catch(() => {});
}
// Kaydetme sürerken: dosyalar girilen bilgilerle saklanır. Sayfa bu arada yeniden başlarsa kaldığı yerden açılır.
export async function hold(files) {
  const mine = ++holding;
  try {
    await caches.delete(STORE);
    const store = await caches.open(STORE);
    for (const [i, f] of files.entries()) await store.put(`./yarim-${i}`, new Response(f));
    if (mine === holding) localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), names: files.map(f => f.name), saving: true }));
    else if (!holding) await caches.delete(STORE);
  } catch (e) { console.warn('saklanamadı', e); }
}
export function release() { holding = 0; forget(); }
// add: açık dosyaların yanına ekleniyor. again: bu, yeniden başlatmadan sonraki deneme.
export async function remember(files, { add = false, again = false } = {}) {
  if (files.reduce((n, f) => n + f.size, 0) < BIG) return forget();
  try {
    if (!again && !add) {
      await caches.delete(STORE);
      const store = await caches.open(STORE);
      for (const [i, f] of files.entries()) await store.put(`./yarim-${i}`, new Response(f));
    }
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), names: files.map(f => f.name), last: again || add }));
  } catch (e) { console.warn('saklanamadı', e); forget(); } // yer yoksa eskisi gibi açılır
}
// Sayfa açılırken: yarım kalan iş varsa { names, files, saving }. files boşsa ikinci deneme de olmamıştır.
export async function unfinished() {
  const n = note();
  if (!n) return null;
  if (Date.now() - n.at > (n.saving ? HELD : FRESH)) { forget(); return null; }
  let files = [];
  try {
    const store = !n.last && await caches.open(STORE);
    if (store) files = await Promise.all(n.names.map(async (name, i) => new File([await (await store.match(`./yarim-${i}`)).blob()], name)));
  } catch (e) { console.warn('okunamadı', e); files = []; }
  if (!files.length) forget();
  return { names: n.names, files, saving: !!n.saving };
}
// Sayfayı kişi kapatır ya da yenilerse yarım iş sayılmaz; bellek yüzünden kapanan sayfada bu olay gelmez.
// Kaydetme ekranı açıkken saklanan bilgi durur: kişi yanlışlıkla çıkmış olabilir.
addEventListener('pagehide', () => { if (!holding) forget(); });
