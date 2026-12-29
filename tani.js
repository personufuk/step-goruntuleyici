// Standart (hazır alınan) parçayı tanıma: önce adından, ad bir şey söylemiyorsa şeklinden.
// Sonuç { sure, why } ya da null. sure: adı açıkça standart parçanın adı; değilse yalnız uyarı verilir, son sözü kullanıcı söyler.
// why ekrana yazılır: üretici, norm ya da addaki kelime. Şekilden tanınanda { what, size }.

/* ---------- üreticiler ---------- */
// Kalıp, otomasyon, hareket, bağlantı ve otomotiv hatlarında kullanılan standart eleman üreticileri. Ad kendisi ayırt edici olmalı.
const MAKERS = `
Schunk, Zimmer, Festo, Destaco, De-Sta-Co, Tünkers, Tuenkers, Univer, Camozzi, Metal Work, Metalwork, Pneumax, Aventics, Norgren, Numatics, Airtac, Bimba, Clippard, Parker Hannifin, Rexroth, Hoerbiger, Mindman, Gimatic, OnRobot, Robotiq, Piab, Schmalz, Coval, Vuototecnica, Euchner, Pilz, Schmersal, Balluff, Turck, Pepperl, Baumer, Contrinex, Keyence, Omron, Wenglor, Leuze, Datalogic, Banner Engineering, Telemecanique, Murrelektronik, Phoenix Contact, Weidmüller, Weidmueller, Harting, Beckhoff, Mitsubishi Electric, Yaskawa, Lenze, Bonfiglioli, Wittenstein, Neugart, Nabtesco, Harmonic Drive, Stöber, Stoeber, Sumitomo Drive, SEW Eurodrive, Nord Drivesystems, Motovario, Oriental Motor, Maxon, Faulhaber, Dunkermotoren, Afag, Weiss Rundtisch, Stäubli, Staeubli, Atlas Copco, Desoutter, BTM Tog, Norgren BTM, Welker, Tox Pressotechnik, Hirotec,
Hiwin, Schaeffler, Timken, Koyo, Nachi, Iko Nippon, Rollon, Bosch Rexroth, Schneeberger, Franke Linear, Winkel, Igus, Drylin, Iglidur, Ewellix, Thomson Linear, Accuride, Rollvis, Steinmeyer, Kuroda, Rodriguez, Ringfeder, Ringspann, Tsubaki, Habasit, Forbo, Optibelt, Megadyne, KTR, Mayr, R+W, Ruland, Miki Pulley, Lovejoy, Ortlinghaus,
Fibro, Kukamet, Meusburger, Hasco, Strack, Steinel, Agathon, Danly, Dayton Lamina, Dayton Progress, Misumi, Punch Industry, Porter Precision, Moeller Punch, Pass Stanztechnik, Mate Precision, Rabourdin, Pedrotti, Cumsa, Knarr, Nonnenmann, Superior Die Set, Anchor Lamina, Lempco, Oiles, Sankyo Oilless, Omcr, Bordignon, Special Springs, Kaller, Strömsholmen, Stromsholmen, Dadco, Hyson, Azol Gas, Azolgas, Nitrogas, Raymond Spring, Lesjöfors, Lesjofors, Gutekunst, Lee Spring, Sodemann, Associated Spring, Voestalpine Dayton, Fcpk, Futaba, Progressive Components, PCS Company, Synventive, Mold-Masters, Moldmasters, Yudo, Ewikon, Günther Heisskanal, Guenther, Incoe, Thermoplay, Heitec, Staubli, Rectus, Nitto Kohki, Hotset, Hasberg, Kalıpyansan, Kalipyansan, Güvenal, Kalıpsan, Normsan, Kalpar, Kalıpeks, Rotelo,
Norelem, Kipp, Halder, Ganter, Elesa, Elesa+Ganter, Winco, JW Winco, Boutet, Carr Lane, Jergens, Vlier, Reid Supply, McMaster, Essentra, Bossard, Fabory, Böllhoff, Boellhoff, Heli-Coil, Helicoil, Ensat, Kerb Konus, Pem Fastener, Penn Engineering, Ejot, Arnold Umformtechnik, Unbrako, Holo-Krome, Nord-Lock, Nordlock, Heico-Lock, Hilti, Fischer Dübel, Würth, Wuerth, Reyher, Seeger, Rotor Clip, Smalley, Spirol, Driv-Lok, Trelleborg, Freudenberg, Simrit, Parker Prädifa, Kastaş, Kastas, Hallite, Garlock, Erwin Halder, Roemheld, Römheld, Enerpac, Hydrokomp, Vektek, Amf Andreas Maier, Andreas Maier, Erowa, System 3R, Lang Technik, Allmatic, Gressel, Bosch Profil, MiniTec, Maytec, 80/20 Inc, Item Industrietechnik, Swagelok, Legris, Prestolock, Bucher Hydraulics, Hawe, Hydac, Argo-Hytos, Lapp Kabel, Icotek, Rittal, Wago, Molex, Tyco Electronics, Amphenol, Lemo, Binder Connector, Skf, Fag`;
// Aynı adı taşıyan başka kelime, soyadı ya da müşteri de olabilir: yanında ürün kodu yoksa yalnız uyarılır.
const LOOSE = `SMC, THK, NSK, NTN, INA, SNR, NMB, IKO, PMI, TBI, CPC, SBC, ABBA, SICK, IFM, PHD, DME, D-M-E, PCS, AMF, KBS, SKD, CKD, ACE, LAPP, NORD, SEW, SIBO, Parker, Bosch, Siemens, Thomson, Danfoss, Panasonic, Delta, Schneider, Eaton, ABB, Fanuc, Kuka, Lang, Ace Controls, Weforma, Enidine, Zimmer Group, Winkel Rolle, Item Profil, Alfa Laval, Gunther, Hirose, Banner, Sunx, Weiss, Moeller, Mate, Dayton, Tox, Aro, Tolomatic, Humphrey, Sommer, Wampfler, Demag, Eberhard, Lamina, Atos, Gates, Opitz, Husky, Hummel, Taiyo, Sankyo, Camfil, Koganei`;

/* ---------- normlar ---------- */
// Civata, somun, pul, pim, segman, kama, yay, rulman, conta ve kalıp elemanı normları (DIN ile ISO karşılıkları: reyher.de).
const RANGE = (s) => { const out = new Set(); for (const p of s.split(/\s+/)) { const [a, b] = p.split('-').map(Number); for (let n = a; n <= (b || a); n++) out.add(n); } return out; };
const DIN = RANGE('1 7 84-88 93-97 124-128 137 172 173 179 186 188 258 261 302 315-318 338 404 405 417 427 431-440 443 444 462 464-467 470-472 478 479 480 508 525 546-553 557 561 562 564 571 580 582 603-608 609 610 615 616 625 628 630 635 653 660-662 703 705 711 720 741 755 787 797 906-917 921-938 960-988 1052 1440-1445 1469-1481 1530 1587 1624 1804 1810 1816 2080 2093 2095 2098 2215 2510 3017 3404 3567 3568 3760 3771 5401 5402 5405 5406 5412 5417 5418 6303 6304 6306 6311 6319-6321 6325 6330-6336 6340 6345 6348 6379 6388 6399 6791 6792 6796-6799 6880-6888 6899 6900-6914 6915-6928 7337 7338 7340 7343 7344 7346 7349 7500 7504 7513 7516 7603 7604 7616 7642 7967-7999 9021 9045 9811-9819 9825 9831 9832 9833 9835 9836 9841-9847 9861 11024 16903 16983 16984 24374 28129 28152 34800-34822 71412 71752 71802 71805 74361 82101');
const ISO = RANGE('15 355 773 1207 1234 1479-1483 1580 2009 2010 2338-2342 2491 2936 3601 4014-4018 4026-4036 4161 4162 4184 4379 4762 4766 6431 6432 6751 6752 7040-7053 7089-7094 7343 7379 7380 7412-7417 7434-7436 8020 8676 8734-8753 8765 9182 9427 10069 10071-10073 10242 10243 10505 10511-10513 10642 10643 10669 10673 10893 10907 11415 11901 12125 12126 12474 13337 14579-14587 15065 15071-15073 15480-15483 15552 15976-15984 16582 21269 21287 21780 21783 24014-24017 24032-24036');
const EN = RANGE('1661-1667 1515 14399 14218 15048 24014 24017 24032-24035 28738 28839');
const NORM = /(?:^|[^a-z])(din|iso|en|uni|jis|ansi|asme|gost|gb ?t|ts|nfe?|csn|bs)((?:[ _\-/]*(?:din|iso|en|iec|b|e|d))*)[ _\-:.]*(\d{1,6})(?!\.\d{3,4}(?!\d))/g;
const NOT_PART = new Set([286, 965, 1101, 1302, 2553, 2768, 6507, 8015, 9001, 9013, 13715, 14405, 16016, 21920, 10025, 10027, 10083, 10084, 10088, 10130, 10204, 10277, 10278, 485, 573, 754, 755, 1706]); // tolerans, malzeme ve çizim normları

/* ---------- kelimeler ---------- */
const FASTENER = 'civata|cıvata|vida|somun|pul|rondela|rondelalar|saplama|setskur|setuskur|imbus|segman|percin|gupilya|kopilya|pim|screws?|bolts?|nuts?|washers?|studs?|dowel|dowels|dowel ?pins?|circlips?|rivets?|setscrews?|grub ?screws?|shcs|bhcs|fhcs|schrauben?|muttern?|scheiben?|stifte?|zylinderstifte?|gewindestifte?|sechskantmuttern?|sechskantschrauben?|zylinderschrauben?|senkschrauben?|sicherungsringe?|passfedern?|vis|ecrou|rondelle|goupille|vite|dado|rosetta|spina';
const BOUGHT = 'rulman|bearings?|kugellager|waelzlager|linearlager|yay|springs?|druckfedern?|gasfedern?|gasdruckfedern?|disc ?springs?|gazli ?yay|azotlu ?yay|o[ -]?ring|kece|seals?|simmerring|sensorler|sensor|sensors|proximity|encoder|servomotor|gearmotor|reduktor|redüktor|gearbox|getriebe|kaplin|couplings?|kupplung|rakor|fittings?|konnektor|connectors?|gripper|greifer|shock ?absorbers?|amortisor|itici ?pim|ejector ?pins?|ejector ?sleeves?|auswerferstifte?|segment ?ring|kama|copilya|perno|linear ?guides?|lineer ?araba|lineer ?ray|linear ?rail|ballscrews?|vidali ?mil|kramayer|mafsal|rod ?end|spherical ?bearing|caster|tekerlek|eyebolts?|mapa|klemens|kablo ?kanali|energy ?chain|cable ?chain|pressure ?gauge|manometre|push ?button|limit ?switch|solenoid ?valve|valve ?island';
// Hazır elemana bağlanan ama atölyede yapılan parça: üretici adı geçse de kesin sayılmaz.
const MADE = /(?:^|[^a-z])(?:\w*plaka\w*|plates?|\w*platten?|lama|adapt\w*|aparat\w*|braket\w*|brackets?|destek\w*|supports?|baglanti\w*|konsol\w*|mount\w*|fixtures?|fikstur\w*|holders?|tutucu\w*|yuva\w*|ozel|custom|modifi\w*|revi[zs]\w*|montaj\w*|assy|assembly|grub?u?)(?![a-z])/;

/* ---------- ürün kodları ---------- */
// [üretici ya da tür, biçim, kesin mi]
const CODES = [
  ['Festo', /(?:^|[^A-Z])(?:DGST|DGSL|DSNUP?|C?R?DSNU|DSBC|DSBG|DSBF|ADNGF|ADVUL?|DNCB?|DFM|DPZ|DRRD|HGP[TLCDMP]|HGD[TD]|HGWC|HGR[TC]|DHPS|DHDS|DHWS|DHRS|DHEB|EGSL|EGSK|EGSC|ELGA|ELGC|EPCO|EPCC|SMT|SME|SIEN|DYEF|DYSC|YSRW?|GRL[AOZ]|QSM?[LFTYH]*|VUV[GS]|VASB|ADN|SLT|SLF|SPZ|FK|SG|CRSG)(?:-[A-Z0-9]+)*-[A-Z]{0,2}\d/, true],
  ['SMC', /(?:^|[^A-Z])(?:C?D?Q2[A-Z]{0,2}\d{2}|C?D?QS[A-Z]?\d{2}|MGP[MLA]\d{2}|CD?XS[MLJW]{0,2}\d{1,2}|MH[ZLFSKTWC]\d?-?\d{2}|MX[SQJHPWFY]\d{1,2}|C?D?J2[A-Z]?\d{1,2}|C?D?M2[A-Z]{1,2}\d{2}|C?D?U[JK]?[BN]?\d{1,2}-\d|MSQ[AB]\d{1,3}|K[QJ]2?[A-Z]\d{2}-|AS\d{4}F?|SY\d{4}-|CP96|CP95|C[59]5S)/, true],
  ['Schunk', /(?:^|[^A-Z])(?:PGN|PZN|PZB|JGP|JGZ|EGP|EGK|EGU|KGG|MPG|MPC|SRU|SRH|SWS|SWM|OPS|OPR|KTG|GSM|SWG|DPG|DPZ|LGP|LGZ)(?:-PLUS)?(?:-[A-Z]{1,3})?[- _]\d{1,3}(?!\d)/, false],
  ['THK', /(?:^|[^A-Z])(?:HSR|SSR|SHS|SHW|SRS|RSR|SVR|SVS)\d{1,2}[A-Z]{0,4}(?![A-Z0-9])/, true],
  ['Hiwin', /(?:^|[^A-Z])(?:HG[HWLR]|EG[HWR]|QH[HW]|QE[HW]|RG[HWR]|MG[NW][CHR]?)\d{1,2}[A-Z]{0,2}(?![A-Z0-9])/, true],
  ['Rulman', /(?:^|[^A-Z0-9.])(?:6[0-4]\d{2}|6[0-9]{2}|16\d{3}|618\d{2}|619\d{2}|7[023]\d{2}|3[023]\d{3}|2[2-3]\d{3}|51\d{3}|NU ?\d{3,4}|NK ?\d{2}|HK ?\d{4}|LMK?F? ?\d{1,2})[- _]?(?:2RS[1HR]?|RSR?|ZZ|2Z|DDU|VV|LLU|UU|LUU)(?![A-Z0-9])/, true],
  ['Hasco', /(?:^|[^A-Z0-9])Z ?\d{1,4}[A-Z]?\/\d+(?:[X/-]\d+)*/, true],
  ['Hasco', /^Z ?\d{2,4}[A-Z]?[-_ ]\d+(?:[.,]\d+)?[X*]\d+/, false],
  ['Meusburger', /^E ?[1-9]\d{3}(?:\/| ?-| )\d+(?:[.,]\d+)?(?:[X*-]\d+)?/, false],
  ['Fibro', /(?:^|[^0-9.])2\d{3}\.\d{2}\.\d{3,5}(?:\.\d{2,4})*(?![0-9])/, false],
  ['Kipp', /(?:^|[^A-Z0-9])K\d{4}[._ -]\d{2,}/, false],
  ['Misumi', /(?:^|[^A-Z0-9])(?:P?S?SFJ|P?SFU|SSF[JU]|LHF[CRS]W?|LMU|LMH[A-Z]*|SGP[ABN]|MSD|CLB[A-Z]*|HFS\d?|GFS|SHC[BA]?|CBM?S?)\d{1,3}(?:-\d+)+/, false],
];

/* ---------- adından ---------- */
const plain = s => s.toLowerCase().replace(/i̇/g, 'i').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const names = s => s.split(',').map(n => n.trim()).filter(Boolean);
const spaced = s => plain(s).replace(/[^a-z0-9]+/g, ' ').trim();
// Üretici adları tek düzenli ifadede: uzun parça listesinde de anında biter.
const maker = list => { const by = new Map(names(list).map(n => [spaced(n), n])); return { by, find: new RegExp(`(?:^|[^a-z])(${[...by.keys()].sort((a, b) => b.length - a.length).join('|')})(?![a-z])`) }; };
const known = maker(MAKERS), loose = maker(LOOSE);
const word = list => new RegExp(`(?:^|[^a-z])(${plain(list)})(?![a-z])`);
const fastener = word(FASTENER), bought = word(BOUGHT);
const SIZE = /(?:^|[^a-z0-9])m ?(\d{1,2}(?:[.,]\d)?)(?: ?[x*×] ?\d+(?:[.,]\d+)?)*(?![a-z0-9])/, LONG = /(?:^|[^a-z0-9])m ?\d{1,2}(?:[.,]\d)? ?[x*×] ?\d+(?:[.,]\d+)?/;
const hasCode = s => s.split(' ').some(w => w.length >= 4 && /\d/.test(w) && !/^\d{1,3}(?:x\d+)*$/.test(w)); // MGPM20, 6205, HSR15

function read(name) {
  const low = plain(name), flat = spaced(name), up = low.toUpperCase(), made = MADE.test(low);
  for (const [, body, more, no] of low.matchAll(NORM)) {
    const n = Number(no), all = `${body}${more}`;
    if (NOT_PART.has(n) && !(body === 'din' && !/iso|en/.test(more) && DIN.has(n) && fastener.test(low))) continue;
    const sure = /din/.test(all) && DIN.has(n) || /iso/.test(all) && ISO.has(n) || /en/.test(all) && (EN.has(n) || ISO.has(n));
    if (sure || no.length > 2 && !['en', 'ts', 'bs', 'nf', 'nfe'].includes(all.trim())) return { sure, why: `${[...new Set(all.toUpperCase().split(/[^A-Z]+/).filter(Boolean))].join(' ')} ${no}` };
  }
  let hit = flat.match(known.find);
  if (hit) return { sure: !made, why: known.by.get(hit[1]) };
  for (const [who, form, sure] of CODES) if ((hit = up.match(form))) return { sure: sure && !made, why: who === 'Rulman' ? hit[0].replace(/^[^A-Z0-9]/, '') : who };
  hit = flat.match(loose.find);
  if (hit) return { sure: !made && hasCode(flat.replace(hit[1], '')), why: loose.by.get(hit[1]) };
  const size = low.match(SIZE), kind = low.match(fastener);
  if (kind) return { sure: !!size && !made, why: size ? `M${size[1].replace('.', ',')} ${kind[1]}` : kind[1] };
  if ((hit = low.match(bought))) return { sure: false, why: hit[1] };
  if (LONG.test(low)) return { sure: false, why: `M${size?.[1] || ''}` };
  return null;
}
const NAMELESS = /^(?:instance|solid|body|part|shape|product|component|govde|parca|katı|kati|unnamed|adsiz|open|compound|geometr\w*)[ _.\-#0-9]*$|^\d{0,4}$/;
const seen = new Map();
const cached = name => { if (!seen.has(name)) { if (seen.size > 5000) seen.clear(); seen.set(name, read(name)); } return seen.get(name); };
// own: parçanın adları; above: içinde olduğu montajların adları, yakından uzağa. Üretici montajının içindeki adsız parça da ondandır;
// kendi adı olan parça oraya eklenmiş olabilir, o yalnız uyarı alır.
export function byName(own, above = []) {
  let best = null;
  for (const n of own) if (n) { const r = cached(n); if (r?.sure) return r; best ||= r; }
  if (best) return best;
  const unnamed = own.every(n => !n || NAMELESS.test(plain(n)));
  for (const n of above) if (n) { const r = cached(n); if (r?.sure) return { sure: unnamed, why: r.why }; }
  return null;
}

/* ---------- şeklinden ---------- */
// Diş çapı -> altı köşe anahtar ağızları (DIN ve ISO), imbus başlı civatanın anahtarı ve baş çapı (ISO 4762), havşa başlının (ISO 10642) ve bombe başlının (ISO 7380) anahtarı
const M = { 3: [[5.5], 2.5, 5.5, 2, 2], 4: [[7], 3, 7, 2.5, 2.5], 5: [[8], 4, 8.5, 3, 3], 6: [[10], 5, 10, 4, 4], 8: [[13], 6, 13, 5, 5], 10: [[16, 17], 8, 16, 6, 6], 12: [[18, 19], 10, 18, 8, 8], 14: [[21, 22], 12, 21, 10, 10], 16: [[24], 14, 24, 10, 10], 18: [[27], 14, 27, 12, 12], 20: [[30], 17, 30, 12, 12], 24: [[36], 19, 36, 14, 14], 30: [[46], 22, 45, 17, 17] };
// Pul: delik çapları ve dış çaplar (ISO 7089, 7092, 7093)
const WASHER = { 3: [[3.2], [6, 7, 9]], 4: [[4.3], [8, 9, 12]], 5: [[5.3], [9, 10, 15]], 6: [[6.4], [11, 12, 18]], 8: [[8.4], [15, 16, 24]], 10: [[10.5], [18, 20, 30]], 12: [[13], [20, 24, 37]], 14: [[15], [24, 28, 44]], 16: [[17], [28, 30, 50]], 20: [[21, 22], [34, 37, 60]], 24: [[25, 26], [39, 44, 72]], 30: [[31, 33], [50, 56, 92]] };
const PIN = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20], LENGTHS = [4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 35, 36, 40, 45, 50, 55, 60, 70, 80, 90, 100, 120];
const near = (a, b, d = 0.06) => Math.abs(a - b) <= d, among = (list, v, d) => list.some(x => near(x, v, d));
// s: { hexOut, hexIn: altı köşe anahtar ağızları; out, in: eksen etrafındaki dış ve iç çaplar; length; flats: eksene dik düzlem sayısı; rest: başka yüzey sayısı }
export function byShape(s) {
  if (!s) return null;
  const hit = (what, size) => ({ sure: false, what, size });
  for (const [m, [keys, key, head, sunk, round]] of Object.entries(M)) {
    const d = +m, shank = s.out.some(v => v >= d * 0.76 && v <= d * 1.01), bore = s.in.some(v => v >= d * 0.78 && v <= d * 1.03);
    if (shank && s.length > d * 0.8 && (among(s.hexOut, keys[0]) || keys[1] && among(s.hexOut, keys[1]))) return hit('cıvata', `M${m}`);
    if (shank && s.length > d && (among(s.hexIn, key) && among(s.out, head, 0.35) || among([...s.hexIn], sunk) && !among(s.out, head, 0.35) && !s.out.some(v => v > d * 2.3) && s.rest <= 8 || among(s.hexIn, round) && s.out.some(v => v > d * 1.5))) return hit('cıvata', `M${m}`);
    if (bore && !shank && s.length >= d * 0.35 && s.length <= d * 1.25 && keys.some(k => among(s.hexOut, k))) return hit('somun', `M${m}`);
  }
  if (s.hexOut.length || s.hexIn.length || s.rest) return null;
  if (s.flats === 2 && s.in.length === 1 && s.out.length === 1) for (const [m, [holes, sides]] of Object.entries(WASHER)) if (among(holes, s.in[0]) && among(sides, s.out[0]) && s.length <= +m * 0.35 + 0.3) return hit('pul', `M${m}`);
  if (!s.in.length && s.out.length === 1 && among(PIN, s.out[0], 0.03) && among(LENGTHS, s.length, 0.05) && s.length >= s.out[0] * 1.2 && s.length <= s.out[0] * 12) return hit('pim', `Ø${s.out[0].toFixed(1).replace(/\.0$/, '').replace('.', ',')}`);
  return null;
}
