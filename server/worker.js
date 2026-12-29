// Accounts, sync and daily reminders for the reader. Runs on Cloudflare Workers with one D1 database.
// The reader itself is served from ../dist as static files and works without this server.
const enc = new TextEncoder();
const DAY = 864e5;
const SESSION = 180 * DAY; // inactivity window, renewed at most once a day
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const b64url = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const random = n => crypto.getRandomValues(new Uint8Array(n));
const sha = async text => b64url(await crypto.subtle.digest('SHA-256', enc.encode(text)));

class Problem extends Error { constructor(status, code) { super(code); this.status = status; } }
const fail = (status, code) => { throw new Problem(status, code); };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store', ...headers}});

// The browser already ran 600,000 rounds of PBKDF2 on the password, so the password itself never reaches this server.
// This second, salted pass means a copy of the database cannot be used to sign in.
async function stretch(secret, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return b64url(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: 5000}, key, 256));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const recoveryCode = () => {
  const letters = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // no look-alikes
  let out = '';
  while (out.length < 20) for (const n of random(32)) if (n < 240 && out.length < 20) out += letters[n % 30];
  return out.match(/.{5}/g).join('-');
};
const cleanRecovery = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function body(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) fail(415, 'json');
  const text = await request.text();
  if (text.length > 1_000_000) fail(413, 'large');
  let data;
  try { data = JSON.parse(text); } catch { fail(400, 'json'); }
  return data && typeof data === 'object' ? data : fail(400, 'json');
}
const cleanEmail = value => {
  const email = String(value || '').trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : fail(400, 'email');
};
const cleanSecret = value => (/^[A-Za-z0-9_-]{43}$/.test(value || '') ? value : fail(400, 'password'));
const cleanName = value => String(value || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);

// Counts tries per bucket; at the limit the bucket is closed until the window ends.
async function limit(db, bucket, max, windowMs, now) {
  const key = await sha(bucket);
  const row = await db.prepare(`INSERT INTO attempts (bucket, count, until) VALUES (?1, 1, ?2)
    ON CONFLICT(bucket) DO UPDATE SET count = CASE WHEN until < ?3 THEN 1 ELSE count + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END
    RETURNING count`).bind(key, now + windowMs, now).first();
  if (row.count > max) fail(429, 'slow');
  return () => db.prepare('DELETE FROM attempts WHERE bucket = ?').bind(key).run();
}
const cookie = (token, age) => `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
async function openSession(db, user, now) {
  const token = b64url(random(32));
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
    db.prepare('INSERT INTO sessions (token, user, expires) VALUES (?, ?, ?)').bind(await sha(token), user, now + SESSION)
  ]);
  return {'set-cookie': cookie(token, SESSION / 1000)};
}
const sessionToken = request => (request.headers.get('cookie') || '').match(/(?:^|;\s*)session=([A-Za-z0-9_-]{43})/)?.[1];
async function currentUser(request, db, now) {
  const token = sessionToken(request);
  if (!token) return null;
  return db.prepare('SELECT users.*, sessions.expires AS sessionExpires FROM sessions JOIN users ON users.id = sessions.user WHERE token = ? AND expires > ?').bind(await sha(token), now).first();
}
// Reopen and sync refresh the same persistent cookie. Compare the old expiry so
// concurrent requests cannot undo a renewal or bring back a revoked session.
async function renewSession({request, db, user, now}) {
  if (!user || user.sessionExpires > now + SESSION - DAY) return {};
  const token = sessionToken(request);
  const result = await db.prepare('UPDATE sessions SET expires = ? WHERE token = ? AND expires = ?')
    .bind(now + SESSION, await sha(token), user.sessionExpires).run();
  return result.meta.changes ? {'set-cookie': cookie(token, SESSION / 1000)} : {};
}
function requireReader(user, data) {
  // Older clients omit userId. A stale tab must never sync with another reader's cookie.
  if (!user || ('userId' in data && data.userId !== user.id)) fail(401, 'signin');
}
const face = user => ({id: user.id, email: user.email, name: user.name});

const KEY = /^(?:(?:dev|pd|en|ch|hl|bm|nt):[A-Za-z0-9.:_-]{1,80}|pref:[a-z]{1,20})$/;
function cleanChange(c, now) {
  if (!c || typeof c.k !== 'string' || !KEY.test(c.k) || !Number.isSafeInteger(c.t) || c.t < 0) fail(400, 'record');
  const v = JSON.stringify(c.v ?? null);
  if (v.length > 12000) fail(400, 'record');
  return {k: c.k, v, t: Math.min(c.t, now + 3e5)}; // a device with a fast clock cannot win for ever
}

// --- reminders ---
// Only the browser makers' own push services are ever contacted.
const PUSH_HOST = /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
const pushUrl = value => { try { const u = new URL(value); return u.protocol === 'https:' && !u.port && PUSH_HOST.test(u.hostname) && value.length < 1000 ? u.href : fail(400, 'endpoint'); } catch { return fail(400, 'endpoint'); } };
const parts = (time, zone) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(time).map(p => [p.type, p.value]));
export const localDate = (time, zone) => { const p = parts(time, zone); return `${p.year}-${p.month}-${p.day}`; };
// The next moment after `now` when a clock in `zone` shows `minute` minutes past midnight, across daylight-saving changes.
export function nextTime(minute, zone, now) {
  for (let day = 0; day < 3; day++) {
    const date = localDate(now + day * DAY, zone);
    const wanted = Date.parse(date + 'T00:00:00Z') + minute * 6e4;
    let guess = wanted;
    for (let i = 0; i < 3; i++) {
      const p = parts(guess, zone);
      guess += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    }
    if (guess > now) return guess;
  }
  return now + DAY;
}
export async function vapid(endpoint, env, now) {
  const pub = unb64(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey('jwk', {kty: 'EC', crv: 'P-256', x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)), d: env.VAPID_PRIVATE_KEY}, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const claim = [{typ: 'JWT', alg: 'ES256'}, {aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: env.VAPID_SUBJECT}].map(x => b64url(enc.encode(JSON.stringify(x)))).join('.');
  const signature = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, enc.encode(claim));
  return `vapid t=${claim}.${b64url(signature)}, k=${env.VAPID_PUBLIC_KEY}`;
}
// Sends an empty push. The device itself writes the message, so reading habits never pass through a push service.
export async function sendDue(env, now = Date.now(), send = fetch) {
  const db = env.DB;
  const {results} = await db.prepare('SELECT * FROM reminders WHERE next <= ? ORDER BY next LIMIT 40').bind(now).all();
  let sent = 0;
  for (const r of results) {
    const next = nextTime(r.minute, r.zone, now);
    // Claim the row first, so an overlapping run cannot send it twice.
    const claimed = await db.prepare('UPDATE reminders SET next = ? WHERE endpoint = ? AND next = ?').bind(next, r.endpoint, r.next).run();
    if (!claimed.meta.changes || now - r.next > 3 * 36e5) continue; // too late to be useful today
    if (r.user) {
      const read = await db.prepare("SELECT 1 FROM records WHERE user = ? AND (k LIKE 'dev:%' OR k LIKE 'pd:%' OR k LIKE 'ch:%') AND json_extract(v, '$.on') = ? LIMIT 1").bind(r.user, localDate(now, r.zone)).first();
      if (read) continue;
    }
    let status = 0;
    try { status = (await send(r.endpoint, {method: 'POST', headers: {authorization: await vapid(r.endpoint, env, now), ttl: '14400', urgency: 'normal', topic: 'daily'}})).status; } catch { /* counted below */ }
    if (status >= 200 && status < 300) { sent++; if (r.failures) await db.prepare('UPDATE reminders SET failures = 0 WHERE endpoint = ?').bind(r.endpoint).run(); }
    else if (status === 404 || status === 410 || r.failures >= 9) await db.prepare('DELETE FROM reminders WHERE endpoint = ?').bind(r.endpoint).run();
    else await db.prepare('UPDATE reminders SET failures = failures + 1 WHERE endpoint = ?').bind(r.endpoint).run();
  }
  return sent;
}

const routes = {
  'GET /api/config': async ({env}) => json({accounts: Boolean(env.DB), push: env.VAPID_PRIVATE_KEY ? env.VAPID_PUBLIC_KEY : null}),
  'GET /api/me': async ctx => json({user: ctx.user ? face(ctx.user) : null}, 200, await renewSession(ctx)),

  async 'POST /api/signup'({db, data, now, ip}) {
    await limit(db, 'signup ' + ip, 10, 36e5, now);
    const email = cleanEmail(data.email), secret = cleanSecret(data.secret);
    if (data.adult !== true) fail(400, 'adult');
    const user = {id: b64url(random(16)), email, name: cleanName(data.name)};
    if (!user.name) fail(400, 'name');
    const salt = b64url(random(16)), recovery = recoveryCode();
    try {
      await db.prepare('INSERT INTO users (id, email, name, salt, hash, recovery, created) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(user.id, email, user.name, salt, await stretch(secret, salt), await sha(cleanRecovery(recovery)), now).run();
    } catch (error) {
      if (/UNIQUE/i.test(String(error.message) + String(error.cause?.message))) fail(409, 'taken');
      throw error;
    }
    return json({user, recovery}, 200, await openSession(db, user.id, now));
  },
  async 'POST /api/login'({db, data, now, ip}) {
    const email = cleanEmail(data.email), secret = cleanSecret(data.secret);
    await limit(db, 'login ip ' + ip, 60, 9e5, now);
    const reset = await limit(db, 'login ' + email + ' ' + ip, 8, 9e5, now);
    const user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    const hash = await stretch(secret, user?.salt || 'AAAAAAAAAAAAAAAAAAAAAA'); // same work for unknown addresses
    if (!user || !same(hash, user.hash)) fail(401, 'wrong');
    if (data.pendingOwner && user.id !== data.pendingOwner) fail(409, 'owner');
    await reset();
    return json({user: face(user)}, 200, await openSession(db, user.id, now));
  },
  async 'POST /api/recover'({db, data, now, ip}) {
    const email = cleanEmail(data.email), secret = cleanSecret(data.secret);
    await limit(db, 'recover ' + ip, 10, 36e5, now);
    const user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    const given = await sha(cleanRecovery(data.recovery));
    if (!user || !same(given, user.recovery)) fail(401, 'code');
    if (data.pendingOwner && user.id !== data.pendingOwner) fail(409, 'owner');
    const salt = b64url(random(16)), recovery = recoveryCode();
    await db.batch([
      db.prepare('UPDATE users SET salt = ?, hash = ?, recovery = ? WHERE id = ?').bind(salt, await stretch(secret, salt), await sha(cleanRecovery(recovery)), user.id),
      db.prepare('DELETE FROM sessions WHERE user = ?').bind(user.id)
    ]);
    return json({user: face(user), recovery}, 200, await openSession(db, user.id, now));
  },
  async 'POST /api/logout'({db, request}) {
    const token = sessionToken(request);
    if (token) await db.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha(token)).run();
    return json({ok: true}, 200, {'set-cookie': cookie('', 0)});
  },
  async 'POST /api/delete'({db, user, data, now, ip}) {
    requireReader(user, data);
    await limit(db, 'delete ' + user.id + ip, 8, 9e5, now);
    if (!same(await stretch(cleanSecret(data.secret), user.salt), user.hash)) fail(401, 'wrong');
    await db.batch(['records', 'sessions', 'reminders'].map(t => db.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(user.id))
      .concat(db.prepare('DELETE FROM users WHERE id = ?').bind(user.id)));
    return json({ok: true}, 200, {'set-cookie': cookie('', 0)});
  },

  // Send changes, get everything newer than `since`. Safe to repeat: the newest write for each key wins.
  async 'POST /api/sync'(ctx) {
    const {db, user, data, now} = ctx;
    requireReader(user, data);
    const since = Number.isSafeInteger(data.since) && data.since >= 0 ? data.since : 0;
    const changes = (Array.isArray(data.changes) ? data.changes : []).slice(0, 400).map(c => cleanChange(c, now));
    if (changes.length) {
      if (user.rev % 50 === 49) { // now and then, so that counting stays cheap
        const {count} = await db.prepare('SELECT COUNT(*) AS count FROM records WHERE user = ?').bind(user.id).first();
        if (count > 60000) fail(413, 'full');
      }
      // One transaction: the revision goes up and every record in this batch carries it.
      await db.batch([
        db.prepare('UPDATE users SET rev = rev + 1 WHERE id = ?').bind(user.id),
        db.prepare(`INSERT INTO records (user, k, v, t, rev)
          SELECT ?1, json_extract(value, '$.k'), json_extract(value, '$.v'), json_extract(value, '$.t'), (SELECT rev FROM users WHERE id = ?1) FROM json_each(?2) WHERE true
          ON CONFLICT(user, k) DO UPDATE SET v = excluded.v, t = excluded.t, rev = excluded.rev
          WHERE excluded.t > records.t OR (excluded.t = records.t AND excluded.v > records.v)`).bind(user.id, JSON.stringify(changes))
      ]);
    }
    const {results} = await db.prepare('SELECT k, v, t, rev FROM records WHERE user = ? AND rev > ? ORDER BY rev, k LIMIT 5001').bind(user.id, since).all();
    let rows = results, more = false;
    if (rows.length > 5000) { // stop at a whole revision, unless one revision fills the page
      more = true;
      const cut = rows.filter(r => r.rev < rows[5000].rev);
      rows = cut.length ? cut : rows.slice(0, 5000);
    }
    const rev = rows.length ? rows.at(-1).rev : since;
    return json({rev, more, records: rows.map(r => ({k: r.k, v: JSON.parse(r.v), t: r.t}))}, 200, await renewSession(ctx));
  },

  async 'POST /api/reminder'({db, user, data, now, ip, env}) {
    if (!env.VAPID_PRIVATE_KEY) fail(404, 'push');
    await limit(db, 'reminder ' + ip, 40, 36e5, now);
    const endpoint = pushUrl(data.endpoint);
    if (!Number.isInteger(data.minute) || data.minute < 0 || data.minute > 1439) fail(400, 'time');
    let next;
    try { next = nextTime(data.minute, String(data.zone), now); } catch { fail(400, 'zone'); }
    await db.prepare(`INSERT INTO reminders (endpoint, user, minute, zone, next) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(endpoint) DO UPDATE SET user = ?2, minute = ?3, zone = ?4, next = ?5, failures = 0`).bind(endpoint, user?.id ?? null, data.minute, String(data.zone), next).run();
    return json({next});
  },
  async 'POST /api/reminder/off'({db, data}) {
    await db.prepare('DELETE FROM reminders WHERE endpoint = ?').bind(pushUrl(data.endpoint)).run();
    return json({ok: true});
  }
};

export async function handle(request, env, now = Date.now()) {
  const url = new URL(request.url);
  try {
    const route = routes[request.method + ' ' + url.pathname] || fail(404, 'missing');
    const context = {request, env, db: env.DB, now, ip: request.headers.get('cf-connecting-ip') || 'local'};
    if (request.method === 'POST') {
      // Browsers always send Origin on a cross-site POST, so another site cannot act for a signed-in reader.
      const origin = request.headers.get('origin');
      if (origin && origin !== url.origin) fail(403, 'origin');
      context.data = await body(request);
    }
    if (env.DB) context.user = await currentUser(request, env.DB, now);
    else if (url.pathname !== '/api/config') fail(503, 'offline');
    return await route(context);
  } catch (error) {
    if (error instanceof Problem) return json({error: error.message}, error.status);
    console.error(error.stack);
    return json({error: 'server'}, 500);
  }
}
export default {
  fetch: (request, env) => new URL(request.url).pathname.startsWith('/api/') ? handle(request, env) : env.ASSETS.fetch(request),
  scheduled: (event, env, ctx) => { if (env.VAPID_PRIVATE_KEY) ctx.waitUntil(sendDue(env)); }
};
