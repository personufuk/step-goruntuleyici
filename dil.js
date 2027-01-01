// Dil: ekrandaki ve PDF'lerdeki bütün yazılar. Anahtar Türkçe yazının kendisidir, karşısı İngilizcesidir.
// Seçilen dil cihazda saklanır; seçilmediyse cihazın dili Türkçeyse Türkçe, değilse İngilizce açılır.
// {n} yerine değer gelir. İki seçenekli karşılıklarda ilki n = 1 içindir. # işaretinden sonrası yalnız anahtarı ayırır, yazılmaz.
const EN = {
  'Parça ara': 'Search parts', 'Eşleşen parça yok.': 'No matching parts.', 'Adet teklifte değiştirildi (modelde {n})': 'Quantity changed in the quote ({n} in the model)',
  'Müşteri ve teklif bilgisi': 'Customer and quote details', 'Teklif çıktısının başlığında yer alır. Boş alanlar gösterilmez.': 'Shown in the quote header. Empty fields are omitted.',
  'Müşteri': 'Customer', 'Teklif no': 'Quote no.', 'Geçerlilik süresi': 'Valid for', 'Teslim süresi': 'Delivery time', 'Ör. 30 gün': 'e.g. 30 days', 'Ör. 3 hafta': 'e.g. 3 weeks',

  'Ağırlık': 'Weight', '({n} derin)': '({n} deep)', '(boydan boya)': '(THRU)', 'Ø{n} daire üzerinde': 'on Ø{n} circle', 'Otomatik taslak.': 'Automatic draft.', 'Üretim öncesi doğrulayın.': 'Verify before production.',
  '{n} eğik veya serbest formlu cep ölçülendirilmedi.': ['{n} angled or free-form pocket is not dimensioned.', '{n} angled or free-form pockets are not dimensioned.'], 'Bazı konum ölçüleri sığmadı. Daha büyük ölçek veya A3 seçin.': 'Some location dimensions did not fit. Select a larger scale or A3.',
  // araç çubuğu ve başlangıç
  'CADStep: STEP 3D Viewer': 'CADStep: STEP 3D Viewer',
  'Telefonda STEP (.stp, .step) dosyası açan 3B CAD görüntüleyici. Dosya cihazdan seçilir; model parmakla döndürülür, yakınlaştırılır; mesafe, çap ve açı ölçülür. Tam ekran model alanı, altta araç çubuğu. 3D STEP viewer, CAD viewer.': '3D CAD viewer that opens STEP files (.stp, .step) on a phone. Rotate, zoom, and measure distances, diameters and angles.',
  '3B model. Tek parmakla döndürün, iki parmakla yakınlaştırıp kaydırın. Ölçüm modunda dokunarak seçin.': '3D model. Rotate with one finger, zoom and pan with two. Tap to select in measure mode.',
  '.stp ve .step dosyalarını açın. Dosyalar cihazda işlenir, sunucuya yüklenmez.': 'Open .stp and .step files. Files are processed on the device and never uploaded.',
  'STEP dosyası aç': 'Open STEP file', 'Çevrimdışı kullanıma hazır': 'Ready for offline use',
  'Araçlar': 'Tools', 'Aç': 'Open', 'Parçalar': 'Parts', 'Ölç': 'Measure', 'Sığdır': 'Fit', 'Görünüş': 'View', 'Bilgi': 'Info',
  'Vazgeç': 'Cancel', 'Tamam': 'OK', 'Kapat': 'Close', 'Bitir': 'Done', 'Geri al': 'Undo', 'Sil': 'Delete', 'Temizle': 'Clear', 'Ekle': 'Add',

  'Dil': 'Language', 'Yasal bilgiler ve lisanslar': 'Legal information and licenses',
  '© 2026 Horizonsmith. Tüm hakları saklıdır.': '© 2026 Horizonsmith. All rights reserved.', 'Gizlilik politikası': 'Privacy policy', 'Sürüm': 'Version', 'Pro, tanıtım süresince ücretsiz': 'Pro, free during the launch period', 'Yerleşim ve hizalama: Pro, tanıtım süresince ücretsiz': 'Layout and alignment: Pro, free during the launch period', 'Kaydetme: Pro, tanıtım süresince ücretsiz': 'Saving: Pro, free during the launch period', 'Malzeme, ağırlık ve hammadde: Pro, tanıtım süresince ücretsiz': 'Material, weight and raw stock: Pro, free during the launch period', 'Hammadde: Pro, tanıtım süresince ücretsiz': 'Raw stock: Pro, free during the launch period', 'PDF ve Excel çıktısı: Pro, tanıtım süresince ücretsiz': 'PDF and Excel output: Pro, free during the launch period',
  'Açık kaynak bileşenler kendi lisanslarına tabidir. Open CASCADE Technology © Open Cascade, LGPL 2.1.': 'Open source components are subject to their own licenses. Open CASCADE Technology © Open Cascade, LGPL 2.1.',

  // dosya açma
  'Dosya aç': 'Open file', 'Mevcuda ekle': 'Add to current', 'Yeni dosya, açık modelle birlikte gösterilir': 'Shows the new file together with the open model',
  'Değiştir': 'Replace', 'Açık model kapatılır, yeni dosya açılır': 'Closes the open model and opens the new file',
  'Eklenecek STEP dosyalarını seçin': 'Select STEP files to add', 'STEP dosyası seçin': 'Select a STEP file',
  'STEP modülü yükleniyor': 'Loading STEP module', 'İlk kullanımda indirilir: %{n}': 'Downloaded on first use: {n}%',
  'Dosya okunuyor': 'Reading file', '{mb} MB, {s} sn': '{mb} MB, {s} s', 'Model oluşturuluyor': 'Building model',
  'Dosya {sira}/{n}: {is}': 'File {sira}/{n}: {is}',
  '3B görünüm başlatılamadı': '3D view could not start', 'WebGL kapalı veya desteklenmiyor. Safari ya da Chrome’un güncel sürümünü kullanın.': 'WebGL is off or not supported. Use the latest Safari or Chrome.',
  'STEP modülü başlatılamadı. İnternet bağlantısını kontrol edip yeniden deneyin. iPhone için iOS 17.2 veya üstü gerekir.': 'The STEP module could not start. Check the internet connection and try again. iPhone requires iOS 17.2 or later.',
  '“{ad}” açılamadı. Dosya bozuk, eksik veya cihaz belleği için fazla büyük olabilir.': 'Could not open “{ad}”. The file may be corrupt, incomplete or too large for the device memory.',
  '“{ad}” STEP dosyası değil. .stp veya .step uzantılı bir dosya seçin.': '“{ad}” is not a STEP file. Select a .stp or .step file.',
  '“{ad}” okunamadı. Dosya iCloud veya Drive’daysa önce cihaza indirin.': 'Could not read “{ad}”. If it is in iCloud or Drive, download it to the device first.',
  '“{ad}” okunamadı.': 'Could not read “{ad}”.', '“{ad}” görüntülenebilir geometri içermiyor.': '“{ad}” contains no displayable geometry.',
  '“{ad}” yalnızca montaj yapısını içeriyor, parçalar harici dosyalarda: {adlar}. Bu dosyaları da seçin veya montajı tek STEP dosyası olarak dışa aktarın.': '“{ad}” contains only the assembly structure. Parts are in external files: {adlar}. Select those files too, or export the assembly as a single STEP file.',
  '“{ad}” için bellek yetersiz. Diğer uygulamaları kapatıp yalnızca bu dosyayı açın.': 'Not enough memory for “{ad}”. Close other apps and open only this file.',
  'Bellek yetersiz': 'Out of memory',
  'Model görüntülenir ancak ölçüm yapılamaz. Verileri kaydedin, diğer uygulamaları kapatıp dosyayı yeniden açın.': 'The model stays visible but cannot be measured. Save the data, close other apps and reopen the file.',
  'Ağırlık ve parça listesi hesabı kısmen tamamlandı. Görüntüleme ve ölçüm kullanılabilir.': 'Weight and parts list are only partly calculated. Viewing and measuring still work.',
  'Model düşük detayla açıldı': 'Opened in low detail',
  'Bellek sınırlı olduğu için eğrisel yüzeyler köşeli görünebilir. Ölçüm hassasiyeti etkilenmez.': 'Memory is limited, so curved surfaces may look faceted. Measurement accuracy is not affected.',
 
  '“{ad}”: {n} parça oluşturulamadı, diğerleri açıldı.': ['“{ad}”: {n} part could not be displayed, the rest are open.', '“{ad}”: {n} parts could not be displayed, the rest are open.'],
  '“{ad}” için bellek yetersiz kaldı, sayfa yeniden başlatıldı. Diğer uygulama ve sekmeleri kapatıp yalnızca bu dosyayı açın.': 'Out of memory for “{ad}”, the page restarted. Close other apps and tabs and open only this file.',
  'Dosya açılamadı': 'Could not open file', 'Bazı öğeler açılamadı': 'Some items could not be opened',

  // Android uygulaması
  'Dosya çıktısı': 'Export file', 'Paylaş': 'Share', 'WhatsApp, e-posta ve diğer uygulamalar': 'WhatsApp, email and other apps', 'Cihaza kaydet': 'Save to device', 'Klasör seçilerek kaydedilir': 'Choose a folder',
  'Aç#dosya': 'Open', 'Cihazdaki bir uygulamayla görüntüle': 'View in an app on this device', 'Lisans metni': 'License text',
  'Dosya oluşturulamadı. Depolama alanı yetersiz olabilir.': 'Could not create the file. Storage may be full.', 'Dosya kaydedildi.': 'File saved.', 'Dosya kaydedilemedi. Başka bir klasör seçin.': 'Could not save the file. Choose another folder.',
  'Bu dosyayı açabilen uygulama bulunamadı. Dosyayı paylaşın veya cihaza kaydedin.': 'No app can open this file. Share it or save it to the device.',
  'Model kapandı': 'Model closed', 'Android, bellek açmak için modeli kapattı. Dosyayı yeniden açın.': 'Android closed the model to free memory. Reopen the file.',
  'STEP modülü başlatılamadı. Uygulamayı yeniden açın. Sorun sürerse Play Store’dan “Android System WebView” bileşenini güncelleyin.': 'The STEP module could not start. Reopen the app. If the problem persists, update “Android System WebView” in the Play Store.',

  // bilgi
  'Model bilgisi': 'Model info', 'Dosya#adet': 'Files', 'Dış ölçü': 'Overall size', 'Dış ölçü (yaklaşık)': 'Overall size (approx.)', 'Parça': 'Parts',
  'Dosya boyutu': 'File size', 'Açılış süresi': 'Open time', 'Son açılış süresi': 'Last open time', 'Parça boyutu': 'Part size', 'Belirtilmemiş': 'Not specified', 'Malzeme: {ad}, değiştir': 'Material: {ad}, change', 'Hesaplanamadı': 'Not available', '{n} sn': '{n} s', 'Ağırlık hesapla': 'Calculate weight',

  // görünüşler ve kesit
  'Görünüşler': 'Views', 'İzometrik': 'Isometric', 'Arka izometrik': 'Rear isometric', 'Ön': 'Front', 'Arka': 'Back', 'Üst': 'Top', 'Alt': 'Bottom', 'Sağ': 'Right', 'Sol': 'Left',
  'Kesit görünüşü': 'Section view', 'Teknik resim': 'Drawing', 'Not ekle': 'Add note', 'Notlar ({n})': 'Notes ({n})', 'Kenar çizgilerini gizle': 'Hide edges', 'Kenar çizgilerini göster': 'Show edges',
  'Kesit': 'Section view', 'Paneli gizle': 'Hide panel', 'Kesiti kapat': 'Turn off', 'Kesit düzlemi': 'Section plane', 'Ters çevir': 'Flip', 'Konum': 'Position', 'Kesit aktif ·': 'Section active ·', 'Ayarla': 'Adjust',

  // ölçü
  'Ölçü': 'Measure', 'Seçim filtresi': 'Selection filter', 'Otomatik': 'Auto', 'Nokta': 'Point', 'Kenar': 'Edge', 'Yüzey': 'Face',
  'Köşe, kenar, delik veya yüzey seçin.': 'Select a vertex, edge, hole or face.', 'Mesafe veya açı için ikinci öğeyi seçin.': 'Select a second item for distance or angle.', 'Hesaplanıyor…': 'Calculating…',
  'Model üzerinde bir nokta seçin.': 'Select a point on the model.', 'Köşe bulunamadı. Yakınlaştırıp yeniden seçin.': 'No vertex found. Zoom in and select again.', 'Kenar bulunamadı. Yakınlaştırıp yeniden seçin.': 'No edge found. Zoom in and select again.',
  'Kesit yüzeyi ölçülemez. Parçaya ait bir kenar, köşe veya yüzey seçin.': 'The cut face cannot be measured. Select an edge, vertex or face of the part.',
  'Seçim ölçülemedi. Başka bir öğe seçin.': 'Selection could not be measured. Select another item.',
  'Ölçü, hizalanmış konuma göredir.': 'Measured in the aligned position.', 'Ölçü, dosyaların orijinal konumuna göredir.': 'Measured in the original file positions.',
  '{ad} (yaklaşık)': '{ad} (approx.)',
  'Çap': 'Diameter', 'Yarıçap': 'Radius', 'Delik çapı': 'Hole diameter', 'Dış çap': 'Outside diameter', 'İç radyüs': 'Inside radius', 'Dış radyüs': 'Outside radius',
  'Alan': 'Area', 'Uzunluk': 'Length', 'Daire': 'Circle', 'Yay': 'Arc', 'Çevre': 'Circumference', 'Yay uzunluğu': 'Arc length', 'Yay açısı': 'Arc angle', 'Eğri': 'Curve',
  'Düz yüzey': 'Planar face', 'Silindir': 'Cylinder', 'Eksenel uzunluk': 'Axial length', 'Koni': 'Cone', 'Koni açısı': 'Included angle', 'Büyük çap': 'Large diameter', 'Küçük çap': 'Small diameter',
  'Küre': 'Sphere', 'Torus': 'Torus', 'Kesit yarıçapı': 'Minor radius', 'Ana çap': 'Major diameter', 'Serbest formlu yüzey': 'Freeform surface', 'X': 'X', 'Y': 'Y', 'Z': 'Z',
  'En kısa mesafe': 'Minimum distance', 'X farkı': 'Delta X', 'Y farkı': 'Delta Y', 'Z farkı': 'Delta Z', 'Mesafe': 'Distance', 'Merkez mesafesi': 'Center distance', 'Merkezler arası': 'Center distance',
  'Dik mesafe': 'Perpendicular distance', 'Merkezden kenara': 'Center to edge', 'Eksene mesafe': 'Distance to axis', 'Merkeze mesafe': 'Distance to center', 'Yüzeyler arası': 'Between faces', 'Kenarlar arası': 'Between edges', 'Eksenler arası': 'Between axes',
  'Açı': 'Angle', 'Bütünler açı': 'Supplementary angle', 'Eksenden yüzeye': 'Axis to face', 'Eksen ile açı': 'Angle to axis', 'Eksen yönünde': 'Along axis', 'Eksenler arası açı': 'Angle between axes',

  // parçalar, renk
  'Tümünü göster': 'Show all', '{n} parça': ['{n} part', '{n} parts'], '{n} gövde': ['{n} body', '{n} bodies'], '{n} gizli': '{n} hidden',
  'Parça gizli': 'Part hidden', 'Tüm parçalar gizli': 'All parts hidden', '{n} parça gizli': ['{n} part hidden', '{n} parts hidden'], '{n} gövde gizli': ['{n} body hidden', '{n} bodies hidden'], '{n} dosya': ['{n} file', '{n} files'],
  'Adsız parça': 'Unnamed part', 'Adsız parça {n}': 'Unnamed part {n}', 'Gövde {n}': 'Body {n}', '{ad}: alt bileşenler': '{ad}: subcomponents', '{ad}: gizle': '{ad}: hide', '{ad}: göster': '{ad}: show',
  '{ad}: renk ve saydamlık': '{ad}: color and transparency', '{ad}: kapat': '{ad}: close file', '{ad}: izole et': '{ad}: isolate', 'İzole et': 'Isolate', 'Seçilen parça': 'Selected part', 'Gizlenen parça': 'Hidden part', 'Gizle': 'Hide', 'Göster': 'Show',
  'Patlatılmış görünüm': 'Exploded view', 'Montajı topla': 'Collapse', 'Toplu': 'Collapsed', 'Patlatma mesafesi': 'Explode distance', 'Patlatılmış görünüm ·': 'Exploded view ·',
  'Ölçü, parçaların montaj konumuna göredir.': 'Measured in the assembled position.',
  'Renk ve saydamlık': 'Color and transparency', 'Renk': 'Color', 'Saydamlık': 'Transparency', 'Opak': 'Opaque', 'Yarı saydam': 'Translucent', 'Çok saydam': 'Transparent', 'Orijinal renk': 'Original color',
  'Açık gri': 'Light gray', 'Koyu gri': 'Dark gray', 'Sarı': 'Yellow', 'Turuncu': 'Orange', 'Kahverengi': 'Brown', 'Açık yeşil': 'Light green', 'Yeşil': 'Green', 'Turkuaz': 'Turquoise',

  // yerleşim ve hizalama
  'Dosya yerleşimi': 'File layout', 'Orijinal konum': 'Original position', 'Yan yana': 'Side by side', 'Merkezden hizala': 'Align centers', 'Noktadan hizala': 'Align by point',
  '{n} STEP dosyası açık, {yer}': '{n} STEP files open, {yer}', 'orijinal konumda': 'in original position', 'yan yana': 'side by side', 'merkezden hizalı': 'centers aligned', 'noktadan hizalı': 'aligned by point',
  '1. Sabit kalacak dosyada bir delik, yüzey veya köşe seçin.': '1. Select a hole, face or vertex on the fixed file.', '2. Taşınacak dosyada karşılık gelen öğeyi seçin.': '2. Select the matching item on the file to move.',
  'Sabit dosyadaki seçim değişti. Taşınacak dosyada karşılık gelen öğeyi seçin.': 'Selection on the fixed file changed. Select the matching item on the file to move.',
  'Kesit yüzeyi seçilemez. Parçaya ait bir delik veya yüzey seçin.': 'The cut face cannot be selected. Select a hole or face of the part.',
  'Seçimler uyumsuz. Aynı türden öğe seçin: delik-delik veya düzlem-düzlem.': 'Selections do not match. Select the same type: hole to hole or plane to plane.',
  'Hizalama tamamlandı. Bitirin veya yeni bir referans seçin.': 'Aligned. Tap Done or select a new reference.',

  // ağırlık
  'Ağırlık ve hacim': 'Weight and volume', 'Tümü': 'All', 'Malzeme': 'Material', 'Yoğunluk': 'Density', 'Malzeme seçin': 'Select material', 'Hacim': 'Volume', 'Yüzey alanı': 'Surface area', 'Karışık': 'Mixed',
  'Standart yapı çeliği': 'Structural steel', 'İmalat ve ıslah çeliği': 'Engineering and Q&T steel', 'Özel takım çeliği': 'Tool steel', 'Çelik sınıfını seçin.': 'Select the steel grade group.',
  'Diğer malzeme ekle': 'Add other material',
  'Çelik': 'Steel', 'Paslanmaz': 'Stainless steel', 'Alüminyum': 'Aluminum', 'Bronz': 'Bronze', 'Pirinç': 'Brass', 'Dökme demir': 'Cast iron', 'Delrin': 'POM (Delrin)', 'Polyamid': 'Polyamide',
  '{n} adet toplam': 'Total for {n} pcs', 'Hassas değer hesaplanıyor.': 'Calculating exact value.', 'Hassas değerler hesaplanıyor: {biten} / {toplam}.': 'Calculating exact values: {biten} / {toplam}.',
  '{n} gövdenin malzemesi tanımsız, ağırlığa dahil edilmedi.': ['{n} body has no material and is excluded from the weight.', '{n} bodies have no material and are excluded from the weight.'],
  'Katı gövde değil, hacim hesaplanamaz.': 'Not a solid body, volume cannot be calculated.',
  '{n} gövde katı değil, hesaba dahil edilmedi.': ['{n} body is not solid and is excluded.', '{n} bodies are not solid and are excluded.'],
  'Tek parça için modelden seçim yapın.': 'Select a part on the model for a single result.', 'Seçili grup': 'Selected group', 'Tüm model, {sayim}': 'Whole model, {sayim}', 'Görünen: {sayim}': 'Visible: {sayim}',

  // notlar
  'Not ve işaretleme': 'Notes and markup', 'Notlar': 'Notes', 'Araç': 'Tool', 'Döndür': 'Rotate', 'Ok': 'Arrow', 'Metin': 'Text', 'Görüntüyü paylaş': 'Share image', 'Not metni': 'Note text', 
  'Görünüşü ayarlayın, ardından Ok, Metin veya Ölçü seçin.': 'Set the view, then select Arrow, Text or Measure.', 'Oku çizmek için sürükleyin. Ok ucu, bıraktığınız noktadadır.': 'Drag to draw an arrow. The tip is where you release.',
  'Metnin işaret edeceği noktayı seçin.': 'Select the point the text refers to.', 'Bir delik, bir kenar veya iki öğe seçin.': 'Select a hole, an edge or two items.', 'Taşımak için seçili notu sürükleyin.': 'Drag the selected note to move it.',
  'Mesafe için ikinci öğeyi seçin.': 'Select a second item for distance.', 'Seçimi değiştirmek için başka bir öğeye dokunun.': 'Tap another item to change the selection.', 'Ölçüyü ekleyin veya mesafe için ikinci öğeyi seçin.': 'Add this dimension or select a second item for distance.',
  '{olcu} ekle': 'Add {olcu}', 'not#dosya': 'note',

  // teknik resim
  'havşa Ø{d} × {a}°': 'csk Ø{d} × {a}°', 'Pah {n}': 'Chamfer {n}', 'Kama kanalı {l} × {b} ({n} derin)': 'Keyway {l} × {b} ({n} deep)', '{n} farklı pah veya radyüs ölçülendirilmedi.': ['{n} other chamfer or radius size not dimensioned.', '{n} other chamfer or radius sizes not dimensioned.'],
  'Teknik resim için parça seçin': 'Select a part for the drawing', 'Teknik resmi oluştur': 'Create drawing', 'Teknik resmi oluşturulacak parçayı seçin.': 'Select the part for the drawing.', 'Parça yüzey geometrisi içermiyor. Başka bir parça seçin.': 'The part has no surface geometry. Select another part.',
  'Soldan': 'Left', 'Ön görünüş': 'Front view', 'Üst görünüş': 'Top view', 'Soldan görünüş': 'Left side view', 'İzometrik ({olcek})': 'Isometric ({olcek})', 'Kâğıt boyutu': 'Sheet size', 'Ölçek': 'Scale', 'Ölçek: otomatik': 'Scale: auto', 'Ölçülendirme': 'Dimensions', 'PDF paylaş': 'Share PDF', 'Excel paylaş': 'Share Excel',
  'Teknik resim oluşturuluyor': 'Creating drawing', '{gorunus} ({i} / {n}), {s} sn': '{gorunus} ({i} / {n}), {s} s', 'Karmaşık parçalarda bir dakikadan uzun sürebilir.': 'Complex parts may take over a minute.',
  'Teknik resim oluşturulamadı': 'Could not create drawing', 'Parça geometrisi hatalı veya bu cihaz için fazla karmaşık olabilir.': 'The geometry may be faulty or too complex for this device.',
  'Teknik resim çizilemedi': 'Could not draw the sheet', 'Başka bir görünüş veya kâğıt boyutu seçin.': 'Select another view or sheet size.', 'Görünüşler kâğıda sığmıyor': 'Views do not fit on the sheet',
  'Ölçeği Otomatik olarak ayarlayın.': 'Set the scale to Auto.', 'Ölçeği Otomatik olarak ayarlayın veya A3 seçin.': 'Set the scale to Auto or select A3.', 'Görünüş sayısını azaltın.': 'Use fewer views.', 'Görünüş sayısını azaltın veya A3 seçin.': 'Use fewer views or select A3.',
  'Ölçek {olcek}': 'Scale {olcek}', 'Ölçek {olcek}, izometrik 1:2': 'Scale {olcek}, isometric 1:2', 'Ölçek {olcek}. İzometrik 1:2 sığmadı, {iso} çizildi': 'Scale {olcek}. Isometric 1:2 did not fit, drawn at {iso}',
  '{n} deliğin çapı verilmedi: delik ekseni seçili görünüşlere dik değil.': ['{n} hole diameter not shown: the axis is not normal to a selected view.', '{n} hole diameters not shown: the axes are not normal to a selected view.'],
  'Parça adı': 'Part name', 'Dosya': 'File', 'Tarih': 'Date', 'Birim': 'Unit', 'Dış ölçü (X × Y × Z)': 'Overall size (X × Y × Z)', 'Not': 'Note',

  // parça listesi
  'Parça listesi': 'Parts list', 'Liste filtresi': 'List filter', 'Tüm parçalar': 'All parts', 'Malzemesi tanımlı': 'Material assigned', 'Hammadde ölçülerini dahil et': 'Include stock sizes',
  'İşleme payı (toplam), mm': 'Machining allowance (total), mm', 'Blok X': 'Block X', 'Blok Y': 'Block Y', 'Blok Z': 'Block Z', 'Mil çapı': 'Bar dia.', 'Mil boyu': 'Bar length', 'Parça ayarı': 'Part settings', 'Yoğunluk, g/cm³': 'Density, g/cm³', 'Hammadde türü': 'Stock type', 'Blok': 'Block', 'Mil': 'Round bar',
  'X payı': 'X allow.', 'Y payı': 'Y allow.', 'Z payı': 'Z allow.', 'Çap payı': 'Dia. allow.', 'Boy payı': 'Length allow.', 'Varsayılan paya dön': 'Reset to default',
  '{n} adet': 'Qty {n}', 'hacim hesaplanamadı': 'no volume', 'Hammadde: {olcu} mm': 'Stock: {olcu} mm', 'özel işleme payı': 'custom allowance', 'Malzemesi tanımlı parça yok. “Tüm parçalar” listesinden parça seçip malzeme atayın.': 'No parts with a material. Select a part in “All parts” and assign a material.',
  'Hassas ölçüler hesaplanıyor: {biten} / {toplam}.': 'Calculating exact sizes: {biten} / {toplam}.', 'Ölçüler tamamlandı. Ağırlıklar hesaplanıyor: {biten} / {toplam}.': 'Sizes complete. Calculating weights: {biten} / {toplam}.', '{cesit} kalem, {adet} adet': '{cesit} unique, {adet} total', 'hammadde {kg} kg': 'stock {kg} kg',
  'Parça {parca} mm, min. hammadde {ham} mm': 'Part {parca} mm, min. stock {ham} mm', 'Eğik modellenen parça eksenlere hizalanarak çizildi.': 'The part was modeled at an angle and is drawn aligned to the axes.', 'Parça yönü belirlenemedi, dış ölçü en küçük sınırlayıcı kutuya göredir.': 'Part orientation not determined. Overall size is the minimum bounding box.',
  'No': 'No.', 'Adet': 'Qty', 'Dış ölçü (mm)\nX × Y × Z veya Ø × boy': 'Overall size (mm)\nX × Y × Z or Ø × length', 'Ağırlık\n(kg / adet)': 'Weight\n(kg / pc)', 'Toplam\nağırlık (kg)': 'Total\nweight (kg)', 'Yüzey alanı\n(cm² / adet)': 'Surface area\n(cm² / pc)', 'Hacim\n(cm³ / adet)': 'Volume\n(cm³ / pc)',
  'Min. hammadde\nölçüsü (mm)': 'Min. stock\nsize (mm)', 'Hammadde\n(kg / adet)': 'Stock\n(kg / pc)',
  'Hammadde ölçüleri minimum değerdir; stokta yoksa bir üst ölçü kullanılır. Hammadde ağırlığı minimum ölçüye göre hesaplanır.': 'Stock sizes are minimum values; if unavailable, use the next larger size. Stock weight is based on the minimum size.',
  'Toplam ağırlık, {toplam} kalemden ağırlığı hesaplanan {bilinen} kalemi kapsar.': 'Total weight covers {bilinen} of {toplam} items; the others have no calculated weight.',
  'Değerler otomatik hesaplanmıştır. Sipariş ve üretim öncesi doğrulayın.': 'Values are calculated automatically. Verify before ordering and production.', 'yalnızca malzemesi tanımlı parçalar': 'only parts with an assigned material',
  'Yoğunluk\n(g/cm³)': 'Density\n(g/cm³)', 'Tür': 'Type', 'Dış ölçü (mm)\nX veya Ø': 'Overall (mm)\nX or Ø', 'Dış ölçü (mm)\nY veya boy': 'Overall (mm)\nY or length', 'Dış ölçü (mm)\nZ': 'Overall (mm)\nZ',
  'İşleme payı (mm)\nX veya Ø': 'Allow. (mm)\nX or Ø', 'İşleme payı (mm)\nY veya boy': 'Allow. (mm)\nY or length', 'İşleme payı (mm)\nZ': 'Allow. (mm)\nZ', 'Hammadde (mm)\nX veya Ø': 'Stock (mm)\nX or Ø', 'Hammadde (mm)\nY veya boy': 'Stock (mm)\nY or length', 'Hammadde (mm)\nZ': 'Stock (mm)\nZ',
  'Hammadde\nhacmi (cm³)': 'Stock\nvolume (cm³)', 'Hammadde\nalanı (cm²)': 'Stock\narea (cm²)', 'Toplam\nhammadde (kg)': 'Total\nstock (kg)',
  'Mavi değerler düzenlenebilir; ağırlıklar ve toplamlar otomatik güncellenir.': 'Blue values are editable; weights and totals update automatically.',
  'Hammadde ölçüsü = dış ölçü + işleme payı. Hücreye doğrudan farklı bir ölçü girilebilir.': 'Stock size = overall size + allowance. A different size can be typed into the cell.',
  'Parça hacmi ve yüzey alanı modelden alınır; dış ölçü değişikliğinden etkilenmez.': 'Part volume and surface area come from the model and do not change with the overall size.',
  '{ad} (No {no})': '{ad} (No. {no})', 'Katı gövde olmayan, hacim ve ağırlığı hesaplanamayan parçalar: {adlar}.': 'Not solid bodies, volume and weight not calculated: {adlar}.',
  '* Yönü belirlenemeyen, dış ölçüsü en küçük sınırlayıcı kutuya göre verilen parçalar: {adlar}.': '* Orientation not determined, overall size is the minimum bounding box: {adlar}.',
  'Toplam': 'Total', 'Toplam hammadde {kg} kg': 'Total stock {kg} kg', 'Sayfa {i} / {n}': 'Page {i} / {n}', 'parca-listesi#dosya': 'parts-list',
  // kaydetme, son açılanlar
  'Kaydet': 'Save', 'Farklı kaydet': 'Save as', 'Dosyayı kapat': 'Close file', 'Başlangıç ekranına döner': 'Returns to the start screen', 'Son açılanlar': 'Recent files',
  'Kaydedilmemiş değişiklikler': 'Unsaved changes', '“{ad}” dosyasındaki değişiklikler kaydedilsin mi?': 'Save changes to “{ad}”?',
  'Malzeme, renk, not ve teklif verileri STEP dosyasına eklenir. Geometri değişmez.': 'Material, color, note and quote data are added to the STEP file. Geometry does not change.',
  'Oturum geri yüklendi': 'Session restored', 'Model ve kaydedilmemiş veriler geri yüklendi.': 'The model and unsaved data have been restored.', 'Kaydedilmemiş veriler saklanıyor. Uygulamayı yeniden açtığınızda tekrar denenir.': 'Your unsaved data is kept. Restoring will be tried again the next time you open the app.', 'Kaydetme sırasında sayfa yeniden başlatıldı. Verileriniz korundu. Dosya hedef klasörde yoksa yeniden kaydedin.': 'The page restarted while saving. Your data was kept. If the file is not in the target folder, save it again.',
  'Parçayı farklı kaydet': 'Save part as', 'Seçili parça ayrı bir STEP dosyası olarak kaydedilir. Açık dosya değişmez.': 'The selected part is saved as a separate STEP file. The open file does not change.',
  'Kaydedilecek dosya': 'File to save', 'Dosya adı': 'File name', 'Fiyat ve müşteri bilgilerini dahil et': 'Include price and customer data', 'Dosyayı alan kişiler birim fiyat, kâr ve müşteri bilgilerini görebilir': 'Recipients can see unit prices, profit and customer data',
  'Kaydetmeden kapat': 'Close without saving', 'Klasör bir sonraki adımda seçilir.': 'The folder is selected in the next step.', 'Açılan ekranda “Dosyalar’a Kaydet” seçeneğini kullanın.': 'Select “Save to Files” on the next screen.',
  'Açılan ekranda “Dosyalar’a Kaydet” seçeneğini kullanın. Aynı klasör seçilirse mevcut dosya değiştirilir.': 'Select “Save to Files” on the next screen. Choosing the same folder replaces the existing file.',
  'Dosya İndirilenler klasörüne kaydedilir.': 'The file is saved to the Downloads folder.', 'Dosya kaydedilemedi. Farklı bir ad veya klasör deneyin.': 'Could not save the file. Try a different name or folder.',
  '“{ad}” dosyasının cihazdaki kopyası bulunamadı. Dosyayı yeniden seçin.': 'The device copy of “{ad}” was not found. Select the file again.',

  // ayarlar
  'Ayarlar': 'Settings', 'Bölümler': 'Sections', 'Genel': 'General', 'Firma': 'Company', 'Genel ayarlar': 'General settings', 'Görünüm': 'Appearance', 'Sistem': 'System', 'Açık': 'Light', 'Koyu': 'Dark',
  'Son açılan 3 dosyayı cihazda sakla': 'Keep the last 3 files on the device', 'İşleme payı, mm (parça listesi ve teklif için varsayılan)': 'Machining allowance, mm (default for parts list and quotes)',
  'Teklif ayarları': 'Quote settings', 'Para birimi': 'Currency', 'Para birimi. Fiyatlar her para birimi için ayrı tutulur, kur dönüşümü yapılmaz.': 'Currency. Prices are stored separately per currency; no conversion is applied.', '₺ TL': '₺ TRY', '€ Euro': '€ Euro', '$ Dolar': '$ Dollar',
  'Tezgâh saat ücreti (hazırlık, CAM programlama süresi, kesici takım masrafı dahil),': 'Machine hourly rate (including setup, CAM programming time, and tooling cost),', '/saat': '/hour', 'saat': 'h', 'Torna': 'Turning', 'Freze': 'Milling', 'Malzeme,': 'Material,', '/kg': '/kg', 'Diğer': 'Other',
  'Isıl işlem,': 'Heat treatment,', 'Kaplama,': 'Coating,', 'Birimi değiştirmek için (dm² / kg) satır sonundaki birime dokunun.': 'Tap the unit at the end of the row to switch between dm² and kg.', '{ad}: birimi değiştir': '{ad}: change unit',
  'Eklenecek ısıl işlem': 'Heat treatment to add', 'Isıl işlem adı': 'Heat treatment name', 'Eklenecek kaplama': 'Coating to add', 'Kaplama adı': 'Coating name',
  'Islah': 'Quench and temper', 'Vakumda sertleştirme': 'Vacuum hardening', 'Sementasyon': 'Carburizing (case hardening)', 'İndüksiyon': 'Induction hardening', 'Nitrasyon': 'Nitriding', 'Gerilim giderme': 'Stress relief', 'Normalizasyon': 'Normalizing',
  'Çinko (galvaniz)': 'Zinc plating (galvanizing)', 'Kimyasal nikel': 'Electroless nickel plating', 'Sert krom': 'Hard chrome plating', 'Siyah oksit': 'Black oxide', 'Fosfat': 'Phosphating', 'Eloksal': 'Anodizing', 'Sert eloksal': 'Hard anodizing', 'Toz boya': 'Powder coating', 'PVD (TiN)': 'PVD (TiN)',
  'Kâr ve KDV, %': 'Profit and VAT, %', 'Kâr oranı': 'Profit rate', 'KDV oranı': 'VAT rate', 'KDV oranı, %': 'VAT rate, %', 'KDV: oran girin.': 'VAT: enter a rate.',
  'Girilen oranlar teklife otomatik gelir. Teklif ekranında değiştirilebilir.': 'These rates are filled into the quote automatically. They can be changed on the quote screen.',
  'Kârın teklifte gösterimi': 'How profit appears in the quote', 'Kârı maliyetlere dağıt': 'Spread profit over the costs', 'Kârı ayrı satırda göster': 'Show profit as a separate line',
  'Müşteri kârı görmez. Her maliyete eklenen pay yalnızca teklif ekranında gösterilir.': 'The customer does not see the profit. The share added to each cost is shown only on the quote screen.', 'Kâr, PDF ve Excel çıktısında müşteriye görünür.': 'The customer sees the profit in the PDF and Excel.',
  'Kâr; parça, montaj ve sevkiyat maliyetlerine dağıtılır, müşteri görmez. Gösterim, teklif ayarlarından değiştirilir.': 'Profit is spread over the parts, assembly and shipping costs; the customer does not see it. This can be changed in the quote settings.',
  'Kâr; parça, montaj ve sevkiyat toplamına eklenir, çıktılarda ayrı satırda gösterilir. Gösterim, teklif ayarlarından değiştirilir.': 'Profit is added to the total of parts, assembly and shipping, and shown as a separate line in the output. This can be changed in the quote settings.',
  'maliyet {maliyet} + kâr {kar}': 'cost {maliyet} + profit {kar}', 'kâr hariç': 'excl. profit', 'Kâr %': 'Profit %',
  'Firma bilgisi': 'Company details', 'PDF ve Excel çıktılarının başlığında yer alır. Boş alanlar gösterilmez.': 'Shown in the header of PDF and Excel files. Empty fields are omitted.',
  'Logo seç': 'Select logo', 'Logoyu değiştir': 'Change logo', 'Logoyu kaldır': 'Remove logo', 'Görsel açılamadı. PNG veya JPEG dosyası seçin.': 'Could not open the image. Select a PNG or JPEG file.',
  'Firma adı': 'Company name', 'Adres': 'Address', 'Telefon': 'Phone', 'E-posta': 'Email', 'Vergi no': 'Tax ID', 'Vergi no: {no}': 'Tax ID: {no}',
  'Ayarlar yalnızca bu cihazda saklanır.': 'Settings are stored only on this device.', 'Depolama alanı yetersiz, ayarlar kaydedilemedi.': 'Storage is full, settings could not be saved.',

  // teklif
  'Teklif': 'Quote', 'Teklif hesapla': 'Calculate quote', 'teklif#dosya': 'quote', 'Parça fiyatı': 'Part price', 'Logo ve firma bilgisi': 'Logo and company details', 'Tümünü seç': 'Select all', 'Çoklu seçim': 'Multi-select',
  'Parça seçin.': 'Select a part.', 'Parçaları seçin.': 'Select parts.', 'İşlem seç ({n} kalem)': ['Select processes ({n} item)', 'Select processes ({n} items)'], '{n} kalem': ['{n} item', '{n} items'],
  'Tornalama': 'Turning', 'Frezeleme': 'Milling', 'Isıl işlem': 'Heat treatment', 'Kaplama': 'Coating', 'Tornalama süresi, dakika': 'Turning time, minutes', 'Frezeleme süresi, dakika': 'Milling time, minutes', 'dk': 'min', 'Otomatik süre': 'Auto time',
  'Isıl işlem türü': 'Heat treatment type', 'Kaplama türü': 'Coating type', 'Tür seçin': 'Select type', 'fiyat tanımsız': 'no price set', 'Hesapla': 'Calculate', 'Tümünü hesapla': 'Calculate all', 'Hesaplanıyor': 'Calculating',
  'Parça {parca} mm, hammadde {ham} mm': 'Part {parca} mm, stock {ham} mm', 'Malzeme tanımsız, hesap çeliğe göre yapıldı.': 'No material assigned, calculated as steel.',
  'Katı gövde değil, süre hesaplanamaz. Süreyi elle girin.': 'Not a solid body, time cannot be calculated. Enter the time manually.',
  'Parça ağırlığı hesaplanamadı.': 'Part weight could not be calculated.', 'Malzeme seçin.': 'Select a material.', 'Gövdelere farklı malzemeler atanmış. Tek malzeme seçin.': 'Bodies have different materials. Select one material.',
  '{is}: süre girin.': '{is}: enter a time.', 'Isıl işlem: tür seçin.': 'Heat treatment: select a type.', 'Kaplama: tür seçin.': 'Coating: select a type.', 'Birim fiyatı tanımsız: {adlar}.': 'No unit price set: {adlar}.', 'En az bir işlem seçin.': 'Select at least one process.',
  'Tornalama ve frezeleme, parça geometrisine göre otomatik atanır. Listeden parça bazında değiştirilebilir.': 'Turning and milling are assigned from the part geometry. They can be changed per part in the list.',
  'Teklif ayarlarını aç': 'Open quote settings', 'Fiyat hesaplanamadı': 'Price not calculated', 'Eksik bilgi': 'Incomplete data', 'Fiyat hesapla': 'Calculate price', 'Fiyatlandırılmış parça yok.': 'No priced parts.',
  'Birim {birim}, toplam {toplam}': 'Unit {birim}, total {toplam}', '{n} kalem toplamı': ['Total for {n} item', 'Total for {n} items'], 'listede {n} kalem': 'of {n} listed', 'KDV dahil': 'incl. VAT', 'KDV': 'VAT', 'KDV %': 'VAT %',
  'Tahmini toplam': 'Estimated total', 'Tahmini toplam, KDV hariç': 'Estimated total, excl. VAT', 'Kâr': 'Profit', 'Birim fiyat': 'Unit price', 'Genel toplam': 'Grand total', 'İşlemler': 'Processes', 'Dış ölçü (mm)': 'Overall size (mm)',
  'Mavi değerler düzenlenebilir; toplamlar otomatik güncellenir.': 'Blue values are editable; totals update automatically.',
  'Fiyatlar 3B modelden hesaplanan tahmini değerlerdir, yazılı onay ile kesinleşir.': 'Prices are estimates calculated from the 3D model and become final upon written confirmation.',

  // geri alma, onay
  'Parça seçilmedi. {malzeme}, görünen {n} parçanın tümüne atansın mı? Tek parça için Vazgeç’e dokunup modelden parça seçin.': 'No part selected. Assign {malzeme} to all {n} visible parts? For a single part, tap Cancel and select it on the model.', 'Tümüne ata': 'Assign to all',

  // teklif: parça üzerinde seçim ve yeni işler
  'Sert': 'Hard', '(çelik, paslanmaz, dökme demir vb. : ISO P, M, K)': '(steel, stainless, cast iron, etc.: ISO P, M, K)', 'Yumuşak': 'Soft', '(alüminyum, pirinç, bronz, plastik vb. : ISO N)': '(aluminum, brass, bronze, plastic, etc.: ISO N)',
  'Tüm ayarları sıfırla': 'Reset all settings', 'Tüm ayarlar sıfırlansın mı?': 'Reset all settings?', 'Sıfırla': 'Reset', 'Ayarlar sıfırlandı.': 'Settings have been reset.',
  'Fiyatlar, saat ücretleri, kâr ve KDV, firma bilgisi, logo, eklediğiniz malzeme ve işlemler, görünüm ve dil ilk kurulumdaki haline döner. Bu işlem geri alınamaz. Açık dosya ve son açılan dosyalar etkilenmez.': 'Prices, hourly rates, profit and VAT, company details, logo, the materials and processes you added, appearance and language return to their original state. This cannot be undone. The open file and recent files are not affected.',
  'Eksik': 'Missing', '{n} eksik fiyat, sıradakine git': '{n} missing, go to next', 'Montaj': 'Assembly', 'Sevkiyat': 'Shipping', 'Montaj saat ücreti': 'Assembly hourly rate', 'Montaj süresi, saat': 'Assembly time, hours', 'Sevkiyat tutarı,': 'Shipping cost,', 'Parça toplamı': 'Parts total',
  'Montaj ve sevkiyat, teklifin tamamına bir kez eklenir; adetle çarpılmaz.': 'Assembly and shipping are added once to the whole quote, not multiplied by quantity.',
  'Kâr türü': 'Profit type', 'Yüzde, %': 'Percent, %', 'Tutar,': 'Amount,', 'Kâr oranı, %': 'Profit rate, %', 'Kâr tutarı, {para}': 'Profit amount, {para}', 'Kâr: tutarı {para} olarak girin.': 'Profit: enter the amount in {para}.',
  'Ara toplam': 'Subtotal',
  '{adlar}: teklifin tamamına bir kez eklenir, adetle çarpılmaz.': '{adlar}: added once to the whole quote, not multiplied by quantity.', 'Sevkiyat: tutarı {para} olarak girin.': 'Shipping: enter the amount in {para}.',
  'Taşlama': 'Grinding', 'Tel erozyon': 'Wire EDM', 'Dalma erozyon': 'Sinker EDM', 'Polisaj': 'Polishing', 'Fiyatı elle gir': 'Enter price manually', 'Birim fiyat (kâr hariç),': 'Unit price (excl. profit),', 'Süre': 'Time',
  '{is}: birim fiyat girin.': '{is}: enter a unit price.', 'elle girildi': 'manual entry', '{is}: yüzey seçin.': '{is}: select faces.', 'Tel erozyon: kontur seçin.': 'Wire EDM: select a contour.',
  '+ Malzeme ekle': '+ Add material', 'Eklenecek malzeme': 'Material to add', 'Malzeme adı': 'Material name',  'Sertlik grubu': 'Hardness group', 
  'sert': 'hard', 'yumuşak': 'soft', 'Yoğunluk ağırlık hesabında kullanılır. İşleme süresi sert grupta özel takım çeliği, yumuşak grupta alüminyum süresiyle hesaplanır.': 'Density is used for weight. Machining time is calculated as for tool steel in the hard group and as for aluminum in the soft group.',
  'Malzeme adını girin.': 'Enter a material name.', 'Yoğunluğu g/cm³ olarak girin (ör. titanyum: {n}).': 'Enter density in g/cm³ (e.g. titanium: {n}).', 'Sertlik grubunu seçin.': 'Select a hardness group.', 'En fazla 20 malzeme eklenebilir.': 'Up to 20 materials can be added.',
  'Bağlama ve sıfırlama ({n} × {dk} dk)': 'Setup and zeroing ({n} × {dk} min)',
  'Parça türü': 'Part type', 'İmalat parçası': 'Manufactured part', 'Standart parça': 'Standard part', 'standart parça': 'standard part', 'Satın alma': 'Purchase', 'Satın alma birim fiyatı (kâr hariç),': 'Purchase unit price (excl. profit),',
  'Satın alma fiyatını {para} olarak girin.': 'Enter the purchase price in {para}.', 'Standart parça, hesaba dahil değil': 'Standard part, excluded', 'Olası standart parça: {ad}': 'Possible standard part: {ad}',
  'Seçimdeki {n} kalem standart parça, hesaba dahil edilmez.': ['{n} of the selected items is a standard part and is excluded.', '{n} of the selected items are standard parts and are excluded.'], 'Standart parça olarak işaretlendi.': 'Marked as a standard part.', 'Parça adına göre standart parça: {ad}.': 'Standard part, identified by name: {ad}.',
  'Süre ve işçilik hesaplanmaz. Teklife dahil etmek için satın alma fiyatını girin.': 'Time and labor are not calculated. Enter the purchase price to include it in the quote.',
  'Olası standart parça: {ad}.': 'Possible standard part: {ad}.', 'Olası sac parça': 'Possible sheet metal part', '{n} kalem standart parça toplama dahil değil, satın alma fiyatı girilirse eklenir.': ['{n} standard part item is not in the total. It is added once a purchase price is entered.', '{n} standard part items are not in the total. They are added once a purchase price is entered.'],
  'Olası sac parça (kalınlık ≈ {n} mm). Malzeme ve süre dolu bloktan işlemeye göre hesaplanır, yanıltıcı olabilir. Fiyatı elle girebilirsiniz.': 'Possible sheet metal part (thickness ≈ {n} mm). Material and time are calculated for machining from a solid block and may be misleading. You can enter the price manually.',
  'Paylaşım açılamadı': 'Could not open sharing', 'Model açık kaldı. Paylaşmayı yeniden deneyin.': 'The model is still open. Try sharing again.',
  'Olası standart parça ({ad}). Hesaplanan süre ve fiyat yanıltıcı olabilir.': 'Possible standard part ({ad}). The calculated time and price may be misleading.',
  'cıvata': 'screw', somun: 'nut', pul: 'washer', pim: 'pin',
  'Parça geometrisi inceleniyor. Kısa süre sonra yeniden deneyin.': 'Analyzing the part geometry. Try again shortly.',
  'Bu parça, geometrisi gereği mil parçadır. Blok seçilemez.': 'By its geometry, this is a round part. Block cannot be selected.', 'Bu parça, geometrisi gereği blok parçadır. Mil seçilemez.': 'By its geometry, this is a block part. Round bar cannot be selected.',
  'İlave freze işçiliği varsa Frezeleme işlemini seçip süreyi elle girin.': 'For additional milling, select Milling and enter the time manually.', 'İlave torna işçiliği varsa Tornalama işlemini seçip süreyi elle girin.': 'For additional turning, select Turning and enter the time manually.',
  'İlave freze işçiliği teklif ekranında elle girilir.': 'Enter additional milling manually on the quote screen.', 'İlave torna işçiliği teklif ekranında elle girilir.': 'Enter additional turning manually on the quote screen.',
  'Tornalama süresi': 'Turning time', 'Frezeleme süresi': 'Milling time', 'Kaba operasyonlar': 'Roughing', 'Finiş operasyonlar': 'Finishing', 'Delik operasyonları': 'Hole machining', 'Diğer (tesviye, diş/kılavuz çekme, kontrol/ölçme, markalama, paketleme vb.)': 'Other (bench work, threading/tapping, inspection, marking, packing, etc.)', 'TOPLAM': 'TOTAL',
  'Süre, malzeme ve kesme parametrelerine göre hesaplanan tahmini değerdir. Gerçek süre farklı olabilir, yukarıdan düzenlenebilir.': 'Estimated from the material and cutting parameters. Actual time may differ and can be edited above.',
  'Tüm yüzeyler': 'All faces', 'Tüm dış yüzeyler': 'All outer faces', 'Düz dış yüzey bulunamadı. Yüzeyleri seçin.': 'No planar outer face found. Select the faces.',  'Yüzey seçilmedi': 'No faces selected', 'Kontur seçilmedi': 'No contour selected', 'Yüzey seç': 'Select faces', 'Kontur seç': 'Select contour', 'Seçimi değiştir': 'Change selection',
  '{n} yüzey seçildi': ['{n} face selected', '{n} faces selected'], 'Kontur {uzunluk} mm, kalınlık {kalinlik} mm': 'Contour {uzunluk} mm, thickness {kalinlik} mm', 'Seçimi listeden parça bazında yapın veya fiyatı elle girin.': 'Select per part from the list or enter the price manually.',
  'Parçayı görüntüle': 'View part', 'Görüntüle': 'View', 'Teklife dön': 'Back to quote', 'Teklif listesine dön': 'Back to quote list', 'Parça listesine dön': 'Back to parts list', 'Parça izole edildi. Döndürmek için sürükleyin.': 'Part isolated. Drag to rotate.',
  'Kalınlık, mm': 'Thickness, mm', 'Kapalı kontur': 'Closed contour', 'Tek kenar': 'Single edge', 'Kontur bulunamadı. Başka bir kenar seçin.': 'No contour found. Select another edge.',
  'Kesilecek konturun bir kenarını seçin. Seçimi kaldırmak için yeniden dokunun.': 'Select an edge of the contour to cut. Tap again to deselect.', 'Diğer kontur': 'Next contour', 'Cebin tabanını ve tüm yan yüzeylerini seçin.': 'Select the floor and all side faces of the cavity.', 'İşlenecek yüzeyleri seçin.': 'Select the faces to be machined.',
  'Kontur {uzunluk} mm × kalınlık {kalinlik} mm. Kalınlık düzenlenebilir.': 'Contour {uzunluk} mm × thickness {kalinlik} mm. Thickness is editable.', 'Kalınlık belirlenemedi, elle girin.': 'Thickness not determined. Enter it manually.', 'Hacim hesaplanamadı. Cebin tabanını ve tüm yan yüzeylerini seçin.': 'Volume not calculated. Select the floor and all side faces of the cavity.',
  'Çıktılara yalnızca fiyatlandırılmış parçalar dahil edilir.': 'Only priced parts are included in the output.',
  'Diğer işlemler,': 'Other processes,', 'Taşlama, /cm²': 'Grinding, /cm²', 'Tel erozyon, /mm² (kontur × kalınlık)': 'Wire EDM, /mm² (contour × thickness)', 'Dalma erozyon, /cm³ (boşaltılan hacim)': 'Sinker EDM, /cm³ (removed volume)', 'Polisaj, /cm²': 'Polishing, /cm²',
  'Süre katsayısı, %. Hesaplanan süreyi tezgâh koşullarına göre ayarlar. 100: değişiklik yok, 150: süre 1,5 katı.': 'Time factor, %. Adjusts the calculated time to your machines. 100: no change, 150: 1.5 times the time.', 'Torna süre katsayısı, %': 'Turning time factor, %', 'Freze süre katsayısı, %': 'Milling time factor, %',
  'Değişiklikler Kaydet ile uygulanır, Kapat ile iptal edilir.': 'Save applies the changes, Close discards them.',
};

// İlk açılışın dili: telefon Türkçeyse Türkçe, değilse İngilizce.
const native = () => !/^tr\b/i.test(navigator.language);
function first() {
  try { const saved = localStorage.getItem('dil'); if (saved) return saved === 'en'; } catch {} // arka plan işlerinde ve kapalı depolamada yoktur
  return native();
}
let english = first();
export let LOCALE = english ? 'en-US' : 'tr-TR';
export const language = () => english ? 'en' : 'tr';
export function setLanguage(name) {
  english = name === 'en';
  LOCALE = english ? 'en-US' : 'tr-TR';
  try { localStorage.setItem('dil', name); } catch {}
}

// Seçilmiş dili unutturur, ilk açılışın dilini döndürür.
export function forgetLanguage() { try { localStorage.removeItem('dil'); } catch {} return native() ? 'en' : 'tr'; }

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
