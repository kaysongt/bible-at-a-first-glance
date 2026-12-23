"""Export a download that plays locally in a browser, and an editable source bundle."""
import base64
import json
import pathlib
import sys
import zipfile

project = pathlib.Path(__file__).resolve().parents[1]
dist = project / "dist"
dest = pathlib.Path(sys.argv[1])
dest.mkdir(parents=True, exist_ok=True)
media = {}
for folder in ["media", "books"]:
    for path in sorted((dist / folder).iterdir()):
        mime = {".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".pdf": "application/pdf"}[path.suffix]
        media[folder + "/" + path.name] = "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")

css = (dist / "style.css").read_text(encoding="utf-8")
# Embed the bundled fonts so the standalone file needs no folder beside it.
for font in sorted((dist / "fonts").glob("*.woff2")):
    reference = "url(fonts/" + font.name + ")"
    assert reference in css, reference
    css = css.replace(reference, "url(data:font/woff2;base64," + base64.b64encode(font.read_bytes()).decode("ascii") + ")")
assert "url(fonts/" not in css, "every font in style.css must exist in dist/fonts"
html = (dist / "index.html").read_text(encoding="utf-8").replace(
    '<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
scripts = ["window.EMBEDDED_MEDIA = " + json.dumps(media) + ";"]
for filename in ["passages.js", "devotional-data.js", "pt-teens.js", "devotionals.js", "reader.js"]:
    html = html.replace(f'<script defer src="{filename}"></script>', "")
    scripts.append((dist / filename).read_text(encoding="utf-8"))
html = html.replace("</body>", "<script>" + "\n".join(scripts) + "</script>\n</body>")
(dest / "Bible-at-a-Glance.html").write_text(html, encoding="utf-8")

with zipfile.ZipFile(dest / "Bible-at-a-Glance-Source.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for folder in ["content", "dist", "tools", ".openai"]:
        for path in sorted((project / folder).rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts:
                archive.write(path, path.relative_to(project))
