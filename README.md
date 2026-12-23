# STEP görüntüleyici

Telefonda ve bilgisayarda STEP (.stp, .step) dosyası açan web sayfası. Kurulum gerekmez: bağlantıyı aç, dosyanı seç.
Dosya cihazda işlenir, hiçbir sunucuya yüklenmez.

- iPhone/iPad: iOS 17.2 veya üstü, Safari
- Android: güncel Chrome

## Yapı

- `index.html`, `app.js`: ekran, kamera ve dokunma
- `worker.js`: STEP okuma, arka planda çalışır
- `olcu.js`: ölçü hesapları (mesafe, çap, yarıçap, açı), kesin geometriden
- `kesit.js`: kesit görünüşü (düzlemle kesme, taralı dolgu)
- `sw.js`: internetsiz kullanım
- `ornek-stp.txt`: örnek model (STEP). `tools/ornek-model.mjs` üretir (`npm i occt-wasm`, sonra `node tools/ornek-model.mjs`)
- `vendor/`: değiştirilmeden kullanılan kütüphaneler

Yerelde denemek için: `python3 -m http.server`

## Kütüphaneler

- [occt-wasm](https://github.com/andymai/occt-wasm) / Open CASCADE Technology: derlenmiş `.wasm` LGPL-2.1 (OCCT istisnasıyla), sarmalayıcı MIT veya Apache-2.0. Lisanslar ve kaynak bilgisi `vendor/occt/` içinde.
- [three.js](https://threejs.org): MIT

Not: `app.js`, `worker.js`, `olcu.js` ya da `kesit.js` değişince `?v=` numaralarını (`index.html`, `app.js`, `worker.js` ve `sw.js` listesinde) ve `sw.js` içindeki `CACHE` numarasını artır; yoksa telefon eski ve yeni dosyaları karıştırabilir.
