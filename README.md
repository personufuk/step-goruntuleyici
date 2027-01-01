# CADStep: STEP 3D Viewer

Telefonda ve bilgisayarda STEP (.stp, .step) dosyası açan web sayfası. Kurulum gerekmez: bağlantıyı aç, dosyanı seç.
Dosya cihazda işlenir, hiçbir sunucuya yüklenmez.

- iPhone/iPad: iOS 17.2 veya üstü, Safari
- Android: güncel Chrome (100 ve üstünde denendi) ya da `android/` klasöründeki uygulama

## Yapı

- `index.html`, `app.js`: ekran, kamera ve dokunma
- `antet.css`: görünüm (teknik resim paftası: çerçeve, antet, tarama), açık ve koyu tema
- `worker.js`: STEP okuma, arka planda çalışır
- `bol.js`: büyük montajı birkaç çekirdekte aynı anda okunacak paylara böler
- `olcu.js`: ölçü hesapları (mesafe, çap, yarıçap, açı), kesin geometriden
- `kesit.js`: kesit görünüşü (düzlemle kesme, taralı dolgu)
- `satir.js`: uzun listelerin satırlarını kaydırdıkça yazar
- `ayir.js`: patlatılmış görünüm (parçaların ayrılacağı yerler)
- `dil.js`: bütün yazılar, Türkçe ve İngilizce (açılış ekranındaki ve Bilgi'deki TR | EN düğmesi)
- `yon.js`: eğik modellenmiş parçanın kendi yönü ve gerçek dış ölçüsü
- `liste.js`, `excel.js`: parça listesi, PDF ve formüllü Excel
- `teklif.js`, `sure.js`: parça fiyatı, teklif çıktıları ve işleme süresi tahmini (kesme değerlerinin kaynakları `sure.js` içinde)
- `ayar.js`: Ayarlar ekranı (genel, birim fiyatlar, firma bilgisi ve logo), yalnız cihazda saklanır
- `baglama.js`: parçanın kaç bağlamada işleneceği (takımın girebildiği yönler)
- `tani.js`: standart parçayı (civata, Schunk, Fibro vb.) adından ve şeklinden tanıma
- `secim.js`: teklif için seçilen yüzey ve konturlardan oyuk hacmi ve kesim kalınlığı
- `geri.js`: gizleme, renk, malzeme ve teklif değişikliklerini geri alma
- `kaydet.js`: malzeme, renk, teklif vb. bilgileri STEP dosyasının sonuna yorum olarak yazar, geometriye dokunmaz
- `son.js`: son açılan 3 dosya, yalnız cihazda saklanır
- `cizim.js`, `resim.js`: teknik resim ve PDF
- `yuzey.js`: serbest yüzey olarak saklanmış düzlem, silindir ve konileri tanır
- `tools/dil-denetim.mjs`: iki dilde eksik metin denetimi, her değişiklikten sonra çalıştırılır (`node tools/dil-denetim.mjs`)
- `tasi.js`: açık dosyaların ve girilen bilgilerin geçici kopyası. Telefon sayfayı arkada kapatırsa `app.js` (`snap`, `settle`) buradan geri yükler; dosya kapatılınca kopya silinir. Dosya açılırken bellek yetmediyse sade ayrıntıyla bir kez daha denenir
- Sayfa kapanmadan yalnız okuyucunun belleği biterse `app.js` (`short`, `gone`) temiz okuyucu başlatır, açık dosyaları ona yeniden okutur
- `sw.js`: internetsiz kullanım
- `uygulama.js`: sayfa Android uygulamasının içindeyken telefonla konuşan bölüm (paylaşma, kaydetme, gelen dosya, geri tuşu); tarayıcıda çalışmaz
- `android/`: Android uygulaması. Aynı sayfayı paketin içinden açar, internet izni yoktur. `android/paketle.sh cikti.apk` ile hazırlanır, gerekenler dosyanın başında yazar
- `vendor/`: değiştirilmeden kullanılan kütüphaneler

Yerelde denemek için: `python3 -m http.server`

## Kütüphaneler

- [occt-wasm](https://github.com/andymai/occt-wasm) / Open CASCADE Technology: derlenmiş `.wasm` LGPL-2.1 (OCCT istisnasıyla), sarmalayıcı MIT veya Apache-2.0. Lisanslar ve kaynak bilgisi `vendor/occt/` içinde.
- RapidJSON (okuyucunun içinde): MIT
- [three.js](https://threejs.org): MIT
- Liberation Sans (PDF yazı tipi): SIL OFL 1.1
- Sofia Sans Semi Condensed (ekran yazı tipi): SIL OFL 1.1

## Telif hakkı

© 2026 Horizonsmith. Tüm hakları saklıdır. Yazılı izin olmadan kopyalanamaz, değiştirilemez ve dağıtılamaz. Ayrıntılar ve İngilizcesi: [LICENSE](LICENSE). Yukarıdaki kütüphaneler bunun dışındadır ve kendi lisanslarına tabidir.

Not: bir `.js` dosyası değişince `?v=` numaralarını (`index.html`, onu kullanan dosyalar ve `sw.js` listesinde) ve `sw.js` içindeki `CACHE` numarasını artır; yoksa telefon eski ve yeni dosyaları karıştırabilir.
