// İnternetsiz kullanım: sayfanın dosyalarını cihazda saklar.
// Büyük okuyucu dosyasını (.wasm) worker.js kendi önbelleğinde tutar.
const CACHE = 'step-sayfa-21';
const FILES = ['./', './app.js?v=24', './worker.js?v=16', './tasi.js?v=1', './dil.js?v=8', './yon.js?v=2', './olcu.js?v=5', './kesit.js?v=2', './ayir.js?v=1', './cizim.js?v=11', './paylas.js?v=4', './uygulama.js?v=3', './agirlik.js?v=10', './liste.js?v=10', './excel.js?v=1', './notlar.js?v=9', './resim.js?v=10', './resim-yazi.js?v=1', './resim-worker.js?v=10', './antet.css?v=3', './vendor/sofia-latin.woff2', './vendor/sofia-latin-ext.woff2', './site.webmanifest', './simge-180.png', './simge-192.png',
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
  e.respondWith(e.request.mode === 'navigate' && !url.pathname.endsWith('.txt') ? page() : file(e.request));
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
