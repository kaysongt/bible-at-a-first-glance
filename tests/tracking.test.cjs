const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dist = path.resolve(__dirname, '../dist');
for (const f of ['core', 'store', 'plans', 'places', 'bible']) (0, eval)(fs.readFileSync(path.join(dist, 'js', f + '.js'), 'utf8'));
const D = App.dates;
const memory = () => { const m = {}; return {getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; }}; };
let clock = 1000;
const make = (s = memory()) => App.createStore(s, () => clock);
const readOn = (s, ...days) => days.forEach((d, i) => s.finish('ch:JHN.' + (i + 1) + d, d));

test('a late write cannot put another reader’s notes back after logout', () => {
  const storage = memory(), active = make(storage);
  active.adopt('first');
  const stale = make(storage);
  active.clear();
  stale.set('nt:JHN.1.1', {text: 'private'});
  assert.equal(make(storage).owner, null);
  active.adopt('second');
  stale.setPref('aud', 'kids');
  const fresh = make(storage);
  assert.equal(fresh.owner, 'second');
  assert.equal(fresh.get('nt:JHN.1.1'), null);
});
test('calendar maths ignores clock changes and leap days', () => {
  assert.equal(D.diff('2026-03-28', '2026-03-30'), 2);
  assert.equal(D.add('2026-10-24', 2), '2026-10-26');
  assert.equal(D.reading('2026-01-01'), 0);
  assert.equal(D.reading('2028-12-31'), 364);
  assert.equal(D.reading('2028-02-29'), D.reading('2028-02-28'));
  assert.equal(D.reading('2028-03-01'), 59);
  for (let i = 0; i < 365; i++) assert.equal(D.reading(D.ofReading(i, 2028)), i);
});
test('streaks', () => {
  const s = make();
  assert.deepEqual(s.streak('2026-05-10'), {current: 0, longest: 0, total: 0, today: false});
  readOn(s, '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-08', '2026-05-09');
  assert.deepEqual(s.streak('2026-05-10'), {current: 2, longest: 4, total: 6, today: false}, 'alive until the day ends');
  assert.equal(s.streak('2026-05-11').current, 0, 'one missed day ends it');
  s.finish('dev:adults:2026:129', '2026-05-10');
  assert.equal(s.streak('2026-05-10').current, 3);
  s.finish('ch:PSA.1', '2026-05-10');
  assert.equal(s.streak('2026-05-10').current, 3, 'two readings in one day count once');
  s.remove('ch:PSA.1'); s.remove('dev:adults:2026:129');
  assert.equal(s.streak('2026-05-10').current, 2, 'undo takes it back');
});
test('streak crosses a year end', () => {
  const s = make(); readOn(s, '2026-12-30', '2026-12-31', '2027-01-01');
  assert.equal(s.streak('2027-01-01').current, 3);
});
test('finishing twice keeps the first date', () => {
  const s = make(); s.finish('ch:JHN.1', '2026-01-01'); s.finish('ch:JHN.1', '2026-02-01');
  assert.equal(s.get('ch:JHN.1').on, '2026-01-01');
});
test('plan schedule, falling behind, catching up, pausing and restarting', () => {
  const s = make(), p = App.plan('john');
  assert.equal(s.progress(p, '2026-06-01'), null);
  s.enrol('john', {start: '2026-06-01'});
  assert.equal(s.progress(p, '2026-05-31').due, 0);
  assert.equal(s.progress(p, '2026-06-01').due, 1);
  const tick = d => s.finish(s.planKey('john', s.enrolment('john').run, d, 0), '2026-06-01');
  tick(1); tick(3);
  let x = s.progress(p, '2026-06-05');
  assert.deepEqual([x.due, x.next, x.behind, x.finished], [5, 2, 2, 2]);
  s.catchUp(p, '2026-06-05');
  x = s.progress(p, '2026-06-05');
  assert.deepEqual([x.due, x.next, x.behind, x.finished], [2, 2, 0, 2], 'finished days survive catching up');
  s.pausePlan('john', '2026-06-05');
  assert.equal(s.progress(p, '2026-06-20').due, 2, 'the schedule waits while paused');
  s.resumePlan('john', '2026-06-20');
  assert.equal(s.progress(p, '2026-06-20').due, 2);
  for (let d = 1; d <= 21; d++) tick(d);
  assert.equal(s.progress(p, '2026-07-20').complete, true);
  assert.equal(s.progress(p, '2026-07-20').behind, 0);
  s.enrol('john', {start: '2026-08-01'});
  assert.equal(s.progress(p, '2026-08-01').finished, 0, 'a new run starts clean');
});
test('a plan day needs every reading', () => {
  const s = make(), p = App.plan('bibleyear'); s.enrol(p.id, {start: '2026-01-01'});
  s.finish(s.planKey(p.id, 1, 1, 0));
  assert.equal(s.progress(p, '2026-01-01').finished, 0);
  p.days[0].forEach((_, i) => s.finish(s.planKey(p.id, 1, 1, i)));
  assert.equal(s.progress(p, '2026-01-01').finished, 1);
});
test('plans cover what they promise', () => {
  const seen = id => new Set(App.plan(id).days.flat().map(x => x.b + x.c));
  assert.equal(seen('bibleyear').size, 1189);
  assert.equal(App.plan('bibleyear').days.flat().length, 1189);
  assert.equal(seen('newtestament').size, 260);
  assert.equal(seen('psalms').size, 150);
  const lengths = {peace: 7, identity: 7, forgiveness: 7, prayer: 7, fruit: 7, sermon: 7, john: 21, proverbs: 31, psalms: 60, newtestament: 90, bibleyear: 365, upgrade: 365};
  for (const [id, n] of Object.entries(lengths)) assert.equal(App.plan(id).days.length, n, id);
  const months = App.PLANS.filter(p => p.group === 'theme' && p.id !== 'upgrade').flatMap(p => p.days.flat());
  assert.deepEqual(months, Array.from({length: 365}, (_, i) => i + 1));
  for (const p of App.PLANS) { assert(p.days.every(d => d.length), p.id); assert.equal(p.title.length, 4); assert.equal(p.blurb.length, 4); }
  assert.equal(new Set(App.PLANS.map(p => p.id)).size, App.PLANS.length);
});
test('devices agree whatever order they sync in', () => {
  const a = make(), b = make();
  clock = 5000; a.set('nt:JHN.3.16', {text: 'from a'}); a.finish('ch:JHN.3', '2026-01-01');
  clock = 6000; b.set('nt:JHN.3.16', {text: 'from b'}); b.finish('ch:JHN.4', '2026-01-02');
  const fromA = a.changes(), fromB = b.changes();
  a.merge(fromB); b.merge(fromA);
  assert.deepEqual(a.export(), b.export());
  assert.equal(a.get('nt:JHN.3.16').text, 'from b');
  assert.equal(a.streak('2026-01-02').current, 2);
  clock = 7000; a.remove('ch:JHN.4'); b.merge(a.changes());
  assert.equal(b.done('ch:JHN.4'), false, 'removals travel too');
  b.merge(fromB); assert.equal(b.done('ch:JHN.4'), false, 'old news does not bring it back');
});
test('a change made while a sync is in flight is still sent', () => {
  const s = make(); clock = 8000; s.set('nt:X', {text: '1'});
  const batch = s.changes(); clock = 8001; s.set('nt:X', {text: '2'}); s.confirm(batch);
  assert.equal(s.pending, 1); s.confirm(s.changes()); assert.equal(s.pending, 0);
});
test('two tabs do not overwrite each other', () => {
  const disk = memory(), one = make(disk), two = make(disk);
  clock = 9000; one.finish('ch:JHN.1', '2026-01-01'); two.finish('ch:JHN.2', '2026-01-01');
  const fresh = make(disk); assert(fresh.done('ch:JHN.1') && fresh.done('ch:JHN.2'));
});
test('signing in keeps earlier reading; another account never sees it', () => {
  const s = make(); s.finish('ch:JHN.1', '2026-01-01'); s.adopt('user-1');
  assert.equal(s.done('ch:JHN.1'), true); assert(s.pending >= 1);
  s.adopt('user-2'); assert.equal(s.done('ch:JHN.1'), false);
  s.finish('ch:JHN.2', '2026-01-01'); s.setPref('theme', 'night'); s.clear();
  assert.equal(s.done('ch:JHN.2'), false); assert.equal(s.owner, null); assert.equal(s.pref('theme'), 'night');
});
test('old saved verses and settings carry over once', () => {
  const disk = memory();
  disk.setItem('bible-at-a-glance-reader-v1', JSON.stringify({marks: [{id: 'psalm-23', index: 3}], size: 'Large', theme: 'Night'}));
  disk.setItem('bible-at-a-glance-devotional-v1', JSON.stringify({lang: 'pt', audience: 'teens', index: 12}));
  const s = make(disk); s.migrate();
  assert(s.done('bm:PSA.23.4')); assert.deepEqual([s.pref('size'), s.pref('theme'), s.pref('lang'), s.pref('aud')], [3, 'night', 'pt', 'teens']);
  s.remove('bm:PSA.23.4'); s.migrate(); assert(!s.done('bm:PSA.23.4'));
});
test('every reference in the devotionals opens a real verse', () => {
  let links = 0; const missing = [];
  for (const lang of ['en', 'es', 'pt', 'fr']) {
    const bible = {}; const chapter = (b, c) => (bible[b] ??= JSON.parse(fs.readFileSync(path.join(dist, 'bible', lang, b + '.json'))))[c - 1];
    for (const aud of ['adults', 'teens', 'kids']) JSON.parse(fs.readFileSync(path.join(dist, 'data', lang + '-' + aud + '.json'))).forEach(([, blocks], i) => {
      for (const text of [blocks[1][1], blocks.at(-1)[1]]) {
        const refs = App.parseRefs(text, lang).filter(x => x.text);
        if (!refs.length) missing.push(lang + aud + (i + 1) + ' ' + text);
        // Some translations number a chapter's last verse one lower; the reader opens the last verse there.
        for (const r of refs) { links++; const map = App.verseMap(chapter(r.code, r.chapter)); if (!map.has(r.verse) && !map.has(r.verse - 1)) missing.push(lang + aud + (i + 1) + ' ' + r.text); }
      }
    });
  }
  assert(links > 8000, String(links));
  assert.deepEqual(missing.slice(0, 20), [], missing.length + ' problems');
});

test('every day and plan has a place, and finished days are kept', () => {
  for (const aud of ['adults', 'teens', 'kids']) {
    const days = Array.from({length: 365}, (_, i) => App.placeFor(i, aud));
    assert(days.every(p => p && Boolean(p.kids) === (aud === 'kids')), aud);
    assert.equal(new Set(days).size, App.placeSet(aud).length, aud + ' sees them all');
  }
  for (const p of App.PLANS) assert(App.place(p.art), p.id);
  for (const p of App.PLACES) { assert.equal(p.name.length, 4, p.id); assert.equal(p.line.length, 4, p.id); assert(p.name.every(Boolean) && p.line.every(Boolean), p.id); }
});
