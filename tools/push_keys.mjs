// Makes the key pair that signs daily reminders. Run once: node tools/push_keys.mjs https://your-site
// It writes .dev.vars, which git ignores. Send the same three values to Cloudflare with `npx wrangler secret bulk .dev.vars`.
import fs from 'node:fs';
const site = process.argv[2];
if (!/^(https:\/\/|mailto:)/.test(site || '')) { console.error('Give your site address, for example: node tools/push_keys.mjs https://reader.example.com'); process.exit(1); }
const file = new URL('../.dev.vars', import.meta.url);
if (fs.existsSync(file)) { console.error('.dev.vars already exists. New keys would switch off every reminder people have set, so nothing was changed.'); process.exit(1); }
const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
const pub = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const {d} = await crypto.subtle.exportKey('jwk', pair.privateKey);
fs.writeFileSync(file, `VAPID_PUBLIC_KEY=${pub}\nVAPID_PRIVATE_KEY=${d}\nVAPID_SUBJECT=${site}\n`, {mode: 0o600});
console.log('Keys written to .dev.vars. Keep that file private.');
