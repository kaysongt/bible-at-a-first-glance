// Drives the real app in Chromium. Start the server first (npm run db:local, npm run dev), then: npm run test:browser
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const axePath = require.resolve('axe-core/axe.min.js');
const BASE = process.env.BASE_URL || 'http://localhost:8787/';
let browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

const all = {concurrency: 6};
async function open(hash = '#/today', {prefs = {}, rec = {}, welcomed = true, accounts = false, time, base = BASE, context, ...options} = {}) {
  const c = context || await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'America/New_York', ...options});
  if (!context) await c.addInitScript(([prefs, rec, welcomed]) => {
    if (localStorage['upgrade-reader-v2']) return;
    const all = Object.fromEntries(Object.entries({...rec, ...(welcomed ? {'pref:welcomed': true} : {}), ...Object.fromEntries(Object.entries(prefs).map(([k, v]) => ['pref:' + k, v]))}).map(([k, v]) => [k, {v, t: 1}]));
    localStorage['upgrade-reader-v2'] = JSON.stringify({rec: all, dirty: Object.keys(all), rev: 0, owner: null});
  }, [prefs, rec, welcomed]);
  const page = await c.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET|Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  if (time) await page.clock.install({time: new Date(time)});
  // Reading tests exercise the device-only edition. Account tests use the real Worker.
  if (!accounts && base === BASE) await page.route('**/api/config', r => r.fulfill({json: {accounts: false, push: null}}));
  await page.goto(base + hash);
  await page.locator(accounts ? 'dialog.entry[open] h2' : 'main h1').first().waitFor();
  return page;
}
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
// The toolbar arrives once the reader scrolls past the picture.
const toolbar = page => page.evaluate(() => scrollTo({top: 400, behavior: 'instant'}));
const heading = page => page.locator('main h1').first().innerText();
const records = page => page.evaluate(() => App.store.export().records);

test('browser', all, async t => {
  const job = (name, fn) => t.test(name, fn);
  await Promise.all([
    job('always opens on today, even after a settings change yesterday', async () => {
      const page = await open('#/today', {time: '2026-12-23T22:00:00-05:00'});
      assert.match(await page.locator('.chip').innerText(), /December 23/);
      const before = await heading(page);
      await page.evaluate(() => App.setLang('es'));
      await page.waitForFunction(() => document.documentElement.lang === 'es');
      await page.clock.fastForward('09:00:00'); // left open overnight
      await page.waitForFunction(() => /24 de diciembre/.test(document.querySelector('.chip')?.innerText));
      await page.evaluate(() => App.setLang('en'));
      await page.waitForFunction(old => document.querySelector('main h1').innerText !== old && /Today, December 24/.test(document.querySelector('.chip').innerText), before);
      await done(page);
    }),
    job('first visit waits for sign-in on every route', async () => {
      const c = await browser.newContext({serviceWorkers: 'block'}), page = await c.newPage(), got = [];
      page.on('request', r => got.push(new URL(r.url()).pathname));
      await page.goto(BASE + '#/plans'); await page.locator('dialog.entry-welcome').waitFor();
      await page.keyboard.press('Escape');
      await page.goto(BASE + '#/today');
      await page.getByRole('button', {name: 'Create account'}).waitFor();
      assert.equal(await page.locator('main h1').count(), 0);
      assert.deepEqual(got.filter(x => /^\/(data|bible)\//.test(x)), []);
      await c.close();
    }),
    job('welcome: language and edition', async () => {
      const page = await open('#/today', {welcomed: false, locale: 'pt-BR'});
      const box = page.locator('dialog');
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'pt');
      await box.locator('select').selectOption('fr');
      await box.getByRole('button', {name: 'Commencer à lire'}).waitFor();
      await box.getByRole('radio', {name: 'Enfants'}).check();
      await box.getByRole('button', {name: 'Commencer à lire'}).click();
      assert.equal(await page.evaluate(() => document.body.dataset.aud), 'kids');
      await page.locator('main .editions input[value=kids]:checked').waitFor({state: 'attached'}); // once the Kids edition has arrived
      await page.reload(); await page.locator('main h1').waitFor();
      assert.equal(await page.locator('dialog[open]').count(), 0);
      await done(page);
    }),
    job('welcome closed without a choice leaves Adults selected on the page', async () => {
      const page = await open('#/today', {welcomed: false});
      await page.locator('dialog .button.primary').click();
      assert(await page.locator('main .editions').getByRole('radio', {name: 'Adults'}).isChecked());
      await done(page);
    }),
    job('mark as read, streak, undo, calendar', async () => {
      const page = await open('#/today', {time: '2026-06-10T09:00:00-04:00', rec: {'dev:adults:2026:158': {on: '2026-06-08'}, 'dev:adults:2026:159': {on: '2026-06-09'}}});
      const button = page.locator('.dock-done');
      await toolbar(page); await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      assert.match(await page.locator('.finish').innerText(), /3 days in a row/);
      assert.equal(await page.locator('.week-day.done').count(), 3);
      await page.locator('.chip').click();
      assert.equal(await page.locator('dialog .month-day.done').count(), 3);
      await page.keyboard.press('Escape');
      await button.click();
      assert.equal(await page.locator('.week-day.done').count(), 2);
      await done(page);
    }),
    job('plan: start, read, fall behind, shift, pause, leave and undo', async () => {
      const page = await open('#/plan/peace', {time: '2026-06-10T09:00:00-04:00'});
      await page.getByRole('button', {name: 'Start this plan'}).click();
      await page.getByRole('link', {name: 'Read day 1'}).click();
      await page.locator('.dock-done').waitFor({state: 'attached'});
      await toolbar(page); await page.locator('.dock-done').click();
      await page.getByRole('link', {name: 'Back to the plan'}).click();
      await page.getByText('You are on track').waitFor();
      await page.clock.fastForward(3 * 864e5);
      await page.evaluate(() => App.go());
      await page.getByText('2 days to catch up').waitFor();
      await page.getByRole('button', {name: 'Move the plan to today'}).click();
      await page.getByText('You are on track').waitFor();
      await page.getByRole('button', {name: 'Pause'}).click();
      await page.clock.fastForward(5 * 864e5);
      await page.getByRole('button', {name: 'Resume'}).click();
      await page.getByText('You are on track').waitFor();
      await page.goto(BASE + '#/today'); await page.locator('.due-row').waitFor();
      assert.match(await page.locator('.due-row').innerText(), /Read day 2/);
      await page.goto(BASE + '#/plan/peace');
      await page.getByRole('button', {name: 'Leave plan'}).click();
      await page.getByRole('button', {name: 'Undo'}).click();
      await page.getByText('1 of 7 days done').waitFor();
      await done(page);
    }),
    job('Bible plan: each chapter counts once for the plan and the Bible', async () => {
      const page = await open('#/plan/bibleyear');
      await page.getByRole('button', {name: 'Start this plan'}).click();
      await page.getByRole('link', {name: 'Read day 1'}).click();
      await page.locator('.plan-days a').first().click();
      await page.locator('.scripture').waitFor();
      const n = await page.evaluate(() => App.plan('bibleyear').days[0].length);
      for (let i = 0; i < n; i++) {
        await page.waitForFunction(i => location.hash.endsWith('/1/' + (i + 1)) && document.querySelector('.dock-done')?.getAttribute('aria-pressed') === 'false', i);
        await toolbar(page); await page.locator('.dock-done').click();
        await page.locator('.finish a.button').click();
      }
      await page.getByText('1 of 365 days done').waitFor();
      await page.goto(BASE + '#/you');
      await page.getByText(n + ' of 1,189 chapters').waitFor();
      await done(page);
    }),
    job('find a verse, highlight it, write a note, find both again', async () => {
      const page = await open('#/bible');
      await page.locator('.book-button').click();
      await page.locator('#find-book').fill('1 peter 2:9'); await page.keyboard.press('Enter');
      await page.waitForFunction(() => location.hash === '#/bible/1PE/2/9' && document.querySelector('.verse.found'));
      await page.getByRole('button', {name: 'Verse 9'}).click();
      await page.getByRole('button', {name: 'Highlight: Green'}).click();
      await page.locator('dialog textarea').fill('Chosen');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.verse[data-v="9"]').first().getAttribute('data-hl'), 'green');
      await page.reload(); await page.getByRole('button', {name: 'Verse 9'}).click();
      assert.equal(await page.locator('dialog textarea').inputValue(), 'Chosen');
      await page.keyboard.press('Escape');
      await page.goto(BASE + '#/you');
      await page.locator('.kept', {hasText: '1 Peter 2:9'}).filter({hasText: 'Chosen'}).waitFor();
      await done(page);
    }),
    job('references in the reading open the verse', async () => {
      const page = await open('#/day/2026-12-23');
      await page.locator('.key-verse cite a').click();
      await page.locator('.verse.found').first().waitFor();
      assert.match(await heading(page), /1 Corinthians 10/);
      await done(page);
    }),
    job('sharing makes a picture', async () => {
      const page = await open('#/day/2026-12-23');
      await page.getByRole('button', {name: 'Share as a picture'}).click();
      const box = page.locator('dialog[open]');
      await box.getByRole('radio', {name: 'Story'}).check();
      await box.locator('.thumbs input').nth(2).check({force: true});
      await page.waitForFunction(() => document.querySelector('.share-preview').height === 1920);
      const [file] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', {name: 'Save picture'}).click()]);
      if (process.env.SHARE_OUT) await file.saveAs(process.env.SHARE_OUT);
      assert(fs.statSync(await file.path()).size > 30000);
      await done(page);
    }),
    job('reading one card at a time', async () => {
      const page = await open('#/day/2026-12-23');
      await page.getByRole('button', {name: 'Start reading'}).click();
      const box = page.locator('dialog.guide'), text = await page.evaluate(() => [...document.querySelectorAll('.reading .say')].map(x => x.textContent.trim())), seen = [];
      for (let i = 0; i < 30 && await box.getByRole('button', {name: 'Next'}).isVisible(); i++) {
        seen.push(...await box.locator('.step:not(.gone) .say').allTextContents());
        assert(await box.locator('.step:not(.gone)').evaluate(s => s.scrollWidth <= s.clientWidth + 1));
        await box.getByRole('button', {name: 'Next'}).click();
      }
      assert(seen.length > 6); assert.deepEqual(seen.filter(x => !text.includes(x.trim())), []);
      await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
      await box.getByRole('button', {name: 'Mark as read'}).click();
      await box.getByText('The sun is up').waitFor();
      assert(Object.keys(await records(page)).some(k => k.startsWith('dev:')));
      await box.locator('.step').getByRole('button', {name: 'Close'}).click();
      assert.equal(await page.locator('dialog[open]').count(), 0);
      await page.getByRole('button', {name: 'Read it again'}).waitFor();
      await page.goto(BASE + '#/you');
      await page.locator('button.place').first().click();
      await page.locator('dialog[open] .place-line').waitFor();
      await done(page);
    }),
    job('pictures move, and stand still when asked', async () => {
      const page = await open('#/day/2026-05-04', {reducedMotion: 'no-preference'});
      await page.locator('.hero canvas.on').waitFor({state: 'attached'});
      await page.goto(BASE + '#/plans'); await page.locator('.feature').waitFor();
      await page.locator('.cards .plan-card').first().click();
      await page.locator('.hero h1').waitFor();
      await page.goBack(); await page.locator('.feature').waitFor();
      await page.waitForFunction(() => document.querySelectorAll('canvas').length === 1); // pages that are gone leave nothing running
      await page.evaluate(() => { App.store.setPref('motion', 'calm'); });
      await page.waitForFunction(() => !document.querySelector('canvas'));
      await done(page);
    }),
    job('narrated passage plays and lights the verse', async () => {
      const page = await open('#/listen/psalm-23');
      await page.locator('.narrated-verse').nth(2).click();
      await page.waitForFunction(() => document.querySelectorAll('.narrated-verse')[2].getAttribute('aria-current') === 'true' && !App.$('audio').paused);
      await page.goto(BASE + '#/today'); await page.locator('.week').waitFor();
      assert(await page.evaluate(() => App.$('audio').paused));
      await done(page);
    }),
    job('works offline after one visit', async () => {
      const page = await open('#/bible/JHN/3', {rec: {}});
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload(); await page.locator('.scripture').waitFor();
      await page.goto(BASE + '#/today'); await page.locator('.week').waitFor(); await page.waitForTimeout(500);
      await page.context().setOffline(true);
      await page.reload(); await page.locator('.week').waitFor();
      await toolbar(page); await page.locator('.dock-done').click();
      await page.goto(BASE + '#/bible/JHN/3'); await page.locator('.scripture').waitFor();
      await page.goto(BASE + '#/bible/ROM/1'); await page.getByRole('button', {name: 'Try again'}).waitFor();
      await page.context().setOffline(false);
      await page.getByRole('button', {name: 'Try again'}).click(); await page.locator('.scripture').waitFor();
      page.errors.length = 0;
      await done(page);
    }),
    job('onboarding saves preferences, reopens deep links and protects unsynced notes', async () => {
      const email = 'return' + Date.now() + '@example.com', password = 'a morning on the lake';
      const page = await open('#/plan/peace', {welcomed: false, accounts: true, locale: 'pt-BR'});
      const box = page.locator('dialog.entry');
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'pt');
      await box.locator('select').selectOption('fr');
      await box.getByRole('radio', {name: 'Enfants'}).check();
      await box.getByRole('button', {name: 'Créer un compte'}).click();
      await box.locator('#name').fill('Pat');
      await box.locator('#email').fill(email);
      await box.locator('#password').fill(password);
      await box.getByRole('checkbox').check();
      await box.locator('button[type=submit]').click();
      await box.locator('.code').waitFor();
      await box.locator('.primary').click();
      await page.locator('main h1').first().waitFor();
      assert.equal(new URL(page.url()).hash, '#/plan/peace');
      const {cookies} = await page.context().storageState();
      const session = cookies.find(c => c.name === 'session');
      assert(session.httpOnly && session.secure && session.expires > Date.now() / 1000 + 179 * 86400);
      const saved = await page.evaluate(() => JSON.stringify(localStorage));
      assert(!saved.includes(password) && !saved.includes(session.value));
      // The persisted cookie alone can restore a signed-in reader on a new launch.
      const restart = await browser.newContext({storageState: {cookies, origins: []}});
      const other = await restart.newPage();
      await other.goto(BASE + '#/plans'); await other.locator('main h1').first().waitFor();
      assert.deepEqual(await other.evaluate(() => [App.account.user.name, App.lang, App.store.pref('aud')]), ['Pat', 'fr', 'kids']);
      await restart.close();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.context().setOffline(true);
      await page.reload(); await page.locator('main h1').first().waitFor();
      await page.evaluate(() => App.store.set('nt:JHN.2.3', {text: 'a private note'}));
      await page.context().clearCookies();
      await page.context().setOffline(false);
      await box.locator('#email').waitFor();
      assert.equal(await page.locator('main h1').count(), 0);
      assert.equal(await page.evaluate(() => App.account.needsOwner), true);
      await box.locator('#email').fill(email);
      await box.locator('#password').fill(password);
      await box.locator('button[type=submit]').click();
      await page.locator('main h1').first().waitFor();
      assert.equal((await records(page))['nt:JHN.2.3'].text, 'a private note');
      assert.equal(await page.evaluate(() => App.store.pending), 0);
      await done(page);
    }),
    job('account: create, second device, offline changes, recovery, delete', async () => {
      const email = 'reader' + Date.now() + '@example.com', a = await open('#/you', {accounts: true, rec: {'ch:JHN.1': {on: '2026-01-02'}}});
      const box = p => p.locator('dialog');
      await a.getByText('Signing in will add', {exact: false}).waitFor();
      await a.getByRole('button', {name: 'Create account'}).click();
      await box(a).getByRole('button', {name: 'Create account'}).click();
      await box(a).getByText('Enter your first name.').waitFor();
      await box(a).getByLabel('First name').fill('Sam');
      await box(a).getByLabel('Email').fill(email);
      await box(a).getByLabel('Password').fill('short');
      await box(a).getByRole('button', {name: 'Create account'}).click();
      await box(a).getByText('Use at least 10 characters.', {exact: true}).waitFor();
      await box(a).getByLabel('Password').fill('morning light 26');
      await box(a).getByRole('checkbox').check();
      await box(a).getByRole('button', {name: 'Create account'}).click();
      const code = await box(a).locator('.code').innerText();
      await box(a).getByRole('button', {name: 'I have saved it'}).click();
      await a.getByText('Saved to your account').waitFor();
      assert.equal(await heading(a), 'Welcome, Sam');

      const b = await open('#/you', {accounts: true});
      const signIn = async (p, password) => { await p.getByRole('button', {name: 'Sign in'}).click(); await box(p).getByLabel('Email').fill(email); await box(p).getByLabel('Password').fill(password); await box(p).getByRole('button', {name: 'Sign in'}).click(); };
      await signIn(b, 'wrong password'); await box(b).getByText('do not match').waitFor(); await b.keyboard.press('Escape');
      await box(b).getByRole('button', {name: 'Back', exact: true}).click();
      await signIn(b, 'morning light 26'); await b.getByText('Saved to your account').waitFor();
      assert.deepEqual((await records(b))['ch:JHN.1'], {on: '2026-01-02'});

      await b.context().setOffline(true);
      await b.evaluate(() => { App.store.finish('ch:JHN.2'); App.store.set('nt:JHN.2.1', {text: 'offline é'}); });
      await b.getByText('Kept on this device until you are online').waitFor();
      await b.context().setOffline(false);
      await b.getByText('Saved to your account').waitFor();
      await a.evaluate(() => App.account.sync());
      assert.equal((await records(a))['nt:JHN.2.1'].text, 'offline é');
      assert.deepEqual(await records(a), await records(b));

      const tab = await a.context().newPage();
      await tab.goto(BASE + '#/you'); await tab.getByText('Welcome, Sam').waitFor();
      await a.getByRole('button', {name: 'Sign out'}).click();
      await box(a).getByText('This device is clear').waitFor();
      await tab.locator('dialog.entry-welcome').waitFor();
      assert.equal(await tab.locator('main h1').count(), 0);
      await tab.close();
      assert(!Object.keys(await records(a)).some(k => !k.startsWith('pref:')));
      await a.getByRole('button', {name: 'Sign in'}).click(); await a.getByRole('button', {name: 'I forgot my password'}).click();
      await box(a).getByLabel('Email').fill(email); await box(a).getByLabel('Recovery code').fill(code); await box(a).getByLabel('New password').fill('evening light 26');
      await box(a).getByRole('button', {name: 'Set new password'}).click();
      assert.notEqual(await box(a).locator('.code').innerText(), code);
      await box(a).getByRole('button', {name: 'I have saved it'}).click();
      await a.waitForFunction(() => App.store.get('ch:JHN.2'));
      await b.evaluate(() => App.account.sync()); await box(b).locator('#email').waitFor();
      assert.equal(await b.evaluate(() => App.account.user), null);

      await a.getByRole('button', {name: 'Delete my account'}).click();
      await box(a).getByLabel('Password').fill('evening light 26');
      await box(a).getByRole('button', {name: 'Delete my account'}).click();
      await box(a).getByText('Your account is deleted').waitFor();
      a.errors.length = b.errors.length = 0;
      await done(a); await done(b);
    }),
    job('a new version takes over by itself', async () => {
      const dist = path.resolve(__dirname, '../dist'), types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp'};
      let release = 1;
      const server = http.createServer((q, r) => {
        const f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
        fs.readFile(f, (e, d) => {
          if (!e && f.endsWith('sw.js')) d = String(d).replace(/VERSION = '\w+'/, "VERSION = 'v" + release + "'");
          if (!e && f.endsWith('index.html')) d = String(d).replace('<html ', '<html data-release="' + release + '" ');
          r.writeHead(e ? 404 : 200, {'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache'}); r.end(d);
        });
      });
      await new Promise(ok => server.listen(0, ok));
      const base = 'http://localhost:' + server.address().port + '/', page = await open('#/today', {base});
      const at = n => page.waitForFunction(n => document.documentElement.dataset.release === String(n) && document.querySelector('main h1'), n);
      await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await at(1);
      release = 2; await page.reload(); await at(2); // untouched: it changes over at once
      release = 3; await page.mouse.click(200, 5); await page.locator('.note-field textarea').fill('half a thought');
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.release), '2', 'never in the middle of reading');
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', {value: true}); document.dispatchEvent(new Event('visibilitychange')); });
      await at(3);
      assert(JSON.stringify(await records(page)).includes('half a thought'));
      await page.context().close(); server.close();
    }),
    job('a plain web host without the server still works', async () => {
      const dist = path.resolve(__dirname, '../dist'), types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'};
      const server = http.createServer((q, r) => { const f = path.join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname.replace(/^\/sub/, '').replace(/\/$/, '/index.html'))); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, {'content-type': types[path.extname(f)] || 'application/octet-stream'}); r.end(d); }); });
      await new Promise(ok => server.listen(0, ok));
      const page = await open('#/you', {base: 'http://localhost:' + server.address().port + '/sub/'});
      await page.getByText('Accounts are not switched on').waitFor();
      const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Add to my calendar'}).click()]);
      assert.match(fs.readFileSync(await ics.path(), 'utf8'), /RRULE:FREQ=DAILY/);
      await done(page); server.close();
    }),
    job('old links and old saved data carry over', async () => {
      for (const [hash, want] of [['#devotionals', '.week'], ['#reader', '.scripture'], ['#library', '.scripture'], ['#bookmarks', '.stats'], ['#/nonsense', '.week']]) { const page = await open(hash); await page.locator(want).waitFor(); await done(page); }
    }),
    ...[['paper', 'en', 'adults', 2], ['night', 'es', 'kids', 2], ['paper', 'fr', 'teens', 5], ['night', 'pt', 'teens', 4], ['paper', 'pt', 'kids', 5]].map(([theme, lang, aud, size]) =>
      job(`accessible and nothing cut off: ${theme} ${lang} ${aud} size ${size}`, async () => {
        const page = await open('#/today', {viewport: {width: size > 2 ? 320 : 390, height: 780}, prefs: {theme, lang, aud, size, font: size === 5 ? 'clear' : 'book'}, rec: {'hl:JHN.3.16': {c: 'gold'}, 'hl:JHN.3.3': {c: 'rose'}, 'nt:JHN.3.16': {text: 'A note'}, 'en:peace': {start: '2026-01-01', run: 1, state: 'on', aud}, 'bm:dev.kids.3': {}}});
        await page.evaluate(fs.readFileSync(axePath, 'utf8'));
        const problems = [];
        const check = async (where, target = page) => {
          const found = await target.evaluate(async () => {
            const r = await axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']});
            const wide = document.documentElement.scrollWidth > innerWidth ? ['page scrolls sideways: ' + [...document.querySelectorAll('main *')].filter(n => n.getBoundingClientRect().right > innerWidth + 1 && !n.closest('svg')).slice(0, 4).map(n => n.tagName + '.' + n.className).join(' ')] : [];
            const box = document.querySelector('dialog[open]') || document.querySelector('main');
            const cut = [...box.querySelectorAll('button, a, h1, h2, label, p')].filter(n => { const q = n.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1) && getComputedStyle(n).position !== 'absolute'; }).map(n => 'cut off: ' + n.className + ' ' + n.innerText.slice(0, 40));
            return [...wide, ...cut.slice(0, 5), ...r.violations.map(v => v.id + ': ' + v.nodes.slice(0, 3).map(n => n.target + ' ' + (n.any[0]?.message || '')).join(' | '))];
          });
          problems.push(...found.map(x => where + ' ' + x));
        };
        for (const hash of ['#/today', '#/plans', '#/plan/peace', '#/plan/newtestament', '#/plan/bibleyear/2', '#/bible/JHN/3', '#/bible/PSA/23', '#/you', '#/listen/john-1']) {
          await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(450); await check(hash);
        }
        for (const [hash, click] of [['#/today', '.chip'], ['#/bible/JHN/3', '.book-button'], ['#/bible/JHN/3', '.verse[data-v="3"] button'], ['#/you', '#comfort-button']]) {
          await page.evaluate(h => { App.closeSheet(); location.hash = h; }, hash); await page.waitForTimeout(400); await page.locator(click).first().click(); await page.waitForTimeout(150);
          await page.evaluate(() => { App.$('sheet').scrollTop = 0; }); // a row half under the fixed search box is only scrolling
          await check(hash + ' ' + click);
        }
        const entry = await open('#/you', {accounts: true, prefs: {theme, lang, aud, size}, viewport: page.viewportSize()});
        await entry.evaluate(fs.readFileSync(axePath, 'utf8'));
        await check('onboarding', entry);
        await entry.locator('dialog .button.primary').click();
        await check('create account', entry);
        await entry.locator('.links button').first().click();
        await check('sign in', entry);
        await done(entry);
        assert.deepEqual(problems, []);
        await done(page);
      }))
  ]);
});
