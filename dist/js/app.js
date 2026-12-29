'use strict';
(() => {
  const {$, el, t, dates: D} = App;
  let storage;
  try { storage = window.localStorage; } catch { /* The host may disable device storage. */ }
  const store = App.store = App.createStore(storage);
  store.migrate();
  const guess = () => { for (const l of navigator.languages || []) { const code = l.slice(0, 2).toLowerCase(); if (App.LANGS[code]) return code; } return 'en'; };
  App.lang = store.pref('lang') in App.LANGS ? store.pref('lang') : guess();

  let live = [], leaving = [], track = null, turn = 0, shownDay = D.today();
  App.live = fn => live.push(fn);
  App.leaving = fn => leaving.push(fn);
  store.onchange(keys => { if (keys.some(k => k.startsWith('pref:') || k === '*')) appearance(); for (const fn of [...live]) fn(keys); });

  function appearance() {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches, theme = store.pref('theme', 'auto'), b = document.body;
    b.dataset.theme = theme === 'auto' ? (dark ? 'night' : 'paper') : theme;
    b.dataset.size = store.pref('size', 2);
    b.dataset.font = store.pref('font', 'book');
    b.dataset.motion = store.pref('motion', 'full');
    App.restPictures(); chrome();
  }
  // The phone's own top bar takes the colour of what is under it.
  const chrome = () => { const b = document.body; $('theme-color').content = b.classList.contains('over') ? b.dataset.ground : b.dataset.theme === 'night' ? '#141311' : '#f7f3ea'; };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', appearance);

  function shell() {
    document.documentElement.lang = App.lang;
    document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); });
    document.querySelectorAll('[data-t-label]').forEach(n => { n.setAttribute('aria-label', t(n.dataset.tLabel)); });
    document.querySelectorAll('[data-icon]').forEach(n => { n.innerHTML = App.icon(n.dataset.icon); });
    const mark = App.arch(0); mark.id = 'mark'; $('mark').replaceWith(mark);
  }
  App.setLang = lang => {
    App.lang = lang;
    if (App.account.locked) App.account.choices.lang = lang;
    else store.setPref('lang', lang);
    shell(); tellWorker();
    if (App.account.locked) {
      App.welcome();
      $('welcome-language').focus();
      return;
    }
    const open = $('sheet').classList.contains('welcome') && $('sheet').open;
    App.switching = open;
    App.go(true).then(() => { if (open) { App.welcome(); App.switching = false; $('welcome-language').focus(); } });
  };

  const int = s => /^\d{1,3}$/.test(s || '') ? +s : 0;
  function match(hash) {
    const [name, a, b, c] = hash.replace(/^#\/?/, '').split('/');
    if (name === 'day' && D.valid(a || '')) return ['today', () => App.views.reading({iso: a})];
    if (name === 'plans') return ['plans', App.views.plans];
    if (name === 'plan' && App.plan(a)) {
      const plan = App.plan(a), day = int(b), item = int(c) - 1;
      if (plan.days[day - 1]?.[item] !== undefined) return ['plans', () => App.views.planItem({plan, day, item})];
      if (plan.days[day - 1]) return ['plans', () => App.views.planDay({plan, day})];
      return ['plans', () => App.views.plan({plan})];
    }
    if (name === 'listen' || name === 'library') { const passage = PASSAGES.find(p => p.id === a); if (passage) return ['bible', () => App.views.listen({passage})]; }
    if (name === 'bible' || name === 'reader' || name === 'library') {
      const book = App.BOOKS.find(x => x.code === a), chapter = int(b), last = App.device().place || ['JHN', 1];
      return ['bible', () => App.views.bible(book && chapter >= 1 && chapter <= book.chapters ? {code: a, chapter, verse: int(c)} : {code: last[0], chapter: last[1]})];
    }
    if (name === 'you' || name === 'bookmarks') return ['you', App.views.you];
    return ['today', () => App.views.reading({iso: D.today()})];
  }
  // Draws the current address. `keep` holds the scroll position, for a redraw of the same page.
  App.go = async (keep = false) => {
    if (!App.account.ready || $('sheet').open && $('sheet').classList.contains('entry')) return;
    if (App.account.locked) {
      ++turn;
      document.activeElement?.blur();
      App.speaker.stop();
      $('audio').pause();
      leaving.forEach(fn => fn());
      live = []; leaving = []; hero = track = null;
      document.body.setAttribute('data-opening', '');
      document.body.classList.remove('over', 'atop');
      document.title = t('appName');
      $('main').replaceChildren();
      App.restPictures();
      if (App.account.state === 'signin') App.accountSheet('login');
      else App.welcome();
      return;
    }
    document.body.removeAttribute('data-opening');
    const mine = ++turn, [tab, render] = match(location.hash), main = $('main');
    if (!keep) App.closeSheet();
    App.speaker.stop();
    leaving.forEach(fn => fn());
    live = []; leaving = []; track = null; shownDay = D.today();
    document.body.dataset.tab = tab;
    document.body.dataset.aud = store.pref('aud', 'adults');
    document.querySelectorAll('[data-tab]').forEach(a => { if (a.dataset.tab === tab && a !== document.body) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    main.setAttribute('aria-busy', 'true');
    const y = scrollY, slow = setTimeout(() => { if (mine === turn && !keep) main.replaceChildren(el('p.loading', {role: 'status'}, App.arch(0.5), t('loading'))); }, 250);
    let view;
    try { view = await render(); }
    catch (error) {
      console.error(error);
      view = {title: t('appName'), node: el('div.view.column.empty', null, App.arch(0.1, '.huge'), el('h1', {tabIndex: -1}, t('loadFailed')), el('button.button.primary', {type: 'button', onclick: () => App.go()}, t('retry')))};
    }
    clearTimeout(slow);
    if (mine !== turn) return;
    const show = () => {
      if (mine !== turn) return;
      main.replaceChildren(view.node);
      main.removeAttribute('aria-busy');
      document.title = view.title + ', ' + t('appName');
      track = view.track || null; hero = main.querySelector('.hero');
      if (keep) scrollTo({top: y, behavior: 'instant'});
      else { scrollTo({top: 0, behavior: 'instant'}); if (App.started) main.querySelector('h1')?.focus({preventScroll: true}); }
      if (view.after) view.after();
      App.started = true;
      follow(); App.restPictures();
    };
    // Between pages the painting carries over: a plan's card grows into the plan, one day melts into the next.
    if (keep || !App.started || App.calm() || document.hidden || !document.startViewTransition) return show();
    const old = hero?.getBoundingClientRect().bottom > 80 && !main.querySelector('[style*=view-transition-name]') ? hero.picture : null;
    if (old) old.style.viewTransitionName = 'picture';
    const from = lastPlan; lastPlan = location.hash.match(/^#\/plan\/(\w+)/)?.[1];
    let fresh = null;
    const move = document.startViewTransition(() => {
      show();
      fresh = hero?.picture || (from && main.querySelector('[data-plan="' + from + '"] .picture'));
      if (fresh && !hero) fresh.scrollIntoView({block: 'center', behavior: 'instant'});
      if (fresh) fresh.style.viewTransitionName = 'picture';
    });
    move.ready.catch(() => {});
    move.finished.finally(() => { if (fresh) fresh.style.viewTransitionName = ''; });
    await move.updateCallbackDone;
  };
  let hero = null, lastPlan;
  // The sun in the small arch at the top follows how far you have read.
  const follow = () => {
    const b = document.body, over = Boolean(hero) && hero.querySelector('.hero-copy').getBoundingClientRect().top > 52;
    b.classList.toggle('scrolled', scrollY > 8);
    b.classList.toggle('atop', Boolean(hero?.classList.contains('tall')) && scrollY < 160); // the first screen is the picture; the toolbar comes with the words
    if (b.classList.contains('over') !== over) { b.classList.toggle('over', over); chrome(); }
    let rise = 0;
    if (track) { const r = track.getBoundingClientRect(); rise = Math.max(0, Math.min(1, (innerHeight * 0.75 - r.top) / r.height)); }
    $('mark').style.setProperty('--rise', rise.toFixed(3));
  };
  addEventListener('scroll', follow, {passive: true});
  addEventListener('resize', follow);
  addEventListener('hashchange', () => App.go());
  // The app may stay open overnight. When it comes back on a new day, "today" must be today.
  const newDay = () => { if (!document.hidden && shownDay !== D.today() && !$('sheet').open && !/TEXTAREA|INPUT/.test(document.activeElement?.tagName)) App.go(); };
  document.addEventListener('visibilitychange', newDay);
  setInterval(newDay, 60000);
  addEventListener('storage', event => {
    // Another tab signed out, switched accounts or signed back in. Recheck the
    // cookie before displaying or uploading anything from that tab's store.
    if (event.key === 'upgrade-reader-device' || event.key === null) {
      const device = App.device();
      if (device.user?.id !== App.account.user?.id || device.signedOut && App.account.user) location.reload();
    } else if (event.key === 'upgrade-reader-v2') {
      const owner = JSON.parse(event.newValue || '{}').owner ?? null;
      if (owner !== store.owner) location.reload();
      else store.reload();
    }
  });
  addEventListener('beforeinstallprompt', event => { event.preventDefault(); App.installPrompt = event; });

  // The offline worker writes reminder messages in the reader's language.
  const tellWorker = async () => { try { const c = await caches.open('library'); await c.put('reader-settings', new Response(JSON.stringify({lang: App.lang, aud: store.pref('aud', 'adults')}))); } catch { /* no offline support */ } };
  store.onchange(keys => { if (keys.includes('pref:aud')) tellWorker(); });
  if ('serviceWorker' in navigator && !globalThis.EMBEDDED_DATA && /^http/.test(location.protocol)) {
    // A new version takes over by itself: at once if nobody has touched the page yet, otherwise when they next look away.
    const had = navigator.serviceWorker.controller;
    let fresh = false, touched = false;
    for (const kind of ['pointerdown', 'keydown', 'wheel']) addEventListener(kind, () => { touched = true; }, {once: true, passive: true});
    const swap = () => {
      if (!fresh || (touched && !document.hidden) || App.speaker.on || !$('audio').paused || $('sheet').querySelector('output.code, input[type=password]')) return;
      document.activeElement?.blur(); // a note being written is saved first
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; swap(); } });
    navigator.serviceWorker.register('sw.js').then(reg => {
      const look = () => reg.update().catch(() => {}); // browsers put this off while a picture is moving
      document.addEventListener('visibilitychange', () => { if (document.hidden) swap(); else look(); });
      if (had) look();
    }).catch(() => {});
  }
  document.querySelector('.skip').onclick = event => { event.preventDefault(); $('main').focus(); };
  $('comfort-button').onclick = App.comfortSheet;
  appearance(); shell(); tellWorker();
  $('main').append(el('p.loading', {role: 'status'}, App.arch(0.5), t('loading')));
  App.account.onchange(() => {
    if (App.account.ready && App.account.state === 'signin') App.go();
  });
  App.account.start().then(async () => {
    if (store.pref('lang') in App.LANGS) { App.lang = store.pref('lang'); shell(); tellWorker(); }
    await App.go();
    if (!App.account.available && !store.pref('welcomed') && document.body.dataset.tab === 'today') App.welcome();
  });
})();
