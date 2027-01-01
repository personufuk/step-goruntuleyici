// Android uygulaması: bu sayfa uygulamanın içinde açıldıysa telefonla konuşan bölüm. Tarayıcıda hiçbir şey yapmaz.
// Karşı tarafı: android/src/.../MainActivity.java (globalThis.Android).
import { t, language } from './dil.js?v=19';

export const native = globalThis.Android || null;
const $ = id => document.getElementById(id);
// Uygulamanın sürümü yalnız burada yazar; Android paketi de (android/paketle.sh) buradan okur. Her güncellemede bir artar: 1.0, 1.1, 1.2; Pro ile 2.0.
const VERSION = '1.0';
$('startVersion').textContent = `CADStep ${VERSION} · `;
$('setVersion').textContent = VERSION;
// Zayıf telefon: 3 GB ve altı bellek. Ekran çözünürlüğü ve yüzey ayrıntısı biraz azaltılır.
export const weak = (native ? native.bellek() : (navigator.deviceMemory || 8) * 1024) <= 3072;

/* ---------- paylaşma ---------- */
// Dosya uygulamaya parça parça verilir; sonra paylaşılır, telefona kaydedilir ya da başka uygulamada açılır.
let sending = null;
export function offer(file) {
  sending = file;
  $('sendName').textContent = file.name;
  $('send').hidden = false;
}
function send(what) {
  const file = sending;
  $('send').hidden = true;
  sending = null;
  if (file) return pass(what, file);
}
// Klasör seçtirip kaydeder. Kaydedildiyse true döner; seçmeden geri dönülürse yanıt gelmez, sonraki istek eskisini kapatır.
let storing = null;
export async function store(file) {
  storing?.(false);
  const answer = new Promise(done => { storing = done; });
  await pass('kaydet', file);
  return answer;
}
async function pass(what, file) {
  const bytes = new Uint8Array(await file.arrayBuffer()), STEP = 393216; // 3'ün katı: base64 parçaları uç uca eklenebilir
  for (let i = 0; i === 0 || i < bytes.length; i += STEP) {
    let s = '';
    for (let j = i; j < Math.min(i + STEP, bytes.length); j += 8192) s += String.fromCharCode(...bytes.subarray(j, Math.min(j + 8192, i + STEP)));
    if (!native.parca(btoa(s), i === 0)) { storing?.(false); return native.bildir(t('Dosya oluşturulamadı. Depolama alanı yetersiz olabilir.')); }
  }
  native.bitir(what, file.name, file.type);
}

/* ---------- lisans metinleri ve dış bağlantılar ---------- */
async function follow(e) {
  const a = e.target.closest('a[href]');
  if (!a) return;
  e.preventDefault();
  const url = new URL(a.href);
  if (url.origin !== location.origin) return native.baglanti(url.href);
  const text = await (await fetch(url)).text(), page = url.pathname.endsWith('.html'); // gizlilik politikası sayfadır, lisanslar düz yazı
  $('licenseName').textContent = a.textContent;
  $('licenseText').classList.toggle('page', page);
  if (page) $('licenseText').replaceChildren(...new DOMParser().parseFromString(text, 'text/html').getElementById(language()).children);
  else $('licenseText').textContent = text;
  $('license').hidden = false;
  $('license').scrollTop = 0;
}

/* ---------- geri tuşu ---------- */
// En üstte ne açıksa onu kapatır. Kapatacak bir şey yoksa false döner, uygulama arka plana geçer; model açık kalır.
const CLOSERS = [['wipe', 'wipeNo'], ['send', 'sendClose'], ['keep', 'keepClose'], ['license', 'licenseClose'], ['legal', 'legalClose'], ['settings', 'settingsClose'], ['about', 'aboutDone'], ['quoteForm', 'quoteBack'], ['quote', 'quoteClose'], ['bomEdit', 'bomDone'], ['bom', 'bomClose'], ['draw', 'drawClose'], ['noteForm', 'noteCancel'], ['fail', 'failClose']];
function back(leave) {
  const top = CLOSERS.find(([panel]) => seen(panel));
  if (!top) return leave();
  $(top[1]).click();
  return true;
}
const seen = panel => !$(panel).hidden && !$(panel).parentElement.closest('[hidden]');
// Tarayıcıda: panel açılınca geçmişe bir adım eklenir, geri tuşu sayfadan çıkmadan o paneli kapatır. Kapatacak bir şey yoksa sayfadan çıkar.
function browserBack({ open, leave }) {
  let step = false;
  new MutationObserver(() => { if (!step && (open() || CLOSERS.some(([panel]) => seen(panel)))) { step = true; history.pushState({ panel: 1 }, ''); } }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  addEventListener('popstate', () => { step = false; if (!back(leave)) history.back(); });
}

// arrived: başka uygulamadan gelen dosyalar. open: açık panel var mı. leave: açık paneli kapatır, kapattıysa true döner.
export function connect({ arrived, open, leave }) {
  if (!native) return browserBack({ open, leave });
  document.documentElement.dataset.app = '';
  $('sendShare').onclick = () => send('paylas');
  $('sendSave').onclick = () => send('kaydet');
  $('sendOpen').onclick = () => send('ac');
  $('sendClose').onclick = () => { $('send').hidden = true; sending = null; };
  $('send').onclick = e => { if (e.target === $('send')) $('sendClose').click(); };
  $('licenseClose').onclick = () => { $('license').hidden = true; };
  for (const id of ['legal', 'start', 'licenseText']) $(id).addEventListener('click', follow);
  const receive = async list => {
    const files = [];
    for (const { id, name } of list) {
      try { files.push(new File([await (await fetch(`./gelen/${id}`)).blob()], name)); }
      catch (e) { console.warn(e); files.push(new File([], name)); } // okunamadığını açma adımı söyler
    }
    if (files.length) arrived(files);
  };
  globalThis.uygulama = {
    geri: () => back(leave),
    gelen: receive,
    kaydedildi: ok => { storing?.(ok); storing = null; native.bildir(ok ? t('Dosya kaydedildi.') : t('Dosya kaydedilemedi. Başka bir klasör seçin.')); },
    acilamadi: () => native.bildir(t('Bu dosyayı açabilen uygulama bulunamadı. Dosyayı paylaşın veya cihaza kaydedin.')),
  };
  return JSON.parse(native.basla());
}
