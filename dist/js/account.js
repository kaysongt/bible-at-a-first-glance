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
    try { response = await fetch('api/' + path, data ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(data)} : {}); }
    catch { throw Object.assign(new Error('network'), {code: 'network'}); }
    let result = null;
    try { result = await response.json(); } catch { /* a static host answers with a page */ }
    if (!response.ok || !result) throw Object.assign(new Error('api'), {code: result?.error || 'network', status: response.status});
    return result;
  };
  const listeners = new Set();
  const account = App.account = {
    ready: false, available: false, push: null, user: null, state: 'off',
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
  async function enter(result) {
    App.store.adopt(result.user.id);
    if (result.user.name) App.store.setPref('name', result.user.name);
    App.device({user: result.user});
    update({user: result.user, state: 'busy'});
    await account.sync();
    const {reminder} = App.device();
    if (reminder) account.remind(reminder.minute).catch(() => {}); // ties this device's reminder to the account
    return result;
  }
  account.signup = async ({email, password, name, adult}) => enter(await api('signup', {email, name, adult, secret: await secret(email, password)}));
  account.login = async ({email, password}) => enter(await api('login', {email, secret: await secret(email, password)}));
  account.recover = async ({email, password, recovery}) => enter(await api('recover', {email, recovery, secret: await secret(email, password)}));
  account.logout = async () => {
    await account.sync();
    if (App.store.pending) throw Object.assign(new Error('unsynced'), {code: 'unsynced'});
    await account.remindOff().catch(() => {});
    await api('logout', {});
    App.store.clear();
    App.device({user: null});
    update({user: null, state: 'off'});
  };
  account.remove = async password => {
    await api('delete', {secret: await secret(account.user.email, password)});
    App.store.clear();
    App.device({user: null, reminder: null});
    update({user: null, state: 'off'});
  };

  let running = null, again = false, timer;
  account.sync = () => {
    if (!account.user) return Promise.resolve();
    if (running) { again = true; return running; }
    running = (async () => {
      update({state: 'busy'});
      try {
        let more = true;
        while (more || App.store.pending || again) {
          again = false;
          const changes = App.store.changes();
          const result = await api('sync', {since: App.store.rev, changes});
          App.store.confirm(changes);
          App.store.merge(result.records, result.rev);
          more = result.more;
        }
        update({state: 'ok'});
      } catch (error) {
        update({state: error.status === 401 ? 'signin' : 'waiting'});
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
    // Show the last known account straight away; the server confirms it when there is a connection.
    const known = App.device().user;
    if (known && App.store.owner === known.id) update({user: known, state: 'waiting', available: true});
    try {
      const config = await api('config');
      update({available: config.accounts, push: config.push});
      const {user} = await api('me');
      if (user) { if (App.store.owner !== user.id) App.store.adopt(user.id); App.device({user}); update({user}); account.sync(); }
      else if (account.user) update({state: 'signin'});
    } catch { /* offline, or a host without accounts */ }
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
