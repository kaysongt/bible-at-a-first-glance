'use strict';
// Shared helpers. Every script adds to the one global, App, so the reader also works as a single exported file.
globalThis.App = globalThis.App || {};
(() => {
  const pad = n => String(n).padStart(2, '0');
  // Calendar dates are plain 'YYYY-MM-DD' strings and the maths runs in UTC, so clock changes never add or lose a day.
  const dates = {
    today: (now = new Date()) => now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()),
    utc: iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)),
    add: (iso, n) => new Date(dates.utc(iso) + n * 864e5).toISOString().slice(0, 10),
    diff: (from, to) => Math.round((dates.utc(to) - dates.utc(from)) / 864e5),
    weekday: iso => new Date(dates.utc(iso)).getUTCDay(),
    // The book has 365 readings. February 29 shares February 28.
    reading: iso => {
      const md = iso.slice(5) === '02-29' ? '02-28' : iso.slice(5);
      return dates.diff('2025-01-01', '2025-' + md);
    },
    ofReading: (index, year) => year + dates.add('2025-01-01', index).slice(4),
    valid: iso => /^\d{4}-\d\d-\d\d$/.test(iso) && dates.add(iso, 0) === iso
  };
  App.dates = dates;

  const cache = new Map();
  App.load = path => {
    if (!cache.has(path)) {
      const job = globalThis.EMBEDDED_DATA?.[path] ? Promise.resolve(globalThis.EMBEDDED_DATA[path]) :
        fetch(path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); });
      cache.set(path, job);
      job.catch(() => cache.delete(path));
    }
    return cache.get(path);
  };
  App.media = path => globalThis.EMBEDDED_MEDIA?.[path] || path;
  if (typeof document === 'undefined') return;

  App.$ = id => document.getElementById(id);
  // el('button.primary', {onclick, aria: {label}}, 'text', node, …)
  App.el = (spec, props, ...children) => {
    const [tag, ...classes] = spec.split('.');
    const node = document.createElement(tag || 'div');
    if (classes.length) node.className = classes.join(' ');
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'aria') for (const [k, v] of Object.entries(value)) { if (v !== undefined && v !== null) node.setAttribute('aria-' + k, v); }
      else if (key === 'data') Object.assign(node.dataset, value);
      else if (key === 'style') for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
      else if (key === 'html') node.innerHTML = value;
      else if (key.startsWith('on') || key === 'htmlFor' || key === 'value' && tag !== 'option' || key in node && typeof value !== 'string') node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat(3).filter(c => c !== null && c !== undefined && c !== false && c !== ''));
    return node;
  };

  const paths = {
    today: '<path d="M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 5v3.4M4.9 10.6l2.2 1.6m12-1.6-2.2 1.6M8.2 6.6l1 2.1m6.6-2.1-1 2.1"/>',
    plans: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4m7-4v4m-7.7 7.8 2.6 2.6 5-5.2"/>',
    bible: '<path d="M3.5 5.2c3.2-.8 5.9-.3 8.5 1.4 2.6-1.7 5.3-2.2 8.5-1.4v13.6c-3.2-.7-5.9-.2-8.5 1.5-2.6-1.7-5.3-2.2-8.5-1.5zM12 6.6v13.7"/>',
    you: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    bookmark: '<path d="M6.8 3.6h10.4c.5 0 .8.4.8.8v15.8l-6-3.9-6 3.9V4.4c0-.4.3-.8.8-.8z"/>',
    play: '<path d="M7.5 4.9v14.2a.9.9 0 0 0 1.4.8l11-7.1a.9.9 0 0 0 0-1.6l-11-7.1a.9.9 0 0 0-1.4.8z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.2" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor" stroke="none"/>',
    listen: '<path d="M4 10v4h3l5 4V6L7 10zM15.5 9a4.2 4.2 0 0 1 0 6m2.6-8.5a7.6 7.6 0 0 1 0 11"/>',
    share: '<path d="M12 15V3.8m-4 3.7 4-4 4 4M6 11.5H5v8.7h14v-8.7h-1"/>',
    check: '<path d="m5 12.8 4.4 4.4L19.2 7"/>',
    close: '<path d="m6.5 6.5 11 11m0-11-11 11"/>',
    left: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    right: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
    down: '<path d="m6 9.5 6 6 6-6"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
    download: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14"/>',
    note: '<path d="M5 19.5 6 15 16.2 4.8a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18zM14.5 6.5l3 3"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
    heart: '<path d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>',
    spark: '<path d="M12 3.5c.6 4.4 2.6 6.9 7 8.5-4.4 1.6-6.4 4.1-7 8.5-.6-4.4-2.6-6.9-7-8.5 4.4-1.6 6.4-4.1 7-8.5z"/>',
    chat: '<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8.5L6 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/>',
    step: '<path d="M4.5 12h13m-5-5.5 5.5 5.5-5.5 5.5"/>',
    star: '<path d="m12 4 2.4 5 5.4.7-4 3.7 1 5.4L12 16.2l-4.8 2.6 1-5.4-4-3.7 5.4-.7z"/>',
    dove: '<path d="M4 14.5c3.5.6 6.3-.4 8.3-3.3L15 7.3a2.6 2.6 0 0 1 4.6 1.2l1.4.8-1.6.7c-.6 4.9-4.5 8.3-9.6 8.3-2.4 0-4.4-1.2-5.8-3.8zm7.3-3.6C9.6 8.4 7.4 7 4.5 6.5c.4 3.6 2.4 5.8 5.6 6.3"/>',
    voice: '<path d="M12 3.8a2.7 2.7 0 0 1 2.7 2.7v5a2.7 2.7 0 0 1-5.4 0v-5A2.7 2.7 0 0 1 12 3.8zM6 11.3a6 6 0 0 0 12 0M12 17.3v3"/>',
    cloud: '<path d="M7 18.5a4 4 0 0 1-.5-8A5.8 5.8 0 0 1 17.6 9a4.8 4.8 0 0 1-.6 9.5z"/>',
    pin: '<path d="M12 21s-6.500-6-6.500-11.200a6.500 6.500 0 0 1 13 0C18.500 15 12 21 12 21z"/><circle cx="12" cy="9.800" r="2.300"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4m7-4v4"/>'
  };
  App.icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
  App.glyph = name => App.el('span.glyph', {html: App.icon(name)});
  // The arch from the app's mark. `fill` runs from 0 (before dawn) to 1 (sun fully up).
  let archId = 0;
  App.arch = (fill = 0, extra = '') => {
    const id = 'arch' + (++archId);
    return App.el('span.arch' + extra, {style: {'--rise': fill}, aria: {hidden: 'true'}, html:
      '<svg viewBox="0 0 32 36"><clipPath id="' + id + '"><path d="M3 34V16a13 13 0 0 1 26 0v18z"/></clipPath>' +
      '<g clip-path="url(#' + id + ')"><rect class="arch-sky" width="32" height="36"/><g class="arch-sun"><circle cx="16" cy="19" r="6.5"/><path d="M16 9.5v-3M8.900 12l-2-2.200m16.200 2.200 2-2.2"/></g>' +
      '<path class="arch-hill" d="M0 27q9-5 17-1.5T32 24.500V36H0z"/></g><path class="arch-line" d="M3 34V16a13 13 0 0 1 26 0v18z"/></svg>'});
  };
  let noticeTimer;
  App.say = (text, action) => {
    clearTimeout(noticeTimer);
    const box = App.$('toast');
    box.replaceChildren(App.el('span', null, text), action ? App.el('button', {type: 'button', onclick: () => { box.classList.remove('on'); action.run(); }}, action.label) : '');
    box.classList.add('on');
    noticeTimer = setTimeout(() => box.classList.remove('on'), action ? 7000 : 3600);
  };
  App.calm = () => document.body.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  App.scrollTo = (node, block = 'center') => node.scrollIntoView({block, behavior: App.calm() ? 'instant' : 'smooth'});
  // One dialog element serves every sheet. Focus returns to the control that opened it.
  let cleanup = null;
  const tidyUp = () => { const fn = cleanup; cleanup = null; fn?.(); };
  App.sheet = (title, content, {wide = false, onclose, locked = false} = {}) => {
    const box = App.$('sheet');
    if (box.open) box.close();
    tidyUp();
    cleanup = onclose;
    const heading = App.el('h2', {id: 'sheet-title', tabIndex: -1, autofocus: true}, title);
    box.className = 'sheet' + (wide ? ' wide' : '');
    box.replaceChildren(App.el('header.sheet-head', null, heading,
      locked ? '' : App.el('button.round', {type: 'button', aria: {label: App.t('close')}, onclick: () => box.close(), html: App.icon('close')})),
      App.el('div.sheet-body', null, content));
    box.oncancel = event => { if (locked) event.preventDefault(); };
    box.onclick = event => { if (event.target === box && !locked) box.close(); };
    // The browser reports a close a moment later, when another sheet may already be open.
    box.onclose = () => { if (box.open) return; box.replaceChildren(); tidyUp(); };
    box.showModal();
    return box;
  };
  App.closeSheet = () => { if (App.$('sheet').open) App.$('sheet').close(); };
})();
