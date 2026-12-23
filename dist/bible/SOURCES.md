# Bible texts in this folder

| Folder | Text | Licence | Source |
|---|---|---|---|
| `en` | World English Bible | Public domain | [seven1m/open-bibles](https://github.com/seven1m/open-bibles) (`eng-web.usfx.xml`, from eBible.org) |
| `es` | Reina-Valera 1909 | Public domain | [seven1m/open-bibles](https://github.com/seven1m/open-bibles) (`spa-rv1909.usfx.xml`) |
| `pt` | Bíblia Livre (Textus Receptus, 2018), © 2018 Diego Santos, Mario Sérgio and Marco Teles | [CC BY 3.0 BR](https://creativecommons.org/licenses/by/3.0/br/) | [seven1m/open-bibles](https://github.com/seven1m/open-bibles) (`por-blivre.usfx.xml`, from eBible.org) |
| `fr` | Bible J.N. Darby | Public domain | [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases) (`FreJND.json`) |

Changes made here: footnotes and cross-references are left out, the text is stored as one JSON file per book, and in the French text the editorial square brackets and note marks are removed while the words inside them stay. `tools/build_bible.cjs` rebuilds the folder and stops if any letter of the English, Spanish or Portuguese source is lost.
