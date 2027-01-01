// Büyük montaj dosyasını aynı anda okunacak paylara böler. Her parçanın geometrisi tek bir payda durur;
// iskelet, montaj yapısını parçaların yerine konmuş birer çizgiyle taşır. Parçalar adlarının başına konan işaretle eşleşir.
// Emin olunmayan her yapıda null döner, dosya eskisi gibi tek seferde okunur.

const code = s => { let h = 0; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; };
const NAMES = ['PRODUCT', 'PRODUCT_DEFINITION', 'PRODUCT_DEFINITION_WITH_ASSOCIATED_DOCUMENTS', 'PRODUCT_DEFINITION_SHAPE', 'SHAPE_DEFINITION_REPRESENTATION', 'SHAPE_REPRESENTATION_RELATIONSHIP', 'CONTEXT_DEPENDENT_SHAPE_REPRESENTATION',
  'NEXT_ASSEMBLY_USAGE_OCCURRENCE', 'STYLED_ITEM', 'OVER_RIDING_STYLED_ITEM', 'MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION', 'DRAUGHTING_MODEL', 'APPLICATION_PROTOCOL_DEFINITION', 'AXIS2_PLACEMENT_3D',
  'MAPPED_ITEM', 'CONTEXT_DEPENDENT_OVER_RIDING_STYLED_ITEM', 'PROMISSORY_USAGE_OCCURRENCE', 'DOCUMENT_FILE', 'EXTERNALLY_DEFINED_REPRESENTATION_ITEM', 'SPECIFIED_HIGHER_USAGE_OCCURRENCE',
  'MANIFOLD_SOLID_BREP', 'SHAPE_REPRESENTATION', 'ADVANCED_BREP_SHAPE_REPRESENTATION', 'MANIFOLD_SURFACE_SHAPE_REPRESENTATION', 'FACETED_BREP_SHAPE_REPRESENTATION', 'GEOMETRICALLY_BOUNDED_SURFACE_SHAPE_REPRESENTATION', 'GEOMETRICALLY_BOUNDED_WIREFRAME_SHAPE_REPRESENTATION', 'EDGE_BASED_WIREFRAME_SHAPE_REPRESENTATION', 'SHELL_BASED_WIREFRAME_SHAPE_REPRESENTATION'];
export const T = Object.fromEntries(NAMES.map((n, i) => [n, i + 1])), BY = new Map(NAMES.map((n, i) => [code(n), i + 1]));
const REPS = T.SHAPE_REPRESENTATION, STOP = [T.MAPPED_ITEM, T.CONTEXT_DEPENDENT_OVER_RIDING_STYLED_ITEM, T.PROMISSORY_USAGE_OCCURRENCE, T.DOCUMENT_FILE, T.EXTERNALLY_DEFINED_REPRESENTATION_ITEM, T.SPECIFIED_HIGHER_USAGE_OCCURRENCE];
const LATIN = new TextDecoder('latin1');

class Grow { // büyüyen sayı dizisi
  constructor(size) { this.a = new Int32Array(size); this.n = 0; }
  push(v) { if (this.n === this.a.length) { const b = new Int32Array(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; }
}

// Kayıtların yerini, türünü ve gösterdiği öbür kayıtları çıkarır.
// notes: CATIA'nın veri bölümünden önce yazdığı açıklama satırı da kabul edilir.
export function scan(b, notes = false) {
  const end = b.length, ids = new Grow(1 << 16), from = new Grow(1 << 16), to = new Grow(1 << 16), types = new Grow(1 << 16), at = new Grow(1 << 16), refs = new Grow(1 << 18);
  const head = (notes ? /;\s*(?:\/\*[^]*?\*\/\s*)*DATA\s*;/ : /;\s*DATA\s*;/).exec(LATIN.decode(b.subarray(0, Math.min(end, 1 << 20))));
  if (!head) return null;
  let i = head.index + head[0].length, most = 0;
  for (;;) {
    while (i < end && b[i] <= 32) i++;
    if (b[i] === 47 && b[i + 1] === 42) { do i = b.indexOf(47, i + 2); while (i > 0 && b[i - 1] !== 42); if (i < 0) return null; i++; continue; }
    if (b[i] !== 35) break; // ENDSEC
    const start = i++;
    let id = 0, c;
    while ((c = b[i]) >= 48 && c <= 57) { id = id * 10 + c - 48; i++; }
    while (b[i] <= 32) i++;
    if (b[i++] !== 61 || id > 5e7) return null;
    while (b[i] <= 32) i++;
    let h = 0;
    while ((c = b[i]) >= 48 && c <= 95) { h = h * 31 + c | 0; i++; }
    ids.push(id); from.push(start); at.push(refs.n); types.push(BY.get(h) || 0);
    if (id > most) most = id;
    for (; ; i++) {
      if (i >= end) return null;
      c = b[i];
      if (c === 35) { let r = 0; while ((c = b[i + 1]) >= 48 && c <= 57) { r = r * 10 + c - 48; i++; } refs.push(r); }
      else if (c === 39) { i = b.indexOf(39, i + 1); if (i < 0) return null; }
      else if (c === 59) break;
      else if (c === 47 && b[i + 1] === 42) return null;
    }
    to.push(++i);
  }
  if (LATIN.decode(b.subarray(i, i + 7)) !== 'ENDSEC;' || b.subarray(i + 7).length > 400) return null; // birden çok veri bölümü
  at.push(refs.n);
  const where = new Int32Array(most + 1).fill(-1);
  for (let k = 0; k < ids.n; k++) where[ids.a[k]] = k;
  for (let k = 0; k < refs.n; k++) refs.a[k] = refs.a[k] <= most ? where[refs.a[k]] : -1;
  return { b, n: ids.n, ids: ids.a, from: from.a, to: to.a, types: types.a, at: at.a, refs: refs.a, most, tail: i };
}

// Kaydın gösterdikleri ve metni.
export const reader = ({ b, from, to, at, refs }) => ({
  list: (k, i = 0) => refs[at[k] + i],
  all: k => refs.subarray(at[k], at[k + 1]),
  textOf: k => { let s = ''; for (let i = from[k]; i < to[k]; i++) s += String.fromCharCode(b[i]); return s; }, // baytlar değişmeden geri yazılabilir
});
export const isRepresentation = ({ types }) => k => types[k] >= REPS;
// Kayıtları türüne göre verir. Bölünemeyecek bir yapı varsa null.
export function sorted({ n, types }) {
  const of = new Map();
  for (let k = 0; k < n; k++) if (types[k]) { if (STOP.includes(types[k])) return null; of.has(types[k]) ? of.get(types[k]).push(k) : of.set(types[k], [k]); }
  return t => of.get(t) || [];
}
// gather: verilen kayıtların gösterdiği her şeyi toplar. write: seçilen kayıtları renkleriyle birlikte ayrı bir dosya olarak yazar.
export function tools(f, get) {
  const { b, n, ids, from, to, types, at, refs } = f, { list, all } = reader(f);
  const mark = new Int32Array(n); // kaydı en son hangi tarama gördü
  let round = 0;
  const stack = [];
  const gather = (seeds, skip) => {
    const seen = ++round;
    let size = 0;
    const add = k => { if (k >= 0 && mark[k] !== seen && !skip?.has(k)) { mark[k] = seen; stack.push(k); } };
    const run = () => { while (stack.length) { const k = stack.pop(); size += to[k] - from[k]; for (let r = at[k]; r < at[k + 1]; r++) add(refs[r]); } };
    seeds.forEach(add); run();
    return { has: k => mark[k] === seen, more: k => { add(k); run(); }, size: () => size };
  };
  const styles = [...get(T.STYLED_ITEM), ...get(T.OVER_RIDING_STYLED_ITEM)], boxes = [...get(T.MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION), ...get(T.DRAUGHTING_MODEL)], protocol = get(T.APPLICATION_PROTOCOL_DEFINITION);
  const target = k => types[k] === T.STYLED_ITEM ? list(k, at[k + 1] - at[k] - 1) : list(k, at[k + 1] - at[k] - 2);
  const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const write = (seeds, skip, edits) => { // seçilen kayıtları dosyadaki sırasıyla yazar
    const kept = gather([...seeds, ...protocol], skip);
    for (const k of styles) if (kept.has(target(k)) && !skip?.has(target(k))) kept.more(k);
    for (const k of boxes) { // gösterim listesi yalnız bu paydaki renkleri taşır
      if (kept.has(k)) return null;
      const items = [...all(k)], context = items.pop(), here = items.filter(i => i >= 0 && kept.has(i));
      if (here.length && context >= 0) { kept.more(context); edits.set(k, `#${ids[k]}=MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${here.map(i => '#' + ids[i])}),#${ids[context]});\n`); }
    }
    const pieces = [b.subarray(0, from[0])];
    let size = from[0], open = -1, last = -1;
    const put = a => { pieces.push(a); size += a.length; }, close = () => { if (open >= 0) put(b.subarray(open, last)); open = -1; };
    for (let k = 0; k < n; k++) {
      const edit = edits.get(k);
      if (edit !== undefined) { close(); put(bytes(edit)); }
      else if (kept.has(k)) { if (open < 0) open = from[k]; last = to[k]; }
      else close();
    }
    close(); put(bytes('\n')); put(b.subarray(f.tail));
    const out = new Uint8Array(size);
    let o = 0;
    for (const p of pieces) { out.set(p, o); o += p.length; }
    return out.buffer;
  };
  return { gather, write };
}

const TAG = /@@(\d+)@@/g;
export const untag = raw => raw?.replace(TAG, '');
export const tagOf = raw => { const m = /^@@(\d+)@@/.exec(raw || ''); return m ? +m[1] : -1; };

// Birçok katı gövdeden oluşan büyük parça gövde gövde dağıtılabilir; items: payda parçanın kaçıncı gövdeleri var.
// { skeleton, bins: [{ text: ArrayBuffer, items: Map(işaret -> [gövde sırası]) }], solids: Map(işaret -> gövde sayısı) } ya da null
export function divide(buffer, count) {
  const b = new Uint8Array(buffer), f = scan(b);
  if (!f) return null;
  const { ids, types, at } = f, { list, all, textOf } = reader(f), get = sorted(f);
  if (!get) return null;
  const isRep = isRepresentation(f);
  // Parçalar: biçimi olan, altında başka parça bulunmayan ürünler.
  const parents = new Set(get(T.NEXT_ASSEMBLY_USAGE_OCCURRENCE).map(k => list(k, 0))), links = new Map(), placed = new Set(), owners = new Map(), products = new Map(), parts = [];
  const link = (a, b, k) => { if (!links.has(a)) links.set(a, []); links.get(a).push([b, k]); };
  for (const k of get(T.SHAPE_REPRESENTATION_RELATIONSHIP)) { const [x, y] = all(k); if (x < 0 || y < 0) return null; link(x, y, k); link(y, x, k); }
  for (const k of get(T.CONTEXT_DEPENDENT_SHAPE_REPRESENTATION)) { const rel = list(k); if (rel < 0) return null; for (const r of all(rel)) if (isRep(r)) placed.add(r); }
  for (const k of get(T.SHAPE_DEFINITION_REPRESENTATION)) {
    const shape = list(k, 0), rep = list(k, 1);
    if (shape < 0 || types[shape] !== T.PRODUCT_DEFINITION_SHAPE) continue;
    const def = list(shape);
    if (def < 0 || types[def] !== T.PRODUCT_DEFINITION && types[def] !== T.PRODUCT_DEFINITION_WITH_ASSOCIATED_DOCUMENTS) continue;
    const product = [...all(list(def))].find(r => types[r] === T.PRODUCT);
    if (product === undefined || !isRep(rep)) return null;
    products.set(product, (products.get(product) || 0) + 1);
    const reps = new Set([rep]), ties = new Set();
    for (const r of reps) for (const [other, tie] of links.get(r) || []) { reps.add(other); ties.add(tie); }
    for (const r of reps) { if (!isRep(r)) return null; owners.set(r, (owners.get(r) || 0) + 1); }
    parts.push({ sdr: k, def, product, rep, reps: [...reps], ties: [...ties] });
  }
  const { gather, write } = tools(f, get);
  const mine = parts.filter(p => !parents.has(p.def) && products.get(p.product) === 1 && p.reps.every(r => owners.get(r) === 1 && (r === p.rep || !placed.has(r))) && p.reps.some(r => [...all(r)].slice(0, -1).some(i => i >= 0 && types[i] !== T.AXIS2_PLACEMENT_3D)));
  for (const p of mine) p.size = gather(p.reps).size();
  mine.sort((x, y) => y.size - x.size);
  const total = mine.reduce((s, p) => s + p.size, 0), units = [], solids = new Map();
  if (total < 1.5e6) return null; // bölmenin kazancı yok
  mine.forEach((p, tag) => {
    p.tag = tag;
    const made = p.reps.filter(r => [...all(r)].slice(0, -1).some(i => i >= 0 && types[i] !== T.AXIS2_PLACEMENT_3D)), items = [...all(made[0])].slice(0, -1).filter(i => i >= 0 && types[i] !== T.AXIS2_PLACEMENT_3D);
    if (p.size > total / count / 2 && made.length === 1 && items.length > 1 && new Set(items).size === items.length && items.every(i => types[i] === T.MANIFOLD_SOLID_BREP)) {
      p.made = made[0]; p.items = items;
      solids.set(tag, items.length);
      items.forEach((item, i) => units.push({ p, i, size: gather([item]).size() }));
    } else units.push({ p, size: p.size });
  });
  units.sort((x, y) => y.size - x.size);
  if (units.length < 2 || units[0].size > total * 0.85) return null;
  const bins = Array.from({ length: Math.min(count, units.length) }, () => ({ size: 0, parts: new Map() }));
  for (const u of units) { const least = bins.reduce((x, y) => y.size < x.size ? y : x); least.size += u.size; if (!least.parts.has(u.p)) least.parts.set(u.p, []); if (u.i !== undefined) least.parts.get(u.p).push(u.i); }

  const rename = new Map();
  for (const p of mine) {
    const m = /^(#\d+\s*=\s*PRODUCT\s*\(\s*)('(?:[^']|'')*')(\s*,\s*)('(?:[^']|'')*'|\$)([^]*)$/.exec(textOf(p.product));
    if (!m) return null;
    const name = m[4].length > 2 ? m[4] : m[2]; // adı yazılmamış ürünün numarası görünür
    rename.set(p, `${m[1]}${m[2]}${m[3]}'@@${p.tag}@@${name.slice(1)}${m[5]}\n`);
  }
  const skip = new Set(), edits = new Map();
  let next = f.most;
  for (const p of mine) {
    for (const r of p.reps) if (r !== p.rep) skip.add(r);
    for (const r of p.ties) skip.add(r);
    edits.set(p.product, rename.get(p));
  }
  const seeds = [...get(T.SHAPE_DEFINITION_REPRESENTATION), ...get(T.CONTEXT_DEPENDENT_SHAPE_REPRESENTATION), ...get(T.SHAPE_REPRESENTATION_RELATIONSHIP).filter(k => !skip.has(k))];
  for (const p of mine) { // parçanın yerini bir çizgi tutar
    const items = [...all(p.rep)], context = items.pop(), axes = items.filter(i => types[i] === T.AXIS2_PLACEMENT_3D), id = k => '#' + (next + k);
    if (!(context >= 0)) return null;
    seeds.push(...axes, context);
    edits.set(p.rep, `#${ids[p.rep]}=GEOMETRICALLY_BOUNDED_WIREFRAME_SHAPE_REPRESENTATION('',(${[...axes.map(i => '#' + ids[i]), id(1)]}),#${ids[context]});
${id(1)}=GEOMETRIC_CURVE_SET('',(${id(2)}));
${id(2)}=TRIMMED_CURVE('',${id(3)},(PARAMETER_VALUE(0.)),(PARAMETER_VALUE(1.)),.T.,.PARAMETER.);
${id(3)}=LINE('',${id(4)},${id(5)});
${id(4)}=CARTESIAN_POINT('',(0.,0.,0.));
${id(5)}=VECTOR('',${id(6)},1.);
${id(6)}=DIRECTION('',(1.,0.,0.));
`);
    next += 6;
    skip.add(p.rep);
  }
  const skeleton = write(seeds, skip, edits);
  const shares = bins.map(({ parts }) => {
    const own = [...parts.keys()], edits = new Map(own.map(p => [p.product, rename.get(p)])), leave = new Set();
    for (const [p, here] of parts) if (p.items) { // parçanın yalnız bu paya düşen gövdeleri
      here.sort((x, y) => x - y);
      const list = [...all(p.made)], context = list.pop();
      p.items.forEach((item, i) => { if (!here.includes(i)) leave.add(item); });
      edits.set(p.made, `#${ids[p.made]}=${NAMES[types[p.made] - 1]}('',(${list.filter(i => i >= 0 && !leave.has(i)).map(i => '#' + ids[i])}),#${ids[context]});\n`);
    }
    return { items: new Map([...parts].filter(([p]) => p.items).map(([p, here]) => [p.tag, here])), text: write(own.flatMap(p => [p.sdr, ...p.ties]), leave, edits) };
  });
  return skeleton && shares.every(s => s.text) ? { skeleton, bins: shares, solids } : null;
}
