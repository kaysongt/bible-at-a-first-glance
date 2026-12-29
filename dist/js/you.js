'use strict';
(() => {
  const {el, t, glyph, dates: D} = App;
  App.views.you = () => {
    const today = D.today(), year = today.slice(0, 4), s = App.store, k = s.streak();
    const chapters = Object.values(s.chaptersRead()).reduce((n, x) => n + x.size, 0);
    const stat = (n, label) => el('div.stat', null, el('dd', null, n.toLocaleString(App.lang)), el('dt', null, label));
    const hero = el('section.streak', null, App.arch(k.today ? 1 : k.current ? 0.45 : 0.1, '.huge'), el('div', null, el('p.streak-number', null, String(k.current)), el('h2', null, t('current')), el('p', null, k.today ? t('safeToday') : k.current ? t('keepStreak') : t('noStreak')), !k.today && el('a.button.primary', {href: '#/today'}, t('begin'))));

    const activity = s.activity(); let inYear = 0;
    const months = Array.from({length: 12}, (_, m) => {
      const first = year + '-' + String(m + 1).padStart(2, '0') + '-01', count = new Date(Date.UTC(+year, m + 1, 0)).getUTCDate();
      return el('div.year-row', null, el('span', null, App.formatDate(first, {month: 'short'}).slice(0, 3)), Array.from({length: count}, (_, d) => { const day = D.add(first, d), n = activity.get(day) || 0; if (n) inYear++; return el('i' + (day === today ? '.today' : '') + (day > today ? '.later' : ''), {data: {n: Math.min(n, 3)}}); }));
    });
    const summary = t('yearSummary', {n: inYear, year});
    const plans = App.PLANS.map(p => [p, s.progress(p)]).filter(([, x]) => x);
    const share = chapters / 1189;
    const name = App.account.user?.name || s.pref('name', '');
    const node = el('div.view', null, App.hero({place: App.placeFor(D.reading(today), s.pref('aud', 'adults')), rise: k.today ? 1 : 0.5, size: 'short', copy: [el('h1', {tabIndex: -1}, name ? t('welcomeBack', {name}) : t('yourReading'))]}), el('div.column', null, hero,
      el('dl.stats', null, stat(k.longest, t('longest')), stat(k.total, t('totalDays')), stat(chapters, t('chaptersCount'))),
      el('section', null, el('h2', null, t('yearTitle')), el('div.year', {role: 'img', aria: {label: summary}}, months), el('p.hint', null, summary)),
      plans.length > 0 && el('section', null, el('h2', null, t('myPlans')), plans.map(([p, x]) => el('a.due-row', {href: '#/plan/' + p.id}, App.arch(x.share), el('span', null, el('strong', null, p.title[App.langIndex()]), el('small', null, t('doneCount', {n: x.finished, total: x.total}))), glyph('right')))),
      el('section', null, el('h2', null, t('wholeBible')), el('div.meter', {role: 'progressbar', aria: {label: t('wholeBible'), valuemin: 0, valuemax: 1189, valuenow: chapters}}, el('span', {style: {width: 100 * share + '%'}})), el('p.hint', null, t('bibleShare', {n: chapters}))),
      places(), library(), account(), reminder(), comfort(), data()));
    let seen = [k.current, k.total, chapters, plans.length].join();
    App.live(() => { const x = s.streak(); const now = [x.current, x.total, Object.values(s.chaptersRead()).reduce((n, b) => n + b.size, 0), App.PLANS.filter(p => s.progress(p)).length].join(); if (now !== seen) { seen = now; App.go(true); } });
    return {node, title: t('you')};
  };

  // Each daily reading has its own painting. Finishing the reading keeps the place here.
  function places() {
    const set = App.placeSet(App.store.pref('aud', 'adults')), seen = App.placesSeen(), n = set.filter(p => seen.has(p.id)).length, L = App.langIndex();
    let all = false;
    const box = el('section', {id: 'places'}), order = [...set].sort((a, b) => seen.has(b.id) - seen.has(a.id));
    const paint = () => box.replaceChildren(el('h2', null, t('places')), el('p.hint', null, t(n ? 'placesCount' : 'placesNone', {n, total: set.length})),
      el('ul.places', null, (all ? order : order.slice(0, 9)).map(p => el('li', null, seen.has(p.id) ? el('button.place', {type: 'button', aria: {haspopup: 'dialog'}, onclick: () => App.placeSheet(p)}, App.picture(p, {small: true, lazy: true}), el('span', null, p.name[L])) :
        el('div.place.unseen', null, el('i', {style: {'--ph': p.hue}}, glyph('pin')), el('span', null, p.name[L]))))),
      all ? '' : el('button.button.quiet.full', {type: 'button', onclick: () => { all = true; paint(); }}, t('seeAll', {n: set.length})));
    paint();
    return box;
  }

  function library() {
    const box = el('section', {id: 'library'}); let all = false;
    const paint = async () => {
      const places = new Map();
      for (const [prefix, field] of [['bm:', 'saved'], ['hl:', 'hl'], ['nt:', 'note']]) for (const [place, v, time] of App.store.list(prefix)) { const x = places.get(place) || {time: 0}; x[field] = v; x.time = Math.max(x.time, time); places.set(place, x); }
      const list = [...places].sort((a, b) => b[1].time - a[1].time), some = all ? list : list.slice(0, 8);
      const rows = await Promise.all(some.map(async ([place, x]) => {
        try {
          const [a, b, c] = place.split('.');
          let href, title, text;
          if (a === 'dev') { href = '#/day/' + D.ofReading(+c - 1, D.today().slice(0, 4)); title = t('bookName') + ', ' + t(b); text = (await App.edition(b))[+c - 1][0]; }
          else { href = '#/bible/' + a + '/' + b + '/' + c; title = App.refName(a, +b, App.lang, +c); text = App.verseMap(await App.chapter(a, +b)).get(+c); }
          return el('li', null, el('a.kept', {href, data: {hl: x.hl?.c || ''}, onclick: () => { if (a === 'dev') App.store.setPref('aud', b); }}, el('small', null, title), el('span', null, text), x.note && el('em', null, x.note.text)));
        } catch { return ''; }
      }));
      box.replaceChildren(el('h2', null, t('yourLibrary')), list.length ? el('ul.kept-list', null, rows) : el('div.empty', null, el('p', null, t('emptyLibrary')), el('a.button.quiet', {href: '#/bible'}, t('openBible'))),
        list.length > some.length ? el('button.button.quiet.full', {type: 'button', onclick: () => { all = true; paint(); }}, t('seeAll', {n: list.length})) : '');
    };
    paint();
    return box;
  }

  const errors = {wrong: 'errWrong', taken: 'errTaken', email: 'errEmail', name: 'errName', owner: 'restoreOwner', password: 'errPassword', adult: 'errAdult', code: 'errCode', slow: 'errSlow'};
  const field = (id, label, props = {}, hint) => el('div.field', null, el('label', {htmlFor: id}, label), el('input', {id, name: id, required: true, ...props, aria: hint ? {describedby: id + '-hint'} : {}}), hint && el('p.hint', {id: id + '-hint'}, hint));
  function entrySheet(title, content) {
    const sheet = App.sheet(title, content, {locked: true});
    sheet.classList.add('entry');
    sheet.scrollTop = 0;
    return sheet;
  }
  function openReader() {
    App.closeSheet();
    const lang = App.store.pref('lang');
    if (lang && lang !== App.lang && lang in App.LANGS) App.setLang(lang);
    else App.go(true);
  }
  App.accountSheet = (mode, email = '') => {
    const problem = el('p.problem', {role: 'alert', id: 'form-problem'}), create = mode === 'create', recover = mode === 'recover';
    const submit = el('button.button.primary.full', {type: 'submit'}, t(create ? 'createAccount' : recover ? 'setPassword' : 'signIn'));
    const show = (key, id) => { problem.textContent = t(key); if (id) { const input = form.elements[id]; input.setAttribute('aria-invalid', 'true'); input.focus(); } };
    const form = el('form', {noValidate: true, onsubmit: async event => {
      event.preventDefault();
      if (submit.disabled) return;
      for (const input of form.elements) input.removeAttribute('aria-invalid');
      problem.textContent = '';
      const v = Object.fromEntries(new FormData(form));
      if (create && !v.name.replace(/[<>]/g, '').trim()) return show('errName', 'name');
      if (!/^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/.test(v.email)) return show('errEmail', 'email');
      if ((create || recover) && [...v.password].length < 10) return show('errPassword', 'password');
      if (!v.password) return show('errWrong', 'password');
      if (create && !v.adult) return show('errAdult', 'adult');
      const label = submit.textContent; submit.textContent = t('working');
      for (const button of form.querySelectorAll('button')) button.disabled = true;
      try {
        const result = await App.account[create ? 'signup' : recover ? 'recover' : 'login']({...v, adult: Boolean(v.adult)});
        if (result.recovery) codeSheet(result);
        else if (App.account.locked) show('cookiesNeeded');
        else { openReader(); App.say(t('welcomeBack', {name: result.user.name || result.user.email})); }
      } catch (error) { show(errors[error.code] || 'errNetwork', {wrong: 'password', taken: 'email', name: 'name', email: 'email', code: 'recovery'}[error.code]); }
      finally {
        for (const button of form.querySelectorAll('button')) button.disabled = false;
        submit.textContent = label;
      }
    }},
      recover && el('p', null, t('recoverLead')),
      !recover && App.account.state === 'signin' && el('p.notice', null, t(App.account.needsOwner ? 'restoreOwner' : 'syncSignin')),
      create && field('name', t('name'), {autocomplete: 'given-name', maxLength: 60}),
      field('email', t('email'), {type: 'email', value: email, autocomplete: 'username', inputMode: 'email', autocapitalize: 'none', spellcheck: 'false'}),
      recover && field('recovery', t('recoveryCode'), {autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false'}),
      field('password', t(recover ? 'newPassword' : 'password'), {type: 'password', autocomplete: create || recover ? 'new-password' : 'current-password'}, create || recover ? t('passwordHint') : ''),
      create && el('label.check', null, el('input', {type: 'checkbox', name: 'adult'}), el('span', null, t('adultCheck'))),
      create && el('details', null, el('summary', null, t('privacy')), el('p.hint', null, t('privacyText'))),
      el('p.hint', null, t('staySignedIn')), problem, submit,
      el('div.links', null,
        (create || recover || !App.account.needsOwner) && el('button.text-button', {type: 'button', onclick: () => App.accountSheet(create || recover ? 'login' : 'create', form.elements.email.value)}, t(create ? 'haveAccount' : recover ? 'signIn' : 'noAccount')),
        mode === 'login' && el('button.text-button', {type: 'button', onclick: () => App.accountSheet('recover', form.elements.email.value)}, t('forgot'))),
      el('button.text-button.entry-back', {type: 'button', onclick: () => App.welcome()}, glyph('left'), t('back')));
    entrySheet(t(create ? 'createAccount' : recover ? 'forgot' : 'signIn'), [form]);
  };
  function codeSheet({recovery, user}) {
    entrySheet(t('keepCode'), [el('p', null, t('keepCodeLead')), el('output.code', null, recovery), el('div.actions', null,
      el('button.button.quiet', {type: 'button', onclick: async e => { const button = e.currentTarget; try { await navigator.clipboard.writeText(recovery); button.textContent = t('copied'); } catch { /* shown above */ } }}, glyph('copy'), t('copy')),
      el('button.button.quiet', {type: 'button', onclick: () => App.download(new Blob([t('appName') + '\n' + user.email + '\n' + t('recoveryCode') + ': ' + recovery + '\n'], {type: 'text/plain'}), 'recovery-code.txt')}, glyph('download'), t('downloadCode'))),
      App.account.locked && el('p.problem', {role: 'alert'}, t('cookiesNeeded')),
      el('button.button.primary.full', {type: 'button', onclick: openReader}, t('codeSaved'))]);
  }
  let entryNotice;
  function account() {
    const box = el('section', {id: 'account'}), a = App.account;
    const paint = () => box.replaceChildren(el('h2', null, t('account')), ...(a.user ? [
      el('div.account', null, glyph('cloud'), el('div', null, el('strong', null, a.user.email), el('p', {role: 'status'}, t({ok: 'syncOk', busy: 'syncBusy'}[a.state] || 'syncWaiting')))),
      el('div.row', null,
        el('button.button.quiet', {type: 'button', onclick: async () => { try { await a.logout(); entryNotice = 'signedOut'; App.go(true); } catch (e) { App.say(t(e.code === 'unsynced' ? 'signOutUnsynced' : 'errNetwork')); } }}, t('signOut')))]
        : [el('p', null, t('accountNone'))]));
    paint(); App.leaving(a.onchange(paint));
    return box;
  }
  function reminder() {
    const box = el('section', {id: 'reminder'}), a = App.account;
    const paint = () => {
      const on = App.device().reminder, support = a.reminderSupport(), minute = on?.minute ?? 420, two = n => String(n).padStart(2, '0');
      const time = el('input', {type: 'time', id: 'reminder-time', value: two(Math.floor(minute / 60)) + ':' + two(minute % 60)});
      const chosen = () => { const [h, m] = (time.value || '07:00').split(':'); return +h * 60 + +m; };
      const set = async event => {
        event.target.disabled = true;
        try { const m = chosen(); await a.remind(m); App.say(t('reminderOn', {time: App.formatTime(m)})); } catch (e) { App.say(t(e.code === 'blocked' ? 'blocked' : 'errNetwork')); paint(); }
      };
      box.replaceChildren(el('h2', null, t('reminder')), el('p', null, t('reminderLead')), {blocked: el('p.problem', null, t('blocked')), install: el('p.notice', null, t('iosInstall')), none: a.available ? el('p.hint', null, t('noPush')) : ''}[support] || '',
        el('div.field.inline', null, el('label', {htmlFor: 'reminder-time'}, t('time')), time), el('div.row', null,
          support === 'yes' && el('button.button.primary', {type: 'button', onclick: set}, glyph('bell'), t(on ? 'updateTime' : 'turnOn')),
          on && el('button.button.quiet', {type: 'button', onclick: async () => { try { await a.remindOff(); App.say(t('reminderOff')); } catch { App.say(t('errNetwork')); } }}, t('turnOff')),
          el('button.button.quiet', {type: 'button', onclick: () => App.download(a.calendarFile(chosen()), 'daily-reading.ics')}, glyph('calendar'), t('calendarAdd'))));
    };
    paint(); App.leaving(a.onchange(paint));
    return box;
  }
  const choices = (name, label, options, fallback) => el('fieldset', null, el('legend', null, label), el('div.segments', null, options.map(([value, text, extra]) =>
    el('label', null, el('input', {type: 'radio', name: 'set-' + name, checked: App.store.pref(name, fallback) === value, onchange: () => App.store.setPref(name, value)}), el('span' + (extra || ''), null, text)))));
  const comfortFields = () => [
    el('fieldset', null, el('legend', null, t('textSize')), el('div.segments.sizes', null, [1, 2, 3, 4, 5].map(n => el('label', null, el('input', {type: 'radio', name: 'set-size', checked: App.store.pref('size', 2) === n, onchange: () => App.store.setPref('size', n), aria: {label: t('size' + n)}}), el('span.size' + n, {aria: {hidden: 'true'}}, 'A'))))),
    el('p.type-preview', null, t('preview')),
    choices('font', t('font'), [['book', t('fontBook')], ['clear', t('fontClear'), '.clear']], 'book'),
    choices('theme', t('page'), [['paper', t('paper')], ['night', t('night')], ['auto', t('auto')]], 'auto'),
    choices('motion', t('motion'), [['full', t('motionFull')], ['calm', t('motionCalm')]], 'full'),
    choices('rate', t('readSpeed'), [[0.8, t('slower')], [1, t('normal')], [1.25, t('faster')]], 1)];
  App.comfortSheet = () => App.sheet(t('settings'), comfortFields());
  const languageField = id => el('div.field', null, el('label', {htmlFor: id}, t('language')), el('select', {id, onchange: e => App.setLang(e.target.value)}, Object.entries(App.LANGS).map(([k, name]) => el('option', {value: k, lang: k, selected: k === App.lang}, name))));
  const comfort = () => el('section', {id: 'comfort'}, el('h2', null, t('settings')), languageField('you-language'), el('button.button.quiet.full', {type: 'button', onclick: App.comfortSheet}, el('span.aa', {aria: {hidden: 'true'}}, 'Aa'), [t('textSize'), t('page'), t('font'), t('motion')].map((x, i) => i ? x.toLowerCase() : x).join(', ')));

  function data() {
    const offline = el('button.button.quiet.full', {type: 'button', onclick: async () => {
      offline.disabled = true; let n = 0;
      try {
        const cache = await caches.open('library'), jobs = App.BOOKS.map(b => 'bible/' + App.version() + '/' + b.code + '.json');
        await Promise.all(Array.from({length: 4}, async () => { while (jobs.length) { const path = jobs.shift(); if (!await cache.match(path)) await cache.add(path); offline.lastChild.textContent = t('offlineProgress', {n: ++n}); } }));
        offline.lastChild.textContent = t('offlineDone');
      } catch { offline.disabled = false; offline.lastChild.textContent = t('offlineBible'); App.say(t('errNetwork')); }
    }}, glyph('download'), el('span', null, t('offlineBible')));
    const remove = () => {
      const problem = el('p.problem', {role: 'alert'});
      App.sheet(t('deleteAccount'), el('form', {onsubmit: async e => {
        e.preventDefault(); const button = e.target.querySelector('[type=submit]'); button.disabled = true;
        try { await App.account.remove(e.target.elements.password.value); App.closeSheet(); entryNotice = 'deleted'; App.go(true); } catch (error) { problem.textContent = t(errors[error.code] || 'errNetwork'); button.disabled = false; }
      }}, el('p', null, t('deleteLead')), field('password', t('password'), {type: 'password', autocomplete: 'current-password'}), problem, el('button.button.danger.full', {type: 'submit'}, t('deleteAccount'))));
    };
    return el('section', {id: 'data'}, el('h2', null, t('yourData')), el('div.stack', null, App.installPrompt && el('button.button.primary.full', {type: 'button', onclick: async () => { App.installPrompt.prompt(); App.installPrompt = null; }}, t('install')),
      'caches' in window && !globalThis.EMBEDDED_DATA && offline, el('button.button.quiet.full', {type: 'button', onclick: () => App.download(new Blob([JSON.stringify(App.store.export(), null, 1)], {type: 'application/json'}), 'my-reading.json')}, glyph('download'), t('exportData')),
      App.account.user && el('button.text-button.warn', {type: 'button', onclick: remove}, t('deleteAccount'))),
      el('details', null, el('summary', null, t('privacy')), el('p', null, t('privacyText'))), el('details', null, el('summary', null, t('about')), el('p', null, t('aboutBook')), el('p', null, t('aboutBible')), el('p', null, t('aboutPictures'))));
  }
  App.welcome = () => {
    if (App.account.locked) {
      const returning = App.device().signedOut;
      const create = !App.account.needsOwner && el('button.button.full' + (returning ? '.quiet' : '.primary'), {type: 'button', onclick: () => App.accountSheet('create')}, t('createAccount'));
      const login = el('button.button.full' + (returning ? '.primary' : '.quiet'), {type: 'button', onclick: () => App.accountSheet('login')}, t('signIn'));
      const importing = !App.store.owner && App.store.changes(Infinity).some(r => !r.k.startsWith('pref:') && r.v !== null);
      const sheet = entrySheet(t('appName'), [
        entryNotice && el('p.notice', {role: 'status'}, t(entryNotice)),
        el('p.entry-lead', null, t(App.account.needsOwner ? 'restoreOwner' : 'entryLead')),
        importing && el('p.hint', null, t('importLead')),
        languageField('welcome-language'),
        el('div.field', null, el('span.label', null, t('edition')), App.audPicker(App.account.choices.aud || App.store.pref('aud', 'adults'), a => { App.account.choices.aud = a; })),
        el('div.stack', null, returning ? [login, create] : [create, login])
      ]);
      entryNotice = null;
      sheet.classList.add('entry-welcome');
      sheet.prepend(App.picture(App.place('galilee'), {sizes: '30rem'}));
      return;
    }
    const seen = () => App.store.setPref('welcomed', true);
    App.sheet(t('welcome'), [App.picture(App.placeFor(D.reading(D.today()), App.store.pref('aud', 'adults')), {live: true, sizes: '34rem'}), el('p', null, t('welcomeLead')), languageField('welcome-language'), el('p.label', null, t('edition')), App.audPicker(App.store.pref('aud', 'adults'), a => { App.store.setPref('aud', a); App.go(true); }),
      el('button.button.primary.full', {type: 'button', onclick: App.closeSheet}, t('begin'))], {onclose: () => { App.restPictures(); if (!App.switching) seen(); }});
    App.$('sheet').classList.add('welcome');
  };
})();
