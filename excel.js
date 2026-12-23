// Excel (.xlsx) dosyası yazar: içinde XML bulunan, sıkıştırılmamış bir zip.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = bytes => { let c = ~0; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
function zip(files) {
  const out = [], list = [], number = (...parts) => { const b = []; for (const [v, n] of parts) for (let i = 0; i < n; i++) b.push(v >>> i * 8 & 255); return Uint8Array.from(b); };
  let at = 0, size = 0;
  for (const [name, text] of files) {
    const path = new TextEncoder().encode(name), data = new TextEncoder().encode(text);
    const about = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc(data), 4], [data.length, 4], [data.length, 4], [path.length, 2], [0, 2]]; // tarih: 1 Ocak 1980
    const head = number([0x04034b50, 4], ...about);
    out.push(head, path, data);
    const entry = number([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]);
    list.push(entry, path);
    at += head.length + path.length + data.length;
    size += entry.length + path.length;
  }
  return [...out, ...list, number([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])];
}
const safe = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const column = n => (n > 25 ? String.fromCharCode(64 + Math.floor(n / 26)) : '') + String.fromCharCode(65 + n % 26);

// Hücre görünüşleri; sıra, styles.xml içindeki sıradır. Sonu In olanlar mavidir: elle değiştirilecek değerler.
export const STYLE = { plain: 0, title: 1, head: 2, text: 3, whole: 4, two: 5, three: 6, sumText: 7, sumWhole: 8, sumThree: 9, any: 10, anyIn: 11, wholeIn: 12, starIn: 13 };
const styles = () => {
  const xf = (font, fill, border, format, align) => `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" ${align}/></xf>`;
  const side = s => `<${s} style="thin"><color rgb="FFB4B8BC"/></${s}>`, wrap = 'wrapText="1"', left = 'horizontal="left" indent="1" ', right = 'horizontal="right" indent="1"';
  return `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.000"/><numFmt numFmtId="165" formatCode="General&quot; *&quot;"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF0B57D0"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9EBEC"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="14">${[xf(0, 0, 0, 0, ''), xf(1, 0, 0, 0, ''), xf(2, 2, 1, 0, 'horizontal="center" ' + wrap), xf(0, 0, 1, 0, left + wrap), xf(0, 0, 1, 1, right), xf(0, 0, 1, 4, right), xf(0, 0, 1, 164, right), xf(2, 2, 1, 0, left), xf(2, 2, 1, 1, right), xf(2, 2, 1, 164, right), xf(0, 0, 1, 0, right), xf(3, 0, 1, 0, right), xf(3, 0, 1, 1, right), xf(3, 0, 1, 165, right)].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
};

// rows: satır listesi; hücre { v, f?, s } ya da null. v sayıysa Excel'de de sayıdır, f: formül (v hesaplanmış değeridir).
// head: başlık satırının sırası (1'den), last: süzgecin son satırı.
export function xlsx({ name, widths, rows, head, last }) {
  const cell = (c, x, y) => {
    if (!c) return '';
    const at = `r="${column(x)}${y}" s="${c.s}"`;
    if (typeof c.v === 'number') return `<c ${at}>${c.f ? `<f>${safe(c.f)}</f>` : ''}<v>${c.v}</v></c>`;
    if (c.f) return `<c ${at} t="str"><f>${safe(c.f)}</f><v></v></c>`;
    return c.v ? `<c ${at} t="inlineStr"><is><t xml:space="preserve">${safe(c.v)}</t></is></c>` : `<c ${at}/>`;
  };
  const end = column(widths.length - 1), sheet = `'${name}'`, xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pack = 'http://schemas.openxmlformats.org/package/2006', type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const files = {
    '[Content_Types].xml': `<Types xmlns="${pack}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${pack}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="${safe(name)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${sheet}!$A$${head}:$${end}$${last}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">${sheet}!$${head}:$${head}</definedName></definedNames><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pack}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles(),
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${head}" topLeftCell="A${head + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}"${i + 1 === head ? ' ht="48" customHeight="1"' : ''}>${r.map((c, x) => cell(c, x, i + 1)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A${head}:${end}${last}"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`,
  };
  return new Blob(zip(Object.entries(files).map(([path, text]) => [path, xml + text])), { type: type + '.sheet' });
}
