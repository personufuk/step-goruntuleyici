// Ayarlar ekranı: genel ayarlar, teklif ayarları, firma bilgisi ve logo. Hepsi yalnız cihazda saklanır.
import { t, language, LOCALE } from './dil.js?v=18';

// Hazır malzemelerin anma yoğunlukları, g/cm³
// Çelikler yalnız fiyat için sınıflara ayrılır; yoğunlukları aynıdır, yapı ile imalat ve ıslah çelikleri daha hızlı işlenir (sure.js).
export const MATERIALS = [['Standart yapı çeliği', 7.85], ['İmalat ve ıslah çeliği', 7.85], ['Özel takım çeliği', 7.85], ['Paslanmaz', 7.9], ['Alüminyum', 2.7], ['Bronz', 8.8], ['Pirinç', 8.5], ['Dökme demir', 7.2], ['Delrin', 1.42], ['Polyamid', 1.14]];
// Sınıflardan önceki kayıtlarda geçen ad: dosyadaki parçada ve girilmiş fiyatta korunur, yeni seçimde sunulmaz.
export const STEEL = 'Çelik', READY = [...MATERIALS, [STEEL, 7.85]];
const $ = id => document.getElementById(id), KEY = 'ayarlar';
const START = { theme: '', recent: true, raw: { block: [5, 5, 5], round: [5, 10] }, currency: language() === 'tr' ? 'TRY' : 'EUR', prices: {}, profit: 0, vat: 0, gainRow: false, own: { material: [], heat: [], coat: [] }, stuff: {}, weighed: [], pace: { turn: 100, mill: 100 }, firm: {}, logo: null };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const settings = { ...START, ...load() };
settings.own = { ...START.own, ...settings.own }; // eski kayıtta kendi malzemeleri yoktur
// Saklanamazsa (kapalı depolama, dolu telefon) ayar bu açılış için geçerli kalır.
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); return true; } catch (e) { console.warn(e); return false; } }

/* ---------- işlem türleri ---------- */
// En çok kullanılanlar; kullanıcı kendi türünü ekleyebilir (settings.own). stuff: eklenen malzemenin yoğunluğu ve sertliği { density, soft }, yapı, imalat ve ıslah çeliğinde mild: true. weighed: kilogramla fiyatlanan kaplamalar.
export const KINDS = {
  material: [...MATERIALS.map(([name]) => name), 'Diğer'],
  heat: ['Islah', 'Vakumda sertleştirme', 'Sementasyon', 'İndüksiyon', 'Nitrasyon', 'Gerilim giderme', 'Normalizasyon'],
  coat: ['Çinko (galvaniz)', 'Kimyasal nikel', 'Sert krom', 'Siyah oksit', 'Fosfat', 'Eloksal', 'Sert eloksal', 'Toz boya', 'PVD (TiN)'],
};
export const kinds = what => [...KINDS[what], ...(settings.own[what] || [])];
export const kindName = (what, name) => KINDS[what].includes(name) || what === 'material' && name === STEEL ? t(name) : name; // kullanıcının yazdığı ad çevrilmez
export const perKg = (what, name) => what === 'heat' || settings.weighed.includes(name);
// Yeni tür ekler; dosyadan gelen ve burada olmayan türler de böyle eklenir. Adı döndürür, geçersizse null.
export function addKind(what, text) {
  const name = String(text).replace(/\s+/g, ' ').trim().slice(0, 40), same = [...kinds(what), ...(what === 'material' ? [STEEL] : [])].find(k => k.toLowerCase() === name.toLowerCase() || kindName(what, k).toLowerCase() === name.toLowerCase());
  if (!name || same) return same || null;
  if (settings.own[what].length >= 20) return null;
  settings.own[what].push(name);
  return name;
}
export function addMaterial(text, density, soft, mild = false) {
  const name = addKind('material', text);
  if (name && name !== STEEL && !KINDS.material.includes(name)) settings.stuff[name] ||= { density, soft, ...(mild && { mild }) };
  return name;
}

/* ---------- para ---------- */
export const SYMBOL = { TRY: '₺', EUR: '€', USD: '$' };
export const WORKS = { turn: 'saat', mill: 'saat', grind: 'cm²', wire: 'mm²', sink: 'cm³', polish: 'cm²', assembly: 'saat' }; // tek birim fiyatlı işler ve birimleri
const EMPTY = () => ({ material: {}, heat: {}, coat: {}, ...Object.fromEntries(Object.keys(WORKS).map(k => [k, null])) });
// Her para biriminin fiyatları ayrı durur: birim değişince eski fiyatlar yeni simgeyle gösterilmez.
export const prices = () => settings.prices[settings.currency] || EMPTY();
export const priced = p => !!p && (Object.keys(WORKS).some(k => p[k] > 0) || ['material', 'heat', 'coat'].some(k => Object.values(p[k] || {}).some(v => v > 0)));
export function setPrices(currency, all) { settings.currency = currency; settings.prices[currency] = all; save(); }
export const percent = v => { const s = v.toLocaleString(LOCALE, { maximumFractionDigits: 2 }); return language() === 'tr' ? `%${s}` : `${s}%`; };
// Küçük miktar 0 görünmesin: from değerinin altında üç basamak daha yazılır.
export const digits = (v, d, from = 1) => v > 0 && v < from ? d + 3 : d;
export const money = v => v.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "1.250,50", "1250.5", "1 250": yazılışı ne olursa olsun sayıya çevirir. Geçersizse null.
export function amount(text) {
  let s = String(text).replace(/[\s\u00a0]/g, '');
  const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.'), [group, point] = comma >= 0 && dot >= 0 ? comma > dot ? ['.', ','] : [',', '.'] : LOCALE === 'tr-TR' ? ['.', ','] : [',', '.'];
  if (comma >= 0 && dot >= 0 || new RegExp(`^[1-9]\\d{0,2}(\\${group}\\d{3})+$`).test(s)) s = s.split(group).join('');
  else if (!s.includes(point)) s = s.replace(group, point);
  s = s.replace(point, '.');
  return /^\d*\.?\d*$/.test(s) && /\d/.test(s) && +s < 1e9 ? +s : null;
}

/* ---------- firma ---------- */
const FIRM = ['name', 'address', 'phone', 'mail', 'tax'];
// Çıktıların başına yazılacak bilgi; hiçbir şey girilmediyse null, o kısım hiç yazılmaz.
export function firm() {
  const f = Object.fromEntries(FIRM.map(k => [k, settings.firm[k]?.trim() || ''])), logo = settings.logo;
  const lines = [f.address, [f.phone, f.mail].filter(Boolean).join(' · '), f.tax && t('Vergi no: {no}', { no: f.tax })].filter(Boolean);
  return f.name || lines.length || logo ? { name: f.name, lines, logo } : null;
}
// Logo küçültülür ve beyaz zemine çizilir: çıktılar küçük kalır, saydam resimler siyah görünmez.
async function readLogo(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    await img.decode();
    const iw = img.naturalWidth || 600, ih = img.naturalHeight || 300, k = Math.min(1, 900 / iw, 450 / ih), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
    const pen = c.getContext('2d');
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, c.width, c.height);
    pen.drawImage(img, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, data: c.toDataURL('image/jpeg', 0.9).split(',')[1] };
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- ekran ---------- */
export function applyTheme() { if (settings.theme) document.documentElement.dataset.theme = settings.theme; else delete document.documentElement.dataset.theme; }
let app = { changed() {}, forget() {}, language() {} };
// changed: ayarlar kaydedildi ya da eskisine döndü. forget: son dosyaları sil. language: dili değiştir.
export function connectSettings(own) { app = own; }
// Tür başına bir satır: ad, fiyat, birim. Kaplamada birime dokununca dm² ile kg arasında geçer, eklenen tür silinebilir.
function row(what, name) {
  const l = document.createElement('div'), s = document.createElement('label'), i = document.createElement('input'), label = kindName(what, name);
  l.className = 'wide'; s.textContent = label;
  const own = what === 'material' && settings.own.material.includes(name) && settings.stuff[name];
  if (own) { const d = document.createElement('small'); d.textContent = `${own.density.toLocaleString(LOCALE, { maximumFractionDigits: 3 })} g/cm³, ${own.mild ? t('çelik, hızlı kesim') : own.soft ? t('yumuşak') : t('sert')}`; s.append(d); }
  Object.assign(i, { type: 'text', inputMode: 'decimal', autocomplete: 'off', id: `price_${what}_${name}` });
  s.htmlFor = i.id;
  i.dataset.price = `${what}/${name}`;
  l.append(s);
  const button = (text, label, data) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', label); Object.assign(b.dataset, data); l.append(b); };
  const old = what === 'material' && name === STEEL;
  if (old) { const d = document.createElement('small'); d.textContent = t('Çelik sınıfı seçilmemiş eski dosyalar için'); s.append(d); }
  if (!KINDS[what].includes(name) && !old) button(t('Sil'), `${label}: ${t('Sil')}`, { drop: what, name });
  l.append(i);
  if (what === 'coat') button(perKg(what, name) ? '/kg' : '/dm²', t('{ad}: birimi değiştir', { ad: label }), { weigh: name });
  return l;
}
const get = key => { const [a, ...b] = key.split('/'); return b.length ? prices()[a]?.[b.join('/')] : prices()[a]; };
export function showSettings() {
  for (const b of $('setTheme').children) b.setAttribute('aria-pressed', b.dataset.theme === settings.theme);
  for (const b of $('setCurrency').children) b.setAttribute('aria-pressed', b.dataset.currency === settings.currency);
  $('setRecent').checked = settings.recent;
  for (const [id, what] of [['setMaterials', 'material'], ['setHeat', 'heat'], ['setCoat', 'coat']]) {
    const names = [...(what === 'material' && Object.values(settings.prices).some(p => p?.material?.[STEEL] > 0) ? [STEEL] : []), ...kinds(what)];
    const now = JSON.stringify([language(), names, settings.weighed, settings.stuff]); // değişmeyen satırlar yenilenmez, yoksa dokunulan kutu odağını kaybeder
    if ($(id).dataset.now !== now) { $(id).dataset.now = now; $(id).replaceChildren(...names.map(name => row(what, name))); }
  }
  const num = v => v ? v.toLocaleString(LOCALE, { maximumFractionDigits: 4 }) : '';
  if (!$('own_steel').value && $('steel_density') !== document.activeElement) $('steel_density').value = num(STEEL_DENSITY);
  for (const i of $('settings').querySelectorAll('[data-price]')) if (i !== document.activeElement) i.value = num(get(i.dataset.price));
  for (const i of $('settings').querySelectorAll('[data-price]')) lack(i, i === document.activeElement ? amount(i.value) : get(i.dataset.price));
  lacks();
  for (const i of $('settings').querySelectorAll('[data-raw]')) { const [k, n] = i.dataset.raw.split('/'); i.value = settings.raw[k][n].toLocaleString(LOCALE); }
  for (const u of $('settings').querySelectorAll('.unit')) u.textContent = SYMBOL[settings.currency];
  const put = (id, v) => { if ($(id) !== document.activeElement) $(id).value = v; }; // yazılmakta olan kutuya dokunulmaz
  for (const k of ['turn', 'mill']) put('pace_' + k, num(settings.pace[k]));
  put('setProfit', num(settings.profit));
  put('setVat', num(settings.vat));
  $('gain_spread').checked = !settings.gainRow; // kâr müşteriye ayrı satırda mı gösterilsin; seçilmediyse gizli kalır
  $('gain_row').checked = settings.gainRow;
  for (const k of FIRM) put('firm_' + k, settings.firm[k] || '');
  $('logoShow').hidden = $('logoDrop').hidden = !settings.logo;
  if (settings.logo) $('logoShow').src = 'data:image/jpeg;base64,' + settings.logo.data;
  $('logoPick').textContent = settings.logo ? t('Logoyu değiştir') : t('Logo seç');
}
// Hesap için eksik olan fiyat kutuları kırmızı durur, fiyat yazılınca düzelir.
let needed = new Set();
const lack = (i, v) => { const on = needed.has(i.dataset.price) && !(v > 0); i.classList.toggle('lack', on); i.placeholder = on ? t('Eksik') : ''; if (on) i.setAttribute('aria-invalid', true); else i.removeAttribute('aria-invalid'); return on; };
function lacks() { const n = $('settings').querySelectorAll('.lack').length; $('setLack').hidden = !n; $('setLack').textContent = t('{n} eksik fiyat, sıradakine git', { n }); }
const centre = i => { const box = $('settings'), a = i.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += (a.top + a.bottom - b.top - b.bottom - box.querySelector('header').offsetHeight + $('setLack').offsetHeight) / 2; };
// Sıradaki eksik: son gidilenden sonraki, sonda ilk eksik.
let last = null;
$('setLack').onclick = () => { const all = [...$('settings').querySelectorAll('.lack')], i = all.find(x => last && last.compareDocumentPosition(x) & 4) || all[0]; if (!i) return; last = i; centre(i); i.focus({ preventScroll: true }); };
// at: açılınca görünecek bölüm; ilgili ekranlardan doğrudan oraya gelinir. need: eksik fiyatlar (data-price adları); ilk eksik kutu ekranın ortasına gelir.
export function openSettings(at = 'setGeneral', need = []) {
  needed = new Set(need);
  if ($('settings').hidden) before = { settings: JSON.stringify(settings), language: language() };
  $('settings').hidden = false;
  $('logoNote').textContent = '';
  showSettings();
  $('settings').scrollTop = 0;
  if (at !== 'setGeneral') $('settings').scrollTop = $(at).offsetTop - $('settings').querySelector('header').offsetHeight + 12;
  const first = $('settings').querySelector('.lack');
  last = null;
  if (first) centre(first);
  $('settingsSave').focus({ preventScroll: true });
}
// Değişiklikler Kaydet'e basılana kadar yalnız ekranda durur; Kapat, açılıştaki duruma döndürür.
let before = null;
const kept = () => showSettings();
$('settingsSave').onclick = () => {
  document.activeElement?.blur(); // yazılmakta olan kutu da kaydedilsin
  if ($('own_steel').value.trim() && !addSteel()) return;
  if ($('own_material').value.trim() && !addStuff()) return;
  for (const what of ['heat', 'coat']) { const box = $('own_' + what); if (box.value.trim() && addKind(what, box.value)) box.value = ''; }
  const forget = !settings.recent && JSON.parse(before.settings).recent;
  if (!save()) { showSettings(); $('logoNote').textContent = t('Depolama alanı yetersiz, ayarlar kaydedilemedi.'); return $('logoNote').scrollIntoView({ block: 'center' }); }
  $('settings').hidden = true;
  if (forget) app.forget();
  app.changed();
};
$('settingsClose').onclick = () => {
  document.activeElement?.blur();
  $('settings').hidden = true;
  Object.assign(settings, JSON.parse(before.settings));
  for (const what of ['material', 'density', 'soft', 'heat', 'coat', 'steel']) $('own_' + what).value = '';
  $('steel_price').value = $('own_note').textContent = $('steel_note').textContent = '';
  $('steel_mild').checked = false;
  applyTheme();
  app.language(before.language);
  app.changed();
};
$('setTabs').onclick = e => { const { at } = e.target.dataset; if (at) $('settings').scrollTo({ top: $(at).offsetTop - $('settings').querySelector('header').offsetHeight, behavior: 'smooth' }); };
$('setTheme').onclick = e => { const { theme } = e.target.dataset; if (theme !== undefined) { settings.theme = theme; applyTheme(); kept(); } };
$('setCurrency').onclick = e => { const { currency } = e.target.dataset; if (currency) { settings.currency = currency; kept(); } };
$('setRecent').onchange = e => { settings.recent = e.target.checked; kept(); };
$('settings').addEventListener('click', e => {
  const { weigh, drop, name, add } = e.target.dataset;
  if (weigh) { settings.weighed = settings.weighed.includes(weigh) ? settings.weighed.filter(n => n !== weigh) : [...settings.weighed, weigh]; e.target.blur(); kept(); }
  if (drop === 'material') delete settings.stuff[name];
  if (drop) { settings.own[drop] = settings.own[drop].filter(n => n !== name); e.target.blur(); kept(); }
  if (add === 'steel') addSteel(); else if (add === 'material') addStuff(); else if (add) addOwn(add);
});
// Kendi malzemesi: ad, yoğunluk ve sertlik birlikte girilir. Eksikse o kutuya döner.
function addStuff() {
  const box = $('own_material'), density = amount($('own_density').value), soft = $('own_soft').value, has = density > 0 && density < 100;
  const lack = !box.value.trim() ? [box, t('Malzeme adını girin.')] : !has ? [$('own_density'), t('Yoğunluğu g/cm³ olarak girin (ör. titanyum: {n}).', { n: 4.43 })] : !soft ? [$('own_soft'), t('Sertlik grubunu seçin.')] : null;
  const name = !lack && addMaterial(box.value, density, soft === '1');
  $('own_note').textContent = lack ? lack[1] : name ? '' : t('En fazla 20 malzeme eklenebilir.');
  if (!name) { (lack ? lack[0] : box).focus(); return false; }
  if (settings.stuff[name]) settings.stuff[name] = { density, soft: soft === '1' }; // aynı ad yeniden yazılırsa bilgisi güncellenir
  for (const id of ['own_material', 'own_density', 'own_soft']) $(id).value = '';
  showSettings();
  $(`price_material_${name}`)?.focus();
  return true;
}
// Kendi çelik tipi: ad yeterlidir; yoğunluk çelikten gelir, işleme süresi takım çeliği gibi, işaretlenirse yapı ve ıslah çeliği gibi hesaplanır.
const STEEL_DENSITY = 7.85;
function addSteel() {
  const box = $('own_steel'), density = amount($('steel_density').value), has = density > 0 && density < 100, price = amount($('steel_price').value);
  const wrong = !box.value.trim() ? [box, t('Çelik tipi adını girin.')] : !has ? [$('steel_density'), t('Yoğunluğu g/cm³ olarak girin (ör. titanyum: {n}).', { n: 4.43 })] : null;
  const known = !wrong && READY.some(([n]) => [n, t(n)].some(s => s.toLowerCase() === box.value.trim().toLowerCase())), name = !wrong && !known && addMaterial(box.value, density, false);
  $('steel_note').textContent = wrong ? wrong[1] : known ? t('Bu malzeme listede var. Fiyatını yukarıdan girin.') : name ? '' : t('En fazla 20 malzeme eklenebilir.');
  if (!name) { (wrong ? wrong[0] : box).focus(); return false; }
  settings.stuff[name] = { density, soft: false, ...($('steel_mild').checked && { mild: true }) };
  if (price > 0) ((settings.prices[settings.currency] ||= EMPTY()).material ||= {})[name] = price;
  box.value = $('steel_price').value = '';
  $('steel_mild').checked = false;
  document.activeElement?.blur();
  showSettings();
  if (!(price > 0)) $(`price_material_${name}`)?.focus();
  return true;
}
function addOwn(what) {
  const box = $('own_' + what), name = addKind(what, box.value);
  if (!name) return box.focus();
  box.value = '';
  kept();
  $(`price_${what}_${name}`)?.focus();
}
for (const what of ['heat', 'coat']) $('own_' + what).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addOwn(what); } };
$('settings').addEventListener('change', e => {
  const { price, raw } = e.target.dataset, v = amount(e.target.value), id = e.target.id;
  if (price) {
    const [a, ...rest] = price.split('/'), b = rest.join('/'), all = settings.prices[settings.currency] ||= EMPTY();
    if (b) (all[a] ||= {})[b] = v; else all[a] = v;
  } else if (raw) { const [k, n] = raw.split('/'); if (v !== null && v < 1000) settings.raw[k][n] = v; }
  else if (id === 'setProfit') settings.profit = v || 0;
  else if (id.startsWith('pace_')) settings.pace[id.slice(5)] = v >= 10 && v <= 1000 ? v : 100;
  else if (id === 'gain_spread' || id === 'gain_row') settings.gainRow = (id === 'gain_row') === e.target.checked;
  else if (id === 'setVat') settings.vat = v || 0;
  else if (id.startsWith('firm_')) settings.firm[id.slice(5)] = e.target.value.trim().slice(0, 160);
  else return;
  kept();
});
$('settings').addEventListener('input', e => { if (e.target.dataset.price) { lack(e.target, amount(e.target.value)); lacks(); } });
$('logoPick').onclick = () => $('logoFile').click();
$('logoDrop').onclick = () => { settings.logo = null; $('logoNote').textContent = ''; kept(); };
$('logoFile').onchange = async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  $('logoNote').textContent = '';
  try { settings.logo = await readLogo(file); kept(); }
  catch (err) { console.warn('logo', err); $('logoNote').textContent = t('Görsel açılamadı. PNG veya JPEG dosyası seçin.'); }
};
applyTheme();
