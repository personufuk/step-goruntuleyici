// İşleme süresi tahmini: kaba talaş + ince işleme + delikler + bağlama + çapak alma ve ölçme. Sonuç dakikadır.
// Hesap küçük adetli iş yapan atölyeye göredir; seri üretimde parça başı süre daha kısadır.
//   freze: gerçek takım yollarından çıkarılmış ortalama debi ve alan hızları, sert (çelik, dökme demir) ve yumuşak (alüminyum, pirinç, plastik) malzeme için
//   paslanmaz: çeliğin 0,6 katı hız (quotedpart.com: ince freze çelikte 4, paslanmazda 2,4 in²/dk)
//   torna: 1045 çelik örneği, kaba 120 m/dk ve 0,25 mm, ince 180 m/dk ve 0,10 mm (mechcodex.com); diğer malzemeler oranlanmıştır
//   delik: kobaltlı HSS matkapla gagalayarak delme, bir atölyenin ilerleme değerlerine uydurulmuştur
//   takım değişimi 6-12 sn (anebon.com); çapak alma 3 dk ve ölçme 2 dk (quotebuddy.therness.com, braket örneği)
const CLAMP = 15; // bağlama başına söküp takma, hizalama ve sıfırlama, dk (atölye değeri)
const REAL = 1.35; // tezgâhtaki süre, CAM programının hesapladığının 1,25-1,5 katıdır (atölye değeri); takım değişimi buna dahildir
const USE = 0.6, POWER = 5, CHANGE = 10 / 60, RPM = 2500; // torna. USE: takımın gerçekten talaş kaldırdığı oran; POWER: kesmeye verilen güç, kW; CHANGE: takım değişimi, dk
// skin: ham ölçüden dış ölçüye inen talaş, core: içeriden boşaltılan talaş (cm³/dk). İnce işleme cm²/dk: face alın ve taban, edge dış çevre, wall cep ve basamak duvarı, mixed ayırt edilemeyen, free serbest yüzey. peck: gaga, mm
const HARD = { skin: 12, core: 6.8, face: 25, edge: 70, wall: 7, mixed: 15, free: 2.3, drill: 1, peck: 2 };
const SOFT = { skin: 13, core: 7.7, face: 35, edge: 110, wall: 40, mixed: 35, free: 3, drill: 1.1, peck: 3 };
// slow: hızın kendi grubuna oranı; turn: kaba vc (m/dk), kaba f (mm), ince vc, ince f; kc: özgül kesme kuvveti N/mm²
const CUT = {
  steel: { mill: HARD, slow: 1, turn: [120, 0.25, 180, 0.1], kc: 2000 },
  stainless: { mill: HARD, slow: 0.6, turn: [90, 0.2, 130, 0.1], kc: 2400 },
  iron: { mill: HARD, slow: 1, turn: [110, 0.28, 160, 0.12], kc: 1200 },
  aluminium: { mill: SOFT, slow: 1, turn: [300, 0.25, 400, 0.12], kc: 700 },
  brass: { mill: SOFT, slow: 1, turn: [180, 0.2, 250, 0.1], kc: 800 },
  plastic: { mill: SOFT, slow: 1, turn: [200, 0.25, 300, 0.12], kc: 200 },
};
const NAMES = { 'Çelik': 'steel', 'Paslanmaz': 'stainless', 'Alüminyum': 'aluminium', 'Bronz': 'brass', 'Pirinç': 'brass', 'Dökme demir': 'iron', 'Delrin': 'plastic', 'Polyamid': 'plastic' };
const kindOf = m => !m?.density ? 'steel' : NAMES[m.name] || (m.density < 2.2 ? 'plastic' : m.density < 4 ? 'aluminium' : m.density < 7.4 && m.density > 6.8 ? 'iron' : m.density > 8.2 ? 'brass' : 'steel');

const speed = (vc, d) => Math.min(vc, Math.PI * d * RPM / 1000); // m/dk, tezgâhın devriyle sınırlı
const cap = (q, c) => Math.min(q, POWER * 6e7 / c.kc); // mm³/dk
// Ø20'den büyük delik matkapla değil, freze ya da torna kalemiyle işlenir.
const SMALL = 20, drillFeed = d => 115 / Math.max(d, 2) ** 0.32; // çelikte mm/dk: Ø5'te 69, Ø10'da 55, Ø17'de 46
function drilling(holes, { mill, slow }) {
  let min = 0;
  for (const [d, depth, n] of holes) if (d <= SMALL) {
    const way = depth + 0.3 * d + 2, pecks = Math.ceil(way / mill.peck);
    min += n * ((way + 2 * (pecks - 1)) / (drillFeed(d) * mill.drill * slow) + 0.17);
  }
  return min;
}
const drilled = holes => holes.reduce((s, [d, depth, n]) => s + (d <= SMALL ? Math.PI / 4 * d * d * depth * n : 0), 0);
const sizes = holes => new Set(holes.filter(h => h[0] <= SMALL).map(h => h[0].toFixed(1))).size;
const bores = holes => holes.reduce((s, [d, depth, n]) => s + (d > SMALL ? Math.PI * d * depth * n : 0), 0);

// Çapak alma ve ölçme 5 dk; küçük parçada azalır, büyükte artar. cm²: parçanın yüzeyi.
const after = (cm2, base) => base * Math.min(2, Math.max(0.3, cm2 / 300));

// Dar parçaya büyük takım girmez, içi daha yavaş boşaltılır. İçeriden çok talaş kalkan geniş parçada ilk 150 cm³'ten sonrası büyük takımla gider.
function hollow(cm3, wide, m) {
  if (wide < 60) return cm3 / (m.core * Math.min(1, Math.max(0.4, wide / 40)));
  return Math.min(cm3, 150) / m.core + Math.max(0, cm3 - 150) / m.skin;
}
// skin, core: mm³
function milling({ skin, core, faces, wide, c, loads, own }) {
  const m = c.mill, k = REAL / c.slow, { face, edge, wall } = faces.flats || { face: 0, edge: 0, wall: 0 }, rest = faces.flats ? 0 : faces.flat;
  const rough = skin / 1000 / m.skin + hollow(Math.max(0, core - drilled(faces.holes)) / 1000, wide, m);
  const finish = (face / m.face + edge / m.edge + (wall + bores(faces.holes)) / m.wall + (rest + faces.round) / m.mixed + faces.free / m.free) / 100;
  return { rough: rough * k, finish: finish * k, holes: drilling(faces.holes, c) * REAL, setup: loads * CLAMP, other: own ? after(area(faces) / 100, 5) : 1 };
}
function turning({ removed, faces, wide, c }) {
  const rough = removed / cap(speed(c.turn[0], wide) * 1000 * c.turn[1] * 2, c) / USE; // 2 mm talaş derinliği
  const finish = (faces.flat + faces.round + faces.free + 2 * bores(faces.holes)) / (speed(c.turn[2], wide) * 1000 * c.turn[3]) / USE; // delik içi daha yavaş işlenir
  return { rough, finish, holes: drilling(faces.holes, c), setup: 2 * CLAMP, other: (4 + sizes(faces.holes)) * CHANGE + after(area(faces) / 100, 3) }; // iki yandan bağlama
}
const NONE = { flat: 0, round: 0, free: 0, holes: [] };
const together = (a, b) => ({ flats: a.flats, flat: a.flat + b.flat, round: a.round + b.round, free: a.free + b.free, holes: [...a.holes, ...b.holes] });
const area = f => f.flat + f.round + f.free + f.holes.reduce((s, [d, depth, n]) => s + Math.PI * d * depth * n, 0);
// other: çapak alma ve ölçme, tornada takım değişimi de. Bölümler 0,1 dakikaya yuvarlanır ki ekrandaki satırlar toplamı tutsun.
export const PARTS = ['rough', 'finish', 'holes', 'setup', 'other'];
const total = (p, k) => { const o = Object.fromEntries(PARTS.map(n => [n, Math.round(p[n] * (n === 'setup' ? 1 : k) * 10) / 10])); return { ...o, min: Math.round(PARTS.reduce((s, n) => s + o[n], 0) * 10) / 10 }; };

// type: 'block' ya da 'round'; stock: hammadde ölçüsü; size: parçanın dış ölçüsü; volume: parçanın hacmi; main, side: yüzey dökümü (worker.js).
// scale: kullanıcının kendi atölyesine göre düzeltmesi (Ayarlar), 1 = değişmez.
// { mill, turn }: gereken tezgâhların süresi, gerekmeyen null.
export function estimate({ type, stock, size, volume, material, main, side, scale = { turn: 1, mill: 1 } }) {
  const c = CUT[kindOf(material)];
  if (type === 'block') {
    const box = size[0] * size[1] * size[2], wide = [...size].sort((a, b) => a - b)[1];
    return { turn: null, mill: total(milling({ skin: Math.max(0, stock[0] * stock[1] * stock[2] - box), core: Math.max(0, box - volume), faces: together(main, side || NONE), wide, c, loads: 1 + Math.max(1, main.ways || 1), own: true }), scale.mill) };
  }
  // Mil: eksen etrafındaki yüzeyler tornada, düz kesikler, yan delikler ve kanallar frezede işlenir.
  const removed = Math.max(0, Math.PI / 4 * stock[0] ** 2 * stock[1] - volume), other = side ? area(side) / (area(side) + area(main) || 1) : 0, milled = other > 0.02 || side?.holes.length > 0;
  return {
    turn: total(turning({ removed: removed * (1 - (milled ? other : 0)), faces: main, wide: stock[0], c }), scale.turn),
    mill: milled ? total(milling({ skin: 0, core: removed * other, faces: side, wide: stock[0], c, loads: 1, own: false }), scale.mill) : null,
  };
}
