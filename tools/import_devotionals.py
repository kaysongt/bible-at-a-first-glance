"""Build the devotional reader data from the supplied PDF text, in print order."""
import datetime as dt
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATES = [dt.date(2025, 1, 1) + dt.timedelta(days=n) for n in range(365)]
MONTHS = {
    "en": "January February March April May June July August September October November December",
    "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
    "pt": "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro",
    "fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre",
}
KIDS = {
    "en": ["BIBLE VERSE", "WHO I AM IN CHRIST", "LET'S TALK", "TRY IT!", "LET'S PRAY", "SAY IT OUT LOUD!", "FOR GROWN-UPS"],
    "es": ["VERSÍCULO BÍBLICO", "QUIÉN SOY EN CRISTO", "HABLEMOS", "¡INTÉNTALO!", "OREMOS", "¡DILO EN VOZ ALTA!", "PARA LOS ADULTOS"],
    "pt": ["VERSÍCULO BÍBLICO", "QUEM SOU EM CRISTO", "VAMOS CONVERSAR", "EXPERIMENTA!", "VAMOS ORAR", "DIZ EM VOZ ALTA!", "PARA OS ADULTOS"],
    "fr": ["VERSET BIBLIQUE", "QUI JE SUIS EN CHRIST", "PARLONS-EN", "ESSAIE !", "PRIONS", "DIS-LE À VOIX HAUTE !", "POUR LES ADULTES"],
}
ADULTS = {
    "en": ["Upgrade your thinking", "Today's challenge", "Prayer", "Faith confession", "Further reading"],
    "es": ["Renueva tu mente", "Tu respuesta hoy", "Oración", "Confesión de fe", "Lectura adicional"],
    "pt": ["Renova o teu pensamento", "A tua resposta de hoje", "Oração", "Confissão de fé", "Leitura complementar"],
    "fr": ["Renouvelle ta pensée", "Ta réponse aujourd’hui", "Prière", "Confession de foi", "Lecture complémentaire"],
}
MARK = {"es": "365 DÍAS DE UPGRADE", "pt": "365 DIAS DE UPGRADE", "fr": "365 JOURS D’UPGRADE"}
TEENS = {
    "en": ("the real glow-up", ["WHO I AM IN CHRIST","THOUGHT","CHALLENGE","PRAYER","I DECLARE","READ MORE"]),
    "es": ("el verdadero glow-up", ["QUIÉN SOY EN CRISTO","PENSAMIENTO","RETO","ORACIÓN","DECLARO","PARA PROFUNDIZAR"]),
    "fr": ("le vrai glow-up", ["QUI JE SUIS EN CHRIST","PENSÉE","DÉFI","PRIÈRE","JE DÉCLARE","POUR ALLER + LOIN"]),
}


def normal(text):
    text = text.casefold().replace("œ", "oe").replace("’", "'")
    return "".join(ch for ch in unicodedata.normalize("NFKD", text) if ch.isalnum())


def paragraphs(lines):
    paragraphs = []
    for line in lines:
        if not line:
            continue
        if paragraphs and not re.search(r"[.!?…:;][»”’\"')]*$", paragraphs[-1]):
            paragraphs[-1] += " " + line
        else:
            paragraphs.append(line)
    return paragraphs


def section_blocks(lines, headings, spaced):
    blocks, pending, seen = [], [], []
    for line in lines:
        for heading in headings:
            marker = " ".join(heading.upper().replace(" ", "")) if spaced else heading
            if line == marker or line.startswith(marker + " "):
                blocks.extend(["p", p] for p in paragraphs(pending))
                pending = []
                seen.append(heading)
                blocks.append(["h", heading if spaced else heading[0] + heading[1:].lower()])
                line = line[len(marker):].strip()
                break
        if line:
            pending.append(line)
    blocks.extend(["p", p] for p in paragraphs(pending))
    if seen != headings:
        raise ValueError(f"Section headings {seen} do not match {headings}")
    return blocks


def kids(text, lang):
    marker = KIDS[lang][0]
    if lang == "en":
        pages = text.split("\f")
    else:
        # Drive's PDF text joins the footer and the following page title.
        brand = re.escape(MARK[lang])
        pages = re.split(rf"(?:^|\n)(?:\d+ {brand}|{brand} \d+)", text)
    readings = []
    for page in pages:
        lines = [v.strip() for v in page.strip().splitlines() if v.strip()]
        if marker not in lines:
            continue
        day = DATES[len(readings)]
        start = lines.index(marker)
        title = " ".join(lines[:start])
        date_rows = [i for i,x in enumerate(lines) if re.fullmatch(r"[A-ZÀ-Ü.]+ \d{1,2}|\d{1,2}(?:ER)? [A-ZÀ-Ü.]+", x) and str(day.day) == re.search(r"\d+", x)[0]]
        assert date_rows, (day, lines[-5:])
        date_row = date_rows[-1]
        body = lines[start+1:date_row]
        ref = next(i for i,x in enumerate(body) if re.search(r"\d[.:]\s*\d", x))
        blocks = [["v", " ".join(body[:ref])], ["r", body[ref]]]
        blocks += section_blocks(body[ref+1:], KIDS[lang][1:], False)
        assert title and len(title)<180 and blocks[0][1], (day, title, blocks[:2])
        readings.append([title, blocks])
    return readings


def reference(text):
    name, address = re.fullmatch(r"((?:[1-3])?[^\d]+)(\d.*)", text.replace(" ", "")).groups()
    name = re.sub(r"^(\d)", r"\1 ", name.title())
    return name + " " + address


def adults(text, lang):
    toc = re.findall(r"(?m)^(\d{3}) (.+?) (\d+)\s*$", text[:28500].replace("\f","\n"))
    assert [int(n) for n,_,_ in toc] == list(range(1,366)), len(toc)
    physical = text.split("\f") if lang == "en" else None
    lines = text.splitlines()
    index = {v.strip():i for i,v in enumerate(lines) if re.fullmatch(r"[\dA-ZÀ-Ÿº° ]{4,35}", v.strip())}
    readings = []
    for n, ((_, title, pg), date) in enumerate(zip(toc, DATES)):
        pmin = 19 if n == 0 else page + 1
        page = next(int(pg[:j]) for j in range(2, len(pg)+1) if pmin <= int(pg[:j]) <= pmin+4)
        month = MONTHS[lang].split()[date.month-1].upper()
        if physical:
            body = physical[page-1].strip().splitlines()
            assert normal(body[0]) == normal(month + str(date.day)), (date, body[:2])
            body = body[1:-1]
        else:
            day = str(date.day) + ("ER" if lang == "fr" and date.day == 1 else "")
            header = " ".join(day + ("" if lang=="fr" else "DE") + month)
            start = index[header]+1
            last = next(i for i in range(start,start+135) if lines[i].startswith(" ".join(ADULTS[lang][-1].upper().replace(" ", ""))))
            body = lines[start:last+1]
            # The next page number is attached to the last scripture reference.
            follow = re.search(r"\d+$", body[-1])
            suffix = next(str(v) for v in range(page+1,page+6) if follow and follow[0].endswith(str(v)))
            body[-1] = body[-1][:-len(suffix)]
            # Remove the running title where two printed pages meet.
            for i in reversed(range(1, len(body))):
                if body[i].isdigit():
                    end = body[i-1]
                    last_head = re.search(r"[A-ZÀ-ÝŒ0-9’'«» :,.?!\-–]+$", end)
                    if last_head and any(c.isalpha() for c in last_head[0]):
                        cut = last_head.start()
                        while cut < len(end) and not (end[cut].isalpha() or end[cut].isdigit()):
                            cut += 1
                        body[i-1] = end[:cut].rstrip()
                    del body[i]
        used = next((i for i in range(1,6) if normal(" ".join(body[:i]))==normal(title)), None)
        if used is None:
            # Accents or punctuation can differ between a running title and its contents entry.
            import difflib
            scores = [(difflib.SequenceMatcher(None, normal(" ".join(body[:i])), normal(title)).ratio(), i) for i in range(1,5)]
            ratio, used = max(scores)
            assert ratio>.70, (lang,date,title,body[:4])
        printed_title = " ".join(body[:used])
        body = [x.strip() for x in body[used:] if x.strip()]
        pattern = r"(?<!\S)((?:[1-3] )?(?:[^\W\d_] ){2,}\d[\d :.,–—-]*)$"
        i, match = next((i,m) for i,x in enumerate(body[:12]) if (m:=re.search(pattern,x)) and m[1]==m[1].upper())
        quoted = " ".join(body[:i]+[body[i][:match.start()].strip()]).strip()
        blocks = [["v", quoted], ["r", reference(match[1])]]
        blocks += section_blocks(body[i+1:], ADULTS[lang], True)
        readings.append([printed_title,blocks])
    return readings


def teens(text, lang):
    footer, headings = TEENS[lang]
    lines = [line.strip() for line in text.splitlines()]
    quotes = [i for i,line in enumerate(lines) if line == "“"]
    assert len(quotes) == len(DATES), len(quotes)
    readings = []
    for date, quote in zip(DATES,quotes):
        header = next(i for i in range(quote-1,quote-8,-1) if " · " in lines[i])
        prefix = lines[header].split(" · ")[0]
        order = rf"[A-Z]+ {date.day}" if lang == "en" else rf"{date.day} [A-ZÀ-Ÿ.]+"
        assert re.search(rf"{order} {date.month:02d}$",prefix), (date,prefix)
        title = " ".join(lines[header+1:quote])
        ref = next(i for i in range(quote+1,quote+16) if lines[i].isupper() and re.search(r"\d",lines[i]))
        end = next(i for i in range(ref+1,len(lines)) if re.match(rf"(?:\d+ {footer}|{footer} \d+)",lines[i]))
        verse = " ".join(lines[quote+1:ref]).strip()
        blocks = [["v",verse],["r",lines[ref]]] + section_blocks(lines[ref+1:end], headings, False)
        assert title and verse and blocks[-1][0] == "p" and re.search(r"\d",blocks[-1][1]), date
        readings.append([title,blocks])
    return readings


def build(folder):
    books = {}
    for lang in MONTHS:
        for audience, parse in [("adults", adults), ("kids", kids), ("teens", teens)]:
            if audience == "teens" and lang not in TEENS:
                continue
            key = lang + "-" + audience
            raw = (folder / (key + ".txt")).read_text(encoding="utf8")
            try:
                book = parse(raw,lang)
            except Exception as error:
                raise ValueError(f"{key}: {error}") from error
            assert len(book)==365, (key, len(book))
            print(key, len(book))
            books[key]=book
    data=json.dumps(books,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    (ROOT/"dist/devotional-data.js").write_text("const DEVOTIONAL_BOOKS = "+data+";\n",encoding="utf8")


if __name__=="__main__":
    build(Path(sys.argv[1]))
