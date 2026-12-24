'use strict';
(() => {
  const {el, t, glyph} = App;
  const COLOURS = ['gold', 'green', 'blue', 'rose'];
  App.version = () => App.store.pref('bible', App.lang);
  App.chapter = async (code, chapter, version = App.version()) => (await App.load('bible/' + version + '/' + code + '.json'))[chapter - 1];
  const step = (code, chapter, n) => {
    const i = App.BOOKS.findIndex(b => b.code === code);
    if (n > 0) return chapter < App.BOOKS[i].chapters ? [code, chapter + 1] : App.BOOKS[i + 1] && [App.BOOKS[i + 1].code, 1];
    return chapter > 1 ? [code, chapter - 1] : App.BOOKS[i - 1] && [App.BOOKS[i - 1].code, App.BOOKS[i - 1].chapters];
  };

  App.pickBook = (current) => {
    const lang = App.lang, read = App.store.chaptersRead();
    const list = el('div.books');
    const open = (code, chapter, verse) => { App.closeSheet(); location.hash = '#/bible/' + code + '/' + chapter + (verse ? '/' + verse : ''); };
    const row = (b, expanded) => {
      const grid = el('div.chapters', {hidden: !expanded});
      const fill = () => { if (!grid.children.length) grid.append(...Array.from({length: b.chapters}, (_, i) => el('a' + (read[b.code]?.has(i + 1) ? '.done' : ''), {href: '#/bible/' + b.code + '/' + (i + 1), onclick: App.closeSheet, aria: {label: App.refName(b.code, i + 1, lang) + (read[b.code]?.has(i + 1) ? ', ' + t('readState') : '')}}, String(i + 1)))); };
      if (expanded) fill();
      const button = el('button.book-row', {type: 'button', aria: {expanded: String(Boolean(expanded))}, onclick: () => { grid.hidden = !grid.hidden; button.setAttribute('aria-expanded', String(!grid.hidden)); fill(); }},
        el('span', null, App.bookName(b.code, lang)), el('small', null, (read[b.code]?.size || 0) + '/' + b.chapters), glyph('down'));
      return el('div', null, button, grid);
    };
    let first = null;
    const paint = query => {
      const m = App.plain(query).match(/^(.*?\p{L}.*?)\s*(?:(\d+)(?:[:.\s]+(\d+))?)?$/u);
      const wanted = m ? m[1].trim() : App.plain(query);
      const hits = App.BOOKS.filter(b => App.plain(App.bookName(b.code, lang)).includes(wanted)).sort((a, b) => App.plain(App.bookName(b.code, lang)).startsWith(wanted) - App.plain(App.bookName(a.code, lang)).startsWith(wanted));
      first = query && hits[0] ? [hits[0].code, Math.min(+(m?.[2] || 1), hits[0].chapters), +(m?.[3] || 0)] : null;
      list.replaceChildren(...(query ? (hits.length ? hits.map((b, i) => row(b, i === 0)) : [el('p.hint', null, t('noBook'))]) :
        [[0, 39, 'oldTestament'], [39, 66, 'newTestament']].map(([a, z, label]) => el('section', null, el('h3.small-title', null, t(label)), App.BOOKS.slice(a, z).map(b => row(b, b.code === current))))));
    };
    paint('');
    const search = el('input', {type: 'search', id: 'find-book', placeholder: t('findBook'), aria: {label: t('findBook')}, autocomplete: 'off', oninput: e => paint(e.target.value.trim())});
    const version = el('select', {id: 'version', onchange: e => { App.store.setPref('bible', e.target.value); App.closeSheet(); App.go(); }}, Object.entries(App.VERSIONS).map(([k, name]) => el('option', {value: k, selected: k === App.version()}, name + ' (' + App.LANGS[k] + ')')));
    App.sheet(t('chooseBook'), [el('form', {onsubmit: e => { e.preventDefault(); if (first) open(...first); }}, search), el('div.field.inline', null, el('label', {htmlFor: 'version'}, t('version')), version), list], {wide: true});
    list.querySelector('[aria-expanded=true]')?.scrollIntoView({block: 'center'});
  };

  function verseSheet(code, chapter, n, map, view) {
    const place = code + '.' + chapter + '.' + n, version = App.version(), ref = App.refName(code, chapter, version, n), text = map.get(n);
    const colours = el('div.colours', {role: 'group', aria: {label: t('highlight')}});
    const paint = () => { const now = App.store.get('hl:' + place)?.c; colours.replaceChildren(...COLOURS.map(c => el('button.colour.' + c, {type: 'button', aria: {pressed: String(now === c), label: t('highlight') + ': ' + t(c)}, onclick: () => { if (now === c) App.store.remove('hl:' + place); else App.store.set('hl:' + place, {c}); paint(); colours.children[COLOURS.indexOf(c)].focus(); }}, now === c ? glyph('check') : ''))); };
    paint();
    const saveKey = 'bm:' + place, isSaved = () => App.store.get(saveKey) !== null;
    const save = el('button.button.quiet', {type: 'button', aria: {pressed: String(isSaved())}, onclick: () => { if (isSaved()) App.store.remove(saveKey); else App.store.set(saveKey, {}); save.setAttribute('aria-pressed', String(isSaved())); save.lastChild.textContent = t(isSaved() ? 'saved' : 'save'); }}, glyph('bookmark'), el('span', null, t(isSaved() ? 'saved' : 'save')));
    const note = App.noteField(place);
    App.sheet(ref, [el('blockquote.sheet-verse', {lang: version}, text), colours,
      el('div.actions', null, save,
        el('button.button.quiet', {type: 'button', onclick: async () => { try { await navigator.clipboard.writeText('“' + text + '” ' + ref + ' (' + App.VERSIONS[version] + ')'); App.closeSheet(); App.say(t('copied')); } catch { /* the text stays selectable */ } }}, glyph('copy'), t('copy')),
        el('button.button.quiet', {type: 'button', onclick: () => App.shareVerse(text, ref + ', ' + App.VERSIONS[version], App.placeOfBook(code))}, glyph('share'), t('share')),
        el('button.button.quiet', {type: 'button', onclick: () => { App.closeSheet(); view.listenFrom(n); }}, glyph('listen'), t('listenHere'))), note], {onclose: () => note.querySelector('textarea')?.onchange()});
  }

  App.views.bible = async ({code, chapter, verse, range, ctx}) => {
    const version = App.version(), blocks = await App.chapter(code, chapter, version), map = App.verseMap(blocks), last = Math.max(...map.keys());
    const shown = n => !range || (n >= range[0] && n <= range[1]);
    const text = el('div.scripture', {lang: version}), place = App.placeOfBook(code);
    let current = 0;
    for (const b of blocks) {
      if (b[0] === 'h') { if (!range || (current + 1 >= range[0] && current < range[1])) text.append(el('p.heading', null, b[1])); continue; }
      const line = el('p.' + ({p: 'para', q: 'line', r: 'line.indent', v: 'single'}[b[0]]));
      for (let i = 1; i < b.length; i += 2) {
        if (b[i]) current = b[i];
        if (!shown(current)) continue;
        const n = current;
        line.append(el('span.verse', {data: {v: n, say: b[i + 1]}, onclick: () => { if (!String(getSelection())) verseSheet(code, chapter, n, map, view); }},
          b[i] ? el('button.vn', {type: 'button', aria: {label: t('verse', {n}), haspopup: 'dialog'}}, String(n)) : '', b[i + 1] + ' '));
      }
      if (line.childNodes.length) text.append(line);
    }
    const paint = () => text.querySelectorAll('.verse').forEach(node => {
      const place = code + '.' + chapter + '.' + node.dataset.v;
      node.dataset.hl = App.store.get('hl:' + place)?.c || '';
      node.classList.toggle('marked', App.store.get('bm:' + place) !== null || Boolean(App.store.get('nt:' + place)));
    });
    paint(); App.live(paint);
    const nodes = from => [...text.querySelectorAll('.verse')].filter(x => +x.dataset.v >= (from || 0));
    const listen = App.listenButton(() => nodes());
    const view = {listenFrom: n => { App.speaker.stop(); const all = nodes; listen.onclick = () => App.speaker.on ? App.speaker.stop() : start(0); const start = f => App.speaker.read(all(f), version, on => { listen.setAttribute('aria-pressed', String(on)); listen.querySelector('.glyph').innerHTML = App.icon(on ? 'stop' : 'listen'); listen.querySelector('.dock-label').textContent = t(on ? 'stop' : 'listen'); }); start(n); }};
    listen.onclick = () => App.speaker.on ? App.speaker.stop() : view.listenFrom(0);
    if (!ctx) App.device({place: [code, chapter]});

    const en = ctx && App.store.progress(ctx.plan), chapterKey = 'ch:' + code + '.' + chapter;
    const keys = [en && App.store.planKey(ctx.plan.id, en.run, ctx.day, ctx.item), !range && chapterKey].filter(Boolean);
    if (!keys.length) keys.push(chapterKey);
    const more = ctx && ctx.item + 1 < ctx.plan.days[ctx.day - 1].length;
    const after = () => ctx ? el('a.button.primary', {href: '#/plan/' + ctx.plan.id + (more ? '/' + ctx.day + '/' + (ctx.item + 2) : '')}, more ? t('next') : t('backToPlan')) : '';
    const prev = step(code, chapter, -1), next = step(code, chapter, 1), name = App.refName(code, chapter, App.lang, range);
    const narration = !ctx && App.lang === 'en' && PASSAGES.find(p => p.source.includes({PSA: 'PSA', GEN: 'GEN', JHN: 'JHN'}[code] + String(chapter).padStart(code === 'PSA' ? 3 : 2, '0')));
    const node = el('div.view', null, App.hero({place, rise: 1, size: 'short', copy: [ctx && el('a.chip', {href: '#/plan/' + ctx.plan.id}, glyph('left'), ctx.plan.title[App.langIndex()] + ', ' + t('dayN', {n: ctx.day}).toLowerCase()),
      el('h1', {tabIndex: -1}, ctx ? name : el('button.book-button', {type: 'button', aria: {haspopup: 'dialog'}, onclick: () => App.pickBook(code)}, name, glyph('down'))), el('p', null, App.VERSIONS[version])]}), el('div.column.bible-view', null,
      narration && el('a.due-row', {href: '#/listen/' + narration.id}, App.arch(0.6), el('span', null, el('strong', null, narration.title), el('small', null, t('narrated') + ', ' + narration.reference)), glyph('play')),
      text, el('p.hint.tip', null, t('verseTip')),
      App.finishPanel({keys, prompt: t(range ? 'finishOther' : 'chapterDone'), place, after}),
      !ctx && el('nav.pager', {aria: {label: t('chooseBook')}}, prev && el('a.previous', {href: '#/bible/' + prev.join('/')}, el('small', null, glyph('left'), t('prevChapter')), el('strong', null, App.refName(...prev, App.lang))), next && el('a.next', {href: '#/bible/' + next.join('/')}, el('small', null, t('nextChapter'), glyph('right')), el('strong', null, App.refName(...next, App.lang)))),
      !ctx && el('section', null, el('h2', null, t('narrated')), el('p.hint', null, t('narratedLead')), PASSAGES.map(p => el('a.due-row', {href: '#/listen/' + p.id}, App.arch(0.6), el('span', null, el('strong', null, p.title), el('small', null, p.reference)), glyph('play'))))),
      App.dock(listen, ctx ? '' : App.dockButton('left', t('previous'), {disabled: !prev, onclick: () => { location.hash = '#/bible/' + prev.join('/'); }}), ctx ? '' : App.dockButton('right', t('next'), {disabled: !next, onclick: () => { location.hash = '#/bible/' + next.join('/'); }}), App.doneButton(keys)));
    return {node, title: name, track: text, after: verse && (() => {
      const target = text.querySelector('.verse[data-v="' + Math.min(verse, last) + '"]');
      if (target) { target.scrollIntoView({block: 'center'}); text.querySelectorAll('.verse[data-v="' + target.dataset.v + '"]').forEach(x => x.classList.add('found')); }
    })};
  };

  // Narrated passages: recorded audio with each verse lit as it is spoken.
  App.views.listen = ({passage}) => {
    const audio = App.$('audio'), positions = App.device().heard || {}, clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const rows = passage.verses.map((v, i) => el('button.narrated-verse', {type: 'button', onclick: () => { seek(passage.starts[i]); play(); }}, el('span.vn', null, String(i + 1)), el('span', null, v)));
    const bar = el('input', {type: 'range', min: 0, max: passage.duration, step: 0.1, value: 0, aria: {label: t('position')}, oninput: () => seek(+bar.value)});
    const time = el('span.time'), button = el('button.play', {type: 'button', onclick: () => audio.paused ? play() : audio.pause()});
    let active = -1;
    const seek = s => { audio.currentTime = s; paint(); };
    const play = () => { if (audio.currentTime >= passage.duration - 0.15) audio.currentTime = 0; audio.play().catch(e => { if (e.name !== 'AbortError') App.say(t('audioFailed')); }); };
    const paint = () => {
      const now = Math.min(audio.currentTime, passage.duration), i = passage.starts.findLastIndex(s => s <= now + 0.001);
      bar.value = now; bar.style.setProperty('--at', 100 * now / passage.duration + '%'); bar.setAttribute('aria-valuetext', clock(now)); time.textContent = clock(now) + ' / ' + clock(passage.duration);
      button.innerHTML = App.icon(audio.paused ? 'play' : 'pause'); button.setAttribute('aria-label', t(audio.paused ? 'listen' : 'pauseAudio'));
      if (i !== active) { rows[active]?.removeAttribute('aria-current'); rows[i]?.setAttribute('aria-current', 'true'); active = i; const r = rows[i]?.getBoundingClientRect(); if (r && !audio.paused && (r.bottom > innerHeight - 170 || r.top < 80)) App.scrollTo(rows[i]); }
    };
    audio.src = App.media('media/' + passage.id + '.mp3'); audio.playbackRate = audio.defaultPlaybackRate = App.store.pref('rate', 1);
    audio.onloadedmetadata = () => { if (positions[passage.id] < passage.duration - 1) audio.currentTime = positions[passage.id]; paint(); };
    audio.ontimeupdate = audio.onplay = audio.onpause = audio.onended = paint; audio.onerror = () => App.say(t('audioFailed'));
    App.leaving(() => { App.device({heard: {...App.device().heard, [passage.id]: audio.currentTime}}); audio.pause(); audio.onerror = audio.ontimeupdate = audio.onplay = audio.onpause = audio.onended = audio.onloadedmetadata = null; audio.removeAttribute('src'); audio.load(); });
    const node = el('div.view', null, App.hero({place: App.place({'psalm-23': 'pastures', 'genesis-1': 'beginning', 'john-1': 'galilee'}[passage.id]), size: 'mid', copy: [el('a.chip', {href: '#/bible'}, glyph('left'), t('bible')), el('h1', {tabIndex: -1}, passage.title), el('p', null, passage.reference + ', World English Bible')]}),
      el('div.column', {lang: 'en'}, el('div.narrated', null, rows)), el('div.dock.player', null, button, bar, time));
    paint();
    return {node, title: passage.title};
  };
})();
