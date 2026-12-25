'use strict';
// One thing at a time: the day's reading as a few full-screen cards over its painting. The light grows with each card
// and fills the picture when the reading is marked as read.
(() => {
  const {el, t, glyph} = App;
  const words = s => s.split(/\s+/).length;
  // Turns a reading into cards. Short paragraphs share a card, so each holds a thought and not a page.
  App.guideSteps = (blocks, roles, limit = 46) => {
    const steps = [], total = blocks.filter(b => b[0] === 'h').length;
    let part = {role: 'reflection', title: ''}, group = null, n = 0, further = '';
    const flush = () => { if (group) steps.push(group); group = null; };
    blocks.forEach(([kind, text]) => {
      if (kind === 'v') { flush(); steps.push({role: 'verse', lines: [text], ref: ''}); }
      else if (kind === 'r') { const verse = steps.findLast(s => s.role === 'verse'); if (verse) verse.ref ||= text; }
      else if (kind === 'h') { flush(); n++; part = {role: n === total ? 'further' : roles[n - 1] || 'thought', title: text}; }
      else if (part.role === 'further') further += (further ? ' ' : '') + text;
      else {
        if (group && words(group.lines.join(' ')) + words(text) > limit) flush();
        group ||= {role: part.role, title: part.title, lines: []};
        group.lines.push(text);
      }
    });
    flush();
    return {steps, further};
  };

  App.openGuide = ({title, steps, further, lang, place, keys, icons, tidy, after, share}) => {
    const count = steps.length + 1, L = App.langIndex();
    let at = -1, listening = false;
    App.speaker.stop();
    const picture = App.picture(place, {rise: 0.25, live: true});
    const bars = el('div.guide-bars', {aria: {hidden: 'true'}}, Array.from({length: count}, () => el('i')));
    const stage = el('div.guide-stage'), done = () => keys.every(k => App.store.done(k));
    const back = el('button.guide-back', {type: 'button', aria: {label: t('back')}, onclick: () => go(at - 1), html: App.icon('left')});
    const next = el('button.button.light', {type: 'button', onclick: () => go(at + 1)});
    const listen = el('button.guide-icon', {type: 'button', onclick: () => { listening = !listening; if (listening) speak(); else App.speaker.stop(); paintListen(); }});
    const paintListen = () => { listen.innerHTML = App.icon(listening ? 'stop' : 'listen'); listen.setAttribute('aria-label', t(listening ? 'stop' : 'listen')); };
    const speak = () => {
      const nodes = [...stage.querySelectorAll('.step:not(.gone) .say')];
      if (!nodes.length) { listening = false; paintListen(); return; }
      App.speaker.read(nodes, lang, on => {
        if (on || !listening) return;
        if (App.speaker.finished && at < count - 1) setTimeout(() => { if (listening && box.open) go(at + 1); }, 500); else { listening = false; paintListen(); }
      });
    };
    const last = () => {
      const card = el('div.step-inner');
      const paint = () => {
        const s = App.store.streak(), read = done();
        card.replaceChildren(...[el('h2.step-title', {tabIndex: -1}, t(read ? 'doneTitle' : 'finishOther')),
          el('p.step-note', null, read ? (s.current > 1 ? t('streakLine', {n: s.current}) : t('streakOne')) : t('finishHint')),
          read && el('p.step-place', null, glyph('pin'), el('span', null, el('strong', null, place.name[L]), el('br'), place.line[L])),
          read && further && el('p.step-further', null, /^[^\d:]{3,24}: /.test(further) ? '' : t('furtherReading') + ': ', App.linkRefs(further, lang).map(x => { if (x.nodeType) x.onclick = () => box.close(); return x; })),
          el('div.row', null, read ? [el('button.button.light', {type: 'button', onclick: () => { box.close(); after?.(); }}, t('close')), el('button.button.glass', {type: 'button', onclick: () => { box.close(); share(); }}, glyph('share'), t('share'))]
            : el('button.button.light', {type: 'button', onclick: () => { keys.forEach(k => App.store.finish(k)); if (App.store.full) App.say(t('deviceFull')); paint(); light(); card.querySelector('h2').focus(); }}, glyph('check'), t('markRead')))].filter(Boolean));
        card.classList.toggle('is-done', read);
      };
      paint();
      return card;
    };
    const card = s => el('div.step-inner', {lang},
      s.role === 'verse' ? '' : s.title && el('h2.step-label', {tabIndex: -1}, glyph(icons[s.role] || 'spark'), el('span', null, tidy(s.title))),
      s.lines.map(x => el((s.role === 'verse' ? 'blockquote' : 'p') + '.say', null, x)), s.ref && el('p.step-ref', null, s.ref));
    const light = () => picture.rise(done() ? 1 : 0.25 + 0.25 * Math.max(0, at) / (count - 1));
    function go(to) {
      if (to < 0 || to >= count || to === at) return;
      const forward = to > at, s = steps[to], old = stage.querySelector('.step:not(.gone)');
      App.speaker.stop();
      if (old) { old.classList.add('gone', forward ? 'to-left' : 'to-right'); if (App.calm()) old.remove(); else { old.setAttribute('aria-hidden', 'true'); old.inert = true; setTimeout(() => old.remove(), 420); } }
      at = to;
      const step = el('section.step' + (old ? (forward ? '.from-right' : '.from-left') : '.first'), {tabIndex: -1, data: {role: s ? s.role : 'last'}, aria: {label: t('stepOf', {n: at + 1, total: count})}}, s ? card(s) : last());
      if (s) step.style.setProperty('--fit', s.role === 'verse' ? (words(s.lines[0]) > 60 ? 0.74 : words(s.lines[0]) > 34 ? 0.86 : 1) : 1);
      stage.append(step); step.scrollTop = 0;
      [...bars.children].forEach((b, i) => b.classList.toggle('on', i <= at));
      back.disabled = at === 0; next.hidden = at === count - 1;
      next.replaceChildren(t('next'), glyph('right'));
      picture.camera.zoom = 1.06 + 0.2 * at / (count - 1); picture.camera.x = (at % 2 ? 0.012 : -0.012);
      light();
      step.focus({preventScroll: true});
      if (listening) setTimeout(() => { if (listening && box.open) speak(); }, 450);
    }
    let from = null;
    const box = el('dialog.guide', {aria: {label: title}, style: {'--ground': place.tones[1], '--sky': place.tones[0], '--veil': App.veil(place)},
      onkeydown: e => { if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); },
      onpointerdown: e => { from = {x: e.clientX, y: e.clientY}; },
      onpointerup: e => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; from = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && !String(getSelection())) go(at + (dx < 0 ? 1 : -1)); },
      onclose: () => { listening = false; App.speaker.stop(); picture.stop?.(); box.remove(); document.body.classList.remove('guided'); }},
      picture, el('div.guide-frame', null, bars, el('div.guide-top', null, el('span.guide-name', {lang}, title), listen, el('button.guide-icon', {type: 'button', aria: {label: t('close')}, onclick: () => box.close(), html: App.icon('close')})), stage, el('div.guide-foot', null, back, next)));
    App.leaving(() => { if (box.open) box.close(); });
    document.body.append(box); document.body.classList.add('guided');
    box.showModal(); paintListen(); go(0);
  };
})();
