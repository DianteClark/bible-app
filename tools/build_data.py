#!/usr/bin/env python3
"""Build the app's Bible data from public-domain sources.

Sources (cloned separately, see README):
  scrollmapper/bible_databases            -> formats/json/<ID>.json
  scrollmapper/bible_databases_deuterocanonical -> sources/en/<slug>/<slug>.json

Output:
  data/translations.json          manifest of translations + which books each has
  data/books.json                 canonical book metadata
  data/bible/<TR>/<BOOK>.json     [[verse, ...], ...] chapters (index = verse-1, null for gaps)
  data/extra/<slug>.json          lost books / early church writings
  data/extra.json                 manifest of extra books
"""
import json, os, re, sys

SBD = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/src/sbd/formats/json'
DC = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/src/dc'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')

# id, display name, source name, section
BOOKS = [
 ('GEN','Genesis','Genesis','law'),('EXO','Exodus','Exodus','law'),('LEV','Leviticus','Leviticus','law'),
 ('NUM','Numbers','Numbers','law'),('DEU','Deuteronomy','Deuteronomy','law'),
 ('JOS','Joshua','Joshua','history'),('JDG','Judges','Judges','history'),('RUT','Ruth','Ruth','history'),
 ('1SA','1 Samuel','I Samuel','history'),('2SA','2 Samuel','II Samuel','history'),
 ('1KI','1 Kings','I Kings','history'),('2KI','2 Kings','II Kings','history'),
 ('1CH','1 Chronicles','I Chronicles','history'),('2CH','2 Chronicles','II Chronicles','history'),
 ('EZR','Ezra','Ezra','history'),('NEH','Nehemiah','Nehemiah','history'),('EST','Esther','Esther','history'),
 ('JOB','Job','Job','poetry'),('PSA','Psalms','Psalms','poetry'),('PRO','Proverbs','Proverbs','poetry'),
 ('ECC','Ecclesiastes','Ecclesiastes','poetry'),('SNG','Song of Songs','Song of Solomon','poetry'),
 ('ISA','Isaiah','Isaiah','major'),('JER','Jeremiah','Jeremiah','major'),('LAM','Lamentations','Lamentations','major'),
 ('EZK','Ezekiel','Ezekiel','major'),('DAN','Daniel','Daniel','major'),
 ('HOS','Hosea','Hosea','minor'),('JOL','Joel','Joel','minor'),('AMO','Amos','Amos','minor'),
 ('OBA','Obadiah','Obadiah','minor'),('JON','Jonah','Jonah','minor'),('MIC','Micah','Micah','minor'),
 ('NAM','Nahum','Nahum','minor'),('HAB','Habakkuk','Habakkuk','minor'),('ZEP','Zephaniah','Zephaniah','minor'),
 ('HAG','Haggai','Haggai','minor'),('ZEC','Zechariah','Zechariah','minor'),('MAL','Malachi','Malachi','minor'),
 ('MAT','Matthew','Matthew','gospels'),('MRK','Mark','Mark','gospels'),('LUK','Luke','Luke','gospels'),
 ('JHN','John','John','gospels'),('ACT','Acts','Acts','acts'),
 ('ROM','Romans','Romans','paul'),('1CO','1 Corinthians','I Corinthians','paul'),('2CO','2 Corinthians','II Corinthians','paul'),
 ('GAL','Galatians','Galatians','paul'),('EPH','Ephesians','Ephesians','paul'),('PHP','Philippians','Philippians','paul'),
 ('COL','Colossians','Colossians','paul'),('1TH','1 Thessalonians','I Thessalonians','paul'),
 ('2TH','2 Thessalonians','II Thessalonians','paul'),('1TI','1 Timothy','I Timothy','paul'),
 ('2TI','2 Timothy','II Timothy','paul'),('TIT','Titus','Titus','paul'),('PHM','Philemon','Philemon','paul'),
 ('HEB','Hebrews','Hebrews','general'),('JAS','James','James','general'),('1PE','1 Peter','I Peter','general'),
 ('2PE','2 Peter','II Peter','general'),('1JN','1 John','I John','general'),('2JN','2 John','II John','general'),
 ('3JN','3 John','III John','general'),('JUD','Jude','Jude','general'),('REV','Revelation','Revelation of John','prophecy'),
 # Deuterocanon (Catholic + Orthodox)
 ('TOB','Tobit','Tobit','deutero'),('JDT','Judith','Judith','deutero'),('ESG','Additions to Esther','Additions to Esther','deutero'),
 ('WIS','Wisdom of Solomon','Wisdom','deutero'),('SIR','Sirach (Ecclesiasticus)','Sirach','deutero'),
 ('BAR','Baruch','Baruch','deutero'),('LJE','Letter of Jeremiah','Epistle of Jeremiah','deutero'),
 ('S3Y','Prayer of Azariah','Prayer of Azariah','deutero'),('SUS','Susanna','Susanna','deutero'),
 ('BEL','Bel and the Dragon','Bel and the Dragon','deutero'),
 ('1MA','1 Maccabees','I Maccabees','deutero'),('2MA','2 Maccabees','II Maccabees','deutero'),
 # Orthodox / other traditions
 ('1ES','1 Esdras','I Esdras','orthodox'),('2ES','2 Esdras','II Esdras','orthodox'),
 ('MAN','Prayer of Manasseh','Prayer of Manasses','orthodox'),('PS2','Psalm 151','Additional Psalm','orthodox'),
 ('3MA','3 Maccabees','III Maccabees','orthodox'),('4MA','4 Maccabees','IV Maccabees','orthodox'),
 ('LAO','Laodiceans','Laodiceans','orthodox'),
]
ALIASES = {'Esther (Greek)': 'Additions to Esther'}
BY_SRC = {b[2]: b for b in BOOKS}

# id, file, name, short, language code, language name, group, rtl, note
TRANSLATIONS = [
 ('BSB','BSB','Berean Standard Bible','BSB','en','English','modern',False,'Modern, accurate, and public domain since 2023.'),
 ('KJV','KJVA','King James Version (with Apocrypha)','KJV','en','English','classic',False,'The 1769 King James text, including the Apocrypha.'),
 ('NHEB','NHEB','New Heart English Bible','NHEB','en','English','modern',False,'Modern English, based on the World English Bible.'),
 ('BBE','BBE','Bible in Basic English','BBE','en','English','modern',False,'Written with a simple 1,000-word vocabulary. Great for kids and new readers.'),
 ('ASV','ASV','American Standard Version (1901)','ASV','en','English','classic',False,'Classic, very literal American revision of the KJV.'),
 ('AKJV','AKJV','American King James Version','AKJV','en','English','classic',False,'KJV with updated spelling and words.'),
 ('UKJV','UKJV','Updated King James Version','UKJV','en','English','classic',False,'KJV with modernized pronouns and verbs.'),
 ('ACV','ACV','A Conservative Version','ACV','en','English','literal',False,'Literal modern translation.'),
 ('YLT','YLT','Young\'s Literal Translation (1898)','YLT','en','English','literal',False,'Extremely literal, keeps Hebrew/Greek tenses.'),
 ('DBY','Darby','Darby Bible (1889)','Darby','en','English','literal',False,'Literal translation by John Nelson Darby.'),
 ('WBS','Webster','Webster Bible (1833)','Webster','en','English','classic',False,'Noah Webster\'s revision of the KJV.'),
 ('ROTH','Rotherham','Rotherham Emphasized Bible','Rotherham','en','English','literal',False,'Marks emphasis from the original languages.'),
 ('DRC','DRC','Douay-Rheims (Challoner)','DRA','en','English','catholic',False,'Classic Catholic English Bible, includes the deuterocanon.'),
 ('CPDV','CPDV','Catholic Public Domain Version','CPDV','en','English','catholic',False,'Modern Catholic translation of the Latin Vulgate.'),
 ('JPS','JPS','JPS Tanakh (1917)','JPS','en','English','jewish',False,'The Jewish Publication Society\'s Hebrew Bible.'),
 ('GNV','Geneva1599','Geneva Bible (1599)','Geneva','en','English','historic',False,'The Bible of Shakespeare and the Pilgrims. Original spelling.'),
 ('TYN','Tyndale','Tyndale Bible (1525/1530)','Tyndale','en','English','historic',False,'The first printed English New Testament. Original spelling.'),
 ('WYC','Wycliffe','Wycliffe Bible (c.1395)','Wycliffe','en','English','historic',False,'The first complete English Bible (Middle English).'),
 ('OEB','OEB','Open English Bible (in progress)','OEB','en','English','modern',False,'Modern, readable. NT complete; OT partial.'),
 ('TCNT','Twenty','Twentieth Century New Testament','TCNT','en','English','modern',False,'An early modern-English NT (1904).'),
 ('NOY','Noyes','Noyes Translation (1869)','Noyes','en','English','historic',False,'NT plus Psalms, Job and the prophets.'),
 ('AND','Anderson','Anderson New Testament (1864)','Anderson','en','English','historic',False,'NT translated from the Sinaitic manuscript.'),
 ('HAW','Haweis','Haweis New Testament (1795)','Haweis','en','English','historic',False,'18th-century NT translation.'),
 ('WLC','WLC','Hebrew – Westminster Leningrad Codex','WLC','he','Hebrew','original',True,'The Hebrew Old Testament with vowel points.'),
 ('TR','TR','Greek – Textus Receptus','TR','grc','Greek','original',False,'The Greek NT behind the KJV.'),
 ('BYZ','Byz','Greek – Byzantine Textform','Byz','grc','Greek','original',False,'Majority-text Greek New Testament.'),
 ('RV1909','SpaRV','Reina-Valera 1909','RV1909','es','Español','world',False,'Biblia clásica en español.'),
 ('BLIVRE','PorBLivre','Bíblia Livre','BLivre','pt','Português','world',False,'Bíblia em português (CC BY).'),
 ('CRAMPON','FreCrampon','Bible Crampon (1923)','Crampon','fr','Français','world',False,'Bible catholique française.'),
 ('ELB','GerElb1905','Elberfelder (1905)','ELB','de','Deutsch','world',False,'Wörtliche deutsche Übersetzung.'),
 ('LUT','GerBoLut','Luther 1545 (moderne Rechtschreibung)','Luther','de','Deutsch','world',False,'Luthers Bibel.'),
 ('SVV','DutSVV','Statenvertaling','SV','nl','Nederlands','world',False,'Klassieke Nederlandse Bijbel.'),
 ('SV1917','Swe1917','Svenska 1917','SV1917','sv','Svenska','world',False,'Swedish Bible (1917).'),
 ('KAR','HunKar','Károli Biblia (1908)','Károli','hu','Magyar','world',False,'Hungarian Bible.'),
 ('SYN','RusSynodal','Синодальный перевод','RST','ru','Русский','world',False,'Russian Synodal Bible.'),
 ('CUV','ChiUn','和合本 (繁體)','CUV','zh','中文','world',False,'Chinese Union Version.'),
 ('VIET','Viet','Kinh Thánh 1934','VI1934','vi','Tiếng Việt','world',False,'Vietnamese Bible.'),
 ('TAG','TagAngBiblia','Ang Biblia (1905)','ABTAG','tl','Tagalog','world',False,'Tagalog Bible.'),
 ('KRV','KorRV','개역성경 (Korean Revised)','KRV','ko','한국어','world',False,'Korean Bible.'),
 ('JKG','JapKougo','口語訳聖書 (1955)','口語訳','ja','日本語','world',False,'Japanese Colloquial Bible.'),
 ('PLG','PolGdanska','Biblia Gdańska (1881)','BG','pl','Polski','world',False,'Polish Bible.'),
 ('UKR','UkrOgienko','Біблія (переклад Огієнка)','UKR','uk','Українська','world',False,'Ukrainian Bible.'),
 ('BKR','CzeBKR','Bible kralická','BKR','cs','Čeština','world',False,'Czech Bible.'),
 ('FPR','FinPR','Pyhä Raamattu (1938)','PR38','fi','Suomi','world',False,'Finnish Bible.'),
 ('DAN','DaOT1871NT1907','Bibelen (1871/1907)','DA','da','Dansk','world',False,'Danish Bible.'),
 ('NOR','Norsk','Bibelen (1930)','NO30','no','Norsk','world',False,'Norwegian Bible.'),
 ('GRV','GreVamvas','Αγία Γραφή (Βάμβας)','Vamvas','el','Ελληνικά','world',False,'Modern Greek Bible.'),
 ('HEM','HebModern','תנ״ך וברית חדשה','HEB','he','עברית','world',True,'Modern Hebrew Bible.'),
 ('SRK','SrKDEkavski','Библија (Даничић-Караџић)','SRKD','sr','Српски','world',False,'Serbian Bible.'),
 ('EPO','Esperanto','La Sankta Biblio (Londona)','LB','eo','Esperanto','world',False,'Esperanto Bible.'),
]

def clean(text, tid):
    t = text.replace('¶', '').strip()
    if tid == 'SV1917':
        t = re.sub(r'\s\[1\]\s.*$', '', t)
        t = re.sub(r'\[\d+\]', '', t)
    if tid == 'DBY':
        t = re.sub(r'\b(And|beginning|that|said|and|of|the|for|For|to|unto|which|saith|is|was)(God|Jehovah|Christ|Jesus)\b', r'\1 \2', t)
    if tid in ('WBS', 'DBY', 'ROTH', 'NHEB', 'NOY', 'ASV', 'TCNT', 'AND', 'KJV', 'ACV'):
        t = re.sub(r'\[([^\[\]]{1,80})\]', r'{\1}', t)   # supplied words -> {italic}
        t = t.replace('[', '').replace(']', '')
    t = re.sub(r'\s+', ' ', t).strip()
    return t

def write(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))

def chapters_of(book, tid):
    chs = []
    for c in book['chapters']:
        vs = c['verses']
        if not vs:
            chs.append([]); continue
        mx = max(max(v['verse'] for v in vs), 0)
        arr = [None] * mx
        for v in vs:
            t = clean(v['text'], tid)
            if t:
                i = v['verse'] - 1
                if i < 0: continue
                while len(arr) <= i: arr.append(None)
                arr[i] = t if arr[i] is None else arr[i] + ' ' + t
        chs.append(arr)
    # trim trailing empty chapters
    while chs and not any(chs[-1]):
        chs.pop()
    return chs

def main():
    manifest = []
    chap_counts = {}
    for tid, src, name, short, lang, langname, group, rtl, note in TRANSLATIONS:
        d = json.load(open(os.path.join(SBD, src + '.json'), encoding='utf-8'))
        books = {}
        for b in d['books']:
            nm = ALIASES.get(b['name'], b['name'])
            meta = BY_SRC.get(nm)
            if not meta:
                print('  skip book', tid, b['name']); continue
            chs = chapters_of(b, tid)
            if not chs or not any(any(c) for c in chs):
                continue
            write(os.path.join(OUT, 'bible', tid, meta[0] + '.json'), chs)
            books[meta[0]] = len(chs)
            chap_counts.setdefault(meta[0], {})[tid] = len(chs)
        manifest.append(dict(id=tid, name=name, short=short, lang=lang, langName=langname,
                             group=group, rtl=rtl, note=note, books=books))
        print(f'{tid:8} {len(books):3} books')
    write(os.path.join(OUT, 'translations.json'), manifest)
    books_meta = []
    for bid, disp, srcname, section in BOOKS:
        counts = chap_counts.get(bid, {})
        if not counts:
            continue
        books_meta.append(dict(id=bid, name=disp, section=section,
                               chapters=max(counts.values())))
    write(os.path.join(OUT, 'books.json'), books_meta)
    build_extra()

# slug, display, collection, blurb
EXTRA = [
 ('1-enoch','1 Enoch','pseud','Visions of Enoch, the Watchers and the coming judgment. Canonical in the Ethiopian Orthodox Church and quoted in Jude 14–15. Tr. R. H. Charles (1917).'),
 ('2-enoch','2 Enoch','pseud','Enoch\'s journey through the seven heavens. Also called the Secrets of Enoch.'),
 ('book-of-jubilees','Jubilees','pseud','Genesis and Exodus retold in 49-year "jubilee" periods. Canonical in the Ethiopian church. Tr. R. H. Charles.'),
 ('book-of-jasher','Jasher','pseud','A retelling of history from Creation to the Judges, named after the book mentioned in Joshua 10:13 (1840 translation).'),
 ('1-adam-and-eve','1 Adam and Eve','pseud','The life of Adam and Eve after leaving Eden (Lost Books of the Bible, 1926).'),
 ('2-adam-and-eve','2 Adam and Eve','pseud','Continues the story of Adam\'s family through Seth\'s line.'),
 ('2-baruch','2 Baruch','pseud','An apocalypse written after Jerusalem\'s fall in AD 70. Tr. R. H. Charles.'),
 ('3-baruch','3 Baruch','pseud','Baruch\'s tour of the heavens.'),
 ('4-baruch','4 Baruch','pseud','Also called "The Rest of the Words of Baruch." Jeremiah, Baruch and the exile.'),
 ('apocalypse-of-abraham','Apocalypse of Abraham','pseud','Abraham turns from idols and receives a heavenly vision. Tr. G. H. Box (1918).'),
 ('ascension-of-isaiah','Ascension of Isaiah','pseud','The martyrdom of Isaiah and his vision of the seven heavens. Tr. R. H. Charles (1900).'),
 ('assumption-of-moses','Testament of Moses','pseud','Moses\' farewell prophecy to Joshua. Possibly the source behind Jude 9.'),
 ('testament-of-abraham','Testament of Abraham','pseud','The archangel Michael comes to take Abraham at the end of his life.'),
 ('testament-of-job','Testament of Job','pseud','Job tells his children about his trials and patience.'),
 ('testament-of-reuben','Testament of Reuben','twelve','Testaments of the Twelve Patriarchs: Reuben on lust and repentance.'),
 ('testament-of-simeon','Testament of Simeon','twelve','Simeon on envy.'),
 ('testament-of-levi','Testament of Levi','twelve','Levi on priesthood and visions.'),
 ('testament-of-judah','Testament of Judah','twelve','Judah on courage, greed and kingship.'),
 ('testament-of-issachar','Testament of Issachar','twelve','Issachar on simplicity.'),
 ('testament-of-zebulun','Testament of Zebulun','twelve','Zebulun on compassion and mercy.'),
 ('testament-of-dan','Testament of Dan','twelve','Dan on anger and lying.'),
 ('testament-of-naphtali','Testament of Naphtali','twelve','Naphtali on natural goodness.'),
 ('testament-of-gad','Testament of Gad','twelve','Gad on hatred.'),
 ('testament-of-asher','Testament of Asher','twelve','Asher on the two ways.'),
 ('testament-of-joseph','Testament of Joseph','twelve','Joseph on self-control.'),
 ('testament-of-benjamin','Testament of Benjamin','twelve','Benjamin on a pure mind.'),
 ('testament-of-solomon','Testament of Solomon','pseud','Legends of Solomon, a magic ring and the building of the Temple. Tr. F. C. Conybeare (1898).'),
 ('psalms-of-solomon','Psalms of Solomon','pseud','18 psalms from the first century BC, longing for the Messiah.'),
 ('odes-of-solomon','Odes of Solomon','pseud','Early Christian hymns, possibly the oldest Christian hymnbook (tr. 1911).'),
 ('joseph-and-asenath','Joseph and Asenath','pseud','The romance and conversion of Asenath, Joseph\'s Egyptian wife (Genesis 41:45).'),
 ('wisdom-of-ahikar','Wisdom of Ahikar','pseud','Proverbs of the ancient sage Ahikar, mentioned in Tobit.'),
 ('apocalypse-of-sedrach','Apocalypse of Sedrach','pseud','A dialogue with God about sin and mercy.'),
 ('teaching-of-the-twelve-apostles','The Didache','church','"The Teaching of the Twelve Apostles," an early church manual (c. AD 100).'),
 ('1-clement','1 Clement','church','Letter from the church in Rome to Corinth (c. AD 96). Read in early churches.'),
 ('epistle-of-barnabas','Epistle of Barnabas','church','Early Christian letter included in Codex Sinaiticus.'),
 ('1-hermas','Shepherd of Hermas: Visions','church','Popular 2nd-century book of visions, included in Codex Sinaiticus.'),
 ('2-hermas','Shepherd of Hermas: Commands','church','The twelve commands (mandates) of the Shepherd.'),
 ('3-hermas','Shepherd of Hermas: Parables','church','The similitudes (parables) of the Shepherd.'),
 ('polycarp-epistle-to-philippians','Polycarp to the Philippians','church','Letter by Polycarp, a disciple of the apostle John.'),
 ('ignatius-epistle-to-romans','Ignatius to the Romans','church','Written by Ignatius of Antioch on his way to martyrdom (c. AD 110).'),
 ('mathetes-epistle-to-diognetus','Letter to Diognetus','church','A beautiful early defense of how Christians live in the world.'),
 ('apocalypse-of-peter','Apocalypse of Peter','church','Early vision of heaven and hell, read in some 2nd-century churches.'),
 ('gospel-of-nicodemus','Gospel of Nicodemus','church','Also called the Acts of Pilate. Jesus\' trial and descent to the dead.'),
]

def build_extra():
    man = []
    for slug, disp, coll, blurb in EXTRA:
        p = os.path.join(DC, 'sources', 'en', slug, slug + '.json')
        if not os.path.exists(p):
            p = os.path.join(DC, 'etc', 'en', 'church_history', 'ante-nicene', slug, slug + '.json')
        d = json.load(open(p, encoding='utf-8'))
        b = d['books'][0]
        chs = chapters_of(b, 'X')
        write(os.path.join(OUT, 'extra', slug + '.json'), chs)
        man.append(dict(id=slug, name=disp, collection=coll, blurb=blurb, chapters=len(chs)))
        print('extra', slug, len(chs))
    write(os.path.join(OUT, 'extra.json'), man)

if __name__ == '__main__':
    main()
