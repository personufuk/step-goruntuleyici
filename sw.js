// İnternetsiz kullanım: sayfanın dosyalarını cihazda saklar.
// Büyük okuyucu dosyasını (.wasm) worker.js kendi önbelleğinde tutar.
const CACHE = 'step-sayfa-37';
const FILES = ['./', './app.js?v=38', './worker.js?v=26', './bol.js?v=1', './tek.js?v=1', './geri.js?v=2', './satir.js?v=2', './secim.js?v=2', './tani.js?v=2', './baglama.js?v=1', './tasi.js?v=4', './dil.js?v=19', './yon.js?v=3', './olcu.js?v=7', './yuzey.js?v=1', './kesit.js?v=2', './ayir.js?v=2', './cizim.js?v=22', './paylas.js?v=15', './uygulama.js?v=14', './agirlik.js?v=21', './liste.js?v=21', './excel.js?v=4', './notlar.js?v=20', './teklif.js?v=12', './sure.js?v=8', './kaydet.js?v=11', './son.js?v=1', './ayar.js?v=11', './resim.js?v=21', './resim-yazi.js?v=2', './resim-worker.js?v=21', './antet.css?v=14', './vendor/sofia-latin.woff2', './vendor/sofia-latin-ext.woff2', './site.webmanifest', './gizlilik.html', './simge-180.png', './simge-192.png',
  './vendor/three-LICENSE.txt', './vendor/liberation-OFL.txt', './vendor/sofia-OFL.txt', './vendor/occt/LICENSE_LGPL_21.txt', './vendor/occt/OCCT_LGPL_EXCEPTION.txt', './vendor/occt/SOURCE.txt', './vendor/occt/LICENSE-MIT.txt', './vendor/occt/LICENSE_RAPIDJSON.txt',
  './vendor/three.module.min.js', './vendor/three.core.min.js',
  ...['index', 'occt-wasm', 'png', 'svg', 'types', 'views', 'xcaf-document', 'font5x7'].map(f => `./vendor/occt/${f}.js`)];

addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => skipWaiting()));
});
addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('step-sayfa-') && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim()));
});
addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.wasm')) return;
  e.respondWith(e.request.mode === 'navigate' && !/(\.txt|gizlilik\.html)$/.test(url.pathname) ? page() : file(e.request));
});
// Sayfa: internet varsa en yenisi, yoksa ya da 4 saniyede gelmezse saklanan.
async function page() {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  const fresh = fetch('./', { cache: 'no-cache' }).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
  if (!saved) return fresh;
  const late = new Promise(done => setTimeout(done, 4000, saved));
  return Promise.race([fresh.then(r => r.ok ? r : saved, () => saved), late]);
}
// Diğer dosyalar sürüm numaralıdır: saklanan varsa o kullanılır.
async function file(request) {
  const cache = await caches.open(CACHE), saved = await cache.match(request);
  if (saved) return saved;
  const r = await fetch(request);
  if (r.ok) cache.put(request, r.clone());
  return r;
}
