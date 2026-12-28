// İşleme süresi tahmini: kaba talaş + ince işleme + delikler + bağlama, takım değiştirme, çapak alma ve ölçme. Sonuç dakikadır.
// Hesap küçük adetli iş yapan atölyeye göredir; seri üretimde parça başı süre daha kısadır.
//   kaba freze: talaş genişliği 0,4 D, derinliği 0,5 D, kesme değerleri üretici tablolarının alt ucu (Hartner, strobel-industry.de)
//   ince freze: quotedpart.com süre hesabı (çelik 4 in²/dk, paslanmaz 2,4, alüminyum 8, pirinç 10,4)
//   torna: 1045 çelik örneği, kaba 120 m/dk ve 0,25 mm, ince 180 m/dk ve 0,10 mm (mechcodex.com); diğer malzemeler oranlanmıştır
//   delik: delik başına 0,3 dk yaklaşma ve puntalama (quotedpart.com); ilerleme kobaltlı HSS matkapla çalışan bir atölyenin çelik değerlerine uydurulmuştur, diğer malzemeler kesme hızına göre oranlanmıştır
//   takım değişimi 6-12 sn (anebon.com); çapak alma 3 dk ve ölçme 2 dk (quotebuddy.therness.com, braket örneği)
// USE: takımın gerçekten talaş kaldırdığı oran; giriş, çıkış ve boşta gezme geri kalanıdır.
const USE = 0.6, POWER = 5, CHANGE = 10 / 60; // POWER: tezgâhın kesmeye verebildiği güç, kW; CHANGE: takım değişimi, dk
const CLAMP = 15; // bağlama başına söküp takma, hizalama ve sıfırlama, dk (atölye değeri)
const RPM = { mill: 8000, turn: 2500 };
// mill: kaba vc (m/dk), Ø10 takımda fz (mm); fine: ince freze, cm²/dk; ball: serbest yüzey, cm²/dk; z: ağız; turn: kaba vc, kaba f, ince vc, ince f; drill: matkap ilerlemesinin çeliğe oranı; kc: özgül kesme kuvveti N/mm²
const CUT = {
  steel: { mill: [140, 0.05], fine: 25.8, ball: 3, z: 4, turn: [120, 0.25, 180, 0.1], drill: 1, kc: 2000 },
  stainless: { mill: [90, 0.045], fine: 15.5, ball: 2, z: 4, turn: [90, 0.2, 130, 0.1], drill: 0.6, kc: 2400 },
  iron: { mill: [130, 0.055], fine: 22, ball: 3, z: 4, turn: [110, 0.28, 160, 0.12], drill: 1.1, kc: 1200 },
  aluminium: { mill: [350, 0.06], fine: 51.6, ball: 6, z: 3, turn: [300, 0.25, 400, 0.12], drill: 3, kc: 700 },
  brass: { mill: [220, 0.05], fine: 51.6, ball: 5, z: 3, turn: [180, 0.2, 250, 0.1], drill: 2, kc: 800 },
  plastic: { mill: [250, 0.08], fine: 51.6, ball: 6, z: 3, turn: [200, 0.25, 300, 0.12], drill: 3, kc: 200 },
};
const NAMES = { 'Çelik': 'steel', 'Paslanmaz': 'stainless', 'Alüminyum': 'aluminium', 'Bronz': 'brass', 'Pirinç': 'brass', 'Dökme demir': 'iron', 'Delrin': 'plastic', 'Polyamid': 'plastic' };
const kindOf = m => !m?.density ? 'steel' : NAMES[m.name] || (m.density < 2.2 ? 'plastic' : m.density < 4 ? 'aluminium' : m.density < 7.4 && m.density > 6.8 ? 'iron' : m.density > 8.2 ? 'brass' : 'steel');

const speed = (vc, d, most) => Math.min(vc, Math.PI * d * most / 1000); // m/dk, tezgâhın devriyle sınırlı
const cap = (q, c) => Math.min(q, POWER * 6e7 / c.kc); // mm³/dk
// Delik: 0,3 dk yaklaşma ve puntalama; 3 çaptan derin delikte takım talaş boşaltmak için geri çekilir, süre 1,5 katına çıkar. Ø20'den büyük delik matkapla değil, freze ya da torna kalemiyle işlenir.
const SMALL = 20;
const drillFeed = d => 115 / Math.max(d, 2) ** 0.32; // çelikte mm/dk: Ø5'te 69, Ø10'da 55, Ø17'de 46
function drilling(holes, c) {
  let min = 0;
  for (const [d, depth, n] of holes) if (d <= SMALL) min += n * ((depth + 0.6 * d) * (depth > 3 * d ? 1.5 : 1) / (drillFeed(d) * c.drill) + 0.3);
  return min;
}
const sizes = holes => new Set(holes.filter(h => h[0] <= SMALL).map(h => h[0].toFixed(1))).size;
const bores = holes => holes.reduce((s, [d, depth, n]) => s + (d > SMALL ? Math.PI * d * depth * n : 0), 0);

// Çapak alma ve ölçme 5 dk; küçük parçada azalır, büyükte artar. cm²: parçanın yüzeyi.
const after = (cm2, base) => base * Math.min(2, Math.max(0.3, cm2 / 300));

function milling({ removed, faces, wide, c, loads, own }) {
  const D = wide < 25 ? 6 : wide < 80 ? 10 : 16, feed = speed(c.mill[0], D, RPM.mill) * 1000 / (Math.PI * D) * c.z * c.mill[1] * D / 10;
  const rough = removed / cap(0.4 * D * 0.5 * D * feed, c) / USE;
  const finish = (faces.flat + faces.round + bores(faces.holes)) / 100 / c.fine + faces.free / 100 / c.ball;
  const tools = 4 + (faces.free > 0) + sizes(faces.holes); // yüzey, kaba, ince, pah; serbest yüzeyde küre, her delik çapına matkap
  return { rough, finish, holes: drilling(faces.holes, c), setup: loads * CLAMP, other: tools * CHANGE + (own ? after(area(faces) / 100, 5) : 1) };
}
function turning({ removed, faces, wide, c }) {
  const rough = removed / cap(speed(c.turn[0], wide, RPM.turn) * 1000 * c.turn[1] * 2, c) / USE; // 2 mm talaş derinliği
  const finish = (faces.flat + faces.round + faces.free + 2 * bores(faces.holes)) / (speed(c.turn[2], wide, RPM.turn) * 1000 * c.turn[3]) / USE; // delik içi daha yavaş işlenir
  return { rough, finish, holes: drilling(faces.holes, c), setup: 2 * CLAMP, other: (4 + sizes(faces.holes)) * CHANGE + after(area(faces) / 100, 3) }; // iki yandan bağlama
}
const NONE = { flat: 0, round: 0, free: 0, holes: [] };
const together = (a, b) => ({ flat: a.flat + b.flat, round: a.round + b.round, free: a.free + b.free, holes: [...a.holes, ...b.holes] });
const area = f => f.flat + f.round + f.free + f.holes.reduce((s, [d, depth, n]) => s + Math.PI * d * depth * n, 0);
// other: takım değiştirme, çapak alma ve ölçme. Bölümler 0,1 dakikaya yuvarlanır ki ekrandaki satırlar toplamı tutsun.
export const PARTS = ['rough', 'finish', 'holes', 'setup', 'other'];
const total = (p, k) => { const o = Object.fromEntries(PARTS.map(n => [n, Math.round(p[n] * (n === 'setup' ? 1 : k) * 10) / 10])); return { ...o, min: Math.round(PARTS.reduce((s, n) => s + o[n], 0) * 10) / 10 }; };

// type: 'block' ya da 'round'; stock: hammadde ölçüsü; volume: parçanın hacmi; main, side: yüzey dökümü (worker.js).
// scale: kullanıcının kendi atölyesine göre düzeltmesi (Ayarlar), 1 = değişmez.
// { mill, turn }: gereken tezgâhların süresi, gerekmeyen null.
export function estimate({ type, stock, volume, material, main, side, scale = { turn: 1, mill: 1 } }) {
  const c = CUT[kindOf(material)];
  if (type === 'block') {
    const removed = Math.max(0, stock[0] * stock[1] * stock[2] - volume), wide = [...stock].sort((a, b) => a - b)[1];
    return { turn: null, mill: total(milling({ removed, faces: together(main, side || NONE), wide, c, loads: 1 + Math.max(1, main.ways || 1), own: true }), scale.mill) };
  }
  // Mil: eksen etrafındaki yüzeyler tornada, düz kesikler, yan delikler ve kanallar frezede işlenir.
  const removed = Math.max(0, Math.PI / 4 * stock[0] ** 2 * stock[1] - volume), other = side ? area(side) / (area(side) + area(main) || 1) : 0, milled = other > 0.02 || side?.holes.length > 0;
  return {
    turn: total(turning({ removed: removed * (1 - (milled ? other : 0)), faces: main, wide: stock[0], c }), scale.turn),
    mill: milled ? total(milling({ removed: removed * other, faces: side, wide: stock[0], c, loads: 1, own: false }), scale.mill) : null,
  };
}
