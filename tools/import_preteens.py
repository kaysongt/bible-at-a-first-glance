"""Build dist/data/en-preteens.json from the Preteen book: python tools/import_preteens.py BOOK.pdf (needs pdfplumber).

Every day is one printed page. Parts are found by the type they are set in, and each page is checked word for word.
"""
import datetime as dt
import json
import re
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
DATES = [dt.date(2025, 1, 1) + dt.timedelta(days=n) for n in range(365)]
# Printed heading, and how the reader shows it.
HEADINGS = [("WHO I AM IN CHRIST", "Who I am in Christ"), ("THINK ABOUT IT", "Think about it"), ("TRY THIS TODAY", "Try this today"),
            ("LET'S PRAY", "Let’s pray"), ("I DECLARE", "I declare"), ("READ MORE", "Read more")]
LABELS = ["TODAY'S VERSE"] + [h for h, _ in HEADINGS]


def lines_of(page):
    """Lines of the page as (top, left, bold, text). The two boxes that sit side by side stay apart."""
    rows = []
    for w in sorted(page.extract_words(extra_attrs=["fontname", "size"], x_tolerance=1.5, keep_blank_chars=False), key=lambda w: (round(w["bottom"]), w["x0"])):
        row = next((r for r in rows if abs(r[-1]["bottom"] - w["bottom"]) < 2.5 and 0 <= w["x0"] - r[-1]["x1"] < 9), None)
        rows.append([w]) if row is None else row.append(w)
    return sorted([(r[0]["bottom"], r[0]["x0"], "Bold" in r[0]["fontname"], " ".join(w["text"] for w in r)) for r in rows])


def join(lines, by_sentence=False):
    """Lines to paragraphs: by the space between them, or by sentence where every sentence has its own line."""
    out, last = [], None
    for bottom, _, _, text in lines:
        fresh = not out or (re.search(r"[.!?…][”’\")]*$", out[-1]) and not text[0].islower() if by_sentence else bottom - last > 15.8)
        if fresh:
            out.append(text)
        else:
            out[-1] += " " + text
        last = bottom
    return out


def reading(page, date):
    lines = lines_of(page)
    tag = date.strftime("%b").upper() + f" {date.day}"
    assert any(x[3] == tag for x in lines), (date, lines[:4])
    at = {}
    for x in lines:
        for label in LABELS:
            if x[3].replace("’", "'").startswith(label):
                assert label not in at, (date, label)
                at[label] = x
    assert len(at) == len(LABELS), (date, set(LABELS) - set(at))
    top = {k: v[0] for k, v in at.items()}
    between = lambda a, b: [x for x in lines if a + 2 < x[0] < b - 2]
    title = " ".join(x[3] for x in lines if x[0] < top["TODAY'S VERSE"] - 2 and x[1] < 50 and x[3] != tag)
    first = between(top["TODAY'S VERSE"], top["WHO I AM IN CHRIST"])
    ref = next(i for i, x in enumerate(first) if x[3].endswith("(NKJV)") and x[3] == x[3].upper())
    story = first[ref + 1:]
    close = next((i for i, x in enumerate(story) if all(y[2] for y in story[i:])), len(story))
    think = between(top["THINK ABOUT IT"], top["LET'S PRAY"])
    divide = at["TRY THIS TODAY"][1] - 30
    more = [at["READ MORE"][3][len("READ MORE"):].strip()] + [x[3] for x in lines if x is not at["READ MORE"] and top["READ MORE"] - 2 < x[0] < 625]
    parts = [join(between(top["WHO I AM IN CHRIST"], top["THINK ABOUT IT"])), join([x for x in think if x[1] < divide]), join([x for x in think if x[1] >= divide]),
             join(between(top["LET'S PRAY"], top["I DECLARE"])), join(between(top["I DECLARE"], top["READ MORE"]), True), [" ".join(m for m in more if m)]]
    blocks = [["v", " ".join(x[3] for x in first[:ref])], ["r", first[ref][3]]]
    blocks += [["p", p] for p in join(story[:close]) + join(story[close:], True)]
    for (_, shown), part in zip(HEADINGS, parts):
        assert part and all(part), (date, shown)
        blocks += [["h", shown]] + [["p", p] for p in part]
    # Nothing on the page may be lost or repeated.
    words = lambda s: Counter(re.sub(r"\s+", " ", s).replace("’", "'").upper().split())
    printed = words(" ".join(x[3] for x in lines))
    kept = words(" ".join([title] + [b[1] for b in blocks]))
    rest = printed - kept
    assert not kept - printed, (date, kept - printed)
    allowed = words(f"{tag} {date:%B} TODAY'S VERSE 365 DAYS OF UPGRADE {page.page_number}")
    theme = words(" ".join(x[3] for x in lines if x[0] < top["TODAY'S VERSE"] - 2 and x[1] > 75))
    assert not rest - allowed - theme, (date, rest - allowed - theme)
    return [title, blocks]


def job(args):
    path, pages = args
    with pdfplumber.open(path) as book:
        return [reading(book.pages[n], date) for n, date in pages]


def main(path):
    # A page opens each month (and an even page before it when needed), so days are found by their tag.
    with pdfplumber.open(path) as book:
        count = len(book.pages)
    with Pool(4) as pool:
        tags = sum(pool.map(find, [(path, range(i, count, 4)) for i in range(4)]), [])
    tags = dict(tags)
    pages = [(tags[d.strftime("%b").upper() + f" {d.day}"], d) for d in DATES]
    assert [p for p, _ in pages] == sorted({p for p, _ in pages}) and len(tags) == 365, len(tags)
    with Pool(4) as pool:
        readings = sum(pool.map(job, [(path, pages[i:i + 23]) for i in range(0, 365, 23)]), [])
    assert len(readings) == 365
    (ROOT / "dist/data/en-preteens.json").write_text(json.dumps(readings, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(len(readings), "readings")


def find(args):
    path, pages = args
    out = []
    with pdfplumber.open(path) as book:
        for n in pages:
            head = book.pages[n].crop((0, 0, 432, 60)).extract_text() or ""
            m = re.search(r"\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) (\d{1,2})\b", head)
            if m and "MONTH" not in head:
                out.append((m[0], n))
    return out


if __name__ == "__main__":
    main(sys.argv[1])
