"""Build word-study data from STEPBible TAHOT/TAGNT + TBESH/TBESG (CC BY 4.0, STEPBible.org).
usage: python3 -I tools/build_words.py <stepbible-data dir> <out data dir>"""
import sys, os, re, json, glob, html
src, out = sys.argv[1], sys.argv[2]
REF = re.compile(r'^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:\([^)]*\))?#(\d+)=')
books = {}
def add(b, c, v, w):
    books.setdefault(b, {}).setdefault(c, {}).setdefault(v, []).append(w)
for f in sorted(glob.glob(os.path.join(src, 'Translators Amalgamated OT+NT', 'TA*.txt'))):
    heb = 'TAHOT' in os.path.basename(f)
    for line in open(f, encoding='utf-8'):
        m = REF.match(line)
        if not m: continue
        cols = line.rstrip('\n').split('\t')
        b, c, v = m.group(1).upper(), int(m.group(2)), int(m.group(3))
        if v == 0: v = 1
        if heb:
            orig, tl, gl, st = cols[1], cols[2], cols[3], cols[4]
            mm = re.search(r'\{(H\d+[A-Za-z]?)\}', st) or re.search(r'(H\d+[A-Za-z]?)', st)
            s = mm.group(1) if mm else ''
            orig = orig.replace('/', '').replace('\\', '')
            tl = tl.replace('/', '').replace('.', '')
            gl = gl.replace('/', '').strip()
        else:
            mm = re.match(r'(.*?)\s*\((.*?)\)\s*$', cols[1])
            orig, tl = (mm.group(1), mm.group(2)) if mm else (cols[1], '')
            gl = cols[2]
            s = cols[3].split('=')[0]
            if 'NA28' not in cols[5] and 'TR' not in cols[5]: continue
        if s.startswith('H9') and len(s) == 5: s = ''  # prefixes/punctuation
        add(b, c, v, [orig, tl, gl, s])
n = 0
for b, chs in books.items():
    d = os.path.join(out, 'words', b); os.makedirs(d, exist_ok=True)
    for c, vs in chs.items():
        json.dump({str(k): w for k, w in vs.items()}, open(os.path.join(d, f'{c}.json'), 'w'), ensure_ascii=False, separators=(',', ':')); n += 1
print('chapters', n, 'books', len(books))
# lexicon
TAG = re.compile(r'<[^>]+>')
lex = {}
for f in glob.glob(os.path.join(src, 'Lexicons', 'TBES*.txt')):
    for line in open(f, encoding='utf-8'):
        if not re.match(r'^[HG]\d{4}', line): continue
        cols = line.rstrip('\n').split('\t')
        if len(cols) < 8: continue
        key = cols[1].split(' ')[0].strip()
        if not re.match(r'^[HG]\d{4}[A-Za-z]?$', key) or key in lex: continue
        d = cols[7].replace('<br>', '\n').replace('<BR>', '\n').replace('<BR />', '\n').replace('<br />', '\n')
        d = html.unescape(TAG.sub('', d)).replace('__', '').strip()
        d = re.sub(r'\n\s*\n+', '\n', d)
        if len(d) > 900: d = d[:900].rsplit(' ', 1)[0] + '…'
        lex[key] = {'w': cols[3], 'x': cols[4], 'p': cols[5], 'g': cols[6], 'd': d}
buckets = {}
for k, e in lex.items():
    buckets.setdefault(f'{k[0]}{int(k[1:5]) // 250}', {})[k] = e
os.makedirs(os.path.join(out, 'lex'), exist_ok=True)
for name, d in buckets.items():
    json.dump(d, open(os.path.join(out, 'lex', name + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('lex', len(lex), 'buckets', len(buckets))
# concordance: strong (5 chars) -> ["BOOK.C.V", ...]
conc = {}
for b, chs in books.items():
    for c, vs in chs.items():
        for v, ws in vs.items():
            for w in {w[3][:5] for w in ws if w[3]}:
                conc.setdefault(w, []).append(f'{b}.{c}.{v}')
cb = {}
for k, refs in conc.items(): cb.setdefault(f'{k[0]}{int(k[1:5]) // 250}', {})[k] = refs
os.makedirs(os.path.join(out, 'conc'), exist_ok=True)
for name, d in cb.items():
    json.dump(d, open(os.path.join(out, 'conc', name + '.json'), 'w'), separators=(',', ':'))
print('conc', len(conc))
