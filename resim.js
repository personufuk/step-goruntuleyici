// Teknik resim: görünüşleri çıkarır, sayfaya yerleştirir, PDF yazar.
// Görünüş düzeni ISO birinci açı (E): üst görünüş önün altında, soldan görünüş önün sağında.
import FONT from './resim-yazi.js?v=1';

const R2 = Math.SQRT1_2, R3 = 1 / Math.sqrt(3);
// to: parçadan bakana doğru yön, right: ekranda sağ
const VIEWS = {
  front: { to: [0, -1, 0], right: [1, 0, 0] },
  top: { to: [0, 0, 1], right: [1, 0, 0] },
  left: { to: [-1, 0, 0], right: [0, -1, 0] },
  iso: { to: [-R3, -R3, R3], right: [R2, -R2, 0] },
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const xyz = ([x, y, z]) => ({ x, y, z }), arr = v => [v.x, v.y, v.z];

/* ---------- görünüşler (okuyucu tarafı) ---------- */
export function project(kernel, shape) {
  const b = kernel.getBoundingBox(shape, { precise: false }), fine = Math.hypot(b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin) * 2e-4;
  const holes = findHoles(kernel, shape), views = {};
  for (const [name, { to, right }] of Object.entries(VIEWS)) {
    const p = kernel.projectEdges(shape, xyz([0, 0, 0]), xyz(to), xyz(right)), up = cross(to, right);
    const lines = (...keys) => keys.flatMap(k => p[k] ? polylines(kernel.wireframe(p[k], { source: 'curve', deflection: fine })) : []);
    const visible = tidy(lines('visibleSharp', 'visibleOutline'), [], fine);
    const smooth = tidy(lines('visibleSmooth'), visible, fine);
    const hidden = name === 'iso' ? [] : tidy(lines('hiddenSharp', 'hiddenOutline'), visible, fine);
    for (const h of Object.values(p)) if (h) kernel.release(h);
    views[name] = { visible, smooth, hidden, axes: name === 'iso' ? [] : axes(holes, to, right, up), box: extent([visible, smooth, hidden].flat()) };
  }
  return views;
}
function polylines({ points, edgeGroups }) {
  const out = [];
  for (let g = 0; g < edgeGroups.length; g += 3) {
    const line = [];
    for (let i = edgeGroups[g]; i < edgeGroups[g] + edgeGroups[g + 1]; i += 3) line.push([points[i], points[i + 1]]);
    if (line.length > 1) out.push(line);
  }
  return out;
}
function extent(lines) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of lines) for (const [x, y] of l) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b;
}
// Üst üste binen çizgileri teke indirir, over'daki çizgilerin altında kalanları atar.
// Yoksa kesik çizgiler birbirinin boşluğunu doldurup düz görünür.
function tidy(lines, over, fine) {
  const straight = l => {
    const [ax, ay] = l[0], [bx, by] = l.at(-1), n = Math.hypot(bx - ax, by - ay);
    if (n < fine * 0.5 || l.some(([x, y]) => Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / n > fine * 0.1)) return null;
    let d = [(bx - ax) / n, (by - ay) / n];
    if (d[0] < -1e-6 || Math.abs(d[0]) <= 1e-6 && d[1] < 0) d = [-d[0], -d[1]];
    const off = ax * d[1] - ay * d[0], t = [ax * d[0] + ay * d[1], bx * d[0] + by * d[1]].sort((p, q) => p - q);
    return { d, off, t };
  };
  const curveKey = l => {
    const r = ([x, y]) => `${Math.round(x / fine / 2)},${Math.round(y / fine / 2)}`, m = l[l.length >> 1];
    return [...[r(l[0]), r(l.at(-1))].sort(), r(m)].join(' ');
  };
  const rows = [], curves = new Map(), covered = new Set();
  const row = s => {
    let r = rows.find(r => Math.abs(r.off - s.off) < fine && Math.abs(r.d[0] * s.d[1] - r.d[1] * s.d[0]) < 1e-4);
    if (!r) rows.push(r = { d: s.d, off: s.off, add: [], cut: [] });
    return r;
  };
  for (const l of over) { const s = straight(l); if (s) row(s).cut.push(s.t); else covered.add(curveKey(l)); }
  for (const l of lines) { const s = straight(l), k = !s && curveKey(l); if (s) row(s).add.push(s.t); else if (!covered.has(k)) curves.set(k, l); }
  const out = [...curves.values()];
  for (const { d, off, add, cut } of rows) {
    const joined = [];
    for (const [a, b] of add.sort((p, q) => p[0] - q[0])) if (joined.length && a <= joined.at(-1)[1] + fine) joined.at(-1)[1] = Math.max(joined.at(-1)[1], b); else joined.push([a, b]);
    cut.sort((p, q) => p[0] - q[0]);
    for (let [a, b] of joined) {
      const put = (from, to) => { if (to - from > fine) out.push([from, to].map(t => [d[0] * t + off * d[1], d[1] * t - off * d[0]])); };
      for (const [c, e] of cut) { if (e <= a || c >= b) continue; put(a, c); a = Math.max(a, e); }
      put(a, b);
    }
  }
  return out;
}
// Tam dönen delikler: eksen çizgileri için.
function findHoles(kernel, shape) {
  const found = new Map();
  for (const f of kernel.getSubShapes(shape, 'face')) {
    if (kernel.surfaceType(f) !== 'cylinder') continue;
    const s = kernel.surfaceData(f), uv = kernel.uvBounds(f);
    if ((kernel.shapeOrientation(f) === 'reversed') !== s.isDirect) continue; // dış yüzey
    let d = arr(s.axis), p = arr(s.location);
    const n = Math.hypot(...d), i = d.findIndex(v => Math.abs(v) > 1e-6), sign = d[i] < 0 ? -1 : 1;
    d = d.map(v => v / n * sign);
    const along = dot(p, d), foot = p.map((v, k) => v - d[k] * along), span = [uv.vMin, uv.vMax].map(v => along + v * sign).sort((a, b) => a - b);
    const key = [...foot, ...d.map(v => v * 100), s.radius].map(v => Math.round(v * 100)).join();
    const h = found.get(key) || { foot, d, r: s.radius, sweep: 0, from: Infinity, to: -Infinity };
    found.set(key, Object.assign(h, { sweep: h.sweep + uv.uMax - uv.uMin, from: Math.min(h.from, span[0]), to: Math.max(h.to, span[1]) }));
  }
  return [...found.values()].filter(h => h.sweep > 2 * Math.PI - 0.2);
}
function axes(holes, to, right, up) {
  const flat = p => [dot(p, right), dot(p, up)], out = new Map();
  for (const { foot, d, r, from, to: end } of holes) {
    const facing = Math.abs(dot(d, to)), at = t => flat(foot.map((v, k) => v + d[k] * t));
    if (facing > 1 - 1e-6) {
      const c = at(0), key = c.map(v => v.toFixed(2)).join();
      if (!(out.get(key)?.r > r)) out.set(key, { c, r });
    } else if (facing < 1e-6) {
      const [a, b] = [at(from), at(end)].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      out.set([a, b].flat().map(v => v.toFixed(2)).join(), { a, b });
    }
  }
  return [...out.values()];
}

/* ---------- sayfa ---------- */
const PAPERS = { A4: [297, 210], A3: [420, 297] };
const SCALES = [[20, 1], [10, 1], [5, 1], [2, 1], [1, 1], [1, 2], [1, 5], [1, 10], [1, 20], [1, 50], [1, 100], [1, 200]];
const ISO_SCALES = [...SCALES, [1, 3], [1, 4]].sort((a, b) => b[0] / b[1] - a[0] / a[1]); // yalnız izometrik için ara ölçekler
const width = (text, size) => [...text].reduce((n, c) => n + (FONT.glyphs[c] || FONT.glyphs['?'])[1], 0) * size / 1000;
function clip(text, size, room) {
  if (width(text, size) <= room) return text;
  while (text && width(text + '…', size) > room) text = text.slice(0, -1);
  return text + '…';
}

// info: { name, file, size: [x, y, z], date }. Birim mm, başlangıç sol alt köşe.
export function layout(views, info, paper = 'A4') {
  const [W, H] = PAPERS[paper], frame = { x0: 20, y0: 10, x1: W - 10, y1: H - 10 }, big = paper === 'A3';
  const block = { w: 170, h: 31 }, gap = big ? 20 : 12, pad = big ? 14 : 8, label = big ? 9 : 7;
  const size = v => [v.box[2] - v.box[0], v.box[3] - v.box[1]];
  const [fw, fh] = size(views.front), [, th] = size(views.top), [lw] = size(views.left), [iw, ih] = size(views.iso);
  const roomW = frame.x1 - frame.x0 - 2 * pad, roomH = frame.y1 - frame.y0 - 2 * pad;
  const blockTop = frame.y0 + block.h;
  // En büyük standart ölçeği, önce ortalı ve ferah, sığmazsa sola ve yukarı yaslı dener.
  const spots = [[0.45, 0.5, 0.5], [0.45, 0.15, 0.15], [0, 0.5, 0.2], [0, 0, 0]];
  const place = ([up, down], [spread, across, above]) => {
    const k = up / down, freeW = roomW - (fw + lw) * k, freeH = roomH - (fh + th) * k - 2 * label;
    if (freeW < gap || freeH < gap) return null;
    const gx = gap + (freeW - gap) * spread, gy = gap + (freeH - gap) * spread;
    const x = frame.x0 + pad + (freeW - gx) * across, yFront = frame.y1 - pad - (freeH - gy) * above - fh * k, yTop = yFront - label - gy - th * k;
    if (x + fw * k > frame.x1 - block.w - 3 && yTop - label < blockTop + 2) return null; // üst görünüş antete binmesin
    // İzometrik: sağ altta, antetin üstünde kalan yere sığan en büyük ölçek
    const cell = { x0: x + fw * k + gap * 0.6, x1: frame.x1 - pad * 0.5, y0: blockTop + label + 3, y1: yFront - label - 4 };
    const isoScale = ISO_SCALES.find(([u, d]) => u / d <= k && iw * u / d <= cell.x1 - cell.x0 && ih * u / d <= cell.y1 - cell.y0);
    if (!isoScale || isoScale[0] / isoScale[1] < k / 5.1) return null;
    return { k, scale: `${up}:${down}`, x, yFront, yTop, xLeft: x + fw * k + gx, cell, isoScale };
  };
  const plan = SCALES.flatMap(s => spots.map(at => [s, at])).reduce((found, [s, at]) => found || place(s, at), null);
  if (!plan) throw new Error('sığmadı');

  const items = [], line = (pts, w, dash) => items.push({ pts, w, dash }), text = (s, x, y, size, anchor = 0) => items.push({ text: s, x: x - width(s, size) * anchor, y, size });
  const pen = big ? { edge: 0.5, thin: 0.25, fine: 0.18 } : { edge: 0.35, thin: 0.2, fine: 0.13 };
  const HIDDEN = big ? [3, 1.5] : [2, 1], AXIS = big ? [8, 1.5, 1, 1.5] : [5, 1, 0.7, 1];
  const put = (v, x, y, k, name) => {
    const at = ([a, b]) => [x + (a - v.box[0]) * k, y + (b - v.box[1]) * k];
    for (const a of v.axes) {
      const o = big ? 3 : 2;
      if (a.c) {
        const [cx, cy] = at(a.c), r = a.r * k + Math.min(o, a.r * k * 0.6 + 0.6);
        if (a.r * k < 0.6) continue;
        const dash = r > 7 ? AXIS : null;
        line([[cx - r, cy], [cx + r, cy]], pen.fine, dash); line([[cx, cy - r], [cx, cy + r]], pen.fine, dash);
      } else {
        const p = at(a.a), q = at(a.b), n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = [(q[0] - p[0]) / n * o, (q[1] - p[1]) / n * o];
        line([[p[0] - d[0], p[1] - d[1]], [q[0] + d[0], q[1] + d[1]]], pen.fine, AXIS);
      }
    }
    for (const l of v.hidden) line(l.map(at), pen.thin, HIDDEN);
    for (const l of v.smooth) line(l.map(at), pen.fine);
    for (const l of v.visible) line(l.map(at), pen.edge);
    text(name, x + (v.box[2] - v.box[0]) * k / 2, y - label + (big ? 1.5 : 1.2), big ? 3.5 : 3, 0.5);
  };
  const { k } = plan, ik = plan.isoScale[0] / plan.isoScale[1], c = plan.cell, isoName = plan.isoScale.join(':');
  put(views.front, plan.x, plan.yFront, k, 'Ön görünüş');
  put(views.top, plan.x, plan.yTop, k, 'Üst görünüş');
  put(views.left, plan.xLeft, plan.yFront, k, 'Soldan görünüş');
  put(views.iso, (c.x0 + c.x1 - iw * ik) / 2, (c.y0 + c.y1 - ih * ik) / 2, ik, isoName === plan.scale ? 'İzometrik' : `İzometrik (${isoName})`);

  // çerçeve ve antet
  const rect = (x0, y0, x1, y1, w) => line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], w);
  rect(frame.x0, frame.y0, frame.x1, frame.y1, 0.5);
  const bx = frame.x1 - block.w, by = frame.y0;
  items.push({ clear: [bx, by, block.w, block.h] });
  rect(bx, by, frame.x1, by + block.h, 0.5);
  const cell = (x, y, w, h, title, value, size = 3.5) => {
    rect(bx + x, by + y, bx + x + w, by + y + h, 0.25);
    text(title, bx + x + 1.5, by + y + h - 3.2, 2.1);
    text(clip(value, size, w - 3), bx + x + 1.5, by + y + 2, size);
  };
  const n = v => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  cell(0, 19, 110, 12, 'Parça adı', info.name, 5);
  cell(110, 19, 30, 12, 'Ölçek', plan.scale, 5);
  cell(140, 19, 30, 12, 'Kâğıt', paper, 5);
  cell(0, 10, 110, 9, 'Dosya', info.file);
  cell(110, 10, 30, 9, 'Tarih', info.date);
  cell(140, 10, 30, 9, 'Birim', 'mm');
  cell(0, 0, 60, 10, 'Dış ölçü (X × Y × Z)', info.size.map(n).join(' × '));
  cell(60, 0, 80, 10, 'Not', 'Otomatik taslak. Üretimden önce kontrol et.', 3);
  // birinci açı işareti: kesik koni ve soldan görünüşü
  rect(bx + 140, by, bx + 170, by + 10, 0.25);
  const sx = bx + 147, sy = by + 5;
  line([[sx, sy - 1.6], [sx + 6, sy - 3], [sx + 6, sy + 3], [sx, sy + 1.6], [sx, sy - 1.6]], 0.3);
  for (const r of [1.6, 3]) line(Array.from({ length: 49 }, (_, i) => [sx + 13 + r * Math.cos(i * Math.PI / 24), sy + r * Math.sin(i * Math.PI / 24)]), 0.3);
  line([[sx - 1.5, sy], [sx + 7.5, sy]], 0.13, [2, 0.6, 0.5, 0.6]); line([[sx + 8.8, sy], [sx + 17.2, sy]], 0.13, [2, 0.6, 0.5, 0.6]); line([[sx + 13, sy - 4.2], [sx + 13, sy + 4.2]], 0.13, [2, 0.6, 0.5, 0.6]);
  return { width: W, height: H, items, scale: plan.scale, title: info.name };
}

/* ---------- PDF ---------- */
async function deflate(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
export async function pdf(page) {
  const MM = 72 / 25.4, f = v => (Math.round(v * 1000) / 1000).toString(), latin = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const used = new Map(), ops = [`${f(MM)} 0 0 ${f(MM)} 0 0 cm 1 J 1 j`];
  let state = '';
  for (const i of page.items) {
    if (i.clear) { ops.push(`1 g ${i.clear.map(f).join(' ')} re f 0 g`); continue; }
    if (i.text !== undefined) {
      const hex = [...i.text].map(c => { const g = FONT.glyphs[c] || FONT.glyphs['?']; used.set(g[0], [c, g[1]]); return g[0].toString(16).padStart(4, '0'); }).join('');
      ops.push(`BT /F ${f(i.size)} Tf ${f(i.x)} ${f(i.y)} Td <${hex}> Tj ET`);
      continue;
    }
    const s = `${f(i.w)} w [${(i.dash || []).map(f).join(' ')}] 0 d ${i.dash ? 0 : 1} J`;
    if (s !== state) ops.push(state = s);
    ops.push(i.pts.map(([x, y], n) => `${f(x)} ${f(y)} ${n ? 'l' : 'm'}`).join(' ') + ' S');
  }
  const utf16 = s => '<FEFF' + [...s].flatMap(c => c.length > 1 ? [c.charCodeAt(0), c.charCodeAt(1)] : [c.charCodeAt(0)]).map(n => n.toString(16).padStart(4, '0')).join('') + '>';
  const glyphs = [...used].sort((a, b) => a[0] - b[0]), hex4 = n => n.toString(16).padStart(4, '0');
  const chunks = []; // ToUnicode: metin seçilip aranabilsin
  for (let i = 0; i < glyphs.length; i += 100) { const g = glyphs.slice(i, i + 100); chunks.push(`${g.length} beginbfchar\n${g.map(([id, [c]]) => `<${hex4(id)}> <${hex4(c.charCodeAt(0))}>`).join('\n')}\nendbfchar`); }
  const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /R def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${chunks.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`;
  const font = Uint8Array.from(atob(FONT.data), c => c.charCodeAt(0));
  const stream = async (bytes, extra = '') => { const z = await deflate(bytes); return [`<< /Length ${z.length} /Filter /FlateDecode ${extra}>>\nstream\n`, z, '\nendstream']; };
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(page.width * MM)} ${f(page.height * MM)}] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>`],
    await stream(latin(ops.join('\n'))),
    ['<< /Type /Font /Subtype /Type0 /BaseFont /AAAAAA+StepResim /Encoding /Identity-H /DescendantFonts [6 0 R] /ToUnicode 9 0 R >>'],
    [`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /AAAAAA+StepResim /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 7 0 R /CIDToGIDMap /Identity /DW 500 /W [${glyphs.map(([id, [, w]]) => `${id} [${w}]`).join(' ')}] >>`],
    [`<< /Type /FontDescriptor /FontName /AAAAAA+StepResim /Flags 4 /FontBBox [${FONT.box.join(' ')}] /ItalicAngle 0 /Ascent ${FONT.ascent} /Descent ${FONT.descent} /CapHeight 729 /StemV 80 /FontFile2 8 0 R >>`],
    await stream(font, `/Length1 ${font.length} `),
    await stream(latin(cmap)),
    [`<< /Title ${utf16(page.title)} /Producer (STEP goruntuleyici) >>`],
  ];
  const out = [latin('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n')], at = [];
  let length = out[0].length;
  const push = p => { const b = typeof p === 'string' ? latin(p) : p; out.push(b); length += b.length; };
  objects.forEach((o, i) => { at.push(length); push(`${i + 1} 0 obj\n`); o.forEach(push); push('\nendobj\n'); });
  const start = length;
  push(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map(a => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length + 1} /Root 1 0 R /Info ${at.length} 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(out, { type: 'application/pdf' });
}
