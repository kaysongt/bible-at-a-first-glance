'use strict';
// Book names, reference links and the device voice.
(() => {
  const names = {
    en: 'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation',
    es: 'Génesis|Éxodo|Levítico|Números|Deuteronomio|Josué|Jueces|Rut|1 Samuel|2 Samuel|1 Reyes|2 Reyes|1 Crónicas|2 Crónicas|Esdras|Nehemías|Ester|Job|Salmos|Proverbios|Eclesiastés|Cantares|Isaías|Jeremías|Lamentaciones|Ezequiel|Daniel|Oseas|Joel|Amós|Abdías|Jonás|Miqueas|Nahúm|Habacuc|Sofonías|Hageo|Zacarías|Malaquías|Mateo|Marcos|Lucas|Juan|Hechos|Romanos|1 Corintios|2 Corintios|Gálatas|Efesios|Filipenses|Colosenses|1 Tesalonicenses|2 Tesalonicenses|1 Timoteo|2 Timoteo|Tito|Filemón|Hebreos|Santiago|1 Pedro|2 Pedro|1 Juan|2 Juan|3 Juan|Judas|Apocalipsis',
    pt: 'Génesis|Êxodo|Levítico|Números|Deuteronómio|Josué|Juízes|Rute|1 Samuel|2 Samuel|1 Reis|2 Reis|1 Crónicas|2 Crónicas|Esdras|Neemias|Ester|Jó|Salmos|Provérbios|Eclesiastes|Cânticos|Isaías|Jeremias|Lamentações|Ezequiel|Daniel|Oseias|Joel|Amós|Obadias|Jonas|Miqueias|Naum|Habacuque|Sofonias|Ageu|Zacarias|Malaquias|Mateus|Marcos|Lucas|João|Atos|Romanos|1 Coríntios|2 Coríntios|Gálatas|Efésios|Filipenses|Colossenses|1 Tessalonicenses|2 Tessalonicenses|1 Timóteo|2 Timóteo|Tito|Filémon|Hebreus|Tiago|1 Pedro|2 Pedro|1 João|2 João|3 João|Judas|Apocalipse',
    fr: 'Genèse|Exode|Lévitique|Nombres|Deutéronome|Josué|Juges|Ruth|1 Samuel|2 Samuel|1 Rois|2 Rois|1 Chroniques|2 Chroniques|Esdras|Néhémie|Esther|Job|Psaumes|Proverbes|Ecclésiaste|Cantique des cantiques|Ésaïe|Jérémie|Lamentations|Ézéchiel|Daniel|Osée|Joël|Amos|Abdias|Jonas|Michée|Nahum|Habacuc|Sophonie|Aggée|Zacharie|Malachie|Matthieu|Marc|Luc|Jean|Actes|Romains|1 Corinthiens|2 Corinthiens|Galates|Éphésiens|Philippiens|Colossiens|1 Thessaloniciens|2 Thessaloniciens|1 Timothée|2 Timothée|Tite|Philémon|Hébreux|Jacques|1 Pierre|2 Pierre|1 Jean|2 Jean|3 Jean|Jude|Apocalypse'
  };
  const singular = {en: 'Psalm', es: 'Salmo', pt: 'Salmo', fr: 'Psaume'};
  const plain = App.plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const table = {}, lookup = {};
  for (const lang in names) {
    table[lang] = Object.fromEntries(names[lang].split('|').map((n, i) => [App.BOOKS[i].code, n]));
    lookup[lang] = new Map(Object.entries(table[lang]).map(([code, n]) => [plain(n), code]));
    lookup[lang].set(plain(singular[lang]), 'PSA');
  }
  App.bookName = (code, lang) => table[lang][code];
  App.refName = (code, chapter, lang, verses) => (code === 'PSA' ? singular[lang] : table[lang][code]) + ' ' + chapter +
    (verses ? ':' + (Array.isArray(verses) ? (verses[0] === verses[1] ? verses[0] : verses.join('–')) : verses) : '');
  App.VERSIONS = {en: 'World English Bible', es: 'Reina-Valera 1909', pt: 'Bíblia Livre', fr: 'Bible J.N. Darby'};
  // Splits "Read more: Romans 15:7; 2 Corinthians 3:18" into plain text and {text, code, chapter, verse} links.
  App.parseRefs = (text, lang) => {
    const out = [];
    let at = 0, book = null;
    const pattern = /((?:[1-3]\s)?\p{L}[\p{L}’]*(?:\s(?:of|des)\s\p{L}+)?)\s+(\d+)[:.](\d+)(?:\s?[–-]\s?(\d+)(?:[:.](\d+))?)?|(?<=;\s)(\d+)[:.](\d+)(?:\s?[–-]\s?(\d+))?|(\p{L}+)\s+(\d+)(?:\s?[–-]\s?\d+)?/gu;
    for (const m of text.matchAll(pattern)) {
      // "Jude 20": books with a single chapter are cited by verse alone.
      const short = m[9] && lookup[lang].get(plain(m[9]));
      if (m[9] && (!short || App.BOOKS.find(b => b.code === short).chapters > 1)) continue;
      const code = short || (m[1] ? lookup[lang].get(plain(m[1])) : book);
      if (!code) continue;
      const chapter = short ? 1 : +(m[2] || m[6]), verse = +(m[10] || m[3] || m[7]);
      if (chapter > App.BOOKS.find(b => b.code === code).chapters) continue;
      book = code;
      if (m.index > at) out.push(text.slice(at, m.index));
      out.push({text: m[0], code, chapter, verse});
      at = m.index + m[0].length;
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  };
  // Blocks of a chapter → Map of verse number → text.
  App.verseMap = blocks => {
    const map = new Map();
    let n = 0;
    for (const b of blocks) if (b[0] !== 'h') for (let i = 1; i < b.length; i += 2) {
      if (b[i]) n = b[i];
      map.set(n, map.has(n) ? map.get(n) + ' ' + b[i + 1] : b[i + 1]);
    }
    return map;
  };
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const synth = window.speechSynthesis;
  let session = 0, node = null, onstate = null;
  // Browsers fill the voice list a moment after the page opens, so wait for it before deciding there is none.
  const voices = () => new Promise(done => {
    if (!synth) return done([]);
    const now = synth.getVoices();
    if (now.length) return done(now);
    const timer = setTimeout(() => done(synth.getVoices()), 1500);
    synth.addEventListener?.('voiceschanged', () => { clearTimeout(timer); done(synth.getVoices()); }, {once: true});
  });
  App.speaker = {
    get on() { return Boolean(onstate); },
    stop() {
      if (!onstate) return;
      session++;
      synth?.cancel();
      node?.classList.remove('spoken');
      node = null;
      const tell = onstate; onstate = null; tell(false);
    },
    // Reads the nodes in order, marking the one being spoken. tell(true/false) reports the state.
    async read(nodes, lang, tell) {
      App.speaker.stop();
      const mine = ++session;
      onstate = tell; tell(true);
      const list = (await voices()).filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === lang);
      if (mine !== session) return;
      const region = {pt: /^pt[-_]pt$/i, en: /^en[-_](us|gb)$/i, es: /^es/i, fr: /^fr[-_]fr$/i}[lang];
      const voice = list.find(v => v.localService && region.test(v.lang)) || list.find(v => v.localService) || list.find(v => region.test(v.lang)) || list[0];
      if (!voice) { App.speaker.stop(); App.say(App.t('noVoice')); return; }
      const next = i => {
        if (mine !== session) return;
        node?.classList.remove('spoken');
        if (i >= nodes.length) { App.speaker.finished = true; App.speaker.stop(); App.speaker.finished = false; return; }
        node = nodes[i];
        node.classList.add('spoken');
        const box = node.getBoundingClientRect();
        if (!node.closest('dialog') && (box.top < 90 || box.bottom > innerHeight - 190)) App.scrollTo(node);
        const u = new SpeechSynthesisUtterance(node.dataset.say || node.textContent);
        u.lang = voice.lang; u.voice = voice; u.rate = App.store.pref('rate', 1);
        u.onend = () => next(i + 1);
        u.onerror = () => { if (mine === session) { App.speaker.stop(); App.say(App.t('voiceFailed')); } };
        synth.speak(u);
      };
      next(0);
    }
  };
  window.addEventListener('pagehide', () => App.speaker.stop());
})();
