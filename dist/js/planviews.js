'use strict';
(() => {
  const {el, t, glyph, dates: D} = App;
  const L = () => App.langIndex();
  const status = x => x.complete ? t('planDone') : x.state === 'paused' ? t('paused') : x.due < 1 ? t('startsOn', {date: App.formatDate(x.start)}) :
    x.behind === 1 ? t('behindOne') : x.behind ? t('behindBy', {n: x.behind}) : x.finished > x.due ? t('aheadBy') : t('onTrack');
  const card = p => {
    const x = App.store.progress(p);
    return el('a.plan-card', {href: '#/plan/' + p.id}, App.scene(p.art, {rise: x ? Math.max(0.15, x.share) : 0.8, still: true}), el('span.plan-copy', null, el('strong', null, p.title[L()]),
      el('span', null, x ? t('doneCount', {n: x.finished, total: x.total}) : p.blurb[L()]), el('small', null, x ? status(x) : t('days', {n: p.days.length}))));
  };
  App.views.plans = () => {
    const mine = App.PLANS.filter(p => App.store.progress(p)).sort((a, b) => App.store.progress(a).complete - App.store.progress(b).complete);
    const node = el('div.view.column', null, el('header.page-head', null, el('h1', {tabIndex: -1}, t('plans')), el('p', null, t('plansLead'))),
      mine.length > 0 && el('section', null, el('h2', null, t('myPlans')), el('div.cards.mine', null, mine.map(card))),
      [['short', 'groupShort'], ['bible', 'groupBible'], ['theme', 'groupTheme']].map(([g, label]) => {
        const list = App.PLANS.filter(p => p.group === g && !mine.includes(p));
        return list.length > 0 && el('section', null, el('h2', null, t(label)), el('div.cards', null, list.map(card)));
      }));
    return {node, title: t('plans')};
  };
  const itemName = (item, book) => typeof item === 'number' ? book[item - 1][0] : App.refName(item.b, item.c, App.lang, item.v);

  App.views.plan = async ({plan}) => {
    const today = D.today();
    const aud = App.store.enrolment(plan.id)?.aud || App.store.pref('aud', 'adults');
    const book = plan.kind === 'dev' ? await App.edition(aud) : null;
    if (book) document.body.dataset.aud = aud;
    const scene = App.scene(plan.art, {rise: 0.7});
    const side = el('section.plan-status', {aria: {live: 'polite'}}), list = el('ol.plan-days');
    let expanded = plan.days.length <= 31;
    const paint = () => {
      const x = App.store.progress(plan);
      scene.style.setProperty('--rise', x ? 0.15 + 0.85 * x.share : 0.7);
      if (!x) {
        const date = el('input', {type: 'date', id: 'start-date', value: today, min: today});
        side.replaceChildren(
          plan.kind === 'dev' ? App.audPicker(aud, a => { App.store.setPref('aud', a); App.go(); }) : '',
          el('div.start-row', null, el('label', {htmlFor: 'start-date'}, t('startOn')), date),
          el('button.button.primary.full', {type: 'button', onclick: () => {
            const start = D.valid(date.value) && date.value > today ? date.value : today;
            App.store.enrol(plan.id, {start, aud: plan.kind === 'dev' ? aud : undefined});
            App.say(start === today ? t('planStarted') : t('planScheduled', {date: App.formatDate(start)}));
          }}, t('startPlan')));
      } else {
        const go = x.complete ? '' : el('a.button.primary.full', {href: '#/plan/' + plan.id + '/' + x.next}, glyph('bible'), t('readDay', {n: x.next}));
        side.replaceChildren(
          el('div.plan-meter', null, App.arch(x.share, '.big'), el('div', null, el('strong', null, status(x)), el('p', null, t('doneCount', {n: x.finished, total: x.total})),
            !x.complete && x.state === 'on' && el('p.hint', null, t('endsOn', {date: App.formatDate(x.ends, {day: 'numeric', month: 'long', year: 'numeric'})})))),
          x.state === 'paused' ? el('button.button.primary.full', {type: 'button', onclick: () => App.store.resumePlan(plan.id)}, t('resume')) : go,
          el('div.row', null,
            x.behind > 0 && x.state === 'on' && el('button.button.quiet', {type: 'button', onclick: () => { App.store.catchUp(plan); App.say(t('shifted', {n: x.next})); }}, t('shift')),
            !x.complete && x.state === 'on' && el('button.button.quiet', {type: 'button', onclick: () => App.store.pausePlan(plan.id)}, glyph('pause'), t('pause')),
            x.complete && el('button.button.primary', {type: 'button', onclick: () => App.store.enrol(plan.id, {aud: x.aud})}, t('again')),
            el('button.button.quiet', {type: 'button', onclick: () => {
              const before = App.store.enrolment(plan.id);
              App.store.updatePlan(plan.id, {state: 'left'});
              App.say(t('leftPlan'), {label: t('undo'), run: () => App.store.set('en:' + plan.id, before)});
            }}, t('leave'))));
      }
      const focus = x ? x.next - 1 : 0;
      const from = expanded ? 0 : Math.max(0, Math.min(focus - 2, plan.days.length - 10)), to = expanded ? plan.days.length : from + 10;
      list.replaceChildren(...plan.days.slice(from, to).map((items, i) => {
        const n = from + i + 1, done = x?.days[n - 1], due = x && x.state === 'on' && x.due === n;
        return el('li', {value: n}, el('a' + (done ? '.done' : '') + (due ? '.due-now' : ''), {href: '#/plan/' + plan.id + '/' + n}, App.arch(done ? 1 : 0), el('span', null,
          el('small', null, t('dayN', {n}) + (due ? ', ' + t('dueToday').toLowerCase() : x && x.state === 'on' && x.due >= 1 && n > x.due ? ', ' + App.formatDate(D.add(x.start, n - 1), {day: 'numeric', month: 'short'}) : '')),
          el('strong', null, items.map(it => itemName(it, book)).join(', '))), done && el('span.sr', null, t('readState')), glyph('right')));
      }));
      more.hidden = expanded;
    };
    const more = el('button.button.quiet.full', {type: 'button', onclick: () => { expanded = true; paint(); }}, t('showAll', {n: plan.days.length}));
    paint(); App.live(paint);
    const node = el('div.view', null, el('header.horizon', {style: {'--ground': App.PALETTES[plan.art][6]}}, scene, el('div.horizon-copy', null, el('a.chip', {href: '#/plans'}, glyph('left'), t('plans')),
      el('h1', {tabIndex: -1}, plan.title[L()]), el('p', null, plan.blurb[L()] + ' ' + t('days', {n: plan.days.length}) + '.'))),
      el('div.column', null, side, el('section', null, el('h2', null, t('schedule')), list, more)));
    return {node, title: plan.title[L()]};
  };

  App.views.planDay = async ({plan, day}) => {
    const items = plan.days[day - 1], en = App.store.enrolment(plan.id);
    if (items.length === 1) return App.views.planItem({plan, day, item: 0});
    const list = el('ol.plan-days');
    const paint = () => {
      const run = App.store.progress(plan)?.run;
      list.replaceChildren(...items.map((it, i) => {
        const done = run && App.store.done(App.store.planKey(plan.id, run, day, i));
        return el('li', null, el('a' + (done ? '.done' : ''), {href: '#/plan/' + plan.id + '/' + day + '/' + (i + 1)}, App.arch(done ? 1 : 0), el('span', null, el('strong', null, itemName(it))), done && el('span.sr', null, t('readState')), glyph('right')));
      }));
    };
    paint(); App.live(paint);
    const node = el('div.view', null, el('header.horizon', {style: {'--ground': App.PALETTES[plan.art][6]}}, App.scene(plan.art, {rise: 0.5}), el('div.horizon-copy', null, el('a.chip', {href: '#/plan/' + plan.id}, glyph('left'), plan.title[L()]),
      el('h1', {tabIndex: -1}, t('dayN', {n: day})), en && en.state === 'on' && el('p', null, App.capital(App.formatDate(D.add(en.start, day - 1), {weekday: 'long', day: 'numeric', month: 'long'}))))), el('div.column', null, list));
    return {node, title: t('dayN', {n: day})};
  };
  App.views.planItem = ({plan, day, item}) => {
    const ctx = {plan, day, item}, it = plan.days[day - 1][item];
    return typeof it === 'number' ? App.views.reading({ctx}) : App.views.bible({code: it.b, chapter: it.c, range: it.v, ctx});
  };
})();
