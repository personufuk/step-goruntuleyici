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
- `vendor/`: değiştirilmeden kullanılan kütüphaneler

Yerelde denemek için: `python3 -m http.server`

## Kütüphaneler

- [occt-wasm](https://github.com/andymai/occt-wasm) / Open CASCADE Technology: derlenmiş `.wasm` LGPL-2.1 (OCCT istisnasıyla), sarmalayıcı MIT veya Apache-2.0. Lisanslar ve kaynak bilgisi `vendor/occt/` içinde.
- RapidJSON (okuyucunun içinde): MIT
- [three.js](https://threejs.org): MIT
- Liberation Sans (PDF yazı tipi): SIL OFL 1.1

## Telif hakkı

© 2026 personufuk. Tüm hakları saklıdır. Yazılı izin olmadan kopyalanamaz, değiştirilemez ve dağıtılamaz. Ayrıntılar ve İngilizcesi: [LICENSE](LICENSE). Yukarıdaki kütüphaneler bunun dışındadır ve kendi lisanslarına tabidir.

Not: `app.js`, `worker.js`, `olcu.js` ya da `kesit.js` değişince `?v=` numaralarını (`index.html`, `app.js`, `worker.js` ve `sw.js` listesinde) ve `sw.js` içindeki `CACHE` numarasını artır; yoksa telefon eski ve yeni dosyaları karıştırabilir.
