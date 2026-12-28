// İşleme süresi tahmini: kaba talaş + ince işleme + delikler + bağlama ve takım değiştirme. Sonuç dakikadır.
// Kesme değerleri üretici tablolarından:
//   freze: Hartner, sert metal parmak freze Ø10 (hartner.de, fraeswerkzeuge_en.pdf); plastik: strobel-industry.de kesme değerleri tablosu
//   torna: strobel-industry.de, aralıkların ortası; matkap: Iscar SOLID DRILL kataloğu, aralıkların ortası (pirinç, bronz ve plastik ilerlemesi varsayım)
// Kesme dışı süreler: takım değişimi 5-10 sn (cncoptimization.com), torna 1-2 sn, söküp bağlama 40 sn (quotebuddy.therness.com).
// USE: takımın gerçekten talaş kaldırdığı oran. Kaynaklarda kesme dışı pay %40-70 verilir, ortası alındı.
const USE = 0.5, POWER = 5; // tezgâhın kesmeye verebildiği güç, kW
const RPM = { mill: 10000, turn: 3000 };
// mill: kaba vc, kaba fz, ince vc, ince fz (m/dk, mm; Ø10), z: ağız; turn: kaba vc, kaba f, ince vc, ince f; drill: vc, f / çap; kc: özgül kesme kuvveti N/mm²
const CUT = {
  steel: { mill: [200, 0.07, 280, 0.055], z: 4, turn: [180, 0.25, 250, 0.12], drill: [100, 0.025], kc: 2000 },
  stainless: { mill: [120, 0.055, 140, 0.05], z: 4, turn: [150, 0.2, 200, 0.1], drill: [50, 0.0115], kc: 2400 },
  iron: { mill: [180, 0.07, 220, 0.06], z: 4, turn: [180, 0.3, 250, 0.15], drill: [95, 0.035], kc: 1200 },
  aluminium: { mill: [600, 0.07, 1000, 0.06], z: 3, turn: [500, 0.3, 700, 0.12], drill: [185, 0.035], kc: 700 },
  brass: { mill: [300, 0.055, 400, 0.055], z: 3, turn: [250, 0.2, 350, 0.1], drill: [100, 0.02], kc: 800 },
  plastic: { mill: [250, 0.1, 300, 0.08], z: 3, turn: [250, 0.25, 350, 0.12], drill: [80, 0.025], kc: 200 },
};
const NAMES = { 'Çelik': 'steel', 'Paslanmaz': 'stainless', 'Alüminyum': 'aluminium', 'Bronz': 'brass', 'Pirinç': 'brass', 'Dökme demir': 'iron', 'Delrin': 'plastic', 'Polyamid': 'plastic' };
const kindOf = m => !m?.density ? 'steel' : NAMES[m.name] || (m.density < 2.2 ? 'plastic' : m.density < 4 ? 'aluminium' : m.density < 7.4 && m.density > 6.8 ? 'iron' : m.density > 8.2 ? 'brass' : 'steel');

const speed = (vc, d, most) => Math.min(vc, Math.PI * d * most / 1000); // m/dk, tezgâhın devriyle sınırlı
const cap = (q, c) => Math.min(q, POWER * 6e7 / c.kc); // mm³/dk
// Delik: puntalama ve delme iki geçiş, her deliğe yaklaşma 0,1 dk. Ø20'den büyük delik matkapla değil, freze ya da torna kalemiyle işlenir.
const SMALL = 20;
function drilling(holes, c, most) {
  let min = 0;
  for (const [d, depth, n] of holes) if (d <= SMALL) min += n * (2 * (depth + 0.3 * d) / (speed(c.drill[0], d, most) * 1000 / (Math.PI * d) * c.drill[1] * d) + 0.1);
  return min;
}
const sizes = holes => new Set(holes.filter(h => h[0] <= SMALL).map(h => h[0].toFixed(1))).size;
const bores = holes => holes.reduce((s, [d, depth, n]) => s + (d > SMALL ? Math.PI * d * depth * n : 0), 0);

function milling({ removed, faces, wide, c, loads }) {
  const D = wide < 30 ? 6 : wide < 150 ? 10 : 16, feed = (vc, fz) => speed(vc, D, RPM.mill) * 1000 / (Math.PI * D) * c.z * fz * D / 10;
  const rough = removed / cap(0.5 * D * 0.75 * D * feed(c.mill[0], c.mill[1]), c) / USE;
  const fine = feed(c.mill[2], c.mill[3]), finish = ((faces.flat + faces.round + bores(faces.holes)) / (0.5 * D) + faces.free / (0.03 * D)) / fine / USE; // düz yüzeyde yarım çap, serbest yüzeyde ince sıralar
  return { rough, finish, holes: drilling(faces.holes, c, RPM.mill), idle: loads * 1.5 + (3 + (faces.free > 0) + sizes(faces.holes)) * 8 / 60 };
}
function turning({ removed, faces, wide, c }) {
  const rough = removed / cap(speed(c.turn[0], wide, RPM.turn) * 1000 * c.turn[1] * 2, c) / USE; // 2 mm talaş derinliği
  const finish = (faces.flat + faces.round + faces.free + bores(faces.holes)) / (speed(c.turn[2], wide, RPM.turn) * 1000 * c.turn[3]) / USE;
  return { rough, finish, holes: drilling(faces.holes, c, RPM.turn), idle: 2 * 40 / 60 + (3 + sizes(faces.holes)) * 2 / 60 };
}
const NONE = { flat: 0, round: 0, free: 0, holes: [] };
const together = (a, b) => ({ flat: a.flat + b.flat, round: a.round + b.round, free: a.free + b.free, holes: [...a.holes, ...b.holes] });
const area = f => f.flat + f.round + f.free + f.holes.reduce((s, [d, depth, n]) => s + Math.PI * d * depth * n, 0);
const total = p => ({ ...p, min: p.rough + p.finish + p.holes + p.idle });

// type: 'block' ya da 'round'; stock: hammadde ölçüsü; volume: parçanın hacmi; main, side: yüzey dökümü (worker.js).
// { mill, turn }: gereken tezgâhların süresi, gerekmeyen null.
export function estimate({ type, stock, volume, material, main, side }) {
  const c = CUT[kindOf(material)];
  if (type === 'block') {
    const removed = Math.max(0, stock[0] * stock[1] * stock[2] - volume), wide = [...stock].sort((a, b) => a - b)[1];
    return { turn: null, mill: total(milling({ removed, faces: together(main, side || NONE), wide, c, loads: 2 })) };
  }
  // Mil: eksen etrafındaki yüzeyler tornada, düz kesikler, yan delikler ve kanallar frezede işlenir.
  const removed = Math.max(0, Math.PI / 4 * stock[0] ** 2 * stock[1] - volume), other = side ? area(side) / (area(side) + area(main) || 1) : 0, milled = other > 0.02 || side?.holes.length > 0;
  return {
    turn: total(turning({ removed: removed * (1 - (milled ? other : 0)), faces: main, wide: stock[0], c })),
    mill: milled ? total(milling({ removed: removed * other, faces: side, wide: stock[0], c, loads: 1 })) : null,
  };
}
