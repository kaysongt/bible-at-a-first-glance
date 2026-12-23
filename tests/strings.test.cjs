const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const js = path.resolve(__dirname, '../dist/js');
for (const f of ['core', 'store', 'plans', 'bible', 'i18n']) (0, eval)(fs.readFileSync(path.join(js, f + '.js'), 'utf8'));
const code = fs.readdirSync(js).map(f => fs.readFileSync(path.join(js, f), 'utf8')).join('\n') + fs.readFileSync(path.join(js, '../index.html'), 'utf8');
test('every string exists in all four languages with the same blanks', () => {
  for (const [key, list] of Object.entries(App.STRINGS)) {
    assert.equal(list.length, 4, key);
    const blanks = s => (s.match(/\{\w+\}/g) || []).sort().join();
    for (const s of list) { assert(s.trim(), key); assert.equal(blanks(s), blanks(list[0]), key); }
  }
});
test('every string the app asks for is defined, and none is left over', () => {
  const quoted = new Set([...code.matchAll(/'([A-Za-z]+\d?)'|"([A-Za-z]+\d?)"/g)].map(m => m[1] || m[2]));
  for (const m of code.matchAll(/\bt\('(\w+)'/g)) assert(m[1] === 'size' || App.STRINGS[m[1]], m[1]);
  const unused = Object.keys(App.STRINGS).filter(k => !quoted.has(k) && !/^size\d$/.test(k));
  assert.deepEqual(unused, []);
});
