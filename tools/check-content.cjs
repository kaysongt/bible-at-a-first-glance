const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dist = path.resolve(__dirname, '../dist');
function check(file) {
  assert(fs.statSync(path.join(dist, file)).size > 0, file);
}
function readData(file, name) {
  const src = fs.readFileSync(path.join(dist,file), 'utf8').trim();
  const prefix = 'const ' + name + ' = ';
  assert(src.startsWith(prefix), file);
  return JSON.parse(src.slice(prefix.length).replace(/;$/, ''));
}
for (const file of ['index.html','style.css','sw.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png']) check(file);
for (const font of ['newsreader-opsz.woff2','newsreader-opsz-italic.woff2','manrope-wght.woff2','quicksand-700.woff2','OFL.txt','atkinson-400.woff2','atkinson-700.woff2','Atkinson-LICENSE.txt']) check('fonts/' + font);
const json = file => JSON.parse(fs.readFileSync(path.join(dist, file), 'utf8'));
const books = {};
for (const lang of ['en','es','pt','fr']) for (const group of ['adults','teens','kids']) books[lang + '-' + group] = json('data/' + lang + '-' + group + '.json');
books['en-preteens'] = json('data/en-preteens.json'); // only in English so far
check('books/365-dias-de-upgrade-adolescentes.pdf');
const headings = ['Quem sou em Cristo', 'Para refletir', 'Desafio', 'Oração', 'Declaro', 'Para ler mais'];
const numbers = text => text.match(/\d+/g) || [];
books['pt-teens'].forEach(([title, blocks], i) => {
  const source = books['en-teens'][i][1];
  const day = 'Portuguese Teens, day ' + (i+1);
  assert.equal(blocks.length,source.length,day);
  assert.deepEqual(blocks.map(b => b[0]),source.map(b => b[0]),day);
  assert.deepEqual(blocks.filter(([k])=>k==='h').map(b=>b[1]),headings,day);
  for (const j of [1,blocks.length-1]) assert.deepEqual(numbers(blocks[j][1]),numbers(source[j][1]),day);
  assert(blocks.every(([k,s]) => s.trim() && !/\[\d+\]|<\|im_|�/.test(s)),day);
  assert(!title.includes('�'),day);
});
let count = 0;
for (const group of ['adults','kids','teens','preteens']) {
  check('books/365-days-of-upgrade-' + group + '.pdf');
  check('media/upgrade-' + group + '.jpg');
  for (const lang of group === 'preteens' ? ['en'] : ['en','es','fr','pt']) {
    const key = lang + '-' + group;
    assert.equal(books[key]?.length,365,key);
    // The reader styles each section by position, so every entry must keep this shape.
    const sections = group === 'adults' ? 5 : 6;
    for (const [title,blocks] of books[key]) {
      assert(title.trim() && blocks.some(([kind]) => kind === 'v'),key);
      assert(blocks[0][0] === 'v' && blocks[1][0] === 'r', key + ' starts with verse and citation');
      assert.equal(blocks.filter(([kind]) => kind === 'h').length, sections, key + ' section count');
      count++;
    }
  }
}
assert.equal(count,4745);
const passages = readData('js/passages.js','PASSAGES');
assert.equal(passages.length,3);
for (const {id,verses,starts} of passages) {
  assert.equal(verses.length,starts.length,id);
  assert(starts.every((t,i) => Number.isFinite(t) && (i ? t > starts[i-1] : t === 0)),id);
  check('media/' + id + '.mp3');
}
const places = [...fs.readFileSync(path.join(dist, 'js/places.js'), 'utf8').matchAll(/^    \['([\w-]+)', \d/gm)].map(m => m[1]);
assert.equal(places.length, 45);
for (const id of places) for (const kind of ['', '-s', '-m']) check('media/places/' + id + kind + '.webp');
assert.equal(fs.readdirSync(path.join(dist, 'media/places')).length, places.length * 3);
let chapters = 0;
for (const lang of ['en','es','pt','fr']) {
  const files = fs.readdirSync(path.join(dist, 'bible', lang));
  assert.equal(files.length, 66, lang + ' Bible books');
  for (const f of files) for (const [i, chapter] of json('bible/' + lang + '/' + f).entries()) {
    const verses = chapter.filter(b => b[0] !== 'h').flatMap(b => b.slice(1).filter((x, j) => j % 2 === 0 && x));
    assert(verses.length && verses[0] === 1 && verses.every((v, j) => !j || v > verses[j-1]), lang + ' ' + f + ' chapter ' + (i+1));
    chapters++;
  }
}
assert.equal(chapters, 4 * 1189);
console.log('Verified four Bibles of 66 books and 1,189 chapters.');
console.log('Verified 4,745 readings, 13 editions, all Portuguese Teens sections and reference numbers, three timed passages, 45 paintings and local assets.');
