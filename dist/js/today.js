'use strict';
(() => {
  const {el, t, glyph, dates: D} = App;
  App.views = App.views || {};
  // The Preteen book is only in English so far, so every language reads it in English.
  App.editionLang = aud => aud === 'preteens' ? 'en' : App.lang;
  App.edition = aud => App.load('data/' + App.editionLang(aud) + '-' + aud + '.json');

  // A short panel at the end of every reading. `keys` are the records it writes.
  App.finishPanel = ({keys, prompt, place, after}) => {
    const isDone = () => keys.every(k => App.store.done(k));
    const picture = App.picture(place, {rise: isDone() ? 1 : 0.4, live: true, sizes: '44rem'}), copy = el('div.finish-copy');
    const box = el('section.finish', {aria: {live: 'polite'}, style: {'--ground': place.tones[1]}}, picture, copy);
    const paint = () => {
      const done = isDone(), on = done && keys.map(k => App.store.get(k).on).sort().at(-1), s = App.store.streak();
      box.classList.toggle('is-done', done);
      picture.rise(done ? 1 : 0.4);
      copy.replaceChildren(el('h2', null, done ? t('doneTitle') : prompt),
        el('p', null, !done ? t('finishHint') : on === D.today() ? (s.current > 1 ? t('streakLine', {n: s.current}) : t('streakOne')) : t('readLater') + ': ' + App.formatDate(on)),
        el('div.row', null,
          el('button.button' + (done ? '.glass' : '.light'), {type: 'button', aria: {pressed: String(done)}, onclick: () => App.toggleDone(keys)}, glyph('check'), done ? t('finished') : t('markRead')),
          done && after ? after() : ''));
    };
    paint();
    App.live(changed => { if (changed.some(k => keys.includes(k) || k === '*')) paint(); });
    return box;
  };
  App.toggleDone = keys => {
    if (keys.every(k => App.store.done(k))) { keys.forEach(k => App.store.remove(k)); App.say(t('markedUndone')); }
    else { keys.forEach(k => App.store.finish(k)); if (App.store.full) App.say(t('deviceFull')); }
  };
  App.dock = (...buttons) => el('div.dock', {role: 'toolbar', aria: {label: t('bookName')}}, buttons);
  App.dockButton = (icon, label, props) => el('button.dock-button', {type: 'button', ...props}, glyph(icon), el('span.dock-label', null, label));
  App.listenButton = (nodes, lang = App.lang) => {
    const button = App.dockButton('listen', t('listen'), {onclick: () => App.speaker.on ? App.speaker.stop() : App.speaker.read(nodes(), lang, on => {
      button.setAttribute('aria-pressed', String(on));
      button.querySelector('.glyph').innerHTML = App.icon(on ? 'stop' : 'listen');
      button.querySelector('.dock-label').textContent = t(on ? 'stop' : 'listen');
    })});
    return button;
  };
  App.saveButton = key => {
    const button = App.dockButton('bookmark', t('save'), {onclick: () => { const on = App.store.get(key) !== null; if (on) { App.store.remove(key); App.say(t('unsaved')); } else App.store.set(key, {}); }});
    const paint = () => { const on = App.store.get(key) !== null; button.setAttribute('aria-pressed', String(on)); button.querySelector('.dock-label').textContent = t(on ? 'saved' : 'save'); };
    paint(); App.live(paint);
    return button;
  };
  App.doneButton = keys => {
    const button = App.dockButton('check', '', {onclick: () => App.toggleDone(keys)});
    button.classList.add('dock-done');
    const paint = () => { const on = keys.every(k => App.store.done(k)); button.setAttribute('aria-pressed', String(on)); button.querySelector('.dock-label').textContent = t(on ? 'finished' : 'markRead'); };
    paint(); App.live(paint);
    return button;
  };
  App.noteField = place => {
    const key = 'nt:' + place, id = 'note-' + place.replace(/\W/g, '-');
    let timer;
    const store = () => { clearTimeout(timer); const text = area.value.trim() ? area.value : ''; if (text) App.store.set(key, {text: text.slice(0, 5000)}); else if (App.store.get(key)) App.store.remove(key); };
    const area = el('textarea', {id, rows: 4, maxLength: 5000, value: App.store.get(key)?.text || '', placeholder: t('thoughtsHint'), aria: {describedby: id + '-hint'},
      oninput: () => { clearTimeout(timer); timer = setTimeout(store, 500); }, onchange: store});
    App.leaving(store);
    return el('div.note-field', null, el('label', {htmlFor: id}, t('yourThoughts')), area, el('p.hint', {id: id + '-hint'}, t('privateNote')));
  };
  App.linkRefs = (text, lang = App.lang) => App.parseRefs(text, lang).map(r => typeof r === 'string' ? r : el('a', {href: '#/bible/' + r.code + '/' + r.chapter + '/' + r.verse}, r.text));

  const roles = {adults: ['thought', 'challenge', 'prayer', 'confession', 'further'], teens: ['identity', 'thought', 'challenge', 'prayer', 'confession', 'further'], preteens: ['identity', 'thought', 'try', 'prayer', 'confession', 'further'], kids: ['identity', 'talk', 'try', 'prayer', 'confession', 'further']};
  const roleIcons = {identity: 'heart', thought: 'spark', talk: 'chat', challenge: 'step', try: 'star', prayer: 'dove', confession: 'voice', further: 'bible'};
  // Some headings are stored as "Who i am in christ". The data stays untouched; only the display is tidied.
  const tidy = text => { const out = text.replace(/\b(christ|cristo)\b/g, App.capital); return App.lang === 'en' ? out.replace(/(^|\s)i(?=\s)/g, '$1I') : out; };
  function body(blocks, aud, share) {
    const out = [], lang = App.editionLang(aud);
    const total = blocks.filter(b => b[0] === 'h').length;
    let part = el('section.reflection'), n = 0, first = true;
    out.push(part);
    blocks.forEach(([kind, text], i) => {
      if (kind === 'v') {
        const ref = blocks[i + 1]?.[0] === 'r' ? blocks[i + 1][1] : '';
        part.append(el('figure.key-verse', null, el('blockquote.say' + (/^[“"«]/.test(text) ? '.quoted' : ''), null, text),
          ref && el('figcaption', null, el('cite.say', null, App.linkRefs(ref, lang)), el('button.text-button', {type: 'button', onclick: () => share(text, ref)}, glyph('share'), t('shareImage')))));
      } else if (kind === 'h') {
        const role = roles[aud][n++] || 'thought';
        part = el('section.part', {data: {role: n === total ? 'further' : role}}, el('h2.say', null, el('span.part-icon', {html: App.icon(roleIcons[n === total ? 'further' : role]), aria: {hidden: 'true'}}), tidy(text)));
        out.push(part);
      } else if (kind === 'p') {
        part.append(el('p.say' + (first ? '.lede' : ''), null, part.dataset.role === 'further' ? App.linkRefs(text, lang) : text));
        first = false;
      }
    });
    return out;
  }

  function week(iso, aud) {
    const start = App.lang === 'en' ? 0 : 1, today = D.today();
    const from = D.add(iso, -((D.weekday(iso) - start + 7) % 7));
    const nav = el('nav.week', {aria: {label: t('thisWeek')}});
    const paint = () => nav.replaceChildren(...Array.from({length: 7}, (_, i) => {
      const day = D.add(from, i), done = App.store.done(App.store.devKey(aud, day));
      return el('a.week-day' + (done ? '.done' : '') + (day === today ? '.today' : '') + (day > today ? '.later' : ''), {href: day === today ? '#/today' : '#/day/' + day, aria: {current: day === iso ? 'date' : null,
        label: App.formatDate(day, {weekday: 'long', day: 'numeric', month: 'long'}) + ', ' + t(done ? 'readState' : 'unreadState')}},
        el('span.week-name', {aria: {hidden: 'true'}}, App.formatDate(day, {weekday: 'short'}).slice(0, 3)), App.arch(done ? 1 : 0), el('span.week-num', {aria: {hidden: 'true'}}, String(+day.slice(8))));
    }));
    paint(); App.live(paint);
    return nav;
  }
  // Each picker is its own group, so the one in the welcome sheet cannot clear the one on the page.
  let pickers = 0;
  App.audPicker = (current, choose, group = 'edition-' + (++pickers)) => el('fieldset.segments.editions', null, el('legend.sr', null, t('edition')), ['adults', 'teens', 'preteens', 'kids'].map(a =>
    el('label', {data: {aud: a}}, el('input', {type: 'radio', name: group, value: a, checked: a === current, onchange: () => choose(a)}), el('span', null, t(a)))));

  App.pickDate = async (iso, aud) => {
    const book = await App.edition(aud), today = D.today(), first = App.lang === 'en' ? 0 : 1;
    let month = iso.slice(0, 7);
    const name = el('h3', {aria: {live: 'polite'}}), grid = el('div.month');
    const step = n => { const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1)); month = d.toISOString().slice(0, 7); paint(); };
    const paint = () => {
      const start = month + '-01', count = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
      name.textContent = App.capital(App.formatDate(start, {month: 'long', year: 'numeric'}));
      grid.replaceChildren(...Array.from({length: 7}, (_, i) => el('span.month-head', {aria: {hidden: 'true'}}, App.formatDate(D.add('2026-02-01', i + first), {weekday: 'narrow'}))),
        ...Array.from({length: count}, (_, i) => {
          const day = D.add(start, i), done = App.store.done(App.store.devKey(aud, day));
          return el('a.month-day' + (done ? '.done' : '') + (day === today ? '.today' : ''), {href: day === today ? '#/today' : '#/day/' + day, onclick: App.closeSheet, style: i ? {} : {'grid-column': String((D.weekday(day) - first + 7) % 7 + 1)},
            aria: {current: day === iso ? 'date' : null, label: App.formatDate(day) + ', ' + t(done ? 'readState' : 'unreadState') + ', ' + book[D.reading(day)][0]}}, String(i + 1));
        }));
    };
    paint();
    App.sheet(t('chooseDay'), [el('div.month-nav', null, el('button.round', {type: 'button', aria: {label: t('prevMonth')}, onclick: () => step(-1), html: App.icon('left')}), name, el('button.round', {type: 'button', aria: {label: t('nextMonth')}, onclick: () => step(1), html: App.icon('right')})),
      grid, el('a.button.quiet.full', {href: '#/today', onclick: App.closeSheet}, t('goToday'))]);
  };

  // ctx is {plan, day, item} when the reading belongs to a plan; otherwise `iso` is a calendar date.
  App.views.reading = async ({iso, ctx}) => {
    const today = D.today(), en = ctx && App.store.enrolment(ctx.plan.id);
    const aud = en?.aud || App.store.pref('aud', 'adults');
    const index = ctx ? ctx.plan.days[ctx.day - 1][ctx.item] - 1 : D.reading(iso);
    const place = ctx ? App.place(ctx.plan.art) : App.placeFor(index, aud);
    App.loadPicture(place, globalThis.EMBEDDED_MEDIA ? '' : innerWidth < 500 && devicePixelRatio < 2 ? '-s' : '').catch(() => {}); // start on the picture while the words arrive
    const book = await App.edition(aud), [title, blocks] = book[index];
    const run = en && en.state !== 'left' ? en.run : null;
    const keys = [ctx && run ? App.store.planKey(ctx.plan.id, run, ctx.day, ctx.item) : App.store.devKey(aud, iso || D.ofReading(index, today.slice(0, 4)))];
    const ptTeens = App.lang === 'pt' && aud === 'teens', L = App.langIndex(), lang = App.editionLang(aud), foreign = lang !== App.lang && lang;
    document.body.dataset.aud = aud;
    const isDone = () => keys.every(k => App.store.done(k)), rise = () => isDone() ? 1 : 0.5;
    const verse = blocks.find(b => b[0] === 'v')[1], source = blocks.find(b => b[0] === 'r')?.[1] || '';
    const share = (text = verse, ref = source) => App.shareVerse(text, ref.replace(/\s*[(·]\s*NKJV\)?/i, ' NKJV'), place);
    const begin = el('button.button.light', {type: 'button', aria: {haspopup: 'dialog'}, onclick: () => App.openGuide({title, ...App.guideSteps(blocks, roles[aud], {kids: 32, preteens: 38}[aud] || 46), lang, place, keys, icons: roleIcons, tidy, share,
      after: ctx && (() => { location.hash = '#/plan/' + ctx.plan.id; })})});
    const paintBegin = () => begin.replaceChildren(glyph(isDone() ? 'check' : 'play'), t(isDone() ? 'readAgain' : 'begin'));
    paintBegin();
    const hero = App.hero({place, rise: rise(), extra: begin, copy: [
      ctx ? el('a.chip', {href: '#/plan/' + ctx.plan.id}, glyph('left'), ctx.plan.title[L]) :
        el('button.chip', {type: 'button', aria: {haspopup: 'dialog', label: t('chooseDay') + ': ' + App.formatDate(iso)}, onclick: () => App.pickDate(iso, aud)}, glyph('calendar'), (iso === today ? t('today') + ', ' : '') + App.formatDate(iso)),
      el('h1.say', {tabIndex: -1, lang: foreign}, title),
      el('p', null, ctx ? t('dayOf', {n: ctx.day, total: ctx.plan.days.length}) : t('dayOf', {n: index + 1, total: 365}))]});
    App.live(() => { hero.picture.rise(rise()); paintBegin(); });

    const article = el('article.reading', {lang: ptTeens ? 'pt-PT' : lang}, ptTeens && el('p.hint', null, t('draft')), foreign && el('p.hint', {lang: App.lang}, t('englishOnly')), body(blocks, aud, share));
    const after = () => ctx ? el('a.button.primary', {href: '#/plan/' + ctx.plan.id}, t('backToPlan')) : '';
    const dueLinks = ctx || iso !== today ? '' : plansToday();
    const prev = iso && D.add(iso, -1), next = iso && D.add(iso, 1);
    const pager = iso && el('nav.pager', {aria: {label: t('chooseDay')}}, [[prev, 'previous', 'left'], [next, 'next', 'right']].map(([day, label, arrow]) =>
      el('a.' + label, {href: day === today ? '#/today' : '#/day/' + day}, el('small', null, arrow === 'left' && glyph('left'), t(label) + ', ' + App.formatDate(day, {day: 'numeric', month: 'short'}), arrow === 'right' && glyph('right')), el('strong', {lang: foreign}, book[D.reading(day)][0]))));
    const pdf = lang === 'en' ? '365-days-of-upgrade-' + aud + '.pdf' : ptTeens ? '365-dias-de-upgrade-adolescentes.pdf' : null;
    const drive = {es: {adults: '1lkqiO63eP1vRpaXY1A6nYtnqk-XUF0-O', kids: '1aabf_1hxOesTxluIaOV4Nl3CP8wYGRdL', teens: '1PeIhoaxUW9P-IdjETnKelAfktiBsE0-y'}, pt: {adults: '1HT8wPFbPXu9tPM5_EVBkgJvNUZCBI1wR', kids: '1FweEXdFShqP7IPUjIKAomxBM8cv37QHg'}, fr: {adults: '1r2t1GvxACdMildJwBaQBeye9r7hwWRxf', kids: '1JQ6cWDLsNE4i9zvg5Mog0d-lu_j1BlXa', teens: '1vGEAw9ZZPLWz1Mq2Wc2w0GI8eV3-mZ4Y'}};
    const credits = el('footer.book', null, el('img', {src: App.media('media/upgrade-' + aud + '.jpg'), alt: '', width: 72, height: 108, loading: 'lazy'}), el('div', null, el('strong', null, t('bookName')), el('p', null, t('by')),
      el('a.text-button', pdf ? {href: App.media('books/' + pdf), download: pdf} : {href: 'https://drive.google.com/file/d/' + drive[App.lang][aud] + '/view', target: '_blank', rel: 'noopener'}, glyph('download'), t(ptTeens ? 'ptPdf' : 'originalPdf')),
      lang === 'en' && el('p.hint', {lang: 'en'}, 'Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.')));
    const node = el('div.view.reading-view', null, hero,
      el('div.column', null,
        !ctx && [week(iso, aud), App.audPicker(aud, a => { App.store.setPref('aud', a); App.go(); })],
        dueLinks, article, App.noteField('dev.' + aud + '.' + (index + 1)),
        App.finishPanel({keys, prompt: t(iso === today ? 'finishPrompt' : 'finishOther'), place, after}), pager, credits),
      App.dock(App.listenButton(() => [...node.querySelectorAll('.say')], lang), App.saveButton('bm:dev.' + aud + '.' + (index + 1)), App.dockButton('share', t('share'), {onclick: () => share()}), App.doneButton(keys)));
    if (iso && iso.endsWith('02-29')) App.say(t('leap'));
    if (iso === today && !navigator.connection?.saveData) setTimeout(() => { App.loadPicture(App.placeFor(D.reading(next), aud)).catch(() => {}); }, 6000); // tomorrow's picture, ready and kept
    return {node, title, track: article};
  };
  function plansToday() {
    const box = el('section.due');
    const paint = () => {
      const list = App.PLANS.map(p => [p, App.store.progress(p)]).filter(([, x]) => x && x.state === 'on' && !x.complete && x.due >= 1);
      box.hidden = !list.length;
      box.replaceChildren(el('h2.small-title', null, t('todayPlans')), ...list.map(([p, x]) => {
        const done = x.dueDone && !x.behind;
        return el('a.due-row' + (done ? '.done' : ''), {href: '#/plan/' + p.id + (done ? '' : '/' + x.next)}, App.arch(x.share), el('span', null, el('strong', null, p.title[App.langIndex()]), el('small', null, done ? t('dayDone', {n: Math.min(x.due, x.total)}) : t('readDay', {n: x.next}))), glyph(done ? 'check' : 'right'));
      }));
    };
    paint(); App.live(paint);
    return box;
  }
})();
