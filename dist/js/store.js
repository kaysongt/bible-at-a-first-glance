'use strict';
// Everything a reader does is one small record: key → {v: value, t: time written}. A removed record keeps v = null.
// The newest write wins for each key, so two offline devices can be merged in any order and always agree.
//
//   dev:{edition}:{year}:{reading}      {on}         daily devotional finished
//   en:{plan}                           {start, run, state, aud, paused}   plan enrolment
//   pd:{plan}:{run}:{day}:{item}        {on}         one reading of a plan day finished
//   ch:{BOOK}.{chapter}                 {on}         Bible chapter read
//   hl:{BOOK}.{c}.{v}  bm:{BOOK}.{c}.{v}  nt:{place}  highlight colour, saved verse, note
//   bm:dev.{edition}.{reading}                       saved devotional
//   pref:{name}                                      reading preferences
//
// `on` is the local calendar date when the reader pressed "Mark as read". Streaks and totals are always worked out
// from these records and never stored, so they cannot drift.
(() => {
  const D = App.dates;
  App.createStore = (storage, now = Date.now) => {
    const KEY = 'upgrade-reader-v2';
    const read = () => { try { return JSON.parse(storage.getItem(KEY)) || {}; } catch { return {}; } };
    let {rec = {}, dirty = [], rev = 0, owner = null} = read();
    dirty = new Set(dirty);
    const listeners = new Set();
    let version = 0, memo = {};
    const newer = (a, b) => !b || a.t > b.t || (a.t === b.t && JSON.stringify(a.v) > JSON.stringify(b.v));
    const changed = keys => { version++; memo = {}; for (const fn of listeners) fn(keys); };
    function save(replace = false) {
      if (!replace) {
        const other = read(); // another tab may have written since we last looked
        // A delayed save from a stale tab must not undo sign-out or an account switch.
        if ((other.owner ?? null) !== owner) return;
        for (const [k, r] of Object.entries(other.rec || {})) if (newer(r, rec[k])) rec[k] = r;
        for (const k of other.dirty || []) if (!sent.has(k + '@' + rec[k]?.t)) dirty.add(k);
      }
      try { storage.setItem(KEY, JSON.stringify({rec, dirty: [...dirty], rev, owner})); store.full = false; } catch { store.full = true; }
    }
    const sent = new Set();
    const cached = (name, make) => memo[name] ??= make();
    const store = {
      full: false,
      get version() { return version; },
      get rev() { return rev; },
      get owner() { return owner; },
      get pending() { return dirty.size; },
      get: key => rec[key]?.v ?? null,
      set(key, value) {
        if (JSON.stringify(rec[key]?.v ?? null) === JSON.stringify(value)) return;
        rec[key] = {v: value, t: Math.max(now(), (rec[key]?.t || 0) + 1)};
        dirty.add(key);
        save();
        changed([key]);
      },
      remove: key => store.set(key, null),
      list: prefix => Object.keys(rec).filter(k => k.startsWith(prefix) && rec[k].v !== null).map(k => [k.slice(prefix.length), rec[k].v, rec[k].t]),
      onchange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
      pref: (name, fallback) => store.get('pref:' + name) ?? fallback,
      setPref: (name, value) => store.set('pref:' + name, value),

      // --- sync ---
      changes: (limit = 400) => [...dirty].slice(0, limit).map(k => ({k, v: rec[k].v, t: rec[k].t})),
      confirm(items) {
        for (const {k, t} of items) if (rec[k]?.t === t) { dirty.delete(k); sent.add(k + '@' + t); }
        save();
      },
      merge(items, newRev) {
        const keys = [];
        for (const {k, v, t} of items) if (newer({v, t}, rec[k])) { rec[k] = {v, t}; dirty.delete(k); sent.add(k + '@' + t); keys.push(k); }
        if (newRev !== undefined) rev = Math.max(rev, newRev);
        save();
        if (keys.length) changed(keys);
        return keys;
      },
      // Attach this device to an account. What was done before signing in is kept and sent up.
      adopt(id) {
        if (owner === id) return;
        if (owner !== null) rec = {};
        owner = id; rev = 0; sent.clear();
        dirty = new Set(Object.keys(rec));
        save(true);
        changed(['*']);
      },
      clear() {
        const prefs = Object.entries(rec).filter(([k]) => k.startsWith('pref:') && k !== 'pref:name');
        rec = Object.fromEntries(prefs); dirty = new Set(Object.keys(rec)); rev = 0; owner = null; sent.clear();
        save(true);
        changed(['*']);
      },
      reload() {
        const other = read();
        if ((other.owner ?? null) !== owner) { ({rec = {}, rev = 0, owner = null} = other); dirty = new Set(other.dirty || []); changed(['*']); return; }
        store.merge(Object.entries(other.rec || {}).map(([k, r]) => ({k, ...r})));
      },
      export: () => ({format: 'bible-at-a-glance', version: 2, records: Object.fromEntries(Object.entries(rec).filter(([, r]) => r.v !== null).map(([k, r]) => [k, r.v]))}),

      // --- finished readings ---
      done: key => Boolean(rec[key]?.v),
      finish: (key, on = D.today()) => { if (!store.done(key)) store.set(key, {on}); },
      devKey: (aud, iso) => 'dev:' + aud + ':' + iso.slice(0, 4) + ':' + D.reading(iso),
      // Days with at least one finished reading: date → number of readings.
      activity: () => cached('activity', () => {
        const days = new Map();
        for (const k in rec) if (/^(dev|pd|ch):/.test(k) && D.valid(rec[k].v?.on || '')) days.set(rec[k].v.on, (days.get(rec[k].v.on) || 0) + 1);
        return days;
      }),
      streak(today = D.today()) {
        const days = [...store.activity().keys()].sort();
        let longest = 0, run = 0, before = null;
        for (const day of days) { run = before && D.diff(before, day) === 1 ? run + 1 : 1; longest = Math.max(longest, run); before = day; }
        let current = 0;
        // A streak stays alive until the end of the day after the last reading.
        let cursor = store.activity().has(today) ? today : D.add(today, -1);
        while (store.activity().has(cursor)) { current++; cursor = D.add(cursor, -1); }
        return {current, longest, total: days.length, today: store.activity().has(today)};
      },
      chaptersRead: () => cached('chapters', () => {
        const books = {};
        for (const [key] of store.list('ch:')) { const [b, c] = key.split('.'); (books[b] ??= new Set()).add(+c); }
        return books;
      }),

      // --- plans ---
      enrolment: id => store.get('en:' + id),
      enrol(id, {start = D.today(), aud} = {}) {
        const last = store.get('en:' + id);
        store.set('en:' + id, {start, run: (last?.run || 0) + 1, state: 'on', aud});
      },
      planKey: (id, run, day, item) => 'pd:' + id + ':' + run + ':' + day + ':' + item,
      updatePlan: (id, patch) => store.set('en:' + id, {...store.enrolment(id), ...patch}),
      pausePlan: (id, today = D.today()) => store.updatePlan(id, {state: 'paused', paused: today}),
      resumePlan(id, today = D.today()) {
        const en = store.enrolment(id);
        store.updatePlan(id, {state: 'on', start: D.add(en.start, Math.max(0, D.diff(en.paused || today, today))), paused: undefined});
      },
      // Move the schedule so the first unfinished day is today. Finished days stay finished.
      catchUp(plan, today = D.today()) { store.updatePlan(plan.id, {start: D.add(today, 1 - store.progress(plan, today).next)}); },
      progress(plan, today = D.today()) {
        const en = store.enrolment(plan.id);
        if (!en || en.state === 'left') return null;
        const total = plan.days.length;
        const days = plan.days.map((items, d) => items.every((_, i) => store.done(store.planKey(plan.id, en.run, d + 1, i))));
        const finished = days.filter(Boolean).length;
        const due = D.diff(en.start, en.state === 'paused' ? en.paused || today : today) + 1; // 1 on the start date, 0 or less before it
        const next = days.indexOf(false) + 1 || total;
        const behind = days.slice(0, Math.max(0, Math.min(due - 1, total))).filter(x => !x).length;
        return {...en, days, finished, total, due, next, behind, complete: finished === total, share: finished / total,
          ends: D.add(en.start, total - 1), dueDone: due >= 1 && due <= total && days[due - 1]};
      }
    };
    store.migrate = () => {
      if (store.get('pref:migrated')) return;
      const old = name => { try { return JSON.parse(storage.getItem(name)) || {}; } catch { return {}; } };
      const reader = old('bible-at-a-glance-reader-v1'), dev = old('bible-at-a-glance-devotional-v1');
      const places = {'psalm-23': 'PSA.23.', 'genesis-1': 'GEN.1.', 'john-1': 'JHN.1.'};
      for (const m of Array.isArray(reader.marks) ? reader.marks : []) if (places[m?.id]) store.set('bm:' + places[m.id] + (m.index + 1), {});
      const sizes = {Small: 1, Standard: 2, Large: 3, 'Extra large': 4}, themes = {Paper: 'paper', Night: 'night', Auto: 'auto'};
      if (sizes[reader.size]) store.setPref('size', sizes[reader.size]);
      if (themes[reader.theme]) store.setPref('theme', themes[reader.theme]);
      if (['en', 'es', 'pt', 'fr'].includes(dev.lang)) store.setPref('lang', dev.lang);
      if (['adults', 'teens', 'kids'].includes(dev.audience)) store.setPref('aud', dev.audience);
      if (dev.lang) store.setPref('welcomed', true);
      store.setPref('migrated', true);
    };
    return store;
  };
})();
