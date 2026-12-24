// Writes the list and fingerprint of the app's own files into dist/sw.js, so an update reaches people who have the app installed.
// Run after changing anything in dist/ outside data, bible, media and books. `--check` only reports.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dist = path.resolve(__dirname, '../dist');
const files = ['index.html', 'style.css', 'manifest.webmanifest', ...['js', 'fonts', 'icons'].flatMap(d => fs.readdirSync(path.join(dist, d)).filter(f => !/\.txt$|^share\.jpg$/.test(f)).map(f => d + '/' + f))].sort();
const sw = path.join(dist, 'sw.js');
const before = fs.readFileSync(sw, 'utf8');
const plain = before.replace(/^const VERSION = .*$/m, "const VERSION = '';").replace(/^const SHELL = .*$/m, 'const SHELL = [];');
const hash = crypto.createHash('sha256').update(plain);
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(dist, f)));
const after = plain.replace("const VERSION = '';", `const VERSION = '${hash.digest('hex').slice(0, 12)}';`)
  .replace('const SHELL = [];', `const SHELL = ${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])};`);
if (process.argv.includes('--check')) {
  if (after !== before) { console.error('dist/sw.js is out of date. Run: node tools/stamp.cjs'); process.exit(1); }
  console.log('Offline list is up to date.');
} else { fs.writeFileSync(sw, after); console.log(files.length + ' files stamped'); }
