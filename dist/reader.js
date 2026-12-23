'use strict';

const $ = (id) => document.getElementById(id);
const paths = {
  mark: '<path d="M8 27V14a8 8 0 0 1 16 0v13M5 27h22M10.5 27a5.5 5.5 0 0 1 11 0M16 15v2.5m-4.2-.3 1.3 1.6m7.1-1.6-1.3 1.6"/>',
  sunrise: '<path d="M3 18h18M6 21h12M7.5 18a4.5 4.5 0 0 1 9 0M12 4.5v3.2M5.2 10.2l2 1.4m11.6-1.4-2 1.4M8 6.2l1.2 2m6.8-2-1.2 2"/>',
  book: '<path d="M3.5 5.2c3.2-.8 5.9-.3 8.5 1.4 2.6-1.7 5.3-2.2 8.5-1.4v13.6c-3.2-.7-5.9-.2-8.5 1.5-2.6-1.7-5.3-2.2-8.5-1.5zM12 6.6v13.7"/>',
  library: '<path d="M4.5 4.5h3v15h-3zm5.5 0h3v15h-3zm5.3 1 2.8-.7 3.4 14.2-2.8.7z"/>',
  bookmark: '<path d="M6.8 3.6h10.4c.5 0 .8.4.8.8v15.8l-6-3.9-6 3.9V4.4c0-.4.3-.8.8-.8z"/>',
  bookmarkFill: '<path d="M6.8 3.6h10.4c.5 0 .8.4.8.8v15.8l-6-3.9-6 3.9V4.4c0-.4.3-.8.8-.8z" fill="currentColor"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2m-16-1h2.4A1.6 1.6 0 0 1 8 14.6v3.8A1.6 1.6 0 0 1 6.4 20H5a1.5 1.5 0 0 1-1.5-1.5v-4A1.5 1.5 0 0 1 5 13zm16 0h-2.4a1.6 1.6 0 0 0-1.6 1.6v3.8a1.6 1.6 0 0 0 1.6 1.6H19a1.5 1.5 0 0 0 1.5-1.5v-4A1.5 1.5 0 0 0 19 13z"/>',
  play: '<path d="M7.5 4.9v14.2a.9.9 0 0 0 1.4.8l11-7.1a.9.9 0 0 0 0-1.6l-11-7.1a.9.9 0 0 0-1.4.8z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.2" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor" stroke="none"/>',
  replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4"/>',
  previous: '<path d="M6 5.5v13" /><path d="M18.5 6.3v11.4a.8.8 0 0 1-1.2.7L9.4 12.7a.8.8 0 0 1 0-1.4l7.9-5.7a.8.8 0 0 1 1.2.7z" fill="currentColor" stroke="none"/>',
  next: '<path d="M18 5.5v13" /><path d="M5.5 6.3v11.4a.8.8 0 0 0 1.2.7l7.9-5.7a.8.8 0 0 0 0-1.4L6.7 5.6a.8.8 0 0 0-1.2.7z" fill="currentColor" stroke="none"/>',
  close: '<path d="m6.5 6.5 11 11m0-11-11 11"/>',
  external: '<path d="M14 4h6v6m-.5-5.5L11 13M10 5H6.5A2.5 2.5 0 0 0 4 7.5v10A2.5 2.5 0 0 0 6.5 20h10a2.5 2.5 0 0 0 2.5-2.5V14"/>',
  chevronLeft: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  chevronRight: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
  download: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14"/>',
  heart: '<path d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>',
  spark: '<path d="M12 3.5c.6 4.4 2.6 6.9 7 8.5-4.4 1.6-6.4 4.1-7 8.5-.6-4.4-2.6-6.9-7-8.5 4.4-1.6 6.4-4.1 7-8.5z"/>',
  chat: '<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8.5L6 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/>',
  step: '<path d="M4.5 12h13m-5-5.5 5.5 5.5-5.5 5.5"/>',
  star: '<path d="m12 4 2.4 5 5.4.7-4 3.7 1 5.4L12 16.2l-4.8 2.6 1-5.4-4-3.7 5.4-.7z"/>',
  dove: '<path d="M4 14.5c3.5.6 6.3-.4 8.3-3.3L15 7.3a2.6 2.6 0 0 1 4.6 1.2l1.4.8-1.6.7c-.6 4.9-4.5 8.3-9.6 8.3-2.4 0-4.4-1.2-5.8-3.8zm7.3-3.6C9.6 8.4 7.4 7 4.5 6.5c.4 3.6 2.4 5.8 5.6 6.3"/>',
  voice: '<path d="M4 10v4h3l5 4V6L7 10zM15.5 9a4.2 4.2 0 0 1 0 6m2.6-8.5a7.6 7.6 0 0 1 0 11"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2m14.4 0h2M5.5 5.5l1.4 1.4m10.2 10.2 1.4 1.4m0-13-1.4 1.4M6.9 17.1l-1.4 1.4"/>',
  moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>'
};
function icon(name) {
  const viewBox = name === 'mark' ? '0 0 32 32' : '0 0 24 24';
  return '<svg viewBox="' + viewBox + '" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
}
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });

const storageKey = 'bible-at-a-glance-reader-v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { saved = {}; }
const allowedRates = [0.75, 1, 1.25, 1.5, 2];
const sizes = {Small: '1.06rem', Standard: '1.2rem', Large: '1.38rem', 'Extra large': '1.62rem'};
const sizeGlyphs = {Small: '0.82rem', Standard: '1rem', Large: '1.2rem', 'Extra large': '1.42rem'};
const themes = {Paper: 'paper', Night: 'night', Auto: 'auto'};
const themeLabels = {Paper: 'Paper', Night: 'Night', Auto: 'Match device'};
const themeIcons = {Paper: 'sun', Night: 'moon', Auto: 'auto'};
const byId = new Map(PASSAGES.map(passage => [passage.id, passage]));
const state = {
  id: byId.has(saved.id) ? saved.id : PASSAGES[0].id,
  positions: saved.positions && typeof saved.positions === 'object' ? saved.positions : {},
  marks: Array.isArray(saved.marks) ? saved.marks.filter(mark => mark && byId.has(mark.id) &&
    Number.isInteger(mark.index) && mark.index >= 0 && mark.index < byId.get(mark.id).verses.length) : [],
  size: Object.hasOwn(sizes, saved.size) ? saved.size : 'Standard',
  theme: Object.hasOwn(themes, saved.theme) ? saved.theme : 'Paper',
  speed: allowedRates.includes(saved.speed) ? saved.speed : 1
};
const audio = $('audio');
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let passage = byId.get(state.id);
let pendingSeek = null;
let activeIndex = -1;
let lastSavedSecond = -1;
let generation = 0;
let page = '';
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
function save() { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Reading works without persistent browser storage. */ } }
function position() { return pendingSeek === null ? Math.min(audio.currentTime || 0, passage.duration) : pendingSeek; }
function storePosition() { state.positions[passage.id] = position(); save(); }
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function marked(id, index) { return state.marks.some(mark => mark.id === id && mark.index === index); }
function updateMark(button, id, index) {
  const on = marked(id, index);
  button.setAttribute('aria-pressed', String(on));
  const label = (on ? 'Remove bookmark for ' : 'Bookmark ') + byId.get(id).book + ':' + (index + 1);
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = icon(on ? 'bookmarkFill' : 'bookmark');
}
function paintCount() {
  const count = state.marks.length;
  $('saved-count').textContent = count || '';
  $('saved-count').setAttribute('aria-label', count ? count + ' saved' : '');
}
function toggleMark(id, index) {
  const exists = marked(id, index);
  state.marks = state.marks.filter(mark => mark.id !== id || mark.index !== index);
  if (!exists) state.marks.unshift({id, index});
  $('notice').textContent = (exists ? 'Removed bookmark for ' : 'Bookmarked ') + byId.get(id).book + ':' + (index + 1);
  save();
  paintCount();
  if (passage.id === id) {
    const button = $('verses').children[index].querySelector('.verse-save');
    updateMark(button, id, index);
    if (!exists && !reduceMotion()) { button.classList.remove('pop'); void button.offsetWidth; button.classList.add('pop'); }
  }
  if (page === 'bookmarks') {
    renderBookmarks();
    const focusTarget = $('bookmark-list').querySelector('.mark-open, a');
    focusTarget?.focus();
  }
}
function getNextPassage() { return PASSAGES[(PASSAGES.indexOf(passage) + 1) % PASSAGES.length]; }
function mediaUrl(id, extension) {
  const path = 'media/' + id + '.' + extension;
  return window.EMBEDDED_MEDIA?.[path] || path;
}
function picture(id) { return 'url("' + mediaUrl(id, 'jpg') + '")'; }
function renderPassage() {
  $('hero-art').style.backgroundImage = picture(passage.id);
  $('hero').dataset.passage = passage.id;
  $('hero-meta').textContent = passage.testament;
  $('passage-title').textContent = passage.title;
  $('hero-reference').textContent = passage.reference + ' · ' + passage.verses.length + ' verses · ' + clock(passage.duration);
  $('text-title').textContent = passage.book;
  $('player-book').textContent = passage.book;
  $('duration').textContent = clock(passage.duration);
  $('source').href = passage.source;
  $('seek').max = passage.duration;
  $('verses').replaceChildren(...passage.verses.map((text, index) => {
    const row = make('div', 'verse-row');
    const pick = make('button', 'verse-pick');
    pick.type = 'button';
    pick.title = 'Listen from verse ' + (index + 1);
    pick.append(make('span', 'vnum', index + 1), make('span', 'vtext', text));
    pick.onclick = () => { seek(passage.starts[index]); startPlayback(); };
    const mark = make('button', 'icon-button verse-save');
    mark.type = 'button';
    updateMark(mark, passage.id, index);
    mark.onclick = () => toggleMark(passage.id, index);
    row.append(pick, mark);
    return row;
  }));
  const next = getNextPassage();
  const nextCard = $('next-passage');
  nextCard.querySelector('.next-art').style.backgroundImage = picture(next.id);
  nextCard.querySelector('small').textContent = next.reference;
  nextCard.querySelector('strong').textContent = next.title;
}
function paintPosition(autoScroll = false) {
  const time = position();
  let index = 0;
  while (index + 1 < passage.starts.length && passage.starts[index + 1] <= time + .001) index++;
  if (activeIndex !== index) {
    const old = $('verses').children[activeIndex];
    old?.classList.remove('active');
    old?.firstElementChild.removeAttribute('aria-current');
    activeIndex = index;
    const current = $('verses').children[index];
    current.classList.add('active');
    current.firstElementChild.setAttribute('aria-current', 'true');
    if (autoScroll && !audio.paused && page === 'reader' && !$('settings').open) {
      const rect = current.getBoundingClientRect();
      const dockTop = document.querySelector('.player').getBoundingClientRect().top;
      if (rect.bottom > dockTop - 16 || rect.top < 72) current.scrollIntoView({block:'center', behavior:reduceMotion() ? 'instant' : 'smooth'});
    }
  }
  $('verse-counter').textContent = 'Verse ' + (index + 1) + ' of ' + passage.verses.length;
  $('prev').disabled = index === 0;
  $('next').disabled = index === passage.verses.length - 1;
  $('elapsed').textContent = clock(time);
  $('seek').value = time;
  $('seek').setAttribute('aria-valuetext', clock(time) + ' of ' + clock(passage.duration));
  $('seek').style.setProperty('--progress', (100 * time / passage.duration) + '%');
}
function paintPlay() {
  const playing = !audio.paused && !audio.ended;
  const finished = position() >= passage.duration - .15;
  const label = playing ? 'Pause narration' : finished ? 'Replay passage' : position() > .5 ? 'Resume narration' : 'Listen to passage';
  const heroLabel = playing ? 'Pause' : finished ? 'Listen again' : position() > .5 ? 'Resume · ' + clock(position()) : 'Listen · ' + clock(passage.duration);
  $('hero-play').innerHTML = icon(playing ? 'pause' : finished ? 'replay' : 'play') + '<span>' + heroLabel + '</span>';
  $('hero-play').setAttribute('aria-label', label);
  $('play').innerHTML = icon(playing ? 'pause' : 'play');
  $('play').setAttribute('aria-label', label);
  $('reader').classList.toggle('is-playing', playing);
}
function loadPassage(id, time) {
  if (audio.getAttribute('src')) storePosition();
  audio.pause();
  generation++;
  passage = byId.get(id);
  state.id = id;
  const resume = time ?? state.positions[id];
  pendingSeek = Math.min(Math.max(0, Number(resume) || 0), passage.duration);
  activeIndex = -1;
  lastSavedSecond = -1;
  $('audio-error').hidden = true;
  audio.src = mediaUrl(id, 'mp3');
  audio.defaultPlaybackRate = state.speed;
  audio.playbackRate = state.speed;
  renderPassage();
  paintPosition();
  paintPlay();
  storePosition();
}
function seek(time) {
  const target = Math.min(passage.duration, Math.max(0, time));
  if (audio.readyState >= 1) { audio.currentTime = target; pendingSeek = null; }
  else pendingSeek = target;
  paintPosition();
  paintPlay();
  storePosition();
}
async function startPlayback() {
  const thisGeneration = generation;
  if (position() >= passage.duration - .15 || audio.ended) seek(0);
  $('audio-error').hidden = true;
  try { await audio.play(); }
  catch (error) {
    if (thisGeneration === generation && error.name !== 'AbortError') showAudioError();
  }
}
function showAudioError() {
  $('audio-error').textContent = 'Audio could not start. Press play to try again.';
  $('audio-error').hidden = false;
  paintPlay();
}
function togglePlayback() {
  if (!audio.paused) { audio.pause(); return; }
  if (audio.error) loadPassage(passage.id, position());
  startPlayback();
}
audio.addEventListener('loadedmetadata', () => {
  if (pendingSeek !== null) {
    const time = pendingSeek;
    pendingSeek = null;
    audio.currentTime = time;
  }
  audio.playbackRate = state.speed;
  paintPosition();
});
audio.addEventListener('timeupdate', () => {
  paintPosition(true);
  const second = Math.floor(position());
  if (!audio.paused && lastSavedSecond !== second) { lastSavedSecond = second; storePosition(); }
});
audio.addEventListener('play', paintPlay);
audio.addEventListener('pause', () => { storePosition(); paintPlay(); });
audio.addEventListener('ended', () => { storePosition(); paintPlay(); $('notice').textContent = passage.book + ' finished.'; });
audio.addEventListener('error', showAudioError);
$('hero-play').onclick = $('play').onclick = togglePlayback;
$('prev').onclick = () => seek(passage.starts[Math.max(0, activeIndex - 1)]);
$('next').onclick = () => seek(passage.starts[Math.min(activeIndex + 1, passage.verses.length - 1)]);
$('seek').oninput = event => seek(Number(event.target.value));
$('speed').value = state.speed;
$('speed').onchange = event => { state.speed = Number(event.target.value); audio.playbackRate = audio.defaultPlaybackRate = state.speed; save(); };

function openPassage(id, index) {
  const selected = byId.get(id);
  loadPassage(id, index === undefined ? undefined : selected.starts[index]);
  if (location.hash !== '#reader') location.hash = 'reader';
  else { route(); window.scrollTo(0, 0); }
  if (index !== undefined) requestAnimationFrame(() => $('verses').children[index]?.scrollIntoView({block:'center'}));
}
$('next-passage').onclick = () => openPassage(getNextPassage().id);
function renderLibrary() {
  $('library-list').replaceChildren(...PASSAGES.map(item => {
    const card = make('button', 'lib-item');
    card.type = 'button';
    const art = make('span', 'lib-art');
    art.style.backgroundImage = picture(item.id);
    const copy = make('span', 'lib-copy');
    const heard = Math.min(Number(state.positions[item.id]) || 0, item.duration);
    const done = heard >= item.duration - .15;
    const status = done ? 'Finished' : heard > .5 ? 'Resume at ' + clock(heard) : item.verses.length + ' verses · ' + clock(item.duration);
    copy.append(make('small', 'lib-kicker', item.testament + ' · ' + item.reference), make('strong', '', item.title), make('span', 'lib-status', status));
    if (heard > .5) {
      const bar = make('span', 'lib-progress');
      bar.setAttribute('aria-hidden', 'true');
      const fill = make('span');
      fill.style.width = (100 * heard / item.duration).toFixed(1) + '%';
      bar.append(fill);
      copy.append(bar);
    }
    if (item.id === passage.id) card.setAttribute('aria-current', 'true');
    const chevron = make('span', 'lib-chevron');
    chevron.innerHTML = icon('chevronRight');
    card.append(art, copy, chevron);
    card.onclick = () => openPassage(item.id);
    return card;
  }));
}
function renderBookmarks() {
  if (!state.marks.length) {
    const empty = make('div', 'empty');
    const art = make('div', 'empty-art');
    art.innerHTML = icon('bookmark');
    const link = make('a', 'pill-button', 'Open Scripture');
    link.href = '#reader';
    empty.append(art, make('h3', '', 'Nothing saved yet'), make('p', '', 'While you read, tap the ribbon beside a verse. It will wait for you here.'), link);
    $('bookmark-list').replaceChildren(empty);
    return;
  }
  const groups = new Map();
  for (const mark of state.marks) {
    if (!groups.has(mark.id)) groups.set(mark.id, []);
    groups.get(mark.id).push(mark.index);
  }
  $('bookmark-list').replaceChildren(...[...groups].map(([id, indexes]) => {
    const item = byId.get(id);
    const group = make('section', 'mark-group');
    const head = make('header', 'mark-head');
    const art = make('span', 'mark-art');
    art.style.backgroundImage = picture(id);
    const title = make('h3', '', item.book);
    head.append(art, title, make('span', 'mark-count', indexes.length + (indexes.length === 1 ? ' verse' : ' verses')));
    group.append(head);
    for (const index of indexes) {
      const row = make('div', 'mark-card');
      const open = make('button', 'mark-open');
      open.type = 'button';
      open.append(make('span', 'mark-ref', item.book + ':' + (index + 1)), make('span', 'mark-text', item.verses[index]));
      open.onclick = () => openPassage(id, index);
      const remove = make('button', 'icon-button mark-remove');
      remove.type = 'button';
      remove.innerHTML = icon('close');
      remove.setAttribute('aria-label', 'Remove bookmark for ' + item.book + ':' + (index + 1));
      remove.title = 'Remove';
      remove.onclick = () => toggleMark(id, index);
      row.append(open, remove);
      group.append(row);
    }
    return group;
  }));
}
function renderTodayLink() {
  const today = devotionalReader.today();
  $('today-link-kicker').textContent = today.kicker;
  $('today-link-title').textContent = today.title;
  $('today-link').lang = today.lang;
}
const titles = {reader:'Scripture', devotionals:'Devotional', library:'Library', bookmarks:'Saved'};
function route() {
  const hash = location.hash.slice(1);
  page = Object.hasOwn(titles, hash) ? hash : 'devotionals';
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  if (page !== 'reader') audio.pause();
  if (page !== 'devotionals') devotionalReader.stop();
  for (const key of Object.keys(titles)) $(key).hidden = key !== page;
  document.body.dataset.page = page;
  $('dev-language').closest('label').hidden = page !== 'devotionals';
  document.querySelectorAll('[data-page]').forEach(link => {
    if (link.dataset.page === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('page-title').textContent = titles[page];
  document.title = titles[page] + ' · Bible at a Glance';
  if (page === 'devotionals') devotionalReader.open();
  if (page === 'reader') renderTodayLink();
  if (page === 'bookmarks') renderBookmarks();
  if (page === 'library') renderLibrary();
}
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function applyAppearance() {
  const resolved = state.theme === 'Auto' ? (darkQuery.matches ? 'night' : 'paper') : themes[state.theme];
  document.body.dataset.theme = resolved;
  $('theme-color').content = resolved === 'night' ? '#0e1512' : '#f4eee2';
  document.documentElement.style.setProperty('--verse-size', sizes[state.size]);
  document.querySelectorAll('[data-choice]').forEach(button =>
    button.setAttribute('aria-pressed', String(state[button.dataset.choice] === button.dataset.value)));
}
darkQuery.addEventListener?.('change', () => { if (state.theme === 'Auto') applyAppearance(); });
for (const name of Object.keys(sizes)) {
  const button = make('button', 'size-choice');
  button.type = 'button';
  button.dataset.choice = 'size';
  button.dataset.value = name;
  button.setAttribute('aria-label', name + ' text');
  button.title = name;
  const glyph = make('span', 'size-glyph', 'A');
  glyph.style.fontSize = sizeGlyphs[name];
  glyph.setAttribute('aria-hidden', 'true');
  button.append(glyph);
  button.onclick = () => { state.size = name; applyAppearance(); save(); };
  $('size-choices').append(button);
}
for (const name of Object.keys(themes)) {
  const button = make('button', 'theme-choice theme-' + themes[name]);
  button.type = 'button';
  button.dataset.choice = 'theme';
  button.dataset.value = name;
  const swatch = make('span', 'swatch');
  swatch.innerHTML = icon(themeIcons[name]);
  button.append(swatch, make('span', 'theme-name', themeLabels[name]));
  button.onclick = () => { state.theme = name; applyAppearance(); save(); };
  $('theme-choices').append(button);
}
$('appearance').onclick = () => $('settings').showModal();
$('close-settings').onclick = () => $('settings').close();
$('settings').addEventListener('click', event => {
  if (event.target !== $('settings')) return;
  const rect = $('settings').getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('settings').close();
});
window.addEventListener('pagehide', storePosition);
document.addEventListener('visibilitychange', () => { if (document.hidden) storePosition(); });
window.addEventListener('hashchange', () => { route(); if (location.hash !== '#reader') window.scrollTo(0, 0); });
window.addEventListener('scroll', () => { document.body.classList.toggle('scrolled', window.scrollY > 8); }, {passive: true});
paintCount();
applyAppearance();
loadPassage(state.id);
route();
