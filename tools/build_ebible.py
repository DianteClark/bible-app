"""Add translations from eBible.org (redistributable texts) using their verse-per-line (VPL) files.
usage: python3 -I tools/build_ebible.py   (edits data/translations.json, writes data/bible/<ID>/<BOOK>.json)"""
import json, os, re, subprocess, zipfile, io, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS = {b['id'] for b in json.load(open(os.path.join(ROOT, 'data', 'books.json')))}
ALIAS = {'SOL': 'SNG', 'EZE': 'EZK', 'JOE': 'JOL', 'NAH': 'NAM', 'MAR': 'MRK', 'JOH': 'JHN', 'PHI': 'PHP', 'JAM': 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN',
         'PRM': 'MAN', '4ES': '2ES', 'DNG': None, 'DAG': None, 'PSX': None, '4MA': None, 'PS2': None}
# ebible id, app id, name, short, lang, langName, group, note
LIST = [
 ('engwebp', 'WEB', 'World English Bible', 'WEB', 'en', 'English', 'modern', 'Modern, public domain update of the ASV. Matches the WEB audio narrators.'),
 ('eng-webbe', 'WEBBE', 'World English Bible British Edition (with Deuterocanon)', 'WEBBE', 'en', 'English', 'catholic', 'British spelling, includes the deuterocanonical books.'),
 ('engwebu', 'WEBU', 'World English Bible Updated', 'WEBU', 'en', 'English', 'modern', 'Uses “Yahweh” for God’s name; includes the deuterocanon.'),
 ('eng-rv', 'RV', 'English Revised Version (1885)', 'ERV', 'en', 'English', 'classic', 'The first major revision of the KJV, with Apocrypha.'),
 ('engnet', 'NET', 'NET Bible', 'NET', 'en', 'English', 'modern', 'Modern translation; free from bible.org. NET Bible® © Biblical Studies Press.'),
 ('englsv', 'LSV', 'Literal Standard Version', 'LSV', 'en', 'English', 'literal', 'Modern word-for-word update of Young’s Literal. © Covenant Press, CC BY-SA.'),
 ('engfbv', 'FBV', 'Free Bible Version', 'FBV', 'en', 'English', 'modern', 'Easy, thought-for-thought English. © Jonathan Gallagher, CC BY-SA.'),
 ('eng-t4t', 'T4T', 'Translation for Translators', 'T4T', 'en', 'English', 'modern', 'Very clear meaning-based English. © Ellis W. Deibler, CC BY-SA.'),
 ('engULB', 'ULB', 'Unlocked Literal Bible', 'ULB', 'en', 'English', 'literal', '© Door43 World Missions, CC BY-SA.'),
 ('engmsb', 'MSB', 'Majority Standard Bible', 'MSB', 'en', 'English', 'modern', 'BSB text following the Majority Greek text. Public domain.'),
 ('engwmb', 'WMB', 'World Messianic Bible', 'WMB', 'en', 'English', 'jewish', 'WEB with Hebrew names (Yeshua, etc.). Public domain.'),
 ('eng-Brenton', 'LXXE', 'Brenton Septuagint (English)', 'Brenton', 'en', 'English', 'historic', 'English translation of the Greek Old Testament (1851).'),
 ('engPEV', 'PEV', 'Plain English Version', 'PEV', 'en', 'English', 'modern', 'Simple English (selected books). © Wycliffe Bible Translators Australia, CC BY-SA.'),
 ('spablm', 'BLM', 'Santa Biblia libre para el mundo', 'BLM', 'es', 'Español', 'world', 'Español moderno, dominio público. Coincide con su narración en audio.'),
 ('spabes', 'BES', 'La Biblia en Español Sencillo', 'BES', 'es', 'Español', 'world', 'Español sencillo y claro. Dominio público.'),
 ('spavbl', 'VBL', 'Versión Biblia Libre', 'VBL', 'es', 'Español', 'world', '© Jonathan Gallagher, CC BY-SA.'),
 ('sparvg', 'RVG', 'Reina Valera Gómez', 'RVG', 'es', 'Español', 'world', '© Humberto Gómez, CC BY-SA.'),
 ('frasbl', 'SBL', 'Sainte Bible libre pour le monde', 'SBL', 'fr', 'Français', 'world', 'Français moderne, domaine public. Correspond à la narration audio.'),
 ('fraLSG', 'LSG', 'Louis Segond 1910', 'LSG', 'fr', 'Français', 'world', 'La Bible française classique. Domaine public.'),
 ('frajnd', 'JND', 'Bible J.N. Darby (français)', 'JND', 'fr', 'Français', 'world', 'Domaine public.'),
 ('fra_fob', 'OST', 'Bible Ostervald', 'OST', 'fr', 'Français', 'world', 'Domaine public.'),
 ('porbrbsl', 'BSL', 'Bíblia Portuguesa Mundial', 'BPM', 'pt', 'Português', 'world', 'Português moderno, domínio público.'),
 ('rusfb', 'RFB', 'Библия свободы', 'RFB', 'ru', 'Русский', 'world', 'Современный русский, общественное достояние. Соответствует аудио.'),
 ('ukrfb', 'UFB', 'Українська Біблія свободи', 'UFB', 'uk', 'Українська', 'world', 'Сучасна українська, суспільне надбання.'),
 ('jpnm', 'JFB', 'フリーダム・バイブル', 'JFB', 'ja', '日本語', 'world', '現代日本語、パブリックドメイン。音声と一致。'),
 ('jpn1965', 'JNT', '口語訳 新約聖書 (1965)', 'JNT', 'ja', '日本語', 'world', 'パブリックドメイン。'),
 ('cmnswcb', 'WCB', '世界华语圣经', 'WCB', 'zh', '中文', 'world', '公有领域。'),
 ('cmn-cu89t', 'CUVT', '和合本 (繁體)', 'CUVT', 'zh', '中文', 'world', '公有领域。'),
 ('deuelo', 'ELO', 'Elberfelder 1871 (unrevidiert)', 'ELO', 'de', 'Deutsch', 'world', 'Gemeinfrei.'),
 ('deutkw', 'TKW', 'Textbibel (Kautzsch/Weizsäcker)', 'TKW', 'de', 'Deutsch', 'world', 'Gemeinfrei.'),
 ('nld1939', 'PCAN', 'Petrus Canisius 1939 (katholiek)', 'PCAN', 'nl', 'Nederlands', 'world', 'Publiek domein; met deuterocanonieke boeken.'),
 ('heb', 'HMOD', 'תנ״ך וברית חדשה (עברית מודרנית)', 'HMOD', 'he', 'עברית', 'world', 'Public domain.'),
 ('hebsg', 'HSAL', 'Salkinson-Ginsburg NT (Hebrew)', 'HSAL', 'he', 'עברית', 'world', 'Public domain.'),
 ('ukr1871', 'KUL', 'Біблія (Куліш, 1871)', 'KUL', 'uk', 'Українська', 'world', 'Суспільне надбання.'),
 ('srp1865', 'DKL', 'Biblija (Daničić-Karadžić, latinica)', 'DKL', 'sr', 'Srpski', 'world', 'Javno dobro.'),
 ('tglulb', 'TGLULB', 'Tagalog Unlocked Literal Bible', 'ULB-TL', 'tl', 'Tagalog', 'world', '© Door43, CC BY-SA.'),
 ('polubg', 'UBG', 'Uwspółcześniona Biblia Gdańska', 'UBG', 'pl', 'Polski', 'world', '© Fundacja Wrota Nadziei, CC BY-ND.'),
 ('swe', 'SKB', 'Svenska Kärnbibeln (NT+)', 'SKB', 'sv', 'Svenska', 'world', '© Svenska Kärnbibeln, CC BY-SA.'),
]
RTL = {'he'}
def fetch(eid):
    raw = subprocess.run(['curl', '-s', '-m', '120', f'https://ebible.org/Scriptures/{eid}_vpl.zip'], capture_output=True).stdout
    z = zipfile.ZipFile(io.BytesIO(raw))
    name = [n for n in z.namelist() if n.endswith('_vpl.txt')][0]
    return z.read(name).decode('utf-8-sig')
trs = json.load(open(os.path.join(ROOT, 'data', 'translations.json')))
have = {t['id'] for t in trs}
only = set(sys.argv[1:])
for eid, tid, name, short, lang, langName, group, note in LIST:
    if only and tid not in only: continue
    try: txt = fetch(eid)
    except Exception as e: print('FAIL', eid, e); continue
    data = {}
    for line in txt.splitlines():
        m = re.match(r'^([1-4A-Z][A-Z0-9]{2}) (\d+):(\d+) (.*)$', line)
        if not m: continue
        b, c, v, t = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4).strip()
        b = ALIAS.get(b, b)
        if not b or b not in BOOKS or not t: continue
        chs = data.setdefault(b, {})
        chs.setdefault(c, {})[v] = (chs.get(c, {}).get(v, '') + ' ' + t).strip()
    out = os.path.join(ROOT, 'data', 'bible', tid); os.makedirs(out, exist_ok=True)
    books = {}
    for b, chs in data.items():
        n = max(chs)
        arr = [[chs.get(c, {}).get(v, '') for v in range(1, max(chs.get(c, {0: 0}) or [0]) + 1)] for c in range(1, n + 1)]
        json.dump(arr, open(os.path.join(out, b + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
        books[b] = n
    entry = dict(id=tid, name=name, short=short, lang=lang, langName=langName, group=group, rtl=lang in RTL, note=note, books=books, src='ebible.org')
    trs = [t for t in trs if t['id'] != tid] + [entry]
    print(f'{tid:7} {len(books):3} books {sum(books.values()):5} ch  {name}')
json.dump(trs, open(os.path.join(ROOT, 'data', 'translations.json'), 'w'), ensure_ascii=False)
