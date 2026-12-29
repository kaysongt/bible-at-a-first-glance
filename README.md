# Bible at a Glance

[Open the app](https://bible.thekti.org)

Dr. Kay Ijisesan’s *365 Days of Upgrade* for Adults, Teens and Kids, with reading plans, the whole Bible and daily tracking, in English, Spanish, Portuguese and French.

- **Today** opens on today’s reading, over a painting of a place in the Bible. *Start reading* shows it one card at a time. Mark it as read and light fills the picture.
- **Plans** has 24 plans. Start one, pause it, move it to today, or leave it.
- **Bible** has 66 books in each language, with highlights, notes, saved verses, listening and pictures to share.
- **You** shows streaks, the year, the places you have seen, saved verses, account, daily reminder and reading comfort.

## First visit and returning readers

On the hosted reader with accounts enabled, choose a language and an edition, then sign in or create an account. New accounts need a first name, email and password. Readers under 16 need a parent or guardian to set up the account. Save the recovery code somewhere private. Signing in brings earlier readings and notes from this device into the account.

On the next visit the reader checks the saved session and opens the requested page. An active reader's session lasts 180 days and renews at most once a day on a session check or sync. The session cookie is Secure, HttpOnly and SameSite=Lax. The browser keeps reading data locally for offline use. If the session expires while changes are waiting to sync, sign back in with the same account to save them. On a shared device, go online and choose **You → Sign out** when finished.

The standalone export and static deployments without the account server keep the device-only welcome flow and calendar reminders.

## KingsWord mobile app handoff

Open [Today](https://bible.thekti.org/) or [Plans](https://bible.thekti.org/#/plans) in a persistent, top-level in-app browser. Use the same browser profile every time. Enable JavaScript, local storage and first-party cookies. Keep site data when the view closes. Private browsing, clearing the cookie store or embedding the reader in a cross-site iframe can break session restoration. No credentials or session tokens belong in the link.

Before release, repeat these checks in the staging app on iPhone and Android.

1. Open Plans from the app, choose an edition, create a test account and save the recovery code. Check that Plans opens.
2. Start a plan, save a note and wait for the saved confirmation under You.
3. Close the entire KingsWord app and reopen the reader. Check that the plan and note are still there without a login prompt.
4. Sign out, reopen and verify that the reader asks for sign-in. A different account should see none of the first reader's personal data.

## Run it here

For the reader alone: `python -m http.server 8080 --directory dist`, then open http://localhost:8080.

With accounts and reminders:

```bash
npm install
npm run db:local
node tools/push_keys.mjs https://your-site.example
npm run dev
```

## Put it online

The reader, accounts and reminders deploy together to Cloudflare Workers with a D1 database. This is already set up: to publish a change, run `npx wrangler login` once, then `npm run deploy`.

To set it up again in another Cloudflare account:

1. `npx wrangler login`
2. `npx wrangler d1 create bible-at-a-glance`, then put the id it prints in `wrangler.jsonc`.
3. `npx wrangler d1 execute bible-at-a-glance --remote --file server/schema.sql`
4. `node tools/push_keys.mjs https://your-site.example` (skip this if `.dev.vars` exists)
5. `npm run deploy`
6. `npx wrangler secret bulk .dev.vars`

Keep `.dev.vars` private and backed up. New keys switch off every reminder people have set.

If the address changes, update `og:url` and `og:image` in `dist/index.html`. If the site moves to a new address, progress kept only on a device stays with the old address. People with accounts sign in and find everything.

## Change something

- Readings: `dist/data/{language}-{edition}.json`, 365 entries in calendar order.
- Interface words: `dist/js/i18n.js`, always in all four languages.
- Plans: `dist/js/plans.js`.
- Paintings: `dist/js/places.js` lists the 45 places, each with its name, verse, colours and light source. `dist/media/places` has three files for each: the painting, a small copy, and a map (`-m`) in four quarters: nearness, sky, water and plants. `dist/js/scene.js` uses the map to make the picture move. Give a changed painting a new name, because browsers keep the old one.
- After any change to the app’s own files, run `node tools/stamp.cjs` so installed copies update.
- `npm run check` verifies content and assets. `npm test` covers tracking, wording and the server. `npm run test:browser` drives the app in a browser while `npm run dev` is running.
- `python tools/teens_pdf.py` rebuilds the Portuguese Teens PDF (needs `reportlab`).
- `python tools/export.py out` builds a single-file reader and a source archive.
- `node tools/build_bible.cjs FOLDER` rebuilds the Bibles. Sources are in [dist/bible/SOURCES.md](dist/bible/SOURCES.md).

## How tracking works

Each finished reading is one small record with the local date it was finished. Streaks and totals are always worked out from those records. When devices sync, the newest change to each record wins, so they agree whatever order they connect in. See the top of `dist/js/store.js`.

## What the server keeps

Name, email, a salted hash of a key made from the password on the device (never the password), and the reading records. A reminder adds a time, a time zone and the browser’s notification address. Notifications are sent empty and the device fills in the words. Deleting an account removes all of it.

There is no email service, so a forgotten password is reset with the recovery code shown at sign-up.

## Rights and review

- Devotional content © 2026 Kay Ijisesan. The English editions quote the New King James Version.
- The Portuguese Teens edition is an AI-assisted draft for editorial review, aimed at European Portuguese. It is not an official Portuguese NKJV edition.
- Bible reader: World English Bible, Reina-Valera 1909 and J.N. Darby are in the public domain. Bíblia Livre is CC BY 3.0 BR and its credit in the app must stay.
- The paintings were made with AI. They imagine the places, and the app says so.
- Fonts: [OFL.txt](dist/fonts/OFL.txt) and [Atkinson-LICENSE.txt](dist/fonts/Atkinson-LICENSE.txt).
