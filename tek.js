// Montajdan tek parça: seçilen parçanın kayıtlarını dosyadan olduğu gibi alır, ayrı bir STEP dosyası yazar.
// Geometri, ad ve renk yeniden hesaplanmaz. Ayrı bir işte çalışır, iş bitince belleği geri verilir.
import { scan, sorted, tools, reader, isRepresentation, T } from './bol.js?v=1';

// STEP yazısını çözer: '' , \X2\0130\X0\ , \X\C7 , \S\g ve doğrudan yazılmış Türkçe harfler.
function decode(raw) {
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  let s;
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { s = new TextDecoder('windows-1254').decode(bytes); }
  return s.replace(/''/g, "'").replace(/\\X2\\([0-9A-F]+)\\X0\\/gi, (_, h) => h.replace(/.{4}/g, c => String.fromCharCode(parseInt(c, 16)))).replace(/\\X\\([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\S\\(.)/g, (_, c) => String.fromCharCode(c.charCodeAt(0) + 128)).replace(/\\\\/g, '\\');
}
const plain = s => s.replace(/\s+/g, ' ').trim();

// want: { name: ürünün dosyadaki adı, faces: yüzey sayısı, points: köşelerinden örnekler, body: gövdenin sırası ya da -1, bodies: gövde sayısı }
// Hangi parça olduğundan emin olunamazsa null.
export function pull(buffer, want) {
  const f = scan(new Uint8Array(buffer), true), get = f && sorted(f);
  if (!get) return null;
  const { b, types, from, to } = f, { list, all, textOf } = reader(f), isRep = isRepresentation(f), { gather, write } = tools(f, get);
  const kids = new Map(), links = new Map(), found = [];
  for (const k of get(T.NEXT_ASSEMBLY_USAGE_OCCURRENCE)) { const up = list(k, 0); kids.has(up) ? kids.get(up).push(k) : kids.set(up, [k]); }
  for (const k of get(T.SHAPE_REPRESENTATION_RELATIONSHIP)) for (const r of all(k)) if (isRep(r)) links.has(r) ? links.get(r).push(k) : links.set(r, [k]);
  const placing = new Set(); // montajdaki yerleştirmeler, parçanın kendi biçimi değil
  for (const k of get(T.CONTEXT_DEPENDENT_SHAPE_REPRESENTATION)) placing.add(list(k, 0));
  const shapeOf = new Map(); // tanım -> { sdr, ties, reps }
  for (const k of get(T.SHAPE_DEFINITION_REPRESENTATION)) {
    const shape = list(k, 0), rep = list(k, 1), def = shape >= 0 && types[shape] === T.PRODUCT_DEFINITION_SHAPE ? list(shape) : -1;
    if (def < 0 || types[def] !== T.PRODUCT_DEFINITION && types[def] !== T.PRODUCT_DEFINITION_WITH_ASSOCIATED_DOCUMENTS || !isRep(rep)) continue;
    const ties = new Set(), reps = new Set([rep]);
    for (const r of reps) for (const tie of links.get(r) || []) if (!placing.has(tie)) { ties.add(tie); for (const o of all(tie)) if (isRep(o)) reps.add(o); }
    if (shapeOf.has(def)) return null;
    shapeOf.set(def, { sdr: k, ties: [...ties], reps: [...reps] });
    const product = [...all(list(def))].find(r => types[r] === T.PRODUCT), names = product === undefined ? null : /PRODUCT\s*\(\s*'((?:[^']|'')*)'\s*,\s*(?:'((?:[^']|'')*)'|\$)/.exec(textOf(product));
    if (names) found.push({ def, name: plain(decode(names[2] || names[1])) });
  }
  const seedsOf = def => { // parça ya da altındakilerle birlikte alt montaj
    const defs = new Set([def]), uses = new Set();
    for (const d of defs) for (const k of kids.get(d) || []) { uses.add(k); defs.add(list(k, 1)); }
    const seeds = [...uses];
    if (uses.size) for (const k of get(T.CONTEXT_DEPENDENT_SHAPE_REPRESENTATION)) if (uses.has(list(list(k, 1)))) seeds.push(k);
    for (const d of defs) { const s = shapeOf.get(d); if (s) seeds.push(s.sdr, ...s.ties); }
    return seeds;
  };
  // Aynı adda birkaç ürün varsa ya da ad eşleşmediyse geometrisine bakılır: yüzey sayısı ve köşelerin yeri.
  const word = k => { let i = from[k], s = ''; while (b[i++] !== 61); while (b[i] <= 32) i++; while (b[i] >= 48 && b[i] <= 95 && s.length < 20) s += String.fromCharCode(b[i++]); return s; };
  const fits = def => {
    const kept = gather(seedsOf(def)), points = [];
    let faces = 0;
    for (let k = 0; k < f.n; k++) if (!types[k] && kept.has(k)) {
      const w = word(k);
      if (w === 'ADVANCED_FACE' || w === 'FACE_SURFACE') faces++;
      else if (w === 'VERTEX_POINT') { const at = list(k), v = at >= 0 && textOf(at).match(/[-+]?\d+\.?\d*(?:E[-+]?\d+)?(?=\s*[,)])/gi); if (v?.length >= 3) points.push(v.slice(-3).map(Number)); }
    }
    if (faces !== want.faces) return false;
    if (!want.points.length) return true;
    return [1, 25.4, 1000, 10, 304.8].some(unit => want.points.every(p => points.some(q => q.every((v, i) => Math.abs(v * unit - p[i]) < 0.01))));
  };
  const named = found.filter(p => p.name === want.name), hits = named.length === 1 ? named : (named.length ? named : found).filter(p => fits(p.def));
  if (!hits.length || !named.length && hits.length > 1) return null; // adı ve geometrisi aynı olan ürünlerden hangisi olursa olsun aynı parçadır
  const { def } = hits[0], skip = new Set(), edits = new Map();
  if (want.body >= 0) { // çok gövdeli parçanın yalnız bir gövdesi
    const made = shapeOf.get(def).reps.filter(r => [...all(r)].slice(0, -1).some(i => types[i] === T.MANIFOLD_SOLID_BREP)), items = made.length === 1 ? [...all(made[0])].slice(0, -1).filter(i => i >= 0 && types[i] !== T.AXIS2_PLACEMENT_3D) : [];
    if (items.length !== want.bodies || !items.every(i => types[i] === T.MANIFOLD_SOLID_BREP)) return null;
    const rest = [...all(made[0])], context = rest.pop(), name = Object.keys(T).find(n => T[n] === types[made[0]]);
    items.forEach((item, i) => { if (i !== want.body) skip.add(item); });
    edits.set(made[0], `#${f.ids[made[0]]}=${name}('',(${rest.filter(i => i >= 0 && !skip.has(i)).map(i => '#' + f.ids[i])}),#${f.ids[context]});\n`);
  }
  const seeds = seedsOf(def);
  return to[0] && seeds.length ? write(seeds, skip, edits) : null;
}

if (globalThis.WorkerGlobalScope) onmessage = async ({ data: { file, want } }) => {
  let out = null;
  try { out = pull(await file.arrayBuffer(), want); } catch (e) { console.warn('tek parça', e); }
  postMessage({ out }, out ? [out] : []);
};
