// Turns openly licensed Bible sources into one small JSON file per book.
// Usage: node tools/build_bible.cjs <folder with eng-web, spa-rv1909, por-blivre .usfx.xml and fr.json>
// Sources and licences are listed in dist/bible/SOURCES.md.
// A book is an array of chapters. A chapter is an array of blocks: [type, verse, text, verse, text, …].
// Types: p paragraph, q poetry line, r indented poetry line, v one verse per line, h heading. Verse 0 continues the verse before it.
const fs = require('node:fs');
const path = require('node:path');
const src = path.resolve(process.argv[2]);
const out = path.resolve(__dirname, '../dist/bible');
const CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'"};
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : entities[e] ?? m);

function usfx(file) {
  const xml = fs.readFileSync(path.join(src, file), 'utf8');
  const books = {};
  for (const m of xml.matchAll(/<book id="(\w+)">([\s\S]*?)<\/book>/g)) {
    if (!CODES.includes(m[1])) continue;
    const body = m[2].replace(/<(f|x|rq|cl|cp|vp|k|bk)\b(?:[^>]*[^/])?>[\s\S]*?<\/\1>/g, '');
    const chapters = [];
    let blocks = null, block = null, verse = 0, fresh = false;
    const open = type => { block = [type]; blocks?.push(block); };
    const add = raw => {
      if (!blocks) return;
      const text = decode(raw).replace(/\s+/g, ' ');
      if (!block) { if (!text.trim() || !verse) return; open('p'); } // the Spanish source closes Psalm titles mid-verse
      if (!text.trim() && block.length === 1) return;
      if (block[0] === 'h') { block[1] = ((block[1] || '') + text); return; }
      if (fresh || block.length === 1) { block.push(fresh ? verse : 0, text); fresh = false; }
      else block[block.length - 1] += text;
    };
    for (const t of body.matchAll(/<(\/?)([a-z]+)\b([^>]*)>|([^<]+)/g)) {
      const [, close, tag, attrs, text] = t;
      if (text !== undefined) { add(text); continue; }
      const style = attrs.match(/sfm="([^"]+)"/)?.[1] || '';
      if (tag === 'c' && !close) { blocks = []; block = null; chapters.push(blocks); verse = 0; fresh = false; }
      else if (tag === 'v' && !close) { verse = +attrs.match(/id="(\d+)/)[1]; fresh = true; if (!block && blocks) open('p'); }
      else if (tag === 'p' || tag === 'q' || tag === 'd' || tag === 's') {
        if (close) { block = null; continue; }
        if (/^(mt|is|ip|ili)/.test(style)) { block = null; continue; }
        if (tag === 'd' || tag === 's' || style === 'ms' || style === 'sp') open('h');
        else open(tag === 'q' ? (/level="[23]"/.test(attrs) ? 'r' : 'q') : 'p');
      }
    }
    books[m[1]] = chapters;
  }
  return books;
}
function darby(file) {
  const {books} = JSON.parse(fs.readFileSync(path.join(src, file), 'utf8'));
  // Editorial brackets and note marks are removed; the words inside the brackets stay.
  const clean = s => s.replace(/[[\]*✶✝]/g, '').replace(/([’'])\s+(?=[\p{L}])/gu, '$1');
  return Object.fromEntries(books.map((b, i) => [CODES[i], b.chapters.map(c => c.verses.filter(v => v.text.trim()).map(v => ['v', v.verse, clean(v.text)]))]));
}
const tidy = chapters => chapters.map(blocks => {
  let list = blocks.map(b => b.map((x, i) => typeof x === 'string' && i ? x.replace(/\s+/g, ' ').replace(/ +([,.;:!?])/g, '$1').trim() : x))
    .filter(b => b.length > 1 && b.some((x, i) => i && typeof x === 'string' && x));
  if (list[0]?.length === 3 && list[1]?.[1] === 0 && list[0][0] === 'p' && list[1][0] === 'p') {
    list = [['h', list[0][2]], [list[1][0], list[0][1], ...list[1].slice(2)], ...list.slice(2)];
  }
  // Sources that hold a whole chapter in one paragraph are easier to read one verse per line.
  if (list.filter(b => b[0] !== 'h').length === 1) {
    list = list.flatMap(b => {
      if (b[0] !== 'p') return [b];
      const lines = [];
      for (let i = 1; i < b.length; i += 2) if (b[i + 1]) lines.push(['v', b[i], b[i + 1]]);
      return lines;
    });
  }
  return list;
});
// Every letter in a source chapter must survive into the output.
function verify(file, books) {
  const letters = t => t.replace(/[^\p{L}]/gu, '');
  const xml = fs.readFileSync(path.join(src, file), 'utf8');
  for (const m of xml.matchAll(/<book id="(\w+)">([\s\S]*?)<\/book>/g)) {
    if (!books[m[1]]) continue;
    const body = m[2].replace(/<(f|x|rq|cl|cp|vp|k|bk)\b(?:[^>]*[^/])?>[\s\S]*?<\/\1>/g, '');
    body.split(/<c id="\d+"\s*\/>/).slice(1).forEach((raw, i) => {
      const got = tidy(books[m[1]])[i].flatMap(b => b.slice(1).filter(t => typeof t === 'string')).join(' ');
      if (letters(decode(raw.replace(/<[^>]+>/g, ' '))) !== letters(got)) throw new Error(`${file}: text lost in ${m[1]} ${i + 1}`);
    });
  }
}
const sets = {en: usfx('eng-web.usfx.xml'), es: usfx('spa-rv1909.usfx.xml'), pt: usfx('por-blivre.usfx.xml'), fr: darby('fr.json')};
verify('eng-web.usfx.xml', sets.en); verify('spa-rv1909.usfx.xml', sets.es); verify('por-blivre.usfx.xml', sets.pt);
for (const [lang, books] of Object.entries(sets)) {
  fs.mkdirSync(path.join(out, lang), {recursive: true});
  let verses = 0;
  for (const code of CODES) {
    const chapters = tidy(books[code]);
    for (const c of chapters) for (const b of c) if (b[0] !== 'h') for (let i = 1; i < b.length; i += 2) if (b[i]) verses++;
    fs.writeFileSync(path.join(out, lang, code + '.json'), '[' + chapters.map(c => JSON.stringify(c)).join(',\n') + ']\n');
  }
  console.log(lang, CODES.length, 'books', CODES.reduce((n, c) => n + books[c].length, 0), 'chapters', verses, 'verses');
}
