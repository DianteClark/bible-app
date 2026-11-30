"""Build per-chapter LibriVox Bible audio indexes from archive.org metadata JSON files.
usage: python3 -I tools/build_audio_librivox.py <dir of <identifier>.json> <out dir>"""
import json, os, re, sys, glob, unicodedata
src, out = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
books = json.load(open(os.path.join(ROOT, 'data', 'books.json')))
PROT = ['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL','MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV']
def norm(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode())
NAMES = {}
for b in books: NAMES[norm(b['name'])] = b['id']
es = json.load(open(os.path.join(ROOT, 'tools', 'tx', 'es', 'books.json')))
for k, v in es.items(): NAMES[norm(v)] = k
EXTRA = {'psalm':'PSA','psalms':'PSA','salmo':'PSA','salmos':'PSA','songofsolomon':'SNG','cantares':'SNG','canticles':'SNG','revelations':'REV','apocalipsis':'REV','ecclesiasticus':'SIR','sirach':'SIR','tobias':'TOB','tobit':'TOB',
 'genese':'GEN','exode':'EXO','job':'JOB','livredejob':'JOB','genesis':'GEN','genesi':'GEN','genese':'GEN','exodo':'EXO','levitico':'LEV','numeros':'NUM','deuteronomio':'DEU','josue':'JOS','jueces':'JDG','rut':'RUT','ruth':'RUT','mateo':'MAT','marcos':'MRK','lucas':'LUK','juan':'JHN','hechos':'ACT',
 'firstsamuel':'1SA','secondsamuel':'2SA','firstkings':'1KI','secondkings':'2KI','firstchronicles':'1CH','secondchronicles':'2CH','1samuel':'1SA','2samuel':'2SA','1kings':'1KI','2kings':'2KI','1chronicles':'1CH','2chronicles':'2CH','ezekiel':'EZK','ezequiel':'EZK','jonah':'JON','jonas':'JON','proverbios':'PRO','proverbs':'PRO','ecclesiastes':'ECC','eclesiastes':'ECC','isaiah':'ISA','isaias':'ISA','jeremiah':'JER','jeremias':'JER','lamentations':'LAM','daniel':'DAN','hosea':'HOS','joel':'JOL','amos':'AMO','obadiah':'OBA','micah':'MIC','nahum':'NAM','habakkuk':'HAB','zephaniah':'ZEP','haggai':'HAG','zechariah':'ZEC','malachi':'MAL','malaki':'MAL',
 'matthew':'MAT','mark':'MRK','luke':'LUK','john':'JHN','acts':'ACT','romans':'ROM','romanos':'ROM','1corinthians':'1CO','2corinthians':'2CO','galatians':'GAL','ephesians':'EPH','philippians':'PHP','colossians':'COL','1thessalonians':'1TH','2thessalonians':'2TH','1timothy':'1TI','2timothy':'2TI','titus':'TIT','philemon':'PHM','hebrews':'HEB','james':'JAS','1peter':'1PE','2peter':'2PE','1john':'1JN','2john':'2JN','3john':'3JN','jude':'JUD','revelation':'REV',
 'ester':'EST','esther':'EST','nehemias':'NEH','nehemiah':'NEH','esdras':'EZR','ezra':'EZR','judges':'JDG','joshua':'JOS','numbers':'NUM','leviticus':'LEV','exodus':'EXO','deuteronomy':'DEU'}
NAMES.update(EXTRA)
CH = r'(?:chapter|chap|ch|capitulo|capitolo|chapitre|hoofdstuk|kapitel|cap|psalm|salmo|salmos|psaume|章|第)'
def book_of(name):
    n = norm(name)
    if n in NAMES: return NAMES[n]
    for k in sorted(NAMES, key=len, reverse=True):
        if len(k) > 3 and n.endswith(k): return NAMES[k]
    return None
def version_of(title):
    m = re.match(r'\s*(?:la\s+)?b[ií]bl[ei]a?\s*\(([^)]+)\)', title, re.I)
    if m: return m.group(1).strip()
    m = re.search(r'\((KJV|ASV|YLT|WEBU?|WNT|JPSA|DRA|DRV|BBE|ERV|Darby|DBY|BSB)\)', title)
    if m: return m.group(1)
    if 'versão almeida' in title.lower(): return 'ALM'
    t = title.lower()
    if 'world english bible' in t: return 'WEB'
    if 'douay' in t: return 'DRA'
    if 'berean' in t: return 'BSB'
    if 'basic bible' in t: return 'BBE'
    return None
WORDS = {}
for b in books:
    for tr in ('BSB', 'KJV'):
        fp = os.path.join(ROOT, 'data', 'bible', tr, b['id'] + '.json')
        if os.path.exists(fp):
            WORDS[b['id']] = [sum(len((v or '').split()) for v in ch) for ch in json.load(open(fp))]; break
sets = {}
for f in sorted(glob.glob(os.path.join(src, '*.json'))):
    ident = os.path.basename(f)[:-5]
    try: d = json.load(open(f))
    except Exception: continue
    md = d.get('metadata', {}); title = md.get('title', '')
    if isinstance(title, list): title = title[0]
    ver = version_of(title)
    if not ver: continue
    lang = md.get('language', 'eng'); lang = lang[0] if isinstance(lang, list) else lang
    ver = re.sub(r'\s+', ' ', ver).replace('Reina Valera Antigua', 'Reina Valera').replace('RVA', 'Reina Valera').replace('Reina Valera 1909', 'Reina Valera').replace('Darby', 'DBY').replace('YLV', 'YLT').replace('DRV', 'DRA').replace('Almeida', 'ALM')
    if 'dramatic' in title.lower(): ver += ' (dramatic)'
    # item-level book from "NN: Name" in the title
    item_book = None
    m = re.search(r'\)\s*(NT\s*)?(\d{1,2})\s*:\s*(.+)$', title)
    if m and '-' not in m.group(2):
        idx = int(m.group(2)) + (39 if m.group(1) else 0)
        if 1 <= idx <= 66: item_book = PROT[idx - 1]
    if not item_book and m: item_book = book_of(m.group(3))
    if not item_book:
        m4 = re.match(r'^(?:the\s+)?(?:book of\s+|gospel of\s+|epistle to the\s+|o livro de\s+)?(.+?)\s*(?:,\s*)?\(', title, re.I) or re.match(r'^(.+?),\s*(?:KJV)', title)
        if m4: item_book = book_of(re.sub(r'(?i)second book of', '2', re.sub(r'(?i)first book of', '1', m4.group(1))))
    files = [x for x in d.get('files', []) if x.get('name', '').endswith('_64kb.mp3')]
    if not files: files = [x for x in d.get('files', []) if x.get('name', '').endswith('.mp3') and x.get('source') == 'original']
    files.sort(key=lambda x: x['name'])
    for x in files:
        ft = x.get('title') or x['name']
        ft = re.sub(r'^\s*\d+[a-z]?\s*[-–.:]\s*', '', ft)  # strip "001 - "
        if re.search(r'\bintro|prefac|introducci', ft, re.I): continue
        b = None; chs = []
        m3 = re.match(r'^(.*?)[\s,:.]*(\d{1,3})\s*(?:[-–]|\ba\b|to|al)\s*(\d{1,3})\s*$', ft.strip(), re.I)
        m2 = re.match(r'^(.*?)[\s,:.]+(\d{1,3})\s*$', ft.strip())
        if m3: head, chs = m3.group(1).strip(), list(range(int(m3.group(2)), int(m3.group(3)) + 1))
        elif m2: head, chs = m2.group(1).strip(), [int(m2.group(2))]
        else:
            head = ft.strip(); bb = book_of(head)
            if bb and bb in WORDS: b, chs = bb, list(range(1, len(WORDS[bb]) + 1))
        if not chs: continue
        if not b:
            hb = re.sub(r'(?i)(chapters?|chap\.?|ch\.?|cap[ií]tulos?|chapitres?|hoofdstuk(ken)?|kapitel|psalms?|salmos?|psaumes?)$', '', head).strip(' ,-:.')
            if re.search(r'(?i)psalm|salmo|psaume', head) and not hb: b = 'PSA'
            else: b = (book_of(hb) if len(norm(hb)) >= 3 else None) or (item_book if len(norm(hb)) < 3 or norm(hb) in ('chapter', 'chapters') else None)
        if not b: continue
        url = f"https://archive.org/download/{ident}/{x['name']}"
        s = sets.setdefault((lang, ver), {'readers': set(), 'books': {}})
        w = WORDS.get(b, [])
        tot = sum(w[c - 1] for c in chs if c - 1 < len(w)) or 1
        acc = 0
        for c in chs:
            frac = round(acc / tot, 4)
            s['books'].setdefault(b, {}).setdefault(c, url if frac == 0 else [url, frac])
            acc += w[c - 1] if c - 1 < len(w) else 0
        continue
        url = f"https://archive.org/download/{ident}/{x['name']}"
        s = sets.setdefault((lang, ver), {'readers': set(), 'books': {}})
        s['books'].setdefault(b, {}).setdefault(c, url)
        cr = md.get('creator')
        s['readers'].add(ident)
os.makedirs(out, exist_ok=True)
summary = []
for (lang, ver), s in sets.items():
    n = sum(len(v) for v in s['books'].values())
    if n < 5: continue
    key = 'lv-' + lang[:3] + '-' + norm(ver)[:16]
    data = {b: [chs.get(i) for i in range(1, max(chs) + 1)] for b, chs in s['books'].items()}
    json.dump(data, open(os.path.join(out, key + '.json'), 'w'), separators=(',', ':'))
    summary.append((key, lang, ver, len(data), n))
for row in sorted(summary, key=lambda r: -r[4]): print(*row)
json.dump([{'key': k, 'lang': l, 'ver': v, 'books': b, 'chapters': n} for k, l, v, b, n in summary], open(os.path.join(out, '_librivox.json'), 'w'), ensure_ascii=False)
