import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {handle, sendDue, nextTime, localDate} from '../server/worker.js';

// Just enough of D1's interface on top of SQLite.
function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON;' + fs.readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  const wrap = (text, args = []) => ({
    bind: (...a) => wrap(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({results: sql.prepare(text).all(...args)}),
    run: async () => ({meta: {changes: Number(sql.prepare(text).run(...args).changes)}}),
    now: () => sql.prepare(text).run(...args)
  });
  return {prepare: t => wrap(t), sql, batch: async list => { sql.exec('BEGIN'); try { list.forEach(s => s.now()); sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; } }};
}
const site = 'https://reader.example';
function client(env) {
  let jar = '';
  const call = async (path, data, {headers = {}, now} = {}) => {
    const r = await handle(new Request(site + path, {method: data ? 'POST' : 'GET', body: data && JSON.stringify(data), headers: {...(data ? {'content-type': 'application/json', origin: site} : {}), cookie: jar, ...headers}}), env, now);
    const set = r.headers.get('set-cookie'); if (set) jar = set.split(';')[0];
    return {status: r.status, set, ...(await r.json())};
  };
  return {call, get jar() { return jar; }};
}
const secret = c => c.repeat(43);
const ada = {email: 'Ada@Example.com ', name: 'Ada <b>', secret: secret('a'), adult: true};

test('sign up, sign in, sign out', async () => {
  const env = {DB: database()}, a = client(env);
  const r = await a.call('/api/signup', ada);
  assert.equal(r.status, 200); assert.equal(r.user.email, 'ada@example.com'); assert.equal(r.user.name, 'Ada b');
  assert.match(r.recovery, /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
  assert.match(r.set, /HttpOnly; Secure; SameSite=Lax/);
  assert.equal((await a.call('/api/me')).user.name, 'Ada b');
  const stored = JSON.stringify([env.DB.sql.prepare('SELECT * FROM users').all(), env.DB.sql.prepare('SELECT * FROM sessions').all()]);
  assert(!stored.includes(ada.secret) && !stored.includes(r.recovery) && !stored.includes(a.jar.split('=')[1]), 'nothing reusable is stored');
  assert.equal((await client(env).call('/api/signup', ada)).error, 'taken');
  assert.equal((await client(env).call('/api/signup', {...ada, email: 'x@y.zz', adult: false})).error, 'adult');
  assert.equal((await client(env).call('/api/signup', {...ada, email: 'x@y.zz', name: '  '})).error, 'name');
  await a.call('/api/logout', {}); assert.equal((await a.call('/api/me')).user, null);
  assert.equal((await a.call('/api/login', {...ada, secret: secret('b')})).status, 401);
  assert.equal((await a.call('/api/login', ada)).status, 200);
});
test('a returning reader can resume with just the persistent cookie, and inactivity still expires it', async () => {
  const env = {DB: database()}, a = client(env), reopened = client(env);
  const start = Date.parse('2026-01-01T09:00:00Z'), day = 864e5;
  const issued = await a.call('/api/signup', ada, {now: start});
  assert.match(issued.set, /HttpOnly; Secure; SameSite=Lax; Max-Age=15552000$/);
  const result = await reopened.call('/api/me', null, {now: start + 160 * day, headers: {cookie: a.jar}});
  assert.deepEqual(result.user, issued.user);
  assert.equal(result.set, issued.set, 'refresh browser expiry without breaking another open tab');
  const expiry = () => env.DB.sql.prepare('SELECT expires FROM sessions').get().expires;
  assert.equal(expiry(), start + 340 * day);
  assert.equal((await reopened.call('/api/sync', {userId: issued.user.id}, {now: start + 161 * day - 1})).set, null);
  assert.equal(expiry(), start + 340 * day, 'no additional session writes within one day');
  const sync = await reopened.call('/api/sync', {userId: issued.user.id}, {now: start + 200 * day});
  assert.equal(sync.status, 200);
  assert.equal(sync.set, issued.set);
  assert.equal(expiry(), start + 380 * day);
  const expired = await reopened.call('/api/me', null, {now: expiry()});
  assert.equal(expired.user, null);
  assert.equal(expired.set, null);
  assert.equal((await reopened.call('/api/sync', {}, {now: expiry() + 1})).status, 401);
});
test('signing out revokes a renewed cookie even when another tab kept a copy', async () => {
  const env = {DB: database()}, a = client(env), start = 1e12;
  await a.call('/api/signup', ada, {now: start});
  const now = start + 2 * 864e5;
  const cookie = a.jar;
  assert.ok((await a.call('/api/me', null, {now})).set);
  assert.match((await a.call('/api/logout', {}, {now})).set, /Max-Age=0$/);
  const stale = await client(env).call('/api/me', null, {now: now + 864e5, headers: {cookie}});
  assert.equal(stale.user, null);
  assert.equal(stale.set, null);
});
test('a stale reader cannot upload progress to or delete a different signed-in account', async () => {
  const env = {DB: database()}, a = client(env), b = client(env), start = 1e12;
  const {user} = await a.call('/api/signup', ada, {now: start});
  const other = await b.call('/api/signup', {...ada, email: 'other@example.com'}, {now: start});
  const now = start + 2 * 864e5;
  const sync = await b.call('/api/sync', {userId: user.id, changes: [{k: 'ch:JHN.1', v: true, t: 1}]}, {now});
  assert.equal(sync.status, 401);
  assert.equal(sync.set, null);
  assert.equal((await b.call('/api/delete', {userId: user.id, secret: ada.secret}, {now})).status, 401);
  const valid = await b.call('/api/sync', {userId: other.user.id}, {now});
  assert.deepEqual(valid.records, []);
  assert.ok(valid.set);
});
test('a different reader cannot replace the session or reset a password during offline recovery', async () => {
  const env = {DB: database()}, reader = client(env), device = client(env);
  const {recovery} = await reader.call('/api/signup', ada);
  const {user} = await device.call('/api/signup', {...ada, email: 'other@example.com'});
  const form = {...ada, pendingOwner: user.id};
  assert.equal((await device.call('/api/login', form)).error, 'owner');
  assert.equal((await device.call('/api/recover', {...form, recovery, secret: secret('b')})).error, 'owner');
  assert.equal((await device.call('/api/me')).user.id, user.id);
  assert.equal((await reader.call('/api/me')).user.email, 'ada@example.com');
  assert.equal((await reader.call('/api/login', ada)).status, 200);
});
test('guessing is slowed down', async () => {
  const env = {DB: database()}, a = client(env); await a.call('/api/signup', ada);
  const codes = []; for (let i = 0; i < 10; i++) codes.push((await a.call('/api/login', {...ada, secret: secret('z')}, {now: 1e12})).status);
  assert.deepEqual(codes.slice(7), [401, 429, 429]);
  assert.equal((await a.call('/api/login', ada, {now: 1e12 + 9e5 + 1})).status, 200, 'opens again later');
});
test('a recovery code works once and signs other devices out', async () => {
  const env = {DB: database()}, a = client(env), b = client(env); const {recovery} = await a.call('/api/signup', ada);
  const r = await b.call('/api/recover', {email: ada.email, recovery: recovery.toLowerCase(), secret: secret('n')});
  assert.equal(r.status, 200); assert.notEqual(r.recovery, recovery);
  assert.equal((await a.call('/api/me')).user, null);
  assert.equal((await b.call('/api/recover', {email: ada.email, recovery, secret: secret('m')})).status, 401);
});
test('sync: newest wins, repeats are harmless, readers are separate', async () => {
  const env = {DB: database()}, a = client(env), b = client(env), other = client(env);
  await a.call('/api/signup', ada); await b.call('/api/login', ada); await other.call('/api/signup', {...ada, email: 'o@example.com'});
  const one = {k: 'ch:JHN.1', v: {on: '2026-01-01'}, t: 10};
  let r = await a.call('/api/sync', {since: 0, changes: [one, {k: 'nt:JHN.1.1', v: {text: 'é “hi”'}, t: 20}]});
  assert.equal(r.rev, 1); assert.equal(r.records.length, 2);
  await a.call('/api/sync', {since: 0, changes: [one]});
  r = await b.call('/api/sync', {since: 0, changes: [{k: 'nt:JHN.1.1', v: {text: 'old'}, t: 5}]});
  assert.equal(r.records.find(x => x.k === 'nt:JHN.1.1').v.text, 'é “hi”');
  await b.call('/api/sync', {since: r.rev, changes: [{k: 'ch:JHN.1', v: null, t: 30}]});
  r = await a.call('/api/sync', {since: 1, changes: []});
  assert.deepEqual(r.records, [{k: 'ch:JHN.1', v: null, t: 30}]);
  assert.equal((await other.call('/api/sync', {since: 0})).records.length, 0);
  assert.equal((await client(env).call('/api/sync', {since: 0})).status, 401);
  assert.equal((await a.call('/api/sync', {changes: [{k: 'evil', v: 1, t: 1}]})).status, 400);
});
test('a long history arrives in pages without gaps', async () => {
  const env = {DB: database()}, a = client(env); await a.call('/api/signup', ada);
  for (let i = 0; i < 16; i++) await a.call('/api/sync', {since: 1e9, changes: Array.from({length: 400}, (_, j) => ({k: 'ch:X.' + (i * 400 + j), v: {on: '2026-01-01'}, t: 1}))});
  const seen = new Set(); let since = 0, more = true, pages = 0;
  while (more) { const r = await a.call('/api/sync', {since}); r.records.forEach(x => seen.add(x.k)); ({rev: since, more} = r); pages++; }
  assert.equal(seen.size, 6400); assert.equal(pages, 2);
});
test('another website cannot act for a reader', async () => {
  const env = {DB: database()}, a = client(env); await a.call('/api/signup', ada);
  assert.equal((await a.call('/api/logout', {}, {headers: {origin: 'https://evil.example'}})).status, 403);
  assert.equal((await a.call('/api/logout', {}, {headers: {'content-type': 'text/plain'}})).status, 415);
});
test('deleting an account removes everything', async () => {
  const env = {DB: database()}, a = client(env); await a.call('/api/signup', ada);
  await a.call('/api/sync', {changes: [{k: 'ch:JHN.1', v: {on: '2026-01-01'}, t: 1}]});
  assert.equal((await a.call('/api/delete', {secret: secret('q')})).status, 401);
  assert.equal((await a.call('/api/delete', {secret: ada.secret})).status, 200);
  for (const t of ['users', 'records', 'sessions', 'reminders']) assert.equal(env.DB.sql.prepare('SELECT COUNT(*) n FROM ' + t).get().n, 0, t);
});
test('reminder times follow the local clock through daylight saving', () => {
  const at = (iso, zone) => new Date(nextTime(420, zone, Date.parse(iso))).toISOString();
  assert.equal(at('2026-06-01T12:00:00Z', 'America/New_York'), '2026-06-02T11:00:00.000Z');
  assert.equal(at('2026-06-01T10:00:00Z', 'America/New_York'), '2026-06-01T11:00:00.000Z');
  assert.equal(at('2026-03-07T13:00:00Z', 'America/New_York'), '2026-03-08T11:00:00.000Z', 'clocks go forward');
  assert.equal(at('2026-10-24T12:00:00Z', 'Europe/Lisbon'), '2026-10-25T07:00:00.000Z', 'clocks go back');
  assert.equal(at('2026-06-01T23:00:00Z', 'Pacific/Auckland'), '2026-06-02T19:00:00.000Z');
  assert.equal(localDate(Date.parse('2026-06-01T23:30:00Z'), 'Asia/Tokyo'), '2026-06-02');
});
test('reminders: sent once a day, skipped after reading, dropped when gone, signed correctly', async () => {
  const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const env = {DB: database(), VAPID_PUBLIC_KEY: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'), VAPID_PRIVATE_KEY: jwk.d, VAPID_SUBJECT: site};
  const a = client(env), anon = client(env), start = Date.parse('2026-06-01T05:00:00Z');
  await a.call('/api/signup', ada);
  const push = n => 'https://fcm.googleapis.com/fcm/send/' + n;
  for (const bad of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8443/x']) assert.equal((await a.call('/api/reminder', {endpoint: bad, minute: 420, zone: 'UTC'})).status, 400, bad);
  assert.equal((await a.call('/api/reminder', {endpoint: push('x'), minute: 420, zone: 'Mars/Base'})).status, 400);
  await a.call('/api/reminder', {endpoint: push('ada'), minute: 420, zone: 'UTC'}, {now: start});
  await anon.call('/api/reminder', {endpoint: push('anon'), minute: 420, zone: 'UTC'}, {now: start});
  const calls = []; let status = 201;
  const send = async (url, options) => { calls.push([url, options]); return {status}; };
  const seven = Date.parse('2026-06-01T07:01:00Z');
  assert.equal(await sendDue(env, seven - 2 * 6e4, send), 0);
  assert.equal(await sendDue(env, seven, send), 2);
  assert.equal(await sendDue(env, seven + 3e5, send), 0, 'only once');
  const [, t, k] = calls[0][1].headers.authorization.match(/^vapid t=(.+), k=(.+)$/);
  const [h, p, s] = t.split('.'); assert.equal(k, env.VAPID_PUBLIC_KEY);
  assert(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, pair.publicKey, Buffer.from(s, 'base64url'), Buffer.from(h + '.' + p)));
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
  await a.call('/api/sync', {changes: [{k: 'dev:adults:2026:152', v: {on: '2026-06-02'}, t: 1}]});
  calls.length = 0; assert.equal(await sendDue(env, seven + 864e5, send), 1); assert.equal(calls[0][0], push('anon'));
  status = 410; await sendDue(env, seven + 2 * 864e5, send);
  assert.equal(env.DB.sql.prepare('SELECT COUNT(*) n FROM reminders').get().n, 0);
});
