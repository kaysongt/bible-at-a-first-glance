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
for (const file of ['index.html','style.css','devotionals.js','reader.js']) check(file);
for (const font of ['fraunces-opsz.woff2','fraunces-opsz-italic.woff2','manrope-wght.woff2','quicksand-700.woff2','OFL.txt']) check('fonts/' + font);
const books = readData('devotional-data.js','DEVOTIONAL_BOOKS');
const ptScript = fs.readFileSync(path.join(dist, 'pt-teens.js'), 'utf8').trim();
const assignment = 'DEVOTIONAL_BOOKS["pt-teens"] = ';
assert(ptScript.startsWith(assignment));
books['pt-teens'] = JSON.parse(ptScript.slice(assignment.length).replace(/;$/, ''));
check('books/365-dias-de-upgrade-adolescentes.pdf');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
assert(/src="devotional-data\.js"[\s\S]+src="pt-teens\.js"[\s\S]+src="devotionals\.js"/.test(html));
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
for (const group of ['adults','kids','teens']) {
  check('books/365-days-of-upgrade-' + group + '.pdf');
  check('media/upgrade-' + group + '.jpg');
  for (const lang of ['en','es','fr','pt']) {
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
assert.equal(count,4380);
const passages = readData('passages.js','PASSAGES');
assert.equal(passages.length,3);
for (const {id,verses,starts} of passages) {
  assert.equal(verses.length,starts.length,id);
  assert(starts.every((t,i) => Number.isFinite(t) && (i ? t > starts[i-1] : t === 0)),id);
  for (const ext of ['mp3','jpg']) check('media/' + id + '.' + ext);
}
console.log('Verified 4,380 readings, 12 editions, all Portuguese Teens sections and reference numbers, three timed passages and local assets.');
