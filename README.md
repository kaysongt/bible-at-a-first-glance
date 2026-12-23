# Bible at a First Glance

[Open the reader](https://bible-at-a-glance-reader.out440129.chatgpt.site/#devotionals) · [Portuguese Teens PDF](dist/books/365-dias-de-upgrade-adolescentes.pdf)

Dr. Kay Ijisesan’s *365 Days of Upgrade* reader includes Adults, Teens and Kids in English, Spanish, French and Portuguese. Choose **Português** and **Adolescentes** to open the Portuguese Teens edition. The reader remembers your edition and reading date on the device. Read-aloud depends on installed voices.

## Portuguese Teens

The 365 daily readings are an AI-assisted translation draft for editorial review, aimed at European Portuguese. The biblical texts use the existing Portuguese collection where passages match, with translated excerpts for the other passages. They are not an official Portuguese NKJV edition. Please review the language and biblical wording before treating this as a finished book.

Edit [dist/pt-teens.js](dist/pt-teens.js) in calendar order. The other 11 editions are in [dist/devotional-data.js](dist/devotional-data.js). The PDF has one page per day after the cover, with bookmarks for all 12 months.

## Run locally

Serve `dist/` as a static website with `python -m http.server 8080 --directory dist`, then open [the local reader](http://localhost:8080/#devotionals).

- Run `node tools/check-content.cjs` to verify content and assets.
- To regenerate the Teens PDF after edits, install ReportLab with `python -m pip install reportlab` and run `python tools/teens_pdf.py`.
- Run `python tools/export.py out` to build a standalone reader and editable archive.

Original devotional content © 2026 Kay Ijisesan. Bundled font licenses are in [dist/fonts/OFL.txt](dist/fonts/OFL.txt).
