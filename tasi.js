// Telefon belleği başka uygulamaya verirken sayfayı uyarmadan kapatabilir; büyük dosya açılırken de bellek yetmeyebilir.
// Açık dosyaların kopyası ve girilen bilgiler cihazda tutulur, sayfa yeniden başlayınca kaldığı yerden açılır. Dosya kapatılınca silinir.
import { open, join } from './kaydet.js?v=10';

const STORE = 'step-yarim', KEY = 'yarim', GONE = 'yarim-bitti', NOTE = './kayit', DAY = 24 * 3600e3;
// { v, at, tries, saving, files: [{ id, name }], docs: [{ id, name, note, clean }] }
// tries: yeniden başlatmadan sonraki deneme sayısı. docs: açılması bitmiş dosyalar; clean: kaydedilmemiş bilgi yok.
let state = null, mine = false, last = '';
const ids = new WeakMap(); // dosya -> kopyasının adı
export const copyOf = file => ids.get(file);

let line = Promise.resolve(); // yazma işleri sıraya girer
const store = job => line = line.then(job).catch(e => console.warn('saklanamadı', e));
function write() {
  const text = JSON.stringify(Object.assign(state, { at: Date.now() }));
  // İlki hemen yazılır ama yeri sınırlıdır ve uygulama birden kapanırsa diske inmemiş olabilir; ikincisi bunları kapatır.
  try { localStorage.setItem(KEY, text); } catch { try { localStorage.removeItem(KEY); } catch {} }
  return store(async () => { if (state) await (await caches.open(STORE)).put(NOTE, new Response(text)); });
}
async function read() {
  const all = [];
  try { all.push(JSON.parse(localStorage.getItem(KEY))); } catch {}
  try { const hit = await caches.has(STORE) && await (await caches.open(STORE)).match(NOTE); if (hit) all.push(await hit.json()); } catch {}
  let gone = 0;
  try { gone = +localStorage.getItem(GONE) || 0; } catch {}
  return all.filter(n => n?.v === 2 && n.at > gone && Array.isArray(n.files) && Array.isArray(n.docs)).sort((a, b) => b.at - a.at)[0] || null;
}
// Tarayıcıda iki sekme aynı kopyayı paylaşmasın: kopya, kilidi ilk alan sekmenindir. Sekme kapanınca kilit kendiliğinden açılır.
async function own(wait = 0) {
  if (mine || !navigator.locks) return mine = true;
  const stop = new AbortController(), timer = wait && setTimeout(() => stop.abort(), wait);
  return new Promise(done => navigator.locks.request('step-acik', wait ? { signal: stop.signal } : { ifAvailable: true }, lock => {
    clearTimeout(timer);
    done(mine = !!lock);
    if (lock) return new Promise(() => {});
  }).catch(() => done(false)));
}
const unsaved = () => state.docs.some(d => !d.clean);

export function forget() {
  if (!mine) return;
  state = null; last = '';
  try { localStorage.removeItem(KEY); localStorage.setItem(GONE, Date.now()); } catch {} // sayfa kapanırken silme yarıda kalırsa kopya yine de geçersizdir
  store(() => globalThis.caches?.delete(STORE));
}
// Dosyalar açılmadan önce. add: açık dosyaların yanına ekleniyor.
export async function begin(files, add = false) {
  if (!globalThis.caches || !await own()) return;
  if (!add || !state) {
    if (add) return; // açık olanların kopyası yoksa eklenen de saklanmaz
    forget();
    state = { v: 2, tries: 1, saving: false, files: [], docs: [] };
  }
  const now = state;
  await store(async () => {
    const cache = await caches.open(STORE);
    for (const f of files) {
      const id = `./yarim-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      try { await cache.put(id, new Response(f)); } catch (e) { console.warn('saklanamadı', e); if (!add && state === now) state = null; break; } // yer yoksa dosya yine açılır
      ids.set(f, id);
      now.files.push({ id, name: f.name });
    }
  });
  if (!state) forget(); else if (state === now) write();
}
// Açık dosyaların son hali. Listede olmayanların kopyası silinir.
export function keep(docs, saving = false) {
  if (!state) return;
  if (!docs.length) return forget();
  const text = JSON.stringify([docs, saving]);
  if (text === last) return;
  last = text;
  const out = state.files.filter(f => !docs.some(d => d.id === f.id));
  Object.assign(state, { docs, saving, files: state.files.filter(f => !out.includes(f)) });
  if (out.length) store(async () => { const cache = await caches.open(STORE); for (const f of out) await cache.delete(f.id); });
  write();
}
// Model bir süredir sorunsuz açık: bundan sonraki kapanma yeni sayılır.
export function calm() { if (state?.docs.length && state.tries) { state.tries = 0; write(); } }
// Geri yükleme de olmadı. Kaydedilmemiş bilgi varsa kopya durur ve sonraki açılışta yeniden denenir; true döner.
export function pause() {
  if (!state || !unsaved()) { forget(); return false; }
  state.tries = 0;
  write();
  return true;
}
// Sayfa açılırken. null: yarım iş yok. files boşsa denemeler tükenmiştir; kept: bilgiler yine de duruyor.
// opened: dosyalar daha önce açılmıştı. light: sade ayrıntıyla denenecek. missed: eklenirken kapanan dosyalar.
export async function unfinished() {
  if (!await read()) { if (await globalThis.caches?.has(STORE).catch(() => false) && await own()) forget(); return null; } // yarıda kalan silme tamamlanır
  if (!await own(500)) return null;
  state = await read(); // beklerken öbür sekme silmiş olabilir
  if (!state) return null;
  const { tries, saving, docs } = state, opened = docs.length > 0, names = (opened ? docs : state.files).map(f => f.name);
  if (Date.now() - state.at > DAY && !unsaved()) { forget(); return null; }
  if (tries > 1) return { names, files: [], kept: pause() };
  const files = [], clean = new Set(), list = state.files.filter(f => !opened || docs.some(d => d.id === f.id));
  try {
    const cache = await caches.open(STORE);
    for (const { id, name } of list) {
      const hit = await cache.match(id), doc = docs.find(d => d.id === id);
      if (!hit) continue; // telefon yer açmak için silmiş
      const raw = new File([await hit.blob()], doc?.name || name), file = doc ? join(await open(raw), doc.note, doc.name) : raw;
      ids.set(file, id);
      if (doc?.clean) clean.add(id);
      files.push(file);
    }
  } catch (e) { console.warn('okunamadı', e); }
  if (!files.length) { forget(); return null; }
  state.tries++;
  await write();
  return { names, files, opened, light: tries > 0, saving, clean, unsaved: unsaved(), missed: state.files.filter(f => !list.includes(f)).map(f => f.name) };
}
