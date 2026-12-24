"""Export a download that plays locally in a browser, and an editable source bundle."""
import base64
import json
import pathlib
import re
import sys
import zipfile

project = pathlib.Path(__file__).resolve().parents[1]
dist = project / "dist"
dest = pathlib.Path(sys.argv[1])
dest.mkdir(parents=True, exist_ok=True)
media = {}

for folder in ["media", "books"]:
    for path in sorted((dist / folder).glob("*.*")):
        mime = {".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".pdf": "application/pdf"}[path.suffix]
        media[folder + "/" + path.name] = "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")

# The single file carries each painting in its small size, with the map that makes it move.
for path in sorted((dist / "media/places").glob("*-[sm].webp")):
    media["media/places/" + path.name] = "data:image/webp;base64," + base64.b64encode(path.read_bytes()).decode("ascii")

css = (dist / "style.css").read_text(encoding="utf-8")
# Embed the bundled fonts so the standalone file needs no folder beside it.
for font in sorted((dist / "fonts").glob("*.woff2")):
    reference = "url(fonts/" + font.name + ")"
    assert reference in css, reference
    css = css.replace(reference, "url(data:font/woff2;base64," + base64.b64encode(font.read_bytes()).decode("ascii") + ")")
assert "url(fonts/" not in css, "every font in style.css must exist in dist/fonts"
html = (dist / "index.html").read_text(encoding="utf-8").replace(
    '<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
html = re.sub(r'  <link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n', "", html)
data = {"data/" + path.name: json.loads(path.read_text(encoding="utf-8")) for path in sorted((dist / "data").glob("*.json"))}
# John and Psalms travel with the page. Other books say that they need a connection.
for book in ["JHN", "PSA"]:
    for lang in ["en", "es", "pt", "fr"]:
        data[f"bible/{lang}/{book}.json"] = json.loads((dist / "bible" / lang / f"{book}.json").read_text(encoding="utf-8"))
scripts = [f"window.{name} = " + json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + ";" for name, value in [("EMBEDDED_MEDIA", media), ("EMBEDDED_DATA", data)]]
for tag, filename in re.findall(r'(  <script defer src="([^"]+)"></script>\n)', html):
    html = html.replace(tag, "")
    scripts.append((dist / filename).read_text(encoding="utf-8"))
html = html.replace("</body>", "<script>" + "\n".join(scripts) + "</script>\n</body>")
(dest / "Bible-at-a-Glance.html").write_text(html, encoding="utf-8")

with zipfile.ZipFile(dest / "Bible-at-a-Glance-Source.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for folder in ["content", "dist", "server", "tests", "tools"]:
        for path in sorted((project / folder).rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts:
                archive.write(path, path.relative_to(project))
    for name in ["README.md", "package.json", "wrangler.jsonc"]:
        archive.write(project / name, name)
