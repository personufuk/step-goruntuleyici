// İşleme süresi tahmini: kaba talaş + ince işleme + delikler + bağlama + diğer işler. Sonuç dakikadır.
// Hesap küçük adetli iş yapan atölyeye göredir; seri üretimde parça başı süre daha kısadır.
//   freze: ortalama debi ve alan hızları, çelik için; gerçek CAM programlarının süreleriyle karşılaştırılıp toplamda CAM süresinin kabada 1,4-1,6, ince işlemede 1,2-1,4, delikte 1,1-1,3 katına gelecek biçimde ayarlanmıştır (atölye hedefi)
//   yumuşak malzeme (alüminyum, pirinç, bronz, plastik): kaba, ince ve delik hızı çeliğin 1,3 katı (atölye değeri: %30-40 daha hızlı)
//   paslanmaz: kesme süresi çeliğin 1,18 katı (atölye değeri: %15-20 daha uzun)
//   torna: kaba, ince ve delik süresi freze hesabının %70'i (atölye değeri)
//   delik: kobaltlı HSS matkapla gagalayarak delme, bir atölyenin ilerleme değerlerine uydurulmuştur; EXTRA bunu CAM karşılaştırmasına göre büyütür
//   diğer: tezgâh dışı küçük işler (markalama, paketleme, sevkiyat), 5 dk; tesviye ve ölçme saat ücretine dahildir
const CLAMP = { mill: 10, turn: 5 }, LATHE = 0.7; // CLAMP: bağlama başına söküp takma, hizalama ve sıfırlama, dk; LATHE: tornanın kesme süresi, frezeye oranla (atölye değerleri)
const REAL = 1.35; // tezgâhtaki süre, CAM programının hesapladığının 1,3-1,5 katıdır (atölye değeri); takım değişimi buna dahildir
// rough: kaba debi, cm³/dk (takma uçlu Ø25, paso 0,25 mm, yana kayma yarıçap; teorik değerin 0,52'si). İnce işleme cm²/dk: face alın ve taban, edge dış çevre, wall cep ve basamak duvarı, mixed ayırt edilemeyen, free serbest yüzey. peck: gaga, mm
const STEEL = { rough: 5.19, face: 20, edge: 56, wall: 5.6, mixed: 12, free: 1.84, peck: 2 };
const EXTRA = 1.55; // delik süresi, yalnız matkap ilerlemesinden hesaplanana oranla
// Malzemenin işlenme hızı, çeliğe oranla.
const SOFT = 1.3, PACE = { steel: 1, iron: 1, stainless: 1 / 1.18, aluminium: SOFT, brass: SOFT, plastic: SOFT };
const NAMES = { 'Çelik': 'steel', 'Paslanmaz': 'stainless', 'Alüminyum': 'aluminium', 'Bronz': 'brass', 'Pirinç': 'brass', 'Dökme demir': 'iron', 'Delrin': 'plastic', 'Polyamid': 'plastic' };
// soft: kullanıcının kendi malzemesi için seçtiği sertlik; yoğunluğa bakılmaz.
const kindOf = m => !m?.density ? 'steel' : typeof m.soft === 'boolean' ? m.soft ? 'aluminium' : 'steel' : NAMES[m.name] || (m.density < 2.2 ? 'plastic' : m.density < 4 ? 'aluminium' : m.density < 7.4 && m.density > 6.8 ? 'iron' : m.density > 8.2 ? 'brass' : 'steel');

// Ø20'den büyük delik matkapla değil, freze ya da torna kalemiyle işlenir.
const SMALL = 20, drillFeed = d => 115 / Math.max(d, 2) ** 0.32; // çelikte mm/dk: Ø5'te 69, Ø10'da 55, Ø17'de 46
function drilling(holes) {
  let min = 0;
  for (const [d, depth, n] of holes) if (d <= SMALL) {
    const way = depth + 0.3 * d + 2, pecks = Math.ceil(way / STEEL.peck);
    min += n * ((way + 2 * (pecks - 1)) / drillFeed(d) + 0.17);
  }
  return min;
}
const drilled = holes => holes.reduce((s, [d, depth, n]) => s + (d <= SMALL ? Math.PI / 4 * d * d * depth * n : 0), 0);
const bores = holes => holes.reduce((s, [d, depth, n]) => s + (d > SMALL ? Math.PI * d * depth * n : 0), 0);

// Diğer işler 5 dk; küçük parçada azalır, büyükte artar. cm²: parçanın yüzeyi.
const after = (cm2, base) => base * Math.min(2, Math.max(0.3, cm2 / 300));

// removed: mm³. Dar parçaya büyük takım girmez: Ø12 ve altında debi üçte bire iner.
// loads: bağlama sayısı (baglama.js); own: diğer işler, dk (0: tornada zaten sayıldı)
function milling({ removed, faces, wide, pace, loads, own, clamp = CLAMP.mill }) {
  const m = STEEL, k = REAL / pace, { face, edge, wall } = faces.flats || { face: 0, edge: 0, wall: 0 }, rest = faces.flats ? 0 : faces.flat;
  const rough = Math.max(0, removed - drilled(faces.holes)) / 1000 / (m.rough * Math.min(1, Math.max(0.33, wide / 60)));
  const finish = (face / m.face + edge / m.edge + (wall + bores(faces.holes)) / m.wall + (rest + faces.round) / m.mixed + faces.free / m.free) / 100;
  return { rough: rough * k, finish: finish * k, holes: drilling(faces.holes) * EXTRA * k, setup: loads * clamp, loads, clamp, other: own ? after(area(faces) / 100, own) : 1 };
}
// Tornada alınlar freze tabanı gibi, eksen etrafındaki yüzeyler karışık yüzey gibi işlenir; parça iki yandan bağlanır.
const turning = ({ faces, pace, ...rest }) => milling({ ...rest, pace: pace / LATHE, clamp: CLAMP.turn, faces: { ...faces, flats: { face: faces.flat, edge: 0, wall: 0 } }, loads: 2, own: 3 });
const NONE = { flat: 0, round: 0, free: 0, holes: [] };
const together = (a, b) => ({ flats: a.flats, flat: a.flat + b.flat, round: a.round + b.round, free: a.free + b.free, holes: [...a.holes, ...b.holes] });
const area = f => f.flat + f.round + f.free + f.holes.reduce((s, [d, depth, n]) => s + Math.PI * d * depth * n, 0);
// other: markalama, paketleme, sevkiyat. Bölümler 0,1 dakikaya yuvarlanır ki ekrandaki satırlar toplamı tutsun.
export const PARTS = ['rough', 'finish', 'holes', 'setup', 'other'];
const total = (p, k) => { const o = Object.fromEntries(PARTS.map(n => [n, Math.round(p[n] * (n === 'setup' ? 1 : k) * 10) / 10])); return { ...o, loads: p.loads, clamp: p.clamp, min: Math.round(PARTS.reduce((s, n) => s + o[n], 0) * 10) / 10 }; };

// type: 'block' ya da 'round'; stock: hammadde ölçüsü; size: parçanın dış ölçüsü; volume: parçanın hacmi; main, side: yüzey dökümü (worker.js).
// scale: kullanıcının kendi atölyesine göre düzeltmesi (Ayarlar), 1 = değişmez.
// { mill, turn }: gereken tezgâhların süresi, gerekmeyen null.
export function estimate({ type, stock, size, volume, material, main, side, scale = { turn: 1, mill: 1 } }) {
  const pace = PACE[kindOf(material)];
  if (type === 'block') {
    const wide = [...size].sort((a, b) => a - b)[1];
    return { turn: null, mill: total(milling({ removed: Math.max(0, stock[0] * stock[1] * stock[2] - volume), faces: together(main, side || NONE), wide, pace, loads: main.loads || 2, own: 5 }), scale.mill) };
  }
  // Mil: eksen etrafındaki yüzeyler tornada, düz kesikler, yan delikler ve kanallar frezede işlenir.
  const removed = Math.max(0, Math.PI / 4 * stock[0] ** 2 * stock[1] - volume), other = side ? area(side) / (area(side) + area(main) || 1) : 0, milled = other > 0.02 || side?.holes.length > 0;
  return {
    turn: total(turning({ removed: removed * (1 - (milled ? other : 0)), faces: main, wide: stock[0], pace }), scale.turn),
    mill: milled ? total(milling({ removed: removed * other, faces: side, wide: stock[0], pace, loads: side.loads || 1, own: 0 }), scale.mill) : null,
  };
}
