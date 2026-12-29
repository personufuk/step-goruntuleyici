// Dil: ekrandaki ve PDF'lerdeki bütün yazılar. Anahtar Türkçe yazının kendisidir, karşısı İngilizcesidir.
// Seçilen dil cihazda saklanır; seçilmediyse cihazın dili Türkçeyse Türkçe, değilse İngilizce açılır.
// {n} yerine değer gelir. İki seçenekli karşılıklarda ilki n = 1 içindir. # işaretinden sonrası yalnız anahtarı ayırır, yazılmaz.
const EN = {
  'Parça ara': 'Search parts', 'Bu adda parça yok.': 'No part with this name.', 'Adet teklifte değiştirildi, modelde {n}': 'Quantity changed in the quote, {n} in the model',
  'Müşteri ve teklif bilgisi': 'Customer and quote details', 'PDF ve Excel teklifinin başına yazılır. Boş bıraktıkların yazılmaz.': 'Printed at the top of the PDF and Excel quote. Empty fields are left out.',
  'Müşteri': 'Customer', 'Teklif no': 'Quote no.', 'Geçerlilik süresi': 'Valid for', 'Teslim süresi': 'Delivery time', 'Örneğin 30 gün': 'For example 30 days', 'Örneğin 3 hafta': 'For example 3 weeks',

  'Ağırlık': 'Weight', '({n} derin)': '({n} deep)', '(boydan boya)': '(through)', 'Ø{n} daire üzerinde': 'on Ø{n} circle', 'Otomatik taslak.': 'Automatic draft.', 'Üretimden önce kontrol et.': 'Check before production.',
  '{n} eğik ya da serbest biçimli cebin ölçüsü yazılmadı.': ['Size of {n} angled or free-form pocket not shown.', 'Sizes of {n} angled or free-form pockets not shown.'], 'Bazı yer ölçüleri sığmadı. Daha büyük ölçek ya da A3 seç.': 'Some position dimensions did not fit. Choose a larger scale or A3.',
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
  '“{ad}” yalnız montajın listesini taşıyor, parçalar ayrı dosyalarda: {adlar}. O dosyaları seç ya da montajı CAD programından tek STEP dosyası olarak kaydet.': '“{ad}” only holds the assembly structure; its parts are in separate files: {adlar}. Choose those files, or save the assembly from your CAD program as a single STEP file.',
  '“{ad}” için telefonun belleği yetmedi. Açık diğer uygulamaları kapatıp yalnız bu dosyayı açmayı dene.': 'This phone ran out of memory for “{ad}”. Close other apps and try opening only this file.',
  'Telefonun belleği yetmedi': 'Not enough memory',
  'Model ekranda kalır, ama ölçü alınamaz. Bilgilerini kaydet, açık diğer uygulamaları kapat ve dosyayı yeniden aç.': 'The model stays on screen, but you can’t measure. Save your data, close other apps and open the file again.',
  'Ağırlık ve parça listesi hesabının bir bölümü tamamlanamadı. Modele bakmaya ve ölçü almaya devam edebilirsin.': 'Some weight and parts list calculations could not be completed. You can keep viewing and measuring the model.',
  'Model sade açıldı': 'Opened with less detail',
  'Telefonun belleği az kaldığı için yuvarlak yüzeyler biraz köşeli görünebilir. Ölçüler bundan etkilenmez.': 'Memory was low, so round surfaces may look slightly faceted. Measurements are not affected.',
 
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
  'Model bilgisi': 'Model info', 'Dosya#adet': 'Files', 'Dış ölçü': 'Overall size', 'Dış ölçü (yaklaşık)': 'Overall size (approx.)', 'Parça': 'Parts',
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
  'Dik mesafe': 'Perpendicular distance', 'Merkezden kenara': 'Center to edge', 'Eksene mesafe': 'Distance to axis', 'Merkeze mesafe': 'Distance to center', 'Yüzeyler arası': 'Between faces', 'Kenarlar arası': 'Between edges', 'Eksenler arası': 'Between axes',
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
  'Parça adı': 'Part name', 'Dosya': 'File', 'Tarih': 'Date', 'Birim': 'Unit', 'Dış ölçü (X × Y × Z)': 'Overall size (X × Y × Z)', 'Not': 'Note',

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
  // kaydetme, son açılanlar
  'Kaydet': 'Save', 'Farklı kaydet': 'Save as', 'Dosyayı kapat': 'Close file', 'Başlangıç ekranına ve son açılanlara döner': 'Returns to the start screen and recent files', 'Son açılanlar': 'Recent files',
  'Kaydedilmemiş bilgi var': 'Unsaved changes', '“{ad}” için girdiğin bilgiler kaydedilmedi. Kapatmadan önce kaydedilsin mi?': 'The data you entered for “{ad}” is not saved. Save it before closing?',
  'Malzeme, renk, not, teklif vb. bilgiler STEP dosyasının içine yazılır. Geometri değişmez.': 'Material, color, notes, quote data, etc. are written into the STEP file. The geometry does not change.',
  'Kaldığın yer geri geldi': 'Your work is back', 'Telefon, kaydetme sırasında sayfayı yeniden başlattı. Girdiğin bilgiler duruyor. Dosyayı kaydettiğin yerde göremiyorsan yeniden kaydet.': 'The phone restarted the page while saving. The data you entered is still here. If you cannot find the saved file, save it again.',
  'Hangi dosya': 'Which file', 'Dosya adı': 'File name', 'Fiyatları ve müşteri bilgisini de yaz': 'Include prices and customer details', 'Dosyayı alan herkes birim fiyatlarını, kârını ve müşteri bilgisini görebilir': 'Anyone who gets the file can see your unit prices, profit and customer details',
  'Kaydetmeden kapat': 'Close without saving', 'Klasörü bir sonraki ekranda seçersin.': 'You choose the folder on the next screen.', 'Açılan ekranda “Dosyalar’a Kaydet”e dokun.': 'Tap “Save to Files” on the next screen.',
  'Açılan ekranda “Dosyalar’a Kaydet”e dokun. Aynı klasörü seçersen eskisinin yerine geçer.': 'Tap “Save to Files” on the next screen. Choose the same folder to replace the old file.',
  'Dosya, İndirilenler klasörüne kaydedilir.': 'The file is saved to the Downloads folder.', 'Dosya kaydedilemedi. Başka bir ad ya da klasörle yeniden dene.': 'Could not save the file. Try another name or folder.',
  '“{ad}” telefonda saklanan kopyalar arasında artık yok. Dosyayı yeniden seç.': 'The stored copy of “{ad}” is no longer on the phone. Select the file again.',

  // ayarlar
  'Ayarlar': 'Settings', 'Bölümler': 'Sections', 'Genel': 'General', 'Firma': 'Company', 'Genel ayarlar': 'General settings', 'Görünüm': 'Appearance', 'Telefona göre': 'Match phone', 'Açık renk': 'Light', 'Koyu renk': 'Dark',
  'Son açılan 3 dosyayı telefonda sakla': 'Keep the last 3 files on the phone', 'Hammadde payı, mm (parça listesi ve teklifte başlangıç değeri)': 'Stock allowance, mm (default for parts list and quotes)',
  'Teklif ayarları': 'Quote settings', 'Para birimi': 'Currency', 'Para birimi. Her birimin fiyatları ayrı tutulur, kurla çevrilmez.': 'Currency. Each currency keeps its own prices, nothing is converted.', '₺ TL': '₺ TRY', '€ Euro': '€ Euro', '$ Dolar': '$ Dollar',
  'Tezgâh saat ücreti (hazırlık, CAM, kesici takım masrafı, tesviye, ölçme/kontrol süreleri vb. dahil),': 'Machine hourly rate (including setup, CAM, tooling cost, deburring, inspection, etc.),', '/saat': '/hour', 'saat': 'h', 'Torna': 'Turning', 'Freze': 'Milling', 'Malzeme,': 'Material,', '/kg': '/kg', 'Diğer': 'Other',
  'Isıl işlem,': 'Heat treatment,', 'Kaplama,': 'Coating,', 'Fiyatı kilogramla alıyorsan satırın sonundaki birime dokun.': 'If you pay by the kilogram, tap the unit at the end of the row.', '{ad}: birimi değiştir': '{ad}: change unit',
  'Eklenecek ısıl işlem': 'Heat treatment to add', 'Başka bir ısıl işlem': 'Another heat treatment', 'Eklenecek kaplama': 'Coating to add', 'Başka bir kaplama': 'Another coating',
  'Islah': 'Quench and temper', 'Vakumda sertleştirme': 'Vacuum hardening', 'Sementasyon': 'Case hardening', 'İndüksiyon': 'Induction hardening', 'Nitrasyon': 'Nitriding', 'Gerilim giderme': 'Stress relief', 'Normalizasyon': 'Normalizing',
  'Çinko (galvaniz)': 'Zinc (galvanized)', 'Kimyasal nikel': 'Electroless nickel', 'Sert krom': 'Hard chrome', 'Siyah oksit': 'Black oxide', 'Fosfat': 'Phosphate', 'Eloksal': 'Anodizing', 'Sert eloksal': 'Hard anodizing', 'Toz boya': 'Powder coating', 'PVD (TiN)': 'PVD (TiN)',
  'Kâr ve vergi, %': 'Profit and tax, %', 'Kâr (maliyetin üstüne)': 'Profit (added to cost)', 'KDV (boşsa eklenmez)': 'VAT (not added if empty)',
  'Firma bilgisi': 'Company details', 'Girdiklerin PDF ve Excel çıktılarının başına yazılır. Boş bıraktıkların yazılmaz.': 'What you enter appears at the top of PDF and Excel files. Empty fields are left out.',
  'Logo seç': 'Select logo', 'Logoyu değiştir': 'Change logo', 'Logoyu kaldır': 'Remove logo', 'Bu resim açılamadı. PNG ya da JPEG bir resim seç.': 'Could not open this image. Select a PNG or JPEG image.',
  'Firma adı': 'Company name', 'Adres': 'Address', 'Telefon': 'Phone', 'E-posta': 'Email', 'Vergi no': 'Tax ID', 'Vergi no: {no}': 'Tax ID: {no}',
  'Ayarlar yalnız bu cihazda saklanır, hiçbir yere gönderilmez.': 'Settings are kept only on this device and are never sent anywhere.', 'Telefonda yer kalmadığı için ayarlar saklanamadı.': 'Settings could not be kept because the phone is out of space.',

  // teklif
  'Teklif': 'Quote', 'Teklif hesapla': 'Calculate quote', 'teklif#dosya': 'quote', 'Parça fiyatı': 'Part price', 'Logo ve firma bilgisi': 'Logo and company details', 'Tümünü seç': 'Select all', 'Birden çok seç': 'Select several',
  'Fiyatını istediğin parçaya dokun.': 'Tap a part to price it.', 'Aynı işlemi göreceklere dokun.': 'Tap the parts that get the same work.', '{n} çeşit parça için işlem seç': ['Choose work for {n} part type', 'Choose work for {n} part types'], '{n} çeşit parça': ['{n} part type', '{n} part types'],
  'Tornalama': 'Turning', 'Frezeleme': 'Milling', 'Isıl işlem': 'Heat treatment', 'Kaplama': 'Coating', 'Tornalama süresi, dakika': 'Turning time, minutes', 'Frezeleme süresi, dakika': 'Milling time, minutes', 'dk': 'min', 'Hesaplanana dön': 'Use estimate',
  'Isıl işlem türü': 'Heat treatment type', 'Kaplama türü': 'Coating type', 'Türünü seç': 'Select type', 'fiyat girilmemiş': 'no price', 'Hesapla': 'Calculate', 'Hepsini hesapla': 'Calculate all', 'Hesaplanıyor': 'Calculating',
  'Parça {parca} mm, hammadde {ham} mm': 'Part {parca} mm, stock {ham} mm', 'Malzeme seçilmediği için çelik sayıldı.': 'Steel is assumed because no material is selected.',
  'Bu parça kapalı bir gövde değil, süresi hesaplanamaz. Süreyi elle gir.': 'This part is not a closed solid, so time cannot be estimated. Type it in.',
  'Bu parçanın ağırlığı hesaplanamıyor.': 'The weight of this part cannot be calculated.', 'Önce malzemesini seç.': 'Select its material first.', 'Bu parçanın gövdeleri ayrı malzemeden. Tek malzeme seç.': 'The bodies of this part have different materials. Select one material.',
  '{is} için süre gir.': 'Enter a time for {is}.', 'Isıl işlem türünü seç.': 'Select the heat treatment type.', 'Kaplama türünü seç.': 'Select the coating type.', 'Birim fiyatı girilmemiş: {adlar}.': 'No unit price entered: {adlar}.', 'En az bir iş seç.': 'Select at least one process.',
  'Torna ve freze her parçanın şekline göre seçilir. Listede parçaya dokunup değiştirebilirsin.': 'Turning and milling are chosen from the shape of each part. Tap a part in the list to change them.',
  'Teklif ayarlarına git': 'Go to quote settings', 'Fiyat hesaplanamadı': 'No price yet', 'Eksik bilgi var': 'Information missing', 'Fiyat hesapla': 'Calculate price', 'Henüz fiyat hesaplanmadı.': 'No prices calculated yet.',
  'Birim {birim}, toplam {toplam}': 'Unit {birim}, total {toplam}', '{n} çeşit parçanın toplamı': ['Total for {n} part type', 'Total for {n} part types'], 'listede {n} çeşit var': 'of {n} listed', 'KDV dahil': 'incl. VAT', 'KDV': 'VAT', 'KDV %': 'VAT %',
  'Tahmini toplam': 'Estimated total', 'Tahmini toplam, KDV hariç': 'Estimated total, excl. VAT', 'Kâr': 'Profit', 'Birim fiyat': 'Unit price', 'Genel toplam': 'Grand total', 'İşlemler': 'Processes', 'Dış ölçü (mm)': 'Overall size (mm)',
  'Mavi değerleri değiştirebilirsin, toplamlar kendiliğinden yeniden hesaplanır.': 'You can change the values in blue. Totals recalculate automatically.',
  'Fiyatlar modelden otomatik hesaplanan tahmindir, yazılı onaydan sonra kesinleşir.': 'Prices are automatic estimates from the model and become final after written confirmation.',

  // geri alma, onay
  'Parça seçmedin. {malzeme}, görünen {n} parçanın hepsine atansın mı? Tek parça için Vazgeç’e, sonra modelde parçaya dokun.': 'No part is selected. Assign {malzeme} to all {n} visible parts? For a single part, tap Cancel, then tap the part on the model.', 'Hepsine ata': 'Assign to all',

  // teklif: parça üzerinde seçim ve yeni işler
  'Taşlama': 'Grinding', 'Tel erozyon': 'Wire EDM', 'Dalma erozyon': 'Sinker EDM', 'Polisaj': 'Polishing', 'Fiyatı kendim gireceğim': 'Enter my own price', 'Adet fiyatı (kâr hariç),': 'Price per piece (before profit),', 'Süre': 'Time',
  '{is} için fiyat gir.': 'Enter a price for {is}.', 'kendi fiyatın': 'your price', '{is} için yüzey seç.': 'Select faces for {is}.', 'Tel erozyon için kontur seç.': 'Select a contour for wire EDM.',
  '+ Malzeme ekle': '+ Add material', 'Eklenecek malzeme': 'Material to add', 'Başka bir malzeme': 'Another material', 'Yoğunluk, g/cm³': 'Density, g/cm³', 'Sertlik': 'Hardness', 'Sertlik seç': 'Hardness',
  'Sert (çelik gibi)': 'Hard (like steel)', 'Yumuşak (alüminyum gibi)': 'Soft (like aluminum)', 'sert': 'hard', 'yumuşak': 'soft', 'Yoğunluk ağırlığı, sertlik işleme süresini belirler.': 'Density sets the weight, hardness sets the machining time.',
  'Malzemenin adını yaz.': 'Enter the material name.', 'Yoğunluğu g/cm³ olarak yaz, örneğin titanyum için {n}.': 'Enter the density in g/cm³, for example {n} for titanium.', 'Sert mi yumuşak mı olduğunu seç.': 'Choose whether it is hard or soft.', 'En çok 20 malzeme eklenebilir.': 'You can add up to 20 materials.',
  'Bağlama ve sıfırlama ({n} × {dk} dk)': 'Clamping and zeroing ({n} × {dk} min)',
  'Parça türü': 'Part type', 'Biz işliyoruz': 'We make it', 'Standart parça': 'Standard part', 'standart parça': 'standard part', 'Satın alma': 'Purchase', 'Satın alma fiyatı (adet, kâr hariç),': 'Purchase price (each, before profit),',
  'Satın alma fiyatını {para} olarak yaz.': 'Enter the purchase price in {para}.', 'Standart parça, hesaba katılmaz': 'Standard part, not calculated', 'Standart olabilir: {ad}': 'May be standard: {ad}',
  'Seçilenlerin {n} çeşidi standart parça, hesaba katılmaz.': '{n} of the selected kinds are standard parts and are not calculated.', 'Standart parça olarak seçildi.': 'Set as a standard part.', 'Adına göre standart parça: {ad}.': 'Standard part by its name: {ad}.',
  'Süre ve işçilik hesaplanmaz. Teklife eklemek için satın alma fiyatını yaz.': 'Time and labour are not calculated. Enter the purchase price to add it to the quote.',
  'Bu parça standart gibi duruyor ({ad}). Hesaplanan süre ve fiyat seni yanıltabilir.': 'This looks like a standard part ({ad}). The calculated time and price may be misleading.',
  civata: 'screw', somun: 'nut', pul: 'washer', pim: 'pin',
  'Tornalama süresi': 'Turning time', 'Frezeleme süresi': 'Milling time', 'Kaba operasyonlar': 'Roughing', 'Finiş operasyonlar': 'Finishing', 'Delik operasyonları': 'Holes', 'Diğer (markalama, paketleme, sevkiyat vb.)': 'Other (marking, packing, shipping, etc.)', 'TOPLAM': 'TOTAL',
  'Süreler malzeme bilgisine göre kesme değerlerinden tahmin edilir. Bu tahmini bir süredir, yanılabilir. Süreyi yukarıda değiştirebilirsin.': 'Times are estimated from cutting data for the material. This is an estimate and can be wrong. You can change the time above.',
  'Bütün yüzeyler': 'All faces', 'Tüm yüzeyler': 'All faces', 'Yüzey seçilmedi': 'No faces selected', 'Kontur seçilmedi': 'No contour selected', 'Yüzey seç': 'Select faces', 'Kontur seç': 'Select contour', 'Seçimi değiştir': 'Change selection',
  '{n} yüzey seçildi': ['{n} face selected', '{n} faces selected'], 'Kontur {uzunluk} mm, kalınlık {kalinlik} mm': 'Contour {uzunluk} mm, thickness {kalinlik} mm', 'Seçim için listeden parçaya tek tek gir ya da kendi fiyatını yaz.': 'To select, open each part from the list, or enter your own price.',
  'Parçaya bak': 'View part', 'Parçayı gör': 'View part', 'Teklife geri dön': 'Back to quote', 'Teklif listesine geri dön': 'Back to quote list', 'Parça listesine geri dön': 'Back to parts list', 'Yalnız bu parça görünüyor. Parmağınla çevirebilirsin.': 'Only this part is shown. Drag to rotate it.',
  'Kalınlık, mm': 'Thickness, mm', 'Kapalı kontur': 'Closed contour', 'Tek kenar': 'Single edge', 'Burada kontur bulunamadı. Başka bir kenara dokun.': 'No contour found here. Tap another edge.',
  'Kesilecek konturun bir kenarına dokun. Kaldırmak için yeniden dokun.': 'Tap an edge of the contour to cut. Tap it again to remove it.', 'Başka kontur': 'Other contour', 'Erozyonla açılacak cebin tabanına ve bütün yan duvarlarına dokun.': 'Tap the floor and all side walls of the cavity.', 'İşlenecek yüzeylere tek tek dokun.': 'Tap each face to be machined.',
  'Kontur {uzunluk} mm × kalınlık {kalinlik} mm. Kalınlığı değiştirebilirsin.': 'Contour {uzunluk} mm × thickness {kalinlik} mm. You can change the thickness.', 'Kalınlık bulunamadı, elle yaz.': 'Thickness not found. Type it in.', 'Hacim bulunamadı. Cebin tabanıyla birlikte bütün yan duvarlarını seç.': 'No volume found. Select the floor and all side walls of the cavity.',
  'PDF ve Excel’de yalnız fiyatı hesaplanan parçalar yer alır.': 'PDF and Excel contain only the parts with a price.',
  'Diğer işler,': 'Other processes,', 'Taşlama, cm² başına': 'Grinding, per cm²', 'Tel erozyon, mm² başına (kontur × kalınlık)': 'Wire EDM, per mm² (contour × thickness)', 'Dalma erozyon, cm³ başına (oyuk hacmi)': 'Sinker EDM, per cm³ (cavity volume)', 'Polisaj, cm² başına': 'Polishing, per cm²',
  'Süre düzeltmesi, %. Hesaplanan süre senin atölyene göre kısa ya da uzun çıkıyorsa değiştir: 150 yazarsan süre yarı oranında uzar.': 'Time correction, %. Change it if the estimates are too short or too long for your shop: 150 makes times one and a half times as long.', 'Torna süresi, %': 'Turning time, %', 'Freze süresi, %': 'Milling time, %',
  'Değişiklikler Kaydet’e bastığında geçerli olur. Kapat dersen kaydedilmez.': 'Changes take effect when you tap Save. If you tap Close, they are not saved.',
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
