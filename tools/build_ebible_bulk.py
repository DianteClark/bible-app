"""Import every redistributable full Bible from eBible.org VPL zips (downloaded to a folder).
Writes gzip-compressed books (data/bible/<ID>/<BOOK>.json.gz) to keep the site small.
usage: python3 -I tools/build_ebible_bulk.py <zip dir> <translations.csv>"""
import csv, gzip, io, json, os, re, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
zdir, csvp = sys.argv[1], sys.argv[2]
BOOKS = {b['id'] for b in json.load(open(os.path.join(ROOT, 'data', 'books.json')))}
ALIAS = {'SOL': 'SNG', 'EZE': 'EZK', 'JOE': 'JOL', 'NAH': 'NAM', 'MAR': 'MRK', 'JOH': 'JHN', 'PHI': 'PHP', 'JAM': 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN', 'PRM': 'MAN', '4ES': '2ES'}
ISO = {'eng':'en','spa':'es','por':'pt','fra':'fr','deu':'de','cmn':'zh','zho':'zh','kor':'ko','jpn':'ja','vie':'vi','tgl':'tl','rus':'ru','ukr':'uk','pol':'pl','nld':'nl','swe':'sv','nob':'no','nor':'no','dan':'da','fin':'fi','ces':'cs','hun':'hu','ell':'el','heb':'he','srp':'sr','epo':'eo','arb':'ar','ara':'ar','hin':'hi','ben':'bn','urd':'ur','tam':'ta','tel':'te','kan':'kn','mal':'ml','mar':'mr','guj':'gu','pan':'pa','tha':'th','ind':'id','msa':'ms','zsm':'ms','swh':'sw','swa':'sw','ita':'it','ron':'ro','bul':'bg','hrv':'hr','slk':'sk','slv':'sl','lit':'lt','lav':'lv','est':'et','tur':'tr','fas':'fa','pes':'fa','amh':'am','hat':'ht','mya':'my','khm':'km','lao':'lo','npi':'ne','sin':'si','ceb':'ceb','yor':'yo','ibo':'ig','hau':'ha','zul':'zu','xho':'xh','afr':'af','bel':'be','kat':'ka','hye':'hy','aze':'az','azb':'az','kaz':'kk','uzb':'uz','uig':'ug','tuk':'tk','kir':'ky','tgk':'tg','mon':'mn','bod':'bo','som':'so','tir':'ti','orm':'om','gaz':'om','kin':'rw','run':'rn','nya':'ny','sna':'sn','lin':'ln','twi':'tw','ewe':'ee','mlg':'mg','cat':'ca','eus':'eu','glg':'gl','gle':'ga','cym':'cy','isl':'is','sqi':'sq','mkd':'mk','grc':'grc','lat':'la'}
RTL = {'ar','he','ur','fa','ug','ckb','syc','arb','pes'}
SKIP = {'eng-asv','engBBE','engDBY','engDRA','enggnv','engjps','eng-kjv','eng-kjv2006','engkjvcpb','engnoy','engtnt','engwebster','engylt','engbsb','eng-web','engwebpb','engwmbb','spaRV1909','deu1912','cmn-cu89s','kor','vie1934','epo','ces1613','russyn','hebwlc','engwebp','eng-webbe','engwebu','eng-rv','engnet','englsv','engfbv','eng-t4t','engULB','engmsb','engwmb','spablm','spabes','spavbl','sparvg','frasbl','fraLSG','frajnd','fra_fob','porbrbsl','rusfb','ukrfb','jpnm','cmnswcb','cmn-cu89t','deuelo','deutkw','nld1939','heb','ukr1871','srp1865','tglulb','polubg','swe','engPEV'}
rows = {r['translationId']: r for r in csv.DictReader(open(csvp, encoding='utf-8-sig'))}
trsp = os.path.join(ROOT, 'data', 'translations.json')
trs = json.load(open(trsp)); have = {t['id'] for t in trs}
added = 0
for fn in sorted(os.listdir(zdir)):
    if not fn.endswith('_vpl.zip'): continue
    eid = fn[:-8]
    if eid in SKIP or eid not in rows: continue
    r = rows[eid]
    tid = re.sub(r'[^A-Za-z0-9]', '', eid).upper()[:12]
    if tid in have and not any(t.get('ebible') == eid for t in trs): tid = 'EB' + tid
    try:
        z = zipfile.ZipFile(os.path.join(zdir, fn))
        txt = z.read([n for n in z.namelist() if n.endswith('_vpl.txt')][0]).decode('utf-8-sig', 'replace')
    except Exception as e:
        print('skip', eid, e); continue
    data = {}
    for line in txt.splitlines():
        m = re.match(r'^([1-4A-Z][A-Z0-9]{2}) (\d+):(\d+) (.*)$', line)
        if not m: continue
        b = ALIAS.get(m.group(1), m.group(1))
        if b not in BOOKS: continue
        c, v, t = int(m.group(2)), int(m.group(3)), m.group(4).strip()
        if not t: continue
        ch = data.setdefault(b, {}).setdefault(c, {})
        ch[v] = (ch.get(v, '') + ' ' + t).strip()
    if sum(len(v) for v in data.values()) < 1000: print('thin', eid); continue
    out = os.path.join(ROOT, 'data', 'bible', tid); os.makedirs(out, exist_ok=True)
    books = {}
    for b, chs in data.items():
        n = max(chs)
        arr = [[chs.get(c, {}).get(v, '') for v in range(1, (max(chs[c]) if chs.get(c) else 0) + 1)] for c in range(1, n + 1)]
        raw = json.dumps(arr, ensure_ascii=False, separators=(',', ':')).encode()
        with open(os.path.join(out, b + '.json.gz'), 'wb') as f: f.write(gzip.compress(raw, 9, mtime=0))
        books[b] = n
    code = r['languageCode']; lang = ISO.get(code, code)
    title = (r['shortTitle'] or r['title']).strip()
    cr = r['Copyright'].strip()
    entry = dict(id=tid, name=title, short=tid[:8], lang=lang, langName=r['languageName'] or r['languageNameInEnglish'],
                 langEn=r['languageNameInEnglish'], group='modern' if lang == 'en' else 'world', rtl=(r['textDirection'] == 'rtl' or lang in RTL),
                 note=(r['description'] or title)[:140] + (' · ' + cr[:90] if cr and cr.lower() != 'public domain' else ' · Public domain'),
                 books=books, gz=True, ebible=eid, src='ebible.org')
    trs = [t for t in trs if t['id'] != tid] + [entry]; have.add(tid); added += 1
json.dump(trs, open(trsp, 'w'), ensure_ascii=False, separators=(',', ':'))
print('added', added, 'total', len(trs))
