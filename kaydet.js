// Kaydetme: girilen bilgiler (malzeme, renk, teklif) STEP dosyasının sonuna açıklama satırı olarak yazılır.
// STEP kuralında açıklama satırlarını okuyucular atlar: geometriye dokunulmaz, dosya her CAD programında açılır.
import { native, store } from './uygulama.js?v=14';
import { safeName, share, download, IOS } from './paylas.js?v=15';
import { t } from './dil.js?v=19';

const $ = id => document.getElementById(id);
const OPEN = '/*CADSTEP1\n', CLOSE = '*/\n', LAST = 'END-ISO-10303-21', MOST = 20e6;

/* ---------- dosya biçimi ---------- */
// Dosyanın yalnız sonu okunur, büyük dosya belleğe alınmaz. note: eski kayıt; head ve tail: onun önü ve arkası.
export async function open(file) {
  for (let size = 65536; ; size *= 16) {
    const from = Math.max(0, file.size - size), s = new TextDecoder('latin1').decode(await file.slice(from).arrayBuffer()); // bir bayt bir harftir, sıra bozulmaz
    const end = s.lastIndexOf(LAST) < 0 ? s.length : s.lastIndexOf(LAST), start = s.lastIndexOf(OPEN, end), stop = start < 0 ? -1 : s.indexOf(CLOSE, start);
    const ours = stop > 0 && !s.slice(stop + CLOSE.length, end).trim();
    if (!ours && from && size < MOST && s.slice(0, end).trimEnd().endsWith('*/')) continue; // kaydın başı daha geride
    const cut = ours ? [from + start, from + stop + CLOSE.length] : [from + end, from + end];
    return { head: file.slice(0, cut[0]), tail: file.slice(cut[1]), note: ours ? parse(s.slice(start + OPEN.length, stop)) : null };
  }
}
function parse(text) {
  try {
    const note = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), c => c.charCodeAt(0))));
    return note?.v === 1 ? note : null;
  } catch (e) { console.warn('kayıt okunamadı', e); return null; }
}
export function join({ head, tail }, note, name) {
  const bytes = new TextEncoder().encode(JSON.stringify(note));
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return new File([head, OPEN, btoa(s).replace(/.{76}/g, '$&\n'), '\n' + CLOSE, tail], name, { type: 'application/octet-stream' });
}

/* ---------- kaydetme ekranı ---------- */
const stem = name => name.replace(/\.(stp|step)$/i, ''), ending = name => name.match(/\.(stp|step)$/i)?.[0] || '.stp';
// app: { docs(), note(doc, fiyatlarla) -> yazılacak kayıt, priced(doc), saved(doc, file, handle), safe() -> açık dosyaların son halini cihazda saklar }
export class Saver {
  constructor(app) {
    this.app = app;
    this.done = null;
    $('keepClose').onclick = () => this.end('cancel');
    $('keepSkip').onclick = () => this.end('skip');
    $('keepGo').onclick = () => this.save();
    $('keepDocs').onclick = e => { const { i } = e.target.dataset; if (i) { this.pick(this.app.docs()[i]); this.show(); } };
    $('keepName').onkeydown = e => { if (e.key === 'Enter') { e.target.blur(); this.save(); } };
  }
  // doc.single: açık dosya değil, montajdan ayrılan tek parça; kaydı doc.note içindedir.
  // rename: farklı kaydet. closing: dosya kapanıyor, kaydetmeden devam etme seçeneği de çıkar. Dönen söz: 'saved', 'skip' ya da 'cancel'.
  ask(doc, { rename = false, closing = false } = {}) {
    this.end('cancel');
    Object.assign(this, { rename, closing });
    this.pick(doc);
    $('keepPrice').checked = false;
    this.show();
    this.app.safe(); // kaydetme ekranı açıkken telefon sayfayı bellekten atabilir
    return new Promise(done => { this.done = done; });
  }
  end(how) { $('keep').hidden = true; const { done } = this; this.done = null; if (done) this.app.safe(); done?.(how); }
  pick(doc) {
    this.doc = doc;
    $('keepName').value = stem(doc.name);
  }
  show() {
    const { doc, rename, closing } = this, docs = this.app.docs();
    $('keep').hidden = false;
    $('keepTitle').textContent = doc.single ? t('Parçayı farklı kaydet') : closing ? t('Kaydedilmemiş değişiklikler') : rename ? t('Farklı kaydet') : t('Kaydet');
    $('keepText').textContent = doc.single ? t('Seçili parça ayrı bir STEP dosyası olarak kaydedilir. Açık dosya değişmez.') : closing ? t('“{ad}” dosyasındaki değişiklikler kaydedilsin mi?', { ad: doc.name }) : t('Malzeme, renk, not ve teklif verileri STEP dosyasına eklenir. Geometri değişmez.');
    $('keepDocs').hidden = doc.single || closing || docs.length < 2;
    $('keepDocs').replaceChildren(...docs.map((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.textContent = d.name; b.setAttribute('aria-pressed', d === doc); return b; }));
    $('keepNameRow').hidden = !rename;
    $('keepPriceRow').hidden = doc.single || !this.app.priced(doc);
    $('keepHint').textContent = native ? t('Klasör bir sonraki adımda seçilir.') : IOS ? rename ? t('Açılan ekranda “Dosyalar’a Kaydet” seçeneğini kullanın.') : t('Açılan ekranda “Dosyalar’a Kaydet” seçeneğini kullanın. Aynı klasör seçilirse mevcut dosya değiştirilir.') : globalThis.showSaveFilePicker ? '' : t('Dosya İndirilenler klasörüne kaydedilir.');
    $('keepSkip').hidden = !closing;
    $('keepGo').disabled = false;
  }
  async save() {
    const { doc, rename } = this, name = rename ? safeName($('keepName').value.trim() || stem(doc.name)) + ending(doc.name) : doc.name;
    const note = doc.single ? doc.note : this.app.note(doc, !$('keepPriceRow').hidden && $('keepPrice').checked), file = join(doc.cut, note, name);
    $('keepGo').disabled = !native; // uygulamada klasör seçmeden geri dönülebilir
    try {
      const kept = await write(file, rename ? null : doc.handle);
      if (kept) { if (!doc.single) await this.app.saved(doc, kept.file, kept.handle); return this.end('saved'); }
    } catch (e) { console.warn('kaydedilemedi', e); $('keepHint').textContent = t('Dosya kaydedilemedi. Farklı bir ad veya klasör deneyin.'); }
    $('keepGo').disabled = false;
  }
}
// Kaydedilen dosyayı döndürür, vazgeçildiyse null. handle: tarayıcının üstüne yazmaya izin verdiği dosya.
async function write(file, handle) {
  if (native) return await store(file) ? { file } : null;
  if (IOS) return await share(file, true) ? { file } : null;
  if (!globalThis.showSaveFilePicker) { download(file); return { file }; }
  try {
    handle ||= await showSaveFilePicker({ suggestedName: file.name, types: [{ description: 'STEP', accept: { 'model/step': ['.stp', '.step'] } }] });
    const out = await handle.createWritable();
    await out.write(file);
    await out.close();
    return { file: await handle.getFile(), handle };
  } catch (e) {
    if (e.name === 'AbortError') return null;
    console.warn(e);
    download(file);
    return { file };
  }
}
