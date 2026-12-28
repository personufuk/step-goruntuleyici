// Son açılan dosyalar: en çok üç tanesinin kopyası cihazda saklanır, başlangıç ekranından yeniden açılır.
const STORE = 'step-son', KEY = 'son', MOST = 3, EACH = 40e6, ALL = 80e6; // bir dosya ve hepsi için en çok yer

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const write = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
export const recent = read;
let line = Promise.resolve(); // yazma işleri sıraya girer
export const remember = file => line = line.then(() => keep(file)).catch(e => console.warn('son dosyalar', e));
async function keep(file) {
  if (!globalThis.caches || file.size > EACH) return;
  const old = read(), at = Date.now(), store = await caches.open(STORE);
  const id = `./son-${at}-${Math.random().toString(36).slice(2, 7)}`, list = [{ id, name: file.name, size: file.size, at }];
  let room = ALL - file.size;
  for (const e of old) if (e.name !== file.name && list.length < MOST && (room -= e.size) >= 0) list.push(e);
  for (const e of old) if (!list.includes(e)) await store.delete(e.id);
  await store.put(id, new Response(file)); // yer yoksa hata verir, liste eskisi gibi kalır
  write(list);
}
// Dosyayı verir. Telefon yer açmak için sildiyse listeden çıkarır ve null döner.
export async function take({ id, name }) {
  await line;
  const hit = await caches.open(STORE).then(c => c.match(id)).catch(() => null);
  if (hit) return new File([await hit.blob()], name);
  write(read().filter(e => e.id !== id));
  return null;
}
export const clearRecent = () => line = line.then(async () => { write([]); await globalThis.caches?.delete(STORE); }).catch(() => {});
