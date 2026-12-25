// Dil: ekrandaki ve PDF'lerdeki bütün yazılar. Anahtar Türkçe yazının kendisidir, karşısı İngilizcesidir.
// Seçilen dil cihazda saklanır; seçilmediyse cihazın dili Türkçeyse Türkçe, değilse İngilizce açılır.
// {n} yerine değer gelir. İki seçenekli karşılıklarda ilki n = 1 içindir. # işaretinden sonrası yalnız anahtarı ayırır, yazılmaz.
const EN = {
  // araç çubuğu ve başlangıç
  'CADStep: STEP 3D Viewer': 'CADStep: STEP 3D Viewer',
  'Telefonda STEP (.stp, .step) dosyası açan 3B CAD görüntüleyici. Dosya cihazdan seçilir; model parmakla döndürülür, yakınlaştırılır; mesafe, çap ve açı ölçülür. Tam ekran model alanı, altta araç çubuğu. 3D STEP viewer, CAD viewer.': '3D CAD viewer that opens STEP files (.stp, .step) on a phone. Rotate, zoom, and measure distances, diameters and angles.',
  '3B model. Tek parmakla döndür, iki parmakla yakınlaştır ve kaydır. Ölç açıkken dokunarak seç.': '3D model. Rotate with one finger, zoom and pan with two. Tap to select while measuring.',
  'Telefonundaki .stp veya .step dosyalarını aç. Dosyalar cihazında kalır, hiçbir yere yüklenmez.': 'Open .stp or .step files on your phone. Files stay on your device and are never uploaded.',
  'STEP dosyası aç': 'Open STEP file', 'İnternetsiz kullanıma hazır': 'Ready for offline use',
  'Araçlar': 'Tools', 'Aç': 'Open', 'Parçalar': 'Parts', 'Ölç': 'Measure', 'Sığdır': 'Fit', 'Görünüş': 'View', 'Bilgi': 'Info',
  'Vazgeç': 'Cancel', 'Tamam': 'OK', 'Kapat': 'Close', 'Bitti': 'Done', 'Geri al': 'Undo', 'Sil': 'Delete', 'Temizle': 'Clear', 'Ekle': 'Add',

  'Dil': 'Language', 'Yasal bilgiler ve lisanslar': 'Legal information and licenses',
  '© 2026 personufuk. Tüm hakları saklıdır. Bu yazılımın yapımı ve geliştirilmesi personufuk’a aittir ve 5846 sayılı Fikir ve Sanat Eserleri Kanunu kapsamında korunur. Yazılı izin olmadan kopyalanamaz, değiştirilemez ve dağıtılamaz.': '© 2026 personufuk. All rights reserved. This software was created and developed by personufuk and is protected under Turkish Law No. 5846 on Intellectual and Artistic Works. It may not be copied, modified or distributed without written permission.',
  'Açık kaynak bileşenler kendi lisanslarına tabidir. Open CASCADE Technology © Open Cascade, LGPL 2.1.': 'Open source components are subject to their own licenses. Open CASCADE Technology © Open Cascade, LGPL 2.1.',

  // dosya açma
  'Dosya aç': 'Open file', 'Yanına ekle': 'Add to view', 'Açık olan kalır, yeni dosya onunla birlikte görünür': 'Keeps the open file and shows the new one with it',
  'Yerine aç': 'Replace', 'Açık olan kapanır, yalnız yeni dosya görünür': 'Closes the open file and shows only the new one',
  'Eklenecek STEP dosyalarını seç': 'Choose STEP files to add', 'STEP dosyası seç': 'Choose a STEP file',
  'Okuyucu hazırlanıyor': 'Preparing reader', 'İlk açılışta indirilir: %{n}': 'Downloaded on first use: {n}%',
  'Dosya okunuyor': 'Reading file', '{mb} MB, {s} sn': '{mb} MB, {s} s', 'Parçalar çiziliyor': 'Drawing parts',
  '{sira}. dosya (toplam {n}): {is}': 'File {sira} of {n}: {is}',
  '3B görüntü açılamadı': 'Can’t show 3D view', 'Bu tarayıcı WebGL desteklemiyor ya da kapalı. Safari veya Chrome’un güncel sürümünü dene.': 'WebGL is off or not supported in this browser. Try the latest Safari or Chrome.',
  'Okuyucu başlatılamadı. İnternet bağlantını kontrol edip yeniden dene. iPhone’da iOS 17.2 veya üstü gerekir.': 'The reader could not start. Check your internet connection and try again. iPhone needs iOS 17.2 or later.',
  '“{ad}” açılamadı. Dosya bozuk, eksik ya da bu telefon için fazla büyük olabilir.': 'Could not open “{ad}”. The file may be damaged, incomplete or too large for this phone.',
  '“{ad}” bir STEP dosyası değil. Uzantısı .stp veya .step olan bir dosya seç.': '“{ad}” is not a STEP file. Choose a .stp or .step file.',
  '“{ad}” okunamadı. Dosya iCloud veya Drive’daysa önce telefona indir, sonra yeniden dene.': 'Could not read “{ad}”. If it is in iCloud or Drive, download it to your phone first.',
  '“{ad}” okunamadı.': 'Could not read “{ad}”.', '“{ad}” içinde gösterilecek parça yok.': 'No parts to show in “{ad}”.',
  '“{ad}” içindeki {n} parça çizilemedi, diğerleri açık.': ['{n} part in “{ad}” could not be drawn. The rest are open.', '{n} parts in “{ad}” could not be drawn. The rest are open.'],
  'Telefonun belleği “{ad}” için yetmedi, sayfa yeniden başladı. Açık diğer uygulamaları ve sekmeleri kapatıp yalnız bu dosyayı açmayı dene.': 'Your phone ran out of memory for “{ad}” and the page restarted. Close other apps and tabs, then try opening only this file.',
  'Dosya açılamadı': 'Could not open file', 'Bazı şeyler açılamadı': 'Some items could not be opened',

  // Android uygulaması
  'Dosyayı gönder': 'Send file', 'Paylaş': 'Share', 'WhatsApp, e-posta ve diğer uygulamalar': 'WhatsApp, email and other apps', 'Telefona kaydet': 'Save to phone', 'Klasörü sen seçersin': 'You choose the folder',
  'Aç#dosya': 'Open', 'Telefondaki bir uygulamada görüntüle': 'View in an app on this phone', 'Lisans metni': 'License text',
  'Dosya hazırlanamadı. Telefonda boş yer kalmamış olabilir.': 'Could not prepare the file. The phone may be out of storage.', 'Dosya kaydedildi.': 'File saved.', 'Dosya kaydedilemedi. Başka bir klasör seçip yeniden dene.': 'Could not save the file. Choose another folder and try again.',
  'Bu dosyayı açabilen bir uygulama yok. Paylaş ya da telefona kaydet.': 'No app can open this file. Share it or save it to the phone.',
  'Model kapandı': 'Model closed', 'Android belleği boşaltmak için modeli kapattı. Dosyayı yeniden aç.': 'Android closed the model to free memory. Open the file again.',
  'Okuyucu başlatılamadı. Uygulamayı kapatıp yeniden aç. Düzelmezse Play Store’dan “Android System WebView”i güncelle.': 'The reader could not start. Close and reopen the app. If that does not help, update “Android System WebView” in the Play Store.',

  // bilgi
  'Model bilgisi': 'Model info', 'Dosya#adet': 'Files', 'Dış ölçü': 'Overall size', 'Dosya türü': 'File type', 'Dış ölçü (yaklaşık)': 'Overall size (approx.)', 'Parça': 'Parts',
  'Dosya boyutu': 'File size', 'Açılış süresi': 'Open time', 'Son açılış süresi': 'Last open time', 'Okuma / çizim': 'Read / draw', 'Üçgen': 'Triangles', '{n} sn': '{n} s', 'Ağırlık hesapla': 'Calculate weight',

  // görünüşler ve kesit
  'Görünüşler': 'Views', 'İzometrik': 'Isometric', 'Ters izo': 'Rear iso', 'Ön': 'Front', 'Arka': 'Back', 'Üst': 'Top', 'Alt': 'Bottom', 'Sağ': 'Right', 'Sol': 'Left',
  'Kesit al': 'Section view', 'Teknik resim': 'Drawing', 'Not ekle': 'Add note', 'Notlar ({n})': 'Notes ({n})', 'Kenar çizgilerini gizle': 'Hide edges', 'Kenar çizgilerini göster': 'Show edges',
  'Kesit': 'Section view', 'Paneli gizle': 'Hide panel', 'Kesiti kapat': 'Turn off', 'Kesme yönü': 'Cut direction', 'Ters çevir': 'Flip', 'Konum': 'Position', 'Kesit açık ·': 'Section on ·', 'Ayarla': 'Adjust',

  // ölçü
  'Ölçü': 'Measure', 'Neyi seçeceksin': 'Selection filter', 'Otomatik': 'Auto', 'Nokta': 'Point', 'Kenar': 'Edge', 'Yüzey': 'Face',
  'Bir nokta, kenar, delik ya da yüzeye dokun.': 'Tap a point, edge, hole or face.', 'Mesafe veya açı için ikinci yere dokun.': 'Tap a second place for distance or angle.', 'Ölçülüyor…': 'Measuring…',
  'Modelin üstüne dokun.': 'Tap the model.', 'Burada köşe noktası yok. Biraz yakınlaştırıp yeniden dene.': 'No vertex here. Zoom in and try again.', 'Burada kenar yok. Biraz yakınlaştırıp yeniden dene.': 'No edge here. Zoom in and try again.',
  'Burası kesit yüzeyi. Ölçü için parçanın kendi kenarına, köşesine ya da yüzeyine dokun.': 'This is the cut surface. Tap an edge, vertex or face of the part itself.',
  'Bu seçim ölçülemedi. Başka bir yer seç.': 'Could not measure this. Select another place.',
  'Bu ölçü dosyaların hizalanmış konumuna göredir.': 'Measured with the files in their aligned position.', 'Dosyalar yan yana dizili. Bu ölçü orijinal konumlarına göredir.': 'Files are shown side by side. Measured in their original positions.',
  '{ad} (yaklaşık)': '{ad} (approx.)',
  'Çap': 'Diameter', 'Yarıçap': 'Radius', 'Delik çapı': 'Hole diameter', 'Dış çap': 'Outside diameter', 'İç radyüs': 'Inside radius', 'Dış radyüs': 'Outside radius',
  'Alan': 'Area', 'Uzunluk': 'Length', 'Daire': 'Circle', 'Yay': 'Arc', 'Çevre': 'Circumference', 'Yay uzunluğu': 'Arc length', 'Yay açısı': 'Arc angle', 'Eğri': 'Curve',
  'Düz yüzey': 'Planar face', 'Silindir': 'Cylinder', 'Eksen boyunca': 'Axial length', 'Koni': 'Cone', 'Koni açısı': 'Included angle', 'Büyük çap': 'Large diameter', 'Küçük çap': 'Small diameter',
  'Küre': 'Sphere', 'Halka yüzey': 'Torus', 'Kesit yarıçapı': 'Minor radius', 'Halka çapı': 'Major diameter', 'Serbest yüzey': 'Freeform surface', 'X': 'X', 'Y': 'Y', 'Z': 'Z',
  'En kısa mesafe': 'Minimum distance', 'X farkı': 'Delta X', 'Y farkı': 'Delta Y', 'Z farkı': 'Delta Z', 'Mesafe': 'Distance', 'Merkez mesafesi': 'Center distance', 'Merkezler arası': 'Center distance',
  'Dik mesafe': 'Perpendicular distance', 'Eksene mesafe': 'Distance to axis', 'Merkeze mesafe': 'Distance to center', 'Yüzeyler arası': 'Between faces', 'Kenarlar arası': 'Between edges', 'Eksenler arası': 'Between axes',
  'Açı': 'Angle', 'Bütünler açı': 'Supplementary angle', 'Eksenden yüzeye': 'Axis to face', 'Eksen ile açı': 'Angle to axis', 'Eksen yönünde': 'Along axis', 'Eksenler arası açı': 'Angle between axes',

  // parçalar, renk
  'Hepsini göster': 'Show all', '{n} parça': ['{n} part', '{n} parts'], '{n} gövde': ['{n} body', '{n} bodies'], '{n} gizli': '{n} hidden',
  'Parça gizli': 'Part hidden', 'Tüm parçalar gizli': 'All parts hidden', '{n} parça gizli': ['{n} part hidden', '{n} parts hidden'], '{n} gövde gizli': ['{n} body hidden', '{n} bodies hidden'], '{n} dosya': ['{n} file', '{n} files'],
  'Adsız parça': 'Unnamed part', 'Adsız parça {n}': 'Unnamed part {n}', 'Gövde {n}': 'Body {n}', '{ad}: alt parçalar': '{ad}: subparts', '{ad}: gizle': '{ad}: hide', '{ad}: göster': '{ad}: show',
  '{ad}: renk ve saydamlık': '{ad}: color and transparency', '{ad}: kapat': '{ad}: close file', 'Yalnız {ad}': 'Only {ad}', 'Yalnız': 'Only', 'Seçilen parça': 'Selected part', 'Gizlenen parça': 'Hidden part', 'Gizle': 'Hide', 'Göster': 'Show',
  'Parçaları ayır': 'Explode parts', 'Birleştir': 'Reassemble', 'Birleşik': 'Assembled', 'Uzaklık': 'Distance', 'Parçalar ayrık ·': 'Parts apart ·',
  'Parçalar ayrık. Bu ölçü birleşik haldeki yerlerine göredir.': 'Parts are apart. This measurement uses their assembled positions.',
  'Renk ve saydamlık': 'Color and transparency', 'Renk': 'Color', 'Saydamlık': 'Transparency', 'Opak': 'Opaque', 'Yarı saydam': 'Translucent', 'Çok saydam': 'Transparent', 'Orijinal renk': 'Original color',
  'Açık gri': 'Light gray', 'Koyu gri': 'Dark gray', 'Sarı': 'Yellow', 'Turuncu': 'Orange', 'Kahverengi': 'Brown', 'Açık yeşil': 'Light green', 'Yeşil': 'Green', 'Turkuaz': 'Turquoise',

  // yerleşim ve hizalama
  'Dosyaların yerleşimi': 'File layout', 'Orijinal konum': 'Original position', 'Yan yana diz': 'Side by side', 'Merkezleri çakıştır': 'Align centers', 'Noktadan hizala': 'Align by point',
  'Açık {n} farklı STEP dosyası {yer}': '{n} open STEP files, {yer}', 'orijinal konumunda': 'in original position', 'yan yana dizili': 'side by side', 'merkezleri çakışık': 'centers aligned', 'noktadan hizalı': 'aligned by point',
  'Önce yerinde kalacak dosyada bir delik, yüzey ya da köşeye dokun.': 'First tap a hole, face or vertex on the file that stays in place.', 'Şimdi diğer dosyada aynı yere dokun. O dosya ilkinin üstüne oturur.': 'Now tap the same place on the other file. It moves onto the first.',
  'Yerinde kalacak dosyadaki seçim değişti. Şimdi diğer dosyada aynı yere dokun.': 'Selection changed on the file that stays. Now tap the same place on the other file.',
  'Burası kesit yüzeyi. Parçanın kendi deliğine ya da yüzeyine dokun.': 'This is the cut surface. Tap a hole or face of the part itself.',
  'Bu ikisi birbirine oturmuyor. Diğer dosyada aynı türden bir yer seç: delikse delik, düz yüzeyse düz yüzey.': 'These two do not match. Select the same type on the other file: hole to hole, planar face to planar face.',
  'Hizalandı. Bitti’ye dokun ya da başka bir yerden yeniden hizala.': 'Aligned. Tap Done, or align again from another place.',

  // ağırlık
  'Ağırlık ve hacim': 'Weight and volume', 'Tümü': 'All', 'Malzeme': 'Material', 'Yoğunluk': 'Density', 'Malzeme seç': 'Select material', 'Hacim': 'Volume', 'Yüzey alanı': 'Surface area', 'Karışık': 'Mixed',
  'Çelik': 'Steel', 'Paslanmaz': 'Stainless', 'Alüminyum': 'Aluminum', 'Bronz': 'Bronze', 'Pirinç': 'Brass', 'Dökme demir': 'Cast iron', 'Delrin': 'Delrin', 'Polyamid': 'Polyamide',
  'Aynı parçadan {n} adet': '{n} identical parts', 'Kesin değer hesaplanıyor.': 'Calculating exact value.', 'Kesin değer hesaplanıyor: {biten} / {toplam}.': 'Calculating exact values: {biten} / {toplam}.',
  '{n} gövdenin malzemesi seçilmedi, ağırlığa katılmadı.': ['{n} body has no material and is not in the weight.', '{n} bodies have no material and are not in the weight.'],
  'Bu parça kapalı bir gövde değil, hacmi hesaplanamaz.': 'This part is not a closed solid, so it has no volume.',
  '{n} gövde kapalı değil, hesaba katılmadı.': ['{n} body is not closed and is not included.', '{n} bodies are not closed and are not included.'],
  'Tek parça için modelde ona dokun.': 'Tap a part on the model to see it alone.', 'Seçili grup': 'Selected group', 'Tüm model, {sayim}': 'Whole model, {sayim}', 'Görünen: {sayim}': 'Visible: {sayim}',

  // notlar
  'Not ve işaretleme': 'Notes and markup', 'Notlar': 'Notes', 'Araç': 'Tool', 'Döndür': 'Rotate', 'Ok': 'Arrow', 'Yazı': 'Text', 'Resim olarak paylaş': 'Share as image', 'Not yazısı': 'Note text', 'Notunu yaz': 'Type your note',
  'Önce modeli istediğin gibi çevir, sonra Ok, Yazı ya da Ölçü seç.': 'Rotate the model first, then choose Arrow, Text or Measure.', 'Parmağını sürükle: ok, parmağını kaldırdığın yeri gösterir.': 'Drag your finger. The arrow points to where you lift it.',
  'Yazının göstereceği yere dokun.': 'Tap where the text should point.', 'Bir delik, kenar ya da iki yer seç.': 'Select a hole, an edge or two places.', 'Seçili notu sürükleyerek taşıyabilirsin.': 'Drag the selected note to move it.',
  'Mesafe için ikinci yere dokun.': 'Tap a second place for distance.', 'Yanlış yeri seçtiysen başka bir yere dokun.': 'Wrong place? Tap another one.', 'Bunu ekle ya da mesafe için ikinci yere dokun.': 'Add this, or tap a second place for distance.',
  '{olcu} ekle': 'Add {olcu}', 'not#dosya': 'note',

  // teknik resim
  'Teknik resim için parça seç': 'Select a part for the drawing', 'Resmi hazırla': 'Create drawing', 'Resmini istediğin parçaya dokun.': 'Tap the part you want a drawing of.', 'Bu parçanın yüzeyi yok, resmi çizilemez. Başka bir parçaya dokun.': 'This part has no faces, so it can’t be drawn. Tap another part.',
  'Soldan': 'Left', 'Ön görünüş': 'Front view', 'Üst görünüş': 'Top view', 'Soldan görünüş': 'Left side view', 'İzometrik ({olcek})': 'Isometric ({olcek})', 'Kâğıt': 'Sheet size', 'Ölçek': 'Scale', 'Ölçek: otomatik': 'Scale: auto', 'Ölçüleri yaz': 'Dimensions', 'PDF paylaş': 'Share PDF', 'Excel paylaş': 'Share Excel',
  'Resim hazırlanıyor': 'Creating drawing', '{gorunus} ({i} / {n}), {s} sn': '{gorunus} ({i} / {n}), {s} s', 'Karmaşık parçalarda bir dakikayı geçebilir.': 'Complex parts can take over a minute.',
  'Resim hazırlanamadı': 'Could not create drawing', 'Parça bu telefon için fazla karmaşık olabilir ya da geometrisi bozuk.': 'The part may be too complex for this phone, or its geometry is damaged.',
  'Resim çizilemedi': 'Could not draw', 'Başka bir görünüş ya da kâğıt seçip yeniden dene.': 'Try another view or sheet size.', 'Bu seçim kâğıda sığmıyor': 'This does not fit on the sheet',
  'Ölçeği Otomatik yap.': 'Set the scale to auto.', 'Ölçeği Otomatik yap ya da A3 seç.': 'Set the scale to auto or choose A3.', 'Görünüş sayısını azalt.': 'Use fewer views.', 'Görünüş sayısını azalt ya da A3 seç.': 'Use fewer views or choose A3.',
  'Ölçek {olcek}': 'Scale {olcek}', 'Ölçek {olcek}, izometrik 1:2': 'Scale {olcek}, isometric 1:2', 'Ölçek {olcek}. İzometrik 1:2 sığmadı, {iso} çizildi.': 'Scale {olcek}. Isometric 1:2 did not fit, drawn at {iso}.',
  '{n} deliğin çapı yazılmadı: seçili görünüşlere eğik ya da dik duruyor.': ['{n} hole has no diameter shown: it does not face any selected view.', '{n} holes have no diameter shown: they do not face any selected view.'],
  'Parça adı': 'Part name', 'Dosya': 'File', 'Tarih': 'Date', 'Birim': 'Unit', 'Dış ölçü (X × Y × Z)': 'Overall size (X × Y × Z)', 'Not': 'Note', 'Otomatik taslak. Üretimden önce kontrol et.': 'Automatic draft. Check before production.',

  // parça listesi
  'Parça listesi': 'Parts list', 'Hangi parçalar': 'Which parts', 'Tüm liste': 'All parts', 'Yalnız malzemesi girilen': 'With material only', 'Hammadde ölçülerini ekle': 'Add raw stock sizes',
  'Toplam pay, mm': 'Total allowance, mm', 'Blok X': 'Block X', 'Blok Y': 'Block Y', 'Blok Z': 'Block Z', 'Mil çap': 'Bar dia.', 'Mil boy': 'Bar length', 'Parça ayarı': 'Part settings', 'Yoğunluk, g/cm³': 'Density, g/cm³', 'Hammadde türü': 'Stock type', 'Blok': 'Block', 'Mil': 'Round bar',
  'X payı': 'X allow.', 'Y payı': 'Y allow.', 'Z payı': 'Z allow.', 'Çap payı': 'Dia. allow.', 'Boy payı': 'Length allow.', 'Genel paya dön': 'Reset allowance',
  '{n} adet': 'Qty {n}', 'hacim yok': 'no volume', 'Hammadde: {olcu} mm': 'Stock: {olcu} mm', 'özel pay': 'custom', 'Malzemesi girilmiş parça yok. “Tüm liste”de bir parçaya dokunup malzemesini seç.': 'No parts with a material. Tap a part in “All parts” and select its material.',
  'Kesin ölçüler hesaplanıyor: {biten} / {toplam}.': 'Calculating exact sizes: {biten} / {toplam}.', 'Ölçüler hazır. Kesin ağırlıklar hesaplanıyor: {biten} / {toplam}.': 'Sizes are ready. Calculating exact weights: {biten} / {toplam}.', '{cesit} çeşit, {adet} adet': '{cesit} unique, {adet} total', 'hammadde {kg} kg': 'stock {kg} kg',
  '{parca} mm parça için en az {ham} mm': 'Min. {ham} mm for a {parca} mm part', 'Eğik modellenmiş parça düz çizildi.': 'The part is modeled at an angle and is drawn straight.', 'Yönü kesin bulunamadı, dış ölçü parçayı saran en küçük kutudur.': 'Orientation unclear. Overall size is the smallest box around the part.',
  'No': 'No.', 'Adet': 'Qty', 'Dış ölçü (mm)\nX × Y × Z ya da Ø × boy': 'Overall size (mm)\nX × Y × Z or Ø × length', 'Ağırlık\n(kg / adet)': 'Weight\n(kg / pc)', 'Toplam\nağırlık (kg)': 'Total\nweight (kg)', 'Yüzey alanı\n(cm² / adet)': 'Surface area\n(cm² / pc)', 'Hacim\n(cm³ / adet)': 'Volume\n(cm³ / pc)',
  'Min. hammadde\nölçüsü (mm)': 'Min. stock\nsize (mm)', 'Hammadde\n(kg / adet)': 'Stock\n(kg / pc)',
  'Hammadde ölçüleri minimumdur. Piyasada bu ölçü yoksa bir üst ölçü kullanılır. Hammadde ağırlığı minimum ölçüye göredir.': 'Stock sizes are minimums. If a size is not available, use the next larger one. Stock weight is based on the minimum size.',
  'Toplam ağırlık, ağırlığı bilinen {bilinen} çeşit parçayı kapsar (listede {toplam} çeşit var).': 'Total weight covers {bilinen} of {toplam} unique parts. The rest have no known weight.',
  'Otomatik hesaptır. Sipariş ve üretimden önce kontrol et.': 'Calculated automatically. Check before ordering and production.', 'yalnızca malzemesi girilen parçalar': 'only parts with a material',
  'Yoğunluk\n(g/cm³)': 'Density\n(g/cm³)', 'Tür': 'Type', 'Dış ölçü (mm)\nX ya da Ø': 'Overall (mm)\nX or Ø', 'Dış ölçü (mm)\nY ya da boy': 'Overall (mm)\nY or length', 'Dış ölçü (mm)\nZ': 'Overall (mm)\nZ',
  'Pay (mm)\nX ya da Ø': 'Allow. (mm)\nX or Ø', 'Pay (mm)\nY ya da boy': 'Allow. (mm)\nY or length', 'Pay (mm)\nZ': 'Allow. (mm)\nZ', 'Hammadde (mm)\nX ya da Ø': 'Stock (mm)\nX or Ø', 'Hammadde (mm)\nY ya da boy': 'Stock (mm)\nY or length', 'Hammadde (mm)\nZ': 'Stock (mm)\nZ',
  'Hammadde\nhacmi (cm³)': 'Stock\nvolume (cm³)', 'Hammadde\nalanı (cm²)': 'Stock\narea (cm²)', 'Toplam\nhammadde (kg)': 'Total\nstock (kg)',
  'Mavi değerleri değiştirebilirsin, ağırlıklar ve toplamlar kendiliğinden yeniden hesaplanır.': 'You can change the values in blue. Weights and totals recalculate automatically.',
  'Hammadde ölçüsü, dış ölçü ile payın toplamıdır. Üstüne doğrudan başka bir ölçü de yazabilirsin.': 'Stock size is overall size plus allowance. You can also type another size over it.',
  'Parçanın hacmi ve yüzey alanı modelden alınır, dış ölçü değişince yeniden hesaplanmaz.': 'Part volume and surface area come from the model and do not recalculate when the overall size changes.',
  '{ad} (No {no})': '{ad} (No. {no})', 'Kapalı gövde olmayan parçalar, hacim ve ağırlıkları hesaplanamaz: {adlar}.': 'Parts that are not closed solids, volume and weight cannot be calculated: {adlar}.',
  '* Yönü kesin bulunamayan parçalar, dış ölçü parçayı saran en küçük kutudur: {adlar}.': '* Parts with unclear orientation, overall size is the smallest box around the part: {adlar}.',
  'Toplam': 'Total', 'Toplam hammadde {kg} kg': 'Total stock {kg} kg', 'Sayfa {i} / {n}': 'Page {i} / {n}', 'parca-listesi#dosya': 'parts-list',
};

function first() {
  try { const saved = localStorage.getItem('dil'); if (saved) return saved === 'en'; } catch {} // arka plan işlerinde ve kapalı depolamada yoktur
  return !/^tr\b/i.test(navigator.language);
}
let english = first();
export let LOCALE = english ? 'en-US' : 'tr-TR';
export const language = () => english ? 'en' : 'tr';
export function setLanguage(name) {
  english = name === 'en';
  LOCALE = english ? 'en-US' : 'tr-TR';
  try { localStorage.setItem('dil', name); } catch {}
}

export function t(key, values = {}) {
  let text = key.split('#')[0];
  if (english) {
    const found = EN[key];
    if (found === undefined) console.warn('çevirisi yok:', key);
    else text = Array.isArray(found) ? found[values.n === 1 ? 0 : 1] : found;
  }
  return text.replace(/\{(\w+)\}/g, (_, k) => typeof values[k] === 'number' ? values[k].toLocaleString(LOCALE) : values[k]);
}
// İngilizcede ay yazıyla: gün ve ayın sırası karışmasın.
export const today = () => new Date().toLocaleDateString(english ? 'en-GB' : 'tr-TR', { day: '2-digit', month: english ? 'short' : '2-digit', year: 'numeric' });

// Sayfadaki hazır yazıları seçili dile çevirir. Hangi yazının nerede olduğunu ilk çağrıda, sayfa Türkçeyken öğrenir.
let places = null;
function find() {
  const out = [[document.title, v => { document.title = v; }]], about = document.querySelector('meta[name=description]');
  out.push([about.content, v => { about.content = v; }]);
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => n.parentElement.closest('script,article') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
  while (texts.nextNode()) {
    const n = texts.currentNode, key = n.data.trim(), [before, after] = n.data.split(key || null);
    if (EN[key]) out.push([key, v => { n.data = before + v + after; }]);
  }
  for (const name of ['aria-label', 'placeholder']) for (const e of document.querySelectorAll(`[${name}]`)) { const key = e.getAttribute(name); if (EN[key]) out.push([key, v => e.setAttribute(name, v)]); }
  return out;
}
export function translatePage() {
  places ||= find();
  document.documentElement.lang = language();
  for (const [key, put] of places) put(t(key));
}
