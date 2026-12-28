# resim-yazi.js dosyasını üretir: PDF'e gömülen küçük yazı tipi (Liberation Sans alt kümesi, OFL 1.1; lisans gereği adı değiştirilir).
# pip install fonttools, sonra: python3 tools/yazi-tipi.py LiberationSans-Regular.ttf
import base64, io, json, sys
from fontTools import subset
from fontTools.ttLib import TTFont
chars = ''.join(map(chr, [*range(32, 127), *range(160, 384)])) + 'ȘșȚț–—‘’‚“”„•…≤≥€'  # firma adı ve adresi için bütün Latin alfabeleri
o = subset.Options(); o.hinting = False; o.layout_features = []; o.name_IDs = []; o.notdef_outline = True; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'kern']
f = TTFont(sys.argv[1]); s = subset.Subsetter(o); s.populate(text=chars); s.subset(f)
for n in (1, 4, 6): f['name'].setName('StepResim', n, 3, 1, 0x409)
b = io.BytesIO(); f.save(b); f = TTFont(io.BytesIO(b.getvalue()))
u = f['head'].unitsPerEm; h = f['hhea']; glyphs = {chr(c): [f.getGlyphID(g), round(f['hmtx'][g][0] * 1000 / u)] for c, g in f.getBestCmap().items()}
k = lambda v: round(v * 1000 / u)
out = {'data': base64.b64encode(b.getvalue()).decode(), 'ascent': k(h.ascent), 'descent': k(h.descent), 'box': [k(f['head'].xMin), k(f['head'].yMin), k(f['head'].xMax), k(f['head'].yMax)], 'glyphs': glyphs}
open('resim-yazi.js', 'w').write('// tools/yazi-tipi.py üretir. Liberation Sans alt kümesi, SIL Open Font License 1.1 (vendor/liberation-OFL.txt).\nexport default ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(glyphs), len(b.getvalue()))
