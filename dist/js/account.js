'use strict';
// Accounts, sync and reminders. If the site has no server, all of this stays out of the way and reading works as before.
(() => {
  const DEVICE = 'upgrade-reader-device';
  const readDevice = () => { try { return JSON.parse(localStorage.getItem(DEVICE)) || {}; } catch { return {}; } };
  App.device = (patch) => {
    const value = {...readDevice(), ...patch};
    if (patch) { try { localStorage.setItem(DEVICE, JSON.stringify(value)); } catch { /* nothing to keep */ } }
    return value;
  };
  const api = async (path, data) => {
    let response;
    try {
      const options = {credentials: 'same-origin', cache: 'no-store'};
      if (data) Object.assign(options, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(data)});
      if ((!data || path === 'sync') && globalThis.AbortSignal?.timeout) options.signal = AbortSignal.timeout(8000);
      response = await fetch('api/' + path, options);
    }
    catch { throw Object.assign(new Error('network'), {code: 'network'}); }
    let result = null;
    try { result = await response.json(); } catch { /* a static host answers with a page */ }
    if (!response.ok || !result) throw Object.assign(new Error('api'), {code: result?.error || 'network', status: response.status});
    return result;
  };
  const listeners = new Set();
  const account = App.account = {
    ready: false, available: false, push: null, user: null, state: 'off', choices: {},
    get locked() { return this.available && (!this.user || this.state === 'signin'); },
    get needsOwner() { return Boolean(App.store.owner && App.store.pending); },
    onchange: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
  const update = patch => { Object.assign(account, patch); listeners.forEach(fn => fn()); };

  // The password is stretched here, so it never leaves the device.
  async function secret(email, password) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('bible-at-a-glance:' + email.trim().toLowerCase()), iterations: 600000}, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function attach(user, creating = false) {
    const switching = App.store.owner && App.store.owner !== user.id;
    if (switching && account.needsOwner) throw Object.assign(new Error('owner'), {code: 'owner'});
    if (switching) App.device({place: null, heard: null, reminder: null});
    App.store.adopt(user.id);
    // First-visit selections belong to the reader who signs in, never a previous owner.
    if (creating) {
      account.choices.lang ??= App.lang;
      account.choices.aud ??= App.store.pref('aud', 'adults');
    }
    for (const [key, value] of Object.entries(account.choices)) App.store.setPref(key, value);
    account.choices = {};
    App.store.setPref('name', user.name || null);
    App.store.setPref('welcomed', true);
    App.store.setPref('migrated', true);
    App.device({user, signedOut: false});
    update({user, state: 'busy'});
  }
  async function enter(result, creating = false) {
    attach(result.user, creating);
    await account.sync();
    const {reminder} = App.device();
    if (account.user && reminder) account.remind(reminder.minute).catch(() => {}); // ties this device's reminder to the account
    return result;
  }
  account.signup = async ({email, password, name, adult}) => {
    if (account.needsOwner) throw Object.assign(new Error('owner'), {code: 'owner'});
    return enter(await api('signup', {email, name, adult, secret: await secret(email, password)}), true);
  };
  const pendingOwner = () => account.needsOwner ? App.store.owner : undefined;
  account.login = async ({email, password}) => enter(await api('login', {email, pendingOwner: pendingOwner(), secret: await secret(email, password)}));
  account.recover = async ({email, password, recovery}) => enter(await api('recover', {email, recovery, pendingOwner: pendingOwner(), secret: await secret(email, password)}));
  function forgetReader() {
    clearTimeout(timer);
    App.store.clear();
    App.device({user: null, signedOut: true, place: null, heard: null, reminder: null});
    update({user: null, state: 'off'});
  }
  account.logout = async () => {
    await account.sync();
    if (App.store.pending) throw Object.assign(new Error('unsynced'), {code: 'unsynced'});
    await account.remindOff().catch(() => {});
    await api('logout', {});
    forgetReader();
  };
  account.remove = async password => {
    await api('delete', {userId: account.user.id, secret: await secret(account.user.email, password)});
    forgetReader();
  };

  let running = null, again = false, timer;
  function expire() {
    clearTimeout(timer);
    App.device({signedOut: true, user: null});
    update({user: null, state: 'signin'});
  }
  account.sync = () => {
    const reader = account.user;
    const current = () => reader && account.user === reader && App.store.owner === reader.id;
    if (!current()) return Promise.resolve();
    if (running) { again = true; return running; }
    running = (async () => {
      update({state: 'busy'});
      try {
        let more = true;
        while (current() && (more || App.store.pending || again)) {
          again = false;
          const changes = App.store.changes();
          const result = await api('sync', {userId: reader.id, since: App.store.rev, changes});
          if (!current()) return;
          App.store.confirm(changes);
          App.store.merge(result.records, result.rev);
          more = result.more;
        }
        if (current()) update({state: 'ok'});
      } catch (error) {
        if (current()) {
          if (error.status === 401) expire();
          else update({state: 'waiting'});
        }
      } finally { running = null; }
    })();
    return running;
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(account.sync, 1200); };

  account.start = async () => {
    App.store.onchange(() => { if (account.user && App.store.pending) soon(); });
    addEventListener('online', account.sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) account.sync(); else if (App.store.pending) account.sync(); });
    if (globalThis.EMBEDDED_DATA) { update({ready: true}); return; }
    // Only the server can confirm a session. A saved profile is for offline reading.
    const device = App.device();
    const known = !device.signedOut && device.user?.id === App.store.owner && device.user;
    try {
      const config = await api('config');
      App.device({accounts: config.accounts});
      update({available: config.accounts || Boolean(App.store.owner || device.signedOut), push: config.push});
      if (config.accounts) {
        const {user} = await api('me');
        if (user) { attach(user); await account.sync(); }
        else if (App.store.owner) expire();
      }
    } catch (error) {
      if (error.code === 'owner' || error.status === 401) {
        expire();
      } else if (known) {
        update({available: true, user: known, state: 'waiting'});
      } else if (device.signedOut || account.available || App.store.owner || device.accounts === true ||
          (device.accounts !== false && ![200, 404].includes(error.status))) {
        update({available: true, state: 'waiting'});
      } else if ([200, 404].includes(error.status)) App.device({accounts: false});
    }
    update({ready: true});
  };

  // --- reminders ---
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  account.reminderSupport = () => !account.push ? 'none' : ('PushManager' in window && 'serviceWorker' in navigator && 'Notification' in window) ? (Notification.permission === 'denied' ? 'blocked' : 'yes') : ios && !installed() ? 'install' : 'none';
  account.remind = async minute => {
    if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('blocked'), {code: 'blocked'});
    const registration = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(account.push.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key});
    await api('reminder', {endpoint: subscription.endpoint, minute, zone: Intl.DateTimeFormat().resolvedOptions().timeZone});
    App.device({reminder: {minute}});
    update({});
  };
  account.remindOff = async () => {
    if (!App.device().reminder) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) { await api('reminder/off', {endpoint: subscription.endpoint}); await subscription.unsubscribe(); }
    App.device({reminder: null});
    update({});
  };
  account.calendarFile = minute => {
    const pad = n => String(n).padStart(2, '0');
    const start = App.dates.today().replace(/-/g, '') + 'T' + pad(Math.floor(minute / 60)) + pad(minute % 60) + '00';
    const link = globalThis.EMBEDDED_DATA ? '' : location.href.split('#')[0];
    return new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bible at a Glance//Reader//EN', 'BEGIN:VEVENT', 'UID:daily-reading@bible-at-a-glance', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
      'DTSTART:' + start, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:' + App.t('bookName'), link && 'URL:' + link, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + App.t('bookName'), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n')], {type: 'text/calendar'});
  };
})();
