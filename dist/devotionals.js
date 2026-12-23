'use strict';

const devotionalReader = (() => {
  const copy = {
    en: {book:'365 Days of Upgrade', language:'Language', edition:'Edition', adults:'Adults', kids:'Kids', adultsTitle:'Adult devotional', kidsTitle:'Kids’ devotional', today:'Today', prevDay:'Previous day', nextDay:'Next day', listen:'Read aloud', stop:'Stop reading', original:'Original PDF', voice:'This device has no English reading voice available.', failed:'Playback stopped. Select Read aloud to try again.', leap:'There is no February 29 entry. Showing February 28.', chooseDay:'Choose a day', prevMonth:'Previous month', nextMonth:'Next month', goToday:'Go to today', dayOf:'Day {n} of 365', close:'Close', readings:'Daily readings', cover:'Book cover'},
    es: {book:'365 Días de Upgrade', language:'Idioma', edition:'Edición', adults:'Adultos', kids:'Niños', adultsTitle:'Devocional para adultos', kidsTitle:'Devocional infantil', today:'Hoy', prevDay:'Día anterior', nextDay:'Día siguiente', listen:'Leer en voz alta', stop:'Detener lectura', original:'PDF original', voice:'Este dispositivo no tiene una voz de lectura en español disponible.', failed:'La lectura se detuvo. Pulsa Leer en voz alta para volver a intentarlo.', leap:'No hay una lectura para el 29 de febrero. Se muestra la del 28.', chooseDay:'Elige un día', prevMonth:'Mes anterior', nextMonth:'Mes siguiente', goToday:'Ir a hoy', dayOf:'Día {n} de 365', close:'Cerrar', readings:'Lecturas diarias', cover:'Portada del libro'},
    pt: {book:'365 Dias de Upgrade', language:'Idioma', edition:'Edição', adults:'Adultos', kids:'Crianças', adultsTitle:'Devocional para adultos', kidsTitle:'Devocional infantil', today:'Hoje', prevDay:'Dia anterior', nextDay:'Dia seguinte', listen:'Ler em voz alta', stop:'Parar a leitura', original:'PDF original', voice:'Este dispositivo não tem uma voz de leitura em português disponível.', failed:'A leitura parou. Selecione Ler em voz alta para tentar novamente.', leap:'Não há uma leitura para 29 de fevereiro. É apresentada a de 28 de fevereiro.', chooseDay:'Escolher um dia', prevMonth:'Mês anterior', nextMonth:'Mês seguinte', goToday:'Ir para hoje', dayOf:'Dia {n} de 365', close:'Fechar', readings:'Leituras diárias', cover:'Capa do livro'},
    fr: {book:'365 Jours d’Upgrade', language:'Langue', edition:'Édition', adults:'Adultes', kids:'Enfants', adultsTitle:'Méditations pour adultes', kidsTitle:'Méditations pour enfants', today:'Aujourd’hui', prevDay:'Jour précédent', nextDay:'Jour suivant', listen:'Écouter la lecture', stop:'Arrêter la lecture', original:'PDF original', voice:'Aucune voix de lecture en français n’est disponible sur cet appareil.', failed:'La lecture s’est arrêtée. Sélectionnez Écouter la lecture pour réessayer.', leap:'Aucune lecture n’est prévue le 29 février. Celle du 28 février est affichée.', chooseDay:'Choisir un jour', prevMonth:'Mois précédent', nextMonth:'Mois suivant', goToday:'Aller à aujourd’hui', dayOf:'Jour {n} sur 365', close:'Fermer', readings:'Lectures quotidiennes', cover:'Couverture du livre'}
  };
  const audiences = ['adults','teens','kids'];
  const languages = {en:'English',es:'Español',pt:'Português',fr:'Français'};
  Object.assign(copy.en,{teens:'Teens', teensTitle:'Teen devotional', unavailable:'unavailable'});
  Object.assign(copy.es,{teens:'Adolescentes', teensTitle:'Devocional para adolescentes', unavailable:'no disponible'});
  Object.assign(copy.pt,{teens:'Adolescentes', teensTitle:'Devocional para adolescentes', unavailable:'indisponível'});
  Object.assign(copy.fr,{teens:'Ados', teensTitle:'Méditations pour ados', unavailable:'indisponible'});
  const originals = {
    es:{adults:'1lkqiO63eP1vRpaXY1A6nYtnqk-XUF0-O',kids:'1aabf_1hxOesTxluIaOV4Nl3CP8wYGRdL',teens:'1PeIhoaxUW9P-IdjETnKelAfktiBsE0-y'},
    pt:{adults:'1HT8wPFbPXu9tPM5_EVBkgJvNUZCBI1wR',kids:'1FweEXdFShqP7IPUjIKAomxBM8cv37QHg'},
    fr:{adults:'1r2t1GvxACdMildJwBaQBeye9r7hwWRxf',kids:'1JQ6cWDLsNE4i9zvg5Mog0d-lu_j1BlXa',teens:'1vGEAw9ZZPLWz1Mq2Wc2w0GI8eV3-mZ4Y'}
  };
  // Every entry has the same section order per edition, so each heading gets a role (checked by tools/check-content.cjs).
  const roles = {
    adults:['thought','challenge','prayer','confession','further'],
    teens:['identity','thought','challenge','prayer','confession','further'],
    kids:['identity','talk','try','prayer','confession','further']
  };
  const roleIcons = {identity:'heart', thought:'spark', talk:'chat', challenge:'step', try:'star', prayer:'dove', confession:'voice', further:'book'};
  const dates = Array.from({length:365}, (_,i) => new Date(Date.UTC(2025,0,i+1)));
  const get = id => document.getElementById('dev-' + id);
  const $ = id => document.getElementById(id);
  const key = 'bible-at-a-glance-devotional-v1';
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const localDay = () => {
    const now = new Date();
    const index = dates.findIndex(d => d.getUTCMonth()===now.getMonth() && d.getUTCDate()===now.getDate());
    return {index:index < 0 ? 58 : index, leap:index < 0};
  };
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch { saved = {}; }
  let lang = Object.hasOwn(copy,saved.lang) ? saved.lang : 'en';
  const hasBook = (language,edition) => Object.hasOwn(DEVOTIONAL_BOOKS, language+'-'+edition);
  let audience = audiences.includes(saved.audience) && hasBook(lang,saved.audience) ? saved.audience : 'adults';
  const hasSavedDay = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < dates.length;
  let index = hasSavedDay ? saved.index : localDay().index;
  let showLeapNote = !hasSavedDay && localDay().leap;
  let initialized = false;
  let speaking = false;
  let session = 0;
  let statusTimer = 0;
  let viewMonth = 0;
  const synth = window.speechSynthesis;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const format = options => new Intl.DateTimeFormat(lang,{...options,timeZone:'UTC'});
  const dayLabel = i => format({day:'numeric',month:'long'}).format(dates[i]);
  const entry = (i, l=lang, a=audience) => DEVOTIONAL_BOOKS[l+'-'+a][i];

  function setStatus(text, linger=false) {
    clearTimeout(statusTimer);
    get('status').textContent = text;
    if (text && !linger) statusTimer = setTimeout(() => { get('status').textContent = ''; }, 7000);
  }
  function paintListen() {
    const t = copy[lang];
    const label = speaking ? t.stop : t.listen;
    get('listen').querySelector('.listen-label').textContent = label;
    get('listen').querySelector('.listen-icon').innerHTML = icon(speaking ? 'stop' : 'play');
    get('listen').setAttribute('aria-pressed', String(speaking));
    get('listen').setAttribute('aria-label', label);
    get('dock').classList.toggle('is-speaking', speaking);
  }
  function stop() {
    if (!speaking) return;
    speaking = false;
    session++;
    synth.cancel();
    const active = get('sheet').querySelector('.spoken');
    if (active) active.classList.remove('spoken');
    paintListen();
  }
  function follow(node) {
    const rect = node.getBoundingClientRect();
    const dock = get('dock').getBoundingClientRect();
    if (rect.top < 72 || rect.bottom > dock.top - 12) node.scrollIntoView({block:'center', behavior:reduceMotion() ? 'instant' : 'smooth'});
  }
  function listen() {
    if (speaking) { stop(); return; }
    const voices = synth?.getVoices().filter(v => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === lang) || [];
    const voice = (lang === 'pt' && voices.find(v => /^pt[-_]pt$/i.test(v.lang))) || voices[0];
    if (!voice || !window.SpeechSynthesisUtterance) {
      setStatus(copy[lang].voice);
      return;
    }
    speaking = true;
    const currentSession = ++session;
    const elements = [get('title'),...get('body').querySelectorAll('.say')];
    setStatus('');
    paintListen();
    function say(i) {
      if (currentSession !== session) return;
      if (i === elements.length) { stop(); return; }
      const node = elements[i];
      const utterance = new window.SpeechSynthesisUtterance(node.textContent);
      utterance.lang = voice.lang;
      utterance.voice = voice;
      if (i > 0) { node.classList.add('spoken'); follow(node); }
      utterance.onend = () => { node.classList.remove('spoken'); say(i+1); };
      utterance.onerror = () => {
        if (currentSession !== session) return;
        stop();
        setStatus(copy[lang].failed);
      };
      synth.speak(utterance);
    }
    say(0);
  }
  function persist() { try { localStorage.setItem(key,JSON.stringify({lang,audience,index})); } catch {} }
  function change(next, scroll=false) {
    stop();
    index = next;
    showLeapNote = false;
    persist();
    render();
    const sheet = get('sheet');
    sheet.classList.remove('turning');
    void sheet.offsetWidth;
    sheet.classList.add('turning');
    if (scroll) {
      get('title').focus({preventScroll:true});
      const top = sheet.getBoundingClientRect().top + window.scrollY - 76;
      if (window.scrollY > top) window.scrollTo({top:Math.max(0, top), behavior:'instant'});
    }
  }

  // Display-only casing fix for headings stored as "Who i am in christ" (the data itself stays untouched).
  const tidyHeading = text => {
    let out = text.replace(/\b(christ|cristo)\b/g, word => word.charAt(0).toUpperCase() + word.slice(1));
    if (lang === 'en') out = out.replace(/(^|\s)i(?=\s)/g, '$1I');
    return out;
  };
  function buildBody(blocks) {
    const out = [];
    const order = roles[audience];
    let headings = 0;
    const total = blocks.filter(([kind]) => kind === 'h').length;
    let part = el('div','dev-reflection');
    out.push(part);
    let firstParagraph = true;
    for (let i = 0; i < blocks.length; i++) {
      const [kind, text] = blocks[i];
      if (kind === 'v') {
        const figure = el('figure','dev-verse');
        const quote = el('blockquote','say',text);
        if (/^[“"«]/.test(text.trim())) figure.classList.add('pre-quoted');
        figure.append(quote);
        if (blocks[i+1]?.[0] === 'r') {
          const caption = el('figcaption');
          caption.append(el('cite','say',blocks[i+1][1]));
          figure.append(caption);
          i++;
        }
        part.append(figure);
      } else if (kind === 'r') {
        part.append(el('cite','say dev-cite',text));
      } else if (kind === 'h') {
        const role = headings === total - 1 ? 'further' : total === order.length ? order[headings] : 'part';
        headings++;
        part = el('section','dev-part');
        part.dataset.role = role;
        const heading = el('h3','dev-part-title');
        const badge = el('span','part-icon');
        badge.setAttribute('aria-hidden','true');
        badge.innerHTML = icon(roleIcons[role] || 'spark');
        heading.append(badge, el('span','say',tidyHeading(text)));
        part.append(heading, el('div','dev-part-body'));
        out.push(part);
      } else {
        const p = el('p','say',text);
        if (part.classList.contains('dev-reflection') && firstParagraph) { p.classList.add('lede'); firstParagraph = false; }
        (part.querySelector('.dev-part-body') || part).append(p);
      }
    }
    return out;
  }

  function renderAudience(t) {
    const group = get('audience');
    const legend = group.querySelector('legend');
    legend.textContent = t.edition;
    const options = audiences.map(name => {
      const available = hasBook(lang,name);
      const label = el('label','edition-choice');
      label.dataset.book = name;
      const input = el('input');
      input.type = 'radio';
      input.name = 'dev-audience';
      input.value = name;
      input.checked = name === audience;
      input.disabled = !available;
      input.onchange = () => {
        if (!input.checked || !available) return;
        audience = name;
        change(index);
        group.querySelector('input:checked').focus({preventScroll:true});
      };
      const scene = $('scene-' + name).content.cloneNode(true);
      const book = el('span','shelf-book');
      const img = el('img');
      const path = 'media/upgrade-' + name + '.jpg';
      img.src = window.EMBEDDED_MEDIA?.[path] || path;
      img.alt = '';
      img.width = 321;
      img.height = 480;
      book.append(img);
      const mark = el('span','shelf-check');
      mark.setAttribute('aria-hidden','true');
      label.append(input, scene, book, el('span','shelf-label',t[name]), mark);
      if (!available) label.append(el('span','sr',' · ' + t.unavailable));
      return label;
    });
    group.replaceChildren(legend, ...options);
  }

  function render() {
    if (!hasBook(lang,audience)) audience = 'adults';
    const t = copy[lang];
    const date = dates[index];
    const [title,blocks] = entry(index);
    const section = $('devotionals');
    const portugueseTeens = lang === 'pt' && audience === 'teens';
    section.lang = portugueseTeens ? 'pt-PT' : lang;
    get('translation').hidden = !portugueseTeens;
    get('language').closest('label').lang = lang;
    section.dataset.audience = audience;
    get('book').textContent = t.book;
    get('edition').textContent = t[audience+'Title'];
    get('language-label').textContent = t.language;
    renderAudience(t);
    get('language').replaceChildren(...Object.entries(languages).map(([code,label]) => {
      const disabled = !hasBook(code,audience);
      const item = el('option','',disabled ? label+' · '+copy[lang].unavailable : label);
      item.value = code;
      item.disabled = disabled;
      item.lang = code;
      return item;
    }));
    get('language').value = lang;
    get('language').setAttribute('aria-label', t.language);
    document.querySelector('.lang-full').textContent = languages[lang];
    document.querySelector('.lang-code').textContent = lang.toUpperCase();

    const cover = get('cover');
    const typeCover = get('type-cover');
    cover.hidden = lang !== 'en';
    typeCover.hidden = !cover.hidden;
    if (!cover.hidden) {
      const path = 'media/upgrade-'+audience+'.jpg';
      cover.src = window.EMBEDDED_MEDIA?.[path] || path;
      cover.alt = t.cover + ': ' + t.book + ', ' + t[audience];
    }
    typeCover.querySelector('.type-cover-title').textContent = t.book;

    const today = localDay().index;
    const label = dayLabel(index);
    get('date').textContent = label;
    get('date-button').setAttribute('aria-label', t.chooseDay + ': ' + label);
    get('today-tag').textContent = t.today;
    get('today-tag').hidden = index !== today;
    get('daynum').textContent = t.dayOf.replace('{n}', index + 1);
    get('title').textContent = title;
    get('body').replaceChildren(...buildBody(blocks));

    get('progress').style.width = ((index + 1) / dates.length * 100).toFixed(2) + '%';
    get('progress-label').textContent = t.dayOf.replace('{n}', index + 1);

    for (const [id, dir, label2] of [['prev-day',-1,t.prevDay],['next-day',1,t.nextDay]]) {
      const link = get(id);
      const target = index + dir;
      link.hidden = target < 0 || target >= dates.length;
      if (link.hidden) continue;
      link.querySelector('.pager-label').textContent = label2 + ' · ' + dayLabel(target);
      link.querySelector('.pager-title').textContent = entry(target)[0];
    }
    get('pager').setAttribute('aria-label', t.readings);

    get('prev').disabled = index===0;
    get('next').disabled = index===dates.length-1;
    get('prev').setAttribute('aria-label', t.prevDay);
    get('prev').title = t.prevDay;
    get('next').setAttribute('aria-label', t.nextDay);
    get('next').title = t.nextDay;
    get('today').textContent = t.today;
    get('today').setAttribute('aria-label', t.goToday);
    get('today').hidden = index === today;
    get('dock').classList.toggle('has-today', index !== today);
    paintListen();
    setStatus(showLeapNote ? t.leap : '', showLeapNote);

    const original = get('original');
    original.querySelector('.original-text').textContent = portugueseTeens ? 'PDF em português' : t.original;
    if (lang==='en' || portugueseTeens) {
      const name = portugueseTeens ? '365-dias-de-upgrade-adolescentes.pdf' : '365-days-of-upgrade-'+audience+'.pdf';
      const path = 'books/'+name;
      original.href = window.EMBEDDED_MEDIA?.[path] || path;
      original.setAttribute('download',name);
    } else {
      original.href = 'https://drive.google.com/file/d/'+originals[lang][audience]+'/view';
      original.removeAttribute('download');
    }
    $('page-title').textContent = t.book;
    document.title = title + ' · ' + t.book;
  }

  // Date picker: a year-agnostic month view (the readings carry no weekday).
  function renderMonth(focusIndex) {
    const t = copy[lang];
    const dialog = $('date-dialog');
    dialog.lang = lang;
    $('date-title').textContent = t.chooseDay;
    $('date-close').setAttribute('aria-label', t.close);
    $('month-prev').setAttribute('aria-label', t.prevMonth);
    $('month-next').setAttribute('aria-label', t.nextMonth);
    $('date-today').textContent = t.goToday;
    const monthName = format({month:'long'}).format(new Date(Date.UTC(2025,viewMonth,1)));
    $('month-name').textContent = monthName.charAt(0).toLocaleUpperCase(lang) + monthName.slice(1);
    const today = localDay().index;
    const days = dates.flatMap((d,i) => d.getUTCMonth() === viewMonth ? [i] : []);
    $('day-grid').replaceChildren(...days.map(i => {
      const button = el('button','day', String(dates[i].getUTCDate()));
      button.type = 'button';
      button.dataset.index = i;
      button.setAttribute('aria-label', dayLabel(i) + (i === today ? ' · ' + t.today : '') + ' · ' + entry(i)[0]);
      if (i === index) button.setAttribute('aria-pressed','true');
      if (i === today) button.setAttribute('aria-current','date');
      button.tabIndex = i === (focusIndex ?? (days.includes(index) ? index : days[0])) ? 0 : -1;
      button.onclick = () => { dialog.close(); change(i, true); };
      return button;
    }));
  }
  function openDatePicker() {
    stop();
    viewMonth = dates[index].getUTCMonth();
    renderMonth();
    $('date-dialog').showModal();
    $('day-grid').querySelector('[tabindex="0"]')?.focus();
  }
  function stepMonth(step) {
    viewMonth = (viewMonth + step + 12) % 12;
    renderMonth();
  }

  function open() {
    if (!initialized) {
      initialized = true;
      get('title').tabIndex = -1;
      get('language').onchange = e => { lang = e.target.value; change(index); };
      get('date-button').onclick = openDatePicker;
      get('today').onclick = () => {
        const today = localDay();
        change(today.index, true);
        if (today.leap) { showLeapNote = true; setStatus(copy[lang].leap, true); }
      };
      get('prev').onclick = () => { if (index>0) change(index-1,true); };
      get('next').onclick = () => { if (index<364) change(index+1,true); };
      get('prev-day').onclick = () => { if (index>0) change(index-1,true); };
      get('next-day').onclick = () => { if (index<364) change(index+1,true); };
      get('listen').onclick = listen;
      $('month-prev').onclick = () => stepMonth(-1);
      $('month-next').onclick = () => stepMonth(1);
      $('date-close').onclick = () => $('date-dialog').close();
      $('date-today').onclick = () => { $('date-dialog').close(); get('today').onclick(); };
      $('date-dialog').addEventListener('click', event => { if (event.target === $('date-dialog')) $('date-dialog').close(); });
      $('day-grid').addEventListener('keydown', event => {
        const moves = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7};
        if (!(event.key in moves) && event.key !== 'Home' && event.key !== 'End') return;
        const buttons = [...$('day-grid').children];
        const at = buttons.indexOf(document.activeElement);
        if (at < 0) return;
        event.preventDefault();
        let next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : at + moves[event.key];
        next = Math.max(0, Math.min(buttons.length - 1, next));
        buttons[at].tabIndex = -1;
        buttons[next].tabIndex = 0;
        buttons[next].focus();
      });
      window.addEventListener('pagehide',stop);
    }
    render();
  }
  function today() {
    const t = copy[lang];
    const i = localDay().index;
    return {title: entry(i)[0], kicker: t.today + ' · ' + t.book, lang};
  }
  return {open,stop,today};
})();
