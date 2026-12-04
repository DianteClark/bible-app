# Lamp — a Bible app

> “Your word is a lamp to my feet and a light to my path.” — Psalm 119:105

**🔗 Live app: https://bible-app.dlwc.workers.dev** (mirror: https://dianteclark.github.io/bible-app/)

A free, installable Bible web app (PWA). No accounts, no ads, and it works offline.

## Features

- **Verse of the day:** 366 hand-picked verses, each with its context and a plain-English explanation, plus a reflection question. You can browse the archive, listen, save and share.
- **Full Bible reader with 248 free translations in 143 languages:** BSB, KJV (with Apocrypha), NHEB, BBE, ASV, YLT, Darby, Douay-Rheims, CPDV, JPS Tanakh, Geneva 1599, Tyndale, Wycliffe and more, plus Hebrew/Greek originals and full Bibles from eBible.org in 143 languages. Interface fully translated into 24 languages, including right-to-left Hebrew.
  - Tap verses to highlight (5 colors), add notes, copy, share, or compare across translations
  - Bookmarks, reading progress and "mark as read"
  - Swipe between chapters
  - Search, including references like `john 3:16` or `ps 23`
  - Paragraph or verse-by-verse layout, text size, line spacing, dark/light/sepia themes and a low-light Bedtime theme
  - Interlinear mode: Hebrew or Greek words with transliteration and gloss under every verse, each linked to its word study
  - Reading-time estimate for each chapter
- **Canons:** Protestant, Catholic, Orthodox, Jewish Tanakh order and Ethiopian
  - The deuterocanon / Apocrypha: Tobit, Judith, Wisdom, Sirach, Baruch, 1–4 Maccabees, 1–2 Esdras, Prayer of Manasseh and more
  - **Lost Books & Early Writings** (43 books): 1 & 2 Enoch, Jubilees, Jasher, the Testaments of the Twelve Patriarchs, Life of Adam and Eve, Psalms and Odes of Solomon, the Didache, 1 Clement, Shepherd of Hermas, Epistle of Barnabas, and others
- **Read-aloud:** free, built into the browser (Web Speech API). It highlights each verse as it reads, can continue into the next chapter, and lets you pick a voice and speed.
- **Story mode:** 36 key moments from Creation to New Creation, told in plain English. Each has a key verse, a takeaway and a quick quiz to "collect" it.
- **Trivia:** 194 questions in 8 categories, with Daily Challenge (2× XP), Quick Play, Lightning Round and Scholar Mode. Includes XP, 21 levels, and bronze/silver/gold medals.
- **45 achievements** for reading, study, habits, stories, trivia and exploring.
- **Worship:**
  - Live Christian radio (88.3 The Wind KWND, LF Radio, K-LOVE, Air1 and more, plus browse by genre) that keeps playing while you read, with lock-screen controls
  - Artist cards (Forrest Frank, Hulvey, Jon Keith, gio., Sam Rivera, Tori Kelly, Alex Jean, Caleb Gordon and more)
  - Paste any Spotify / YouTube / Apple Music / SoundCloud link to play it in-app
  - Hymns: 28 classic hymns and carols with the story and Scripture behind each, a seasonal hymn of the day, and Psalms of praise
- **Lamp Daily:** a 3-minute audio devotional (today's verse, its context and meaning, a reflection and a prayer) read aloud
- **Seasonal:** Advent wreath (a candle each Sunday with a family reading, question and prayer), a Christmas countdown, a 15-minute candlelight Christmas Eve family service with readings and carols, and a year-end "Your year with God" recap
- **Promise Jar:** draw one of 50 promises from Scripture, then listen, memorize, share or save it as a lock-screen wallpaper
- **Verse images** in square, story, wide and lock-screen wallpaper sizes
- **Prayer timer** (2–20 minutes) with gentle ACTS prompts: Adoration, Confession, Thanksgiving, Supplication
- **Prayer Buddy:** pair with a friend to see each other's streaks and send encouragement and prayer requests (via the sync worker)
- **Family Game Night:** pass-the-phone Bible trivia for 2–6 players with categories, difficulty and a scoreboard
- **Sermon notes:** Sunday notes with passages, takeaway and next step, saved to the journal
- **Driving mode** and whole-book narrated audio downloads for offline listening
- **Kids Zone:** read-along stories that highlight each word as it's spoken, a quiz, memory verses, big questions, with family profiles (each child keeps their own stars), and learning games: Learn to Read, Bible Match, Bible Numbers, Who Am I? and Story Order
- **Move to another device:** a transfer code holds all your data, with no server needed. Optional 6-letter short codes run through a free Cloudflare Worker (see `sync-worker/`).

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

No build step: it's plain HTML/CSS/JS modules.

## Deploy

**GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / root. Every push to `main` goes live. Bump `VERSION` in `sw.js` when you change app files so installed apps refresh.

**Cloudflare Pages (optional):** Connect the repo, set the build command to *(none)* and the output directory to `/`.

## Customizing

- `js/config.js`: app name and the optional sync endpoint
- `assets/theme/theme.css`: override colors, fonts and images (for UI/HUD asset packs)
- `data/music.json`: artists and radio stations
- `tools/daily_src*.py`, `tools/trivia_src.py`, `data/stories.json`: content. Run `python3 tools/build_content.py` after editing; it validates every Bible reference.

## Rebuilding Bible data

```bash
git clone --depth 1 https://github.com/scrollmapper/bible_databases /tmp/sbd
git clone --depth 1 https://github.com/scrollmapper/bible_databases_deuterocanonical /tmp/dc
python3 tools/build_data.py /tmp/sbd/formats/json /tmp/dc
```

## Licensing notes

- Bible texts are public domain (BSB is public domain as of 2023). The Bíblia Livre is CC BY.
- Lost books use public-domain translations (mostly R. H. Charles and others, early 1900s), via scrollmapper.
- Music plays through official embeds (Spotify, YouTube, Apple Music, SoundCloud) and the stations' own public streams, listed via [Radio Browser](https://www.radio-browser.info). The app does not host any music.
- Daily explanations, stories and trivia are original to this project.
- UI art, medals and sound effects come from the [Kenney](https://kenney.nl) asset pack (CC0) in `assets/kenney/`, styled in `assets/theme/theme.css`.
- Story illustrations in `assets/scenes/` are generated by `tools/scenes.py` from Kenney sprites (characters, animals, backgrounds, particles) plus drawn shapes. To regenerate: `python3 tools/scenes.py "/path/to/Kenney/2D assets"`.

## Credits

- Cross-references: [OpenBible.info](https://www.openbible.info/labs/cross-references/) (CC BY), via scrollmapper/bible_databases.
- Commentary: Matthew Henry's Concise Commentary on the Whole Bible (public domain), from the CrossWire SWORD module MHCC. Built into `data/mhcc/`.
- Dictionary: Easton's Bible Dictionary (1897, public domain). Built into `data/dict/` by `tools/build_dict.py`, which also lists the people and places named in each BSB chapter.
- Fonts (self-hosted, SIL Open Font License 1.1): Fraunces, Literata, Outfit, Fredoka, Atkinson Hyperlegible, OpenDyslexic. License texts are in `assets/fonts/`.
