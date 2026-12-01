// Interface languages. Each language also picks a default Bible translation and read-aloud voice.
// Long-form content (explanations, stories) is written in English; where the browser offers
// on-device translation (Chrome's Translator API) it can be translated in place.
import { state, save } from './store.js';

export const LANGS = [
  { code: 'en', name: 'English', en: 'English', tr: 'BSB', flag: '🇺🇸' },
  { code: 'es', name: 'Español', en: 'Spanish', tr: 'RV1909', flag: '🇪🇸' },
  { code: 'pt', name: 'Português', en: 'Portuguese', tr: 'BLIVRE', flag: '🇧🇷' },
  { code: 'fr', name: 'Français', en: 'French', tr: 'CRAMPON', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', en: 'German', tr: 'LUT', flag: '🇩🇪' },
  { code: 'zh', name: '中文', en: 'Chinese', tr: 'CUV', flag: '🇨🇳' },
  { code: 'ko', name: '한국어', en: 'Korean', tr: 'KRV', flag: '🇰🇷' },
  { code: 'ja', name: '日本語', en: 'Japanese', tr: 'JKG', flag: '🇯🇵' },
  { code: 'vi', name: 'Tiếng Việt', en: 'Vietnamese', tr: 'VIET', flag: '🇻🇳' },
  { code: 'tl', name: 'Tagalog', en: 'Tagalog / Filipino', tr: 'TAG', flag: '🇵🇭' },
  { code: 'ru', name: 'Русский', en: 'Russian', tr: 'SYN', flag: '🇷🇺' },
  { code: 'uk', name: 'Українська', en: 'Ukrainian', tr: 'UKR', flag: '🇺🇦' },
  { code: 'pl', name: 'Polski', en: 'Polish', tr: 'PLG', flag: '🇵🇱' },
  { code: 'nl', name: 'Nederlands', en: 'Dutch', tr: 'SVV', flag: '🇳🇱' },
  { code: 'sv', name: 'Svenska', en: 'Swedish', tr: 'SV1917', flag: '🇸🇪' },
  { code: 'no', name: 'Norsk', en: 'Norwegian', tr: 'NOR', flag: '🇳🇴' },
  { code: 'da', name: 'Dansk', en: 'Danish', tr: 'DAN', flag: '🇩🇰' },
  { code: 'fi', name: 'Suomi', en: 'Finnish', tr: 'FPR', flag: '🇫🇮' },
  { code: 'cs', name: 'Čeština', en: 'Czech', tr: 'BKR', flag: '🇨🇿' },
  { code: 'hu', name: 'Magyar', en: 'Hungarian', tr: 'KAR', flag: '🇭🇺' },
  { code: 'el', name: 'Ελληνικά', en: 'Greek', tr: 'GRV', flag: '🇬🇷' },
  { code: 'he', name: 'עברית', en: 'Hebrew', tr: 'HEM', flag: '🇮🇱', rtl: true },
  { code: 'sr', name: 'Српски', en: 'Serbian', tr: 'SRK', flag: '🇷🇸' },
  { code: 'eo', name: 'Esperanto', en: 'Esperanto', tr: 'EPO', flag: '💚' },
];

const KEYS = ['tab.today', 'tab.bible', 'tab.stories', 'tab.explore', 'tab.trivia', 'tab.worship',
  'greet.morning', 'greet.afternoon', 'greet.evening', 'greet.night',
  'votd', 'context', 'plain', 'listen', 'save', 'saved', 'share', 'readch', 'streak', 'chapters',
  'continue', 'start', 'storymode', 'daily', 'kids', 'conn', 'lost', 'markread', 'isread', 'search',
  'me', 'settings', 'progress', 'lang', 'choose', 'chooseSub', 'translate', 'translating', 'next', 'prev',
  'archive', 'radio', 'artists', 'mymusic', 'favorites', 'godeeper', 'continueAt'];

const T = {
  en: ['Today', 'Bible', 'Stories', 'Explore', 'Trivia', 'Worship', 'Good morning', 'Good afternoon', 'Good evening', 'Peace tonight',
    'Verse of the day', 'The context', 'In plain English', 'Listen', 'Save', 'Saved', 'Share', 'Read chapter', 'day streak', 'chapters read',
    'Continue', 'Start reading', 'Story mode', 'Daily Challenge', 'Kids Zone', 'Connection of the day', 'Lost Books & Early Writings', 'Mark chapter as read', 'Chapter read', 'Search',
    'Me', 'Settings', 'Reading progress', 'Language', 'Choose your language', 'You can change this anytime in Settings.', 'Translate to English', 'Translating…', 'Next', 'Previous day',
    'Archive', 'Radio', 'Artists', 'My music', 'Your favorites', 'Go deeper', 'Continue where you left off'],
  es: ['Hoy', 'Biblia', 'Historias', 'Explorar', 'Trivia', 'Alabanza', 'Buenos días', 'Buenas tardes', 'Buenas noches', 'Paz esta noche',
    'Versículo del día', 'El contexto', 'En palabras sencillas', 'Escuchar', 'Guardar', 'Guardado', 'Compartir', 'Leer capítulo', 'días seguidos', 'capítulos leídos',
    'Continuar', 'Empezar a leer', 'Modo historia', 'Reto diario', 'Zona infantil', 'Conexión del día', 'Libros perdidos y escritos antiguos', 'Marcar capítulo como leído', 'Capítulo leído', 'Buscar',
    'Yo', 'Ajustes', 'Progreso de lectura', 'Idioma', 'Elige tu idioma', 'Puedes cambiarlo cuando quieras en Ajustes.', 'Traducir al español', 'Traduciendo…', 'Siguiente', 'Día anterior',
    'Archivo', 'Radio', 'Artistas', 'Mi música', 'Tus favoritos', 'Profundiza', 'Continúa donde lo dejaste'],
  pt: ['Hoje', 'Bíblia', 'Histórias', 'Explorar', 'Quiz', 'Louvor', 'Bom dia', 'Boa tarde', 'Boa noite', 'Paz nesta noite',
    'Versículo do dia', 'O contexto', 'Em palavras simples', 'Ouvir', 'Salvar', 'Salvo', 'Compartilhar', 'Ler capítulo', 'dias seguidos', 'capítulos lidos',
    'Continuar', 'Começar a ler', 'Modo história', 'Desafio diário', 'Área kids', 'Conexão do dia', 'Livros perdidos e escritos antigos', 'Marcar capítulo como lido', 'Capítulo lido', 'Buscar',
    'Eu', 'Configurações', 'Progresso de leitura', 'Idioma', 'Escolha seu idioma', 'Você pode mudar isso a qualquer momento nas Configurações.', 'Traduzir para português', 'Traduzindo…', 'Próximo', 'Dia anterior',
    'Arquivo', 'Rádio', 'Artistas', 'Minhas músicas', 'Seus favoritos', 'Aprofunde-se', 'Continue de onde parou'],
  fr: ['Aujourd’hui', 'Bible', 'Histoires', 'Explorer', 'Quiz', 'Louange', 'Bonjour', 'Bon après-midi', 'Bonsoir', 'Paix ce soir',
    'Verset du jour', 'Le contexte', 'En termes simples', 'Écouter', 'Enregistrer', 'Enregistré', 'Partager', 'Lire le chapitre', 'jours d’affilée', 'chapitres lus',
    'Continuer', 'Commencer à lire', 'Mode histoire', 'Défi du jour', 'Espace enfants', 'Lien du jour', 'Livres perdus et écrits anciens', 'Marquer le chapitre comme lu', 'Chapitre lu', 'Rechercher',
    'Moi', 'Réglages', 'Progression de lecture', 'Langue', 'Choisissez votre langue', 'Vous pouvez la changer à tout moment dans les Réglages.', 'Traduire en français', 'Traduction…', 'Suivant', 'Jour précédent',
    'Archives', 'Radio', 'Artistes', 'Ma musique', 'Vos favoris', 'Aller plus loin', 'Reprendre où vous en étiez'],
  de: ['Heute', 'Bibel', 'Geschichten', 'Entdecken', 'Quiz', 'Lobpreis', 'Guten Morgen', 'Guten Tag', 'Guten Abend', 'Frieden heute Nacht',
    'Vers des Tages', 'Der Zusammenhang', 'Einfach erklärt', 'Anhören', 'Speichern', 'Gespeichert', 'Teilen', 'Kapitel lesen', 'Tage in Folge', 'Kapitel gelesen',
    'Weiter', 'Mit Lesen beginnen', 'Geschichtenmodus', 'Tagesaufgabe', 'Kinderbereich', 'Verbindung des Tages', 'Verlorene Bücher & frühe Schriften', 'Kapitel als gelesen markieren', 'Kapitel gelesen', 'Suchen',
    'Ich', 'Einstellungen', 'Lesefortschritt', 'Sprache', 'Wähle deine Sprache', 'Du kannst das jederzeit in den Einstellungen ändern.', 'Auf Deutsch übersetzen', 'Wird übersetzt…', 'Weiter', 'Vorheriger Tag',
    'Archiv', 'Radio', 'Künstler', 'Meine Musik', 'Deine Favoriten', 'Tiefer graben', 'Weiterlesen, wo du aufgehört hast'],
  zh: ['今天', '圣经', '故事', '探索', '问答', '敬拜', '早上好', '下午好', '晚上好', '今夜平安',
    '每日经文', '背景', '简单解释', '收听', '收藏', '已收藏', '分享', '阅读本章', '天连续', '已读章节',
    '继续', '开始阅读', '故事模式', '每日挑战', '儿童园地', '今日关联', '遗失的书卷与早期著作', '标记本章已读', '本章已读', '搜索',
    '我的', '设置', '阅读进度', '语言', '选择你的语言', '你可以随时在设置中更改。', '翻译成中文', '正在翻译…', '下一个', '前一天',
    '往期', '电台', '歌手', '我的音乐', '你的收藏', '深入了解', '从上次停下的地方继续'],
  ko: ['오늘', '성경', '이야기', '탐험', '퀴즈', '찬양', '좋은 아침이에요', '좋은 오후예요', '좋은 저녁이에요', '평안한 밤 되세요',
    '오늘의 말씀', '배경', '쉽게 풀이하면', '듣기', '저장', '저장됨', '공유', '장 읽기', '일 연속', '읽은 장',
    '계속', '읽기 시작', '이야기 모드', '오늘의 도전', '어린이 마을', '오늘의 연결', '잃어버린 책과 초기 문헌', '이 장을 읽음으로 표시', '읽은 장', '검색',
    '나', '설정', '읽기 진도', '언어', '언어를 선택하세요', '설정에서 언제든지 바꿀 수 있어요.', '한국어로 번역', '번역 중…', '다음', '이전 날',
    '지난 말씀', '라디오', '아티스트', '내 음악', '즐겨찾기', '더 깊이', '읽던 곳에서 계속하기'],
  ja: ['今日', '聖書', 'ストーリー', '探検', 'クイズ', '賛美', 'おはようございます', 'こんにちは', 'こんばんは', '安らかな夜を',
    '今日のみことば', '背景', 'わかりやすく言うと', '聞く', '保存', '保存済み', '共有', '章を読む', '日連続', '読んだ章',
    '続きから', '読み始める', 'ストーリーモード', 'デイリーチャレンジ', 'キッズゾーン', '今日のつながり', '失われた書と初期の文書', 'この章を読了にする', '読了', '検索',
    'マイページ', '設定', '読書の進み具合', '言語', '言語を選んでください', '設定からいつでも変更できます。', '日本語に翻訳', '翻訳中…', '次へ', '前の日',
    'アーカイブ', 'ラジオ', 'アーティスト', 'マイミュージック', 'お気に入り', 'もっと深く', '前回の続きから読む'],
  vi: ['Hôm nay', 'Kinh Thánh', 'Câu chuyện', 'Khám phá', 'Đố vui', 'Thờ phượng', 'Chào buổi sáng', 'Chào buổi chiều', 'Chào buổi tối', 'Bình an đêm nay',
    'Câu Kinh Thánh hôm nay', 'Bối cảnh', 'Nói đơn giản', 'Nghe', 'Lưu', 'Đã lưu', 'Chia sẻ', 'Đọc chương', 'ngày liên tiếp', 'chương đã đọc',
    'Tiếp tục', 'Bắt đầu đọc', 'Chế độ câu chuyện', 'Thử thách hằng ngày', 'Góc thiếu nhi', 'Mối liên hệ hôm nay', 'Sách thất lạc & văn bản cổ', 'Đánh dấu đã đọc', 'Đã đọc chương', 'Tìm kiếm',
    'Tôi', 'Cài đặt', 'Tiến độ đọc', 'Ngôn ngữ', 'Chọn ngôn ngữ của bạn', 'Bạn có thể đổi bất cứ lúc nào trong Cài đặt.', 'Dịch sang tiếng Việt', 'Đang dịch…', 'Tiếp', 'Ngày trước',
    'Lưu trữ', 'Radio', 'Nghệ sĩ', 'Nhạc của tôi', 'Yêu thích', 'Tìm hiểu sâu', 'Tiếp tục từ chỗ đã dừng'],
  tl: ['Ngayon', 'Bibliya', 'Mga Kuwento', 'Tuklasin', 'Trivia', 'Pagsamba', 'Magandang umaga', 'Magandang hapon', 'Magandang gabi', 'Kapayapaan ngayong gabi',
    'Talata ng araw', 'Ang konteksto', 'Sa simpleng salita', 'Pakinggan', 'I-save', 'Na-save', 'Ibahagi', 'Basahin ang kabanata', 'sunod-sunod na araw', 'kabanatang nabasa',
    'Ituloy', 'Magsimulang magbasa', 'Story mode', 'Hamon ng araw', 'Para sa mga bata', 'Ugnayan ng araw', 'Mga nawawalang aklat', 'Markahang nabasa', 'Nabasa na', 'Maghanap',
    'Ako', 'Settings', 'Progreso sa pagbasa', 'Wika', 'Piliin ang iyong wika', 'Puwede mo itong palitan anumang oras sa Settings.', 'Isalin sa Tagalog', 'Isinasalin…', 'Susunod', 'Nakaraang araw',
    'Archive', 'Radyo', 'Mga artist', 'Aking musika', 'Mga paborito mo', 'Lumalim pa', 'Ituloy kung saan ka huminto'],
  ru: ['Сегодня', 'Библия', 'Истории', 'Обзор', 'Викторина', 'Поклонение', 'Доброе утро', 'Добрый день', 'Добрый вечер', 'Мирной ночи',
    'Стих дня', 'Контекст', 'Простыми словами', 'Слушать', 'Сохранить', 'Сохранено', 'Поделиться', 'Читать главу', 'дней подряд', 'глав прочитано',
    'Продолжить', 'Начать чтение', 'Режим историй', 'Задание дня', 'Детская зона', 'Связь дня', 'Утерянные книги и ранние писания', 'Отметить главу прочитанной', 'Глава прочитана', 'Поиск',
    'Я', 'Настройки', 'Прогресс чтения', 'Язык', 'Выберите язык', 'Его можно изменить в любое время в Настройках.', 'Перевести на русский', 'Перевод…', 'Далее', 'Предыдущий день',
    'Архив', 'Радио', 'Исполнители', 'Моя музыка', 'Избранное', 'Глубже', 'Продолжить с места остановки'],
  uk: ['Сьогодні', 'Біблія', 'Історії', 'Огляд', 'Вікторина', 'Прославлення', 'Доброго ранку', 'Добрий день', 'Добрий вечір', 'Мирної ночі',
    'Вірш дня', 'Контекст', 'Простими словами', 'Слухати', 'Зберегти', 'Збережено', 'Поділитися', 'Читати розділ', 'днів поспіль', 'розділів прочитано',
    'Продовжити', 'Почати читати', 'Режим історій', 'Завдання дня', 'Дитяча зона', 'Зв’язок дня', 'Втрачені книги та ранні писання', 'Позначити розділ прочитаним', 'Розділ прочитано', 'Пошук',
    'Я', 'Налаштування', 'Прогрес читання', 'Мова', 'Оберіть мову', 'Її можна змінити будь-коли в Налаштуваннях.', 'Перекласти українською', 'Переклад…', 'Далі', 'Попередній день',
    'Архів', 'Радіо', 'Виконавці', 'Моя музика', 'Улюблене', 'Глибше', 'Продовжити з місця зупинки'],
  pl: ['Dziś', 'Biblia', 'Historie', 'Odkrywaj', 'Quiz', 'Uwielbienie', 'Dzień dobry', 'Dzień dobry', 'Dobry wieczór', 'Spokojnej nocy',
    'Werset dnia', 'Kontekst', 'Prostymi słowami', 'Słuchaj', 'Zapisz', 'Zapisano', 'Udostępnij', 'Czytaj rozdział', 'dni z rzędu', 'przeczytanych rozdziałów',
    'Kontynuuj', 'Zacznij czytać', 'Tryb historii', 'Wyzwanie dnia', 'Strefa dzieci', 'Powiązanie dnia', 'Zaginione księgi i wczesne pisma', 'Oznacz rozdział jako przeczytany', 'Przeczytano', 'Szukaj',
    'Ja', 'Ustawienia', 'Postęp czytania', 'Język', 'Wybierz swój język', 'Możesz to zmienić w każdej chwili w Ustawieniach.', 'Przetłumacz na polski', 'Tłumaczenie…', 'Dalej', 'Poprzedni dzień',
    'Archiwum', 'Radio', 'Artyści', 'Moja muzyka', 'Twoje ulubione', 'Głębiej', 'Kontynuuj tam, gdzie skończyłeś'],
  nl: ['Vandaag', 'Bijbel', 'Verhalen', 'Ontdek', 'Quiz', 'Aanbidding', 'Goedemorgen', 'Goedemiddag', 'Goedenavond', 'Vrede vannacht',
    'Tekst van de dag', 'De context', 'In gewone woorden', 'Luisteren', 'Bewaren', 'Bewaard', 'Delen', 'Hoofdstuk lezen', 'dagen op rij', 'hoofdstukken gelezen',
    'Verder', 'Begin met lezen', 'Verhalenmodus', 'Dagelijkse uitdaging', 'Kinderhoek', 'Verbinding van de dag', 'Verloren boeken & vroege geschriften', 'Hoofdstuk als gelezen markeren', 'Gelezen', 'Zoeken',
    'Ik', 'Instellingen', 'Leesvoortgang', 'Taal', 'Kies je taal', 'Je kunt dit altijd wijzigen in Instellingen.', 'Vertalen naar Nederlands', 'Vertalen…', 'Volgende', 'Vorige dag',
    'Archief', 'Radio', 'Artiesten', 'Mijn muziek', 'Je favorieten', 'Dieper', 'Ga verder waar je gebleven was'],
  sv: ['Idag', 'Bibeln', 'Berättelser', 'Utforska', 'Frågesport', 'Lovsång', 'God morgon', 'God eftermiddag', 'God kväll', 'Frid i natt',
    'Dagens vers', 'Sammanhanget', 'Enkelt förklarat', 'Lyssna', 'Spara', 'Sparad', 'Dela', 'Läs kapitlet', 'dagar i rad', 'lästa kapitel',
    'Fortsätt', 'Börja läsa', 'Berättelseläge', 'Dagens utmaning', 'Barnens hörna', 'Dagens koppling', 'Förlorade böcker & tidiga skrifter', 'Markera kapitlet som läst', 'Läst', 'Sök',
    'Jag', 'Inställningar', 'Läsframsteg', 'Språk', 'Välj ditt språk', 'Du kan ändra det när som helst i Inställningar.', 'Översätt till svenska', 'Översätter…', 'Nästa', 'Föregående dag',
    'Arkiv', 'Radio', 'Artister', 'Min musik', 'Dina favoriter', 'Djupare', 'Fortsätt där du slutade'],
  no: ['I dag', 'Bibelen', 'Fortellinger', 'Utforsk', 'Quiz', 'Lovsang', 'God morgen', 'God ettermiddag', 'God kveld', 'Fred i natt',
    'Dagens vers', 'Sammenhengen', 'Enkelt forklart', 'Lytt', 'Lagre', 'Lagret', 'Del', 'Les kapittelet', 'dager på rad', 'kapitler lest',
    'Fortsett', 'Begynn å lese', 'Fortellingsmodus', 'Dagens utfordring', 'Barnesonen', 'Dagens kobling', 'Tapte bøker og tidlige skrifter', 'Merk kapittelet som lest', 'Lest', 'Søk',
    'Meg', 'Innstillinger', 'Lesefremgang', 'Språk', 'Velg språk', 'Du kan endre dette når som helst i Innstillinger.', 'Oversett til norsk', 'Oversetter…', 'Neste', 'Forrige dag',
    'Arkiv', 'Radio', 'Artister', 'Min musikk', 'Dine favoritter', 'Dypere', 'Fortsett der du slapp'],
  da: ['I dag', 'Bibelen', 'Fortællinger', 'Udforsk', 'Quiz', 'Lovsang', 'Godmorgen', 'God eftermiddag', 'Godaften', 'Fred i nat',
    'Dagens vers', 'Sammenhængen', 'Enkelt forklaret', 'Lyt', 'Gem', 'Gemt', 'Del', 'Læs kapitlet', 'dage i træk', 'kapitler læst',
    'Fortsæt', 'Begynd at læse', 'Fortællingstilstand', 'Dagens udfordring', 'Børnezonen', 'Dagens forbindelse', 'Tabte bøger og tidlige skrifter', 'Markér kapitlet som læst', 'Læst', 'Søg',
    'Mig', 'Indstillinger', 'Læsefremskridt', 'Sprog', 'Vælg dit sprog', 'Du kan altid ændre det under Indstillinger.', 'Oversæt til dansk', 'Oversætter…', 'Næste', 'Forrige dag',
    'Arkiv', 'Radio', 'Kunstnere', 'Min musik', 'Dine favoritter', 'Dybere', 'Fortsæt hvor du slap'],
  fi: ['Tänään', 'Raamattu', 'Kertomukset', 'Tutki', 'Tietovisa', 'Ylistys', 'Hyvää huomenta', 'Hyvää iltapäivää', 'Hyvää iltaa', 'Rauhaa yöhön',
    'Päivän jae', 'Taustaa', 'Selkokielellä', 'Kuuntele', 'Tallenna', 'Tallennettu', 'Jaa', 'Lue luku', 'päivää putkeen', 'luettua lukua',
    'Jatka', 'Aloita lukeminen', 'Kertomustila', 'Päivän haaste', 'Lasten nurkka', 'Päivän yhteys', 'Kadonneet kirjat ja varhaiset kirjoitukset', 'Merkitse luku luetuksi', 'Luettu', 'Haku',
    'Minä', 'Asetukset', 'Lukemisen edistyminen', 'Kieli', 'Valitse kieli', 'Voit vaihtaa sen milloin tahansa asetuksista.', 'Käännä suomeksi', 'Käännetään…', 'Seuraava', 'Edellinen päivä',
    'Arkisto', 'Radio', 'Artistit', 'Musiikkini', 'Suosikkisi', 'Syvemmälle', 'Jatka siitä mihin jäit'],
  cs: ['Dnes', 'Bible', 'Příběhy', 'Objevuj', 'Kvíz', 'Chvály', 'Dobré ráno', 'Dobré odpoledne', 'Dobrý večer', 'Pokojnou noc',
    'Verš dne', 'Souvislosti', 'Jednoduše řečeno', 'Poslechnout', 'Uložit', 'Uloženo', 'Sdílet', 'Číst kapitolu', 'dní v řadě', 'přečtených kapitol',
    'Pokračovat', 'Začít číst', 'Režim příběhů', 'Denní výzva', 'Dětský koutek', 'Spojení dne', 'Ztracené knihy a rané spisy', 'Označit kapitolu jako přečtenou', 'Přečteno', 'Hledat',
    'Já', 'Nastavení', 'Pokrok ve čtení', 'Jazyk', 'Vyberte jazyk', 'Můžete ho kdykoli změnit v Nastavení.', 'Přeložit do češtiny', 'Překládám…', 'Další', 'Předchozí den',
    'Archiv', 'Rádio', 'Umělci', 'Moje hudba', 'Vaše oblíbené', 'Hlouběji', 'Pokračovat tam, kde jste skončili'],
  hu: ['Ma', 'Biblia', 'Történetek', 'Felfedezés', 'Kvíz', 'Dicsőítés', 'Jó reggelt', 'Jó napot', 'Jó estét', 'Békés éjszakát',
    'A nap igéje', 'A háttér', 'Egyszerűen', 'Meghallgatás', 'Mentés', 'Mentve', 'Megosztás', 'Fejezet olvasása', 'napos sorozat', 'elolvasott fejezet',
    'Folytatás', 'Olvasás kezdése', 'Történet mód', 'Napi kihívás', 'Gyereksarok', 'A nap kapcsolata', 'Elveszett könyvek és korai iratok', 'Fejezet megjelölése olvasottként', 'Elolvasva', 'Keresés',
    'Én', 'Beállítások', 'Olvasási haladás', 'Nyelv', 'Válassz nyelvet', 'Bármikor megváltoztathatod a Beállításokban.', 'Fordítás magyarra', 'Fordítás…', 'Tovább', 'Előző nap',
    'Archívum', 'Rádió', 'Előadók', 'Zeném', 'Kedvenceid', 'Mélyebben', 'Folytasd, ahol abbahagytad'],
  el: ['Σήμερα', 'Βίβλος', 'Ιστορίες', 'Εξερεύνηση', 'Κουίζ', 'Λατρεία', 'Καλημέρα', 'Καλό απόγευμα', 'Καλησπέρα', 'Ειρήνη απόψε',
    'Εδάφιο της ημέρας', 'Το πλαίσιο', 'Με απλά λόγια', 'Άκουσε', 'Αποθήκευση', 'Αποθηκεύτηκε', 'Κοινοποίηση', 'Διάβασε το κεφάλαιο', 'ημέρες στη σειρά', 'κεφάλαια',
    'Συνέχεια', 'Ξεκίνα να διαβάζεις', 'Λειτουργία ιστοριών', 'Ημερήσια πρόκληση', 'Γωνιά παιδιών', 'Σύνδεση της ημέρας', 'Χαμένα βιβλία και πρώιμα κείμενα', 'Σημείωσε ως διαβασμένο', 'Διαβάστηκε', 'Αναζήτηση',
    'Εγώ', 'Ρυθμίσεις', 'Πρόοδος ανάγνωσης', 'Γλώσσα', 'Διάλεξε γλώσσα', 'Μπορείς να την αλλάξεις όποτε θέλεις στις Ρυθμίσεις.', 'Μετάφραση στα ελληνικά', 'Μετάφραση…', 'Επόμενο', 'Προηγούμενη μέρα',
    'Αρχείο', 'Ραδιόφωνο', 'Καλλιτέχνες', 'Η μουσική μου', 'Αγαπημένα', 'Πιο βαθιά', 'Συνέχισε από εκεί που σταμάτησες'],
  he: ['היום', 'תנ״ך', 'סיפורים', 'גלו', 'חידון', 'הלל', 'בוקר טוב', 'צהריים טובים', 'ערב טוב', 'לילה שקט',
    'פסוק היום', 'ההקשר', 'במילים פשוטות', 'האזנה', 'שמירה', 'נשמר', 'שיתוף', 'קרא את הפרק', 'ימים ברצף', 'פרקים שנקראו',
    'המשך', 'התחל לקרוא', 'מצב סיפור', 'האתגר היומי', 'פינת ילדים', 'הקשר של היום', 'ספרים אבודים וכתבים קדומים', 'סמן פרק כנקרא', 'נקרא', 'חיפוש',
    'אני', 'הגדרות', 'התקדמות בקריאה', 'שפה', 'בחרו שפה', 'אפשר לשנות בכל עת בהגדרות.', 'תרגם לעברית', 'מתרגם…', 'הבא', 'היום הקודם',
    'ארכיון', 'רדיו', 'אמנים', 'המוזיקה שלי', 'המועדפים שלך', 'להעמיק', 'המשך מהמקום שעצרת'],
  sr: ['Данас', 'Библија', 'Приче', 'Истражи', 'Квиз', 'Славопој', 'Добро јутро', 'Добар дан', 'Добро вече', 'Мирна ноћ',
    'Стих дана', 'Контекст', 'Једноставно речено', 'Слушај', 'Сачувај', 'Сачувано', 'Подели', 'Читај поглавље', 'дана заредом', 'прочитаних поглавља',
    'Настави', 'Почни да читаш', 'Режим прича', 'Дневни изазов', 'Дечији кутак', 'Веза дана', 'Изгубљене књиге и рани списи', 'Означи као прочитано', 'Прочитано', 'Претрага',
    'Ја', 'Подешавања', 'Напредак читања', 'Језик', 'Изабери језик', 'Можеш га променити било када у Подешавањима.', 'Преведи на српски', 'Превођење…', 'Даље', 'Претходни дан',
    'Архива', 'Радио', 'Извођачи', 'Моја музика', 'Омиљено', 'Дубље', 'Настави где си стао'],
  eo: ['Hodiaŭ', 'Biblio', 'Rakontoj', 'Esploru', 'Kvizo', 'Adoro', 'Bonan matenon', 'Bonan posttagmezon', 'Bonan vesperon', 'Pacan nokton',
    'Verso de la tago', 'La kunteksto', 'Simple dirite', 'Aŭskultu', 'Konservu', 'Konservita', 'Kundividu', 'Legu ĉapitron', 'tagoj sinsekve', 'legitaj ĉapitroj',
    'Daŭrigu', 'Ekleguj', 'Rakonta reĝimo', 'Ĉiutaga defio', 'Infana angulo', 'Ligo de la tago', 'Perditaj libroj kaj fruaj skribaĵoj', 'Marku ĉapitron legita', 'Legita', 'Serĉu',
    'Mi', 'Agordoj', 'Lega progreso', 'Lingvo', 'Elektu vian lingvon', 'Vi povas ŝanĝi ĝin iam ajn en Agordoj.', 'Traduku al Esperanto', 'Tradukante…', 'Sekva', 'Antaŭa tago',
    'Arkivo', 'Radio', 'Artistoj', 'Mia muziko', 'Viaj plej ŝatataj', 'Pli profunde', 'Daŭrigu de kie vi haltis'],
};

const DICT = Object.fromEntries(Object.entries(T).map(([l, arr]) => [l, Object.fromEntries(KEYS.map((k, i) => [k, arr[i]]))]));
export const lang = () => state.settings.lang || 'en';
export const langInfo = (c = lang()) => LANGS.find(l => l.code === c) || LANGS[0];
let PACK = null, PACK_LANG = null;
/** t('key') for built-in strings, or t('key', 'English default') for strings that language packs translate. */
export function t(key, def) {
  const l = lang();
  return (DICT[l] && DICT[l][key]) || (PACK && PACK_LANG === l && PACK.ui && PACK.ui[key]) || DICT.en[key] || def || key;
}
/** Load the content pack for the current language (data/i18n/<lang>.json), if one exists. */
export async function loadPack() {
  const l = lang();
  if (l === 'en') { PACK = null; PACK_LANG = 'en'; return; }
  if (PACK_LANG === l) return;
  try { const r = await fetch(`data/i18n/${l}.json`); PACK = r.ok ? await r.json() : null; } catch { PACK = null; }
  PACK_LANG = l;
}
export const hasPack = () => !!(PACK && PACK_LANG === lang());
/** Language the long-form content is currently in: the UI language when a pack is loaded, else English. */
export const contentLang = () => (hasPack() ? lang() : 'en');
export const bookNameTx = id => (hasPack() && PACK.books && PACK.books[id]) || null;
/** Overlay translated strings onto a content object (deep-cloned). */
export function overlay(name, data) {
  if (!hasPack()) return data;
  const out = JSON.parse(JSON.stringify(data));
  const pre = name + '|';
  for (const k in PACK) {
    if (!k.startsWith(pre)) continue;
    const parts = k.slice(pre.length).split('.');
    let o = out;
    for (let i = 0; i < parts.length - 1 && o; i++) o = o[parts[i]];
    if (o && parts.length) o[parts[parts.length - 1]] = PACK[k];
  }
  return out;
}
const contentCache = new Map();
/** Fetch a content file (data/<name>.json) in the current language. */
export async function content(name) {
  const key = name + '|' + lang();
  if (!contentCache.has(key)) contentCache.set(key, fetch(`data/${name}.json`).then(r => r.json()).then(d => overlay(name, d)));
  return contentCache.get(key);
}

/** Update elements with data-i18n and the document language/direction. */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.documentElement.lang = lang();
  document.documentElement.dir = langInfo(lang()).rtl ? 'rtl' : 'ltr';
}

export function setLang(code) {
  const info = langInfo(code);
  const prev = state.settings.lang;
  state.settings.lang = code;
  // switch the Bible to this language's translation, unless the user already picked one in that language
  state.settings.tr = info.tr;
  save();
  applyStatic();
  contentCache.clear();
  return prev !== code;
}

/** The first-run language picker. Resolves when a language is chosen. */
export function pickLanguage({ first = false } = {}) {
  return new Promise(resolve => {
    const guess = (navigator.language || 'en').slice(0, 2).toLowerCase();
    const sorted = [...LANGS].sort((a, b) => (b.code === guess) - (a.code === guess));
    const ov = document.createElement('div');
    ov.className = 'lang-overlay';
    ov.innerHTML = `
      <div class="center" style="font-size:54px">🕯️</div>
      <h1>${first ? 'Welcome · Bienvenido · Bienvenue' : 'Language'}</h1>
      <p class="center muted">Choose your language · Elige tu idioma · 选择语言 · 언어 선택</p>
      <div class="lang-grid">${sorted.map(l => `<button class="lang-btn pop ${l.code === (state.settings.lang || guess) ? 'sel' : ''}" data-l="${l.code}"><b>${l.flag} ${l.name}</b><small>${l.en}</small></button>`).join('')}</div>
      <p class="center small muted" style="margin-top:18px;max-width:560px;margin-left:auto;margin-right:auto">The Bible and read-aloud switch to your language. Daily explanations and stories are written in English and can be translated on your device.</p>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { setLang(b.dataset.l); ov.remove(); resolve(b.dataset.l); });
  });
}

// ---------- on-device translation of English content ----------
let translator = null, translatorLang = null;
export const canTranslate = () => 'Translator' in self && lang() !== 'en';
async function getTranslator() {
  if (translator && translatorLang === lang()) return translator;
  const target = lang();
  const avail = await self.Translator.availability({ sourceLanguage: 'en', targetLanguage: target });
  if (avail === 'unavailable') throw new Error('unavailable');
  translator = await self.Translator.create({ sourceLanguage: 'en', targetLanguage: target });
  translatorLang = target;
  return translator;
}
const memo = new Map();
/** Translate every [data-tx] element inside root. Returns true if anything was translated. */
export async function translateIn(root) {
  if (!canTranslate()) return false;
  const tr = await getTranslator();
  const els = [...root.querySelectorAll('[data-tx]')];
  for (const el of els) {
    const src = el.dataset.src || el.textContent;
    el.dataset.src = src;
    const key = lang() + '|' + src;
    if (!memo.has(key)) memo.set(key, await tr.translate(src));
    el.textContent = memo.get(key);
    el.setAttribute('lang', lang());
  }
  return els.length > 0;
}
/** A small "Translate" button that appears only when on-device translation is possible. */
export function translateButton(root, onDone) {
  if (!canTranslate() || hasPack()) return '';
  setTimeout(() => {
    const b = root.querySelector('.tx-btn'); if (!b) return;
    b.onclick = async () => {
      b.disabled = true; b.textContent = t('translating');
      try { await translateIn(root); b.textContent = '✓ ' + langInfo().name; onDone && onDone(); }
      catch { b.textContent = 'Translation not available on this device'; }
    };
    if (state.settings.autoTx) b.click();
  }, 0);
  return `<button class="chip tx-btn">🌐 ${t('translate')}</button>`;
}
