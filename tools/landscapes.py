"""Render the three original landscape plates used by the reader."""
from pathlib import Path
import subprocess
import numpy as np

out = Path(__file__).resolve().parents[1] / "dist" / "media"
out.mkdir(exist_ok=True)
w, h = 1650, 550
x, y = np.meshgrid(np.arange(w) / w, np.arange(h) / h)


def color(value):
    return np.frombuffer(bytes.fromhex(value), dtype=np.uint8).astype(float)


def render(slug, seed, colors):
    rng = np.random.default_rng(seed)
    sky, gold, far, mid, hill, ink = map(color, colors)
    plate = np.zeros((h, w, 3)) + sky

    def paint(mask, tint, strength=1):
        factor = (np.asarray(mask, dtype=float) * strength)[..., None]
        plate[:] = plate * (1 - factor) + tint * factor

    sunx = 0.73 if slug == "psalm-23" else 0.68
    suny = .27 if slug != "john-1" else .22
    radius = np.sqrt(((x - sunx) * w) ** 2 + ((y - suny) * h) ** 2)
    paint(np.clip(1 - radius / 620, 0, 1) ** 1.3, gold, .36)
    skyline = np.sin(y * h * .65 + 1.1 * np.sin(x * 6 + y * 13))
    paint(skyline > .80, gold, .13)
    paint((radius > 51) & (radius < 112) & ((radius % 9) < 1.15), gold, .31)
    paint(radius < 50, gold, .94)
    paint((radius < 50) & (skyline > .88), sky, .16)

    phase = seed * .31
    for level, base in enumerate((.45, .54, .64, .79)):
        horizon = (base + (.055 + .014 * level) * np.sin(x * (10 - level) + phase + level * 1.55)
                   + .042 * np.sin(x * 20 + 2.1 * level + phase)
                   + .016 * np.sin(x * 38 + 4.1 * level))
        if level == 0:
            horizon += .006 * np.sin(x * 240) + .0032 * np.sin(x * 535)
        relief = y - horizon
        visible = relief > 0
        tint = [far, mid, hill, ink][level]
        paint(visible, tint)
        curve = (relief * h * (.83 - .065 * level) + 2.1 * np.sin(x * 31 + y * 5)
                 + .85 * np.sin(x * 68 + y * 5))
        grooves = (np.cos(curve) > .72 + .1 * np.sin(x * 14 + y * 21))
        grain = np.clip(.36 + .7 * np.sin(x * 19 + y * 7 + level), .10, 1)
        paint(visible & grooves, gold, (.18 + .046 * level) * grain)
        paint((relief > 0) & (relief < .004), gold, .62)

    # A meandering watercourse narrows toward the distant hills.
    t = np.clip((y - .59) / .41, 0, 1)
    center = .72 + (.018 + .065 * t) * np.sin(t * 8.9 - .7 + phase * .12) - .12 * t * t
    width = .001 + .051 * t ** 1.45
    water = (y > .59) & (abs(x - center) < width)
    paint(water, mid * .40 + gold * .60)
    ripples = np.cos(y * h * 1.22 + .8 * np.sin(x * 110))
    paint(water & (ripples > .42), hill, .59)
    paint(water & ((width - abs(x - center)) < .0016), gold, .86)

    # Slender cypress forms and broken highlights give the foreground scale.
    for cx, base, height in ((.842,.677,.204),(.851,.679,.131),(.83,.676,.105),
                             (.923,.83,.27),(.937,.83,.18),(.91,.827,.15),
                             (.513,.757,.116),(.521,.757,.086)):
        ratio = (base - y) / height
        crown = np.clip(np.sin(np.pi * np.clip(ratio, 0, 1)) ** .72, 0, 1)
        edge = (.83 + .08 * np.sin(y * 427 + cx * 15) + .09 * np.sin(y * 233 + x * 85))
        breadth = height * .047 * crown * edge
        axis = cx + .0017 * ratio ** 2
        mask = (ratio > 0) & (ratio < 1) & (abs(x - axis) < breadth)
        paint(mask, ink * .78)
        foliage = (np.sin(y * 370 + abs(x - axis) * 1500) > .79) & (x < axis)
        paint(mask & foliage, gold, .32)
        paint((abs(x - cx) < .0006) & (y > base - height * .30) & (y < base + .012), ink)

    plate += rng.normal(0, 2.9, (h, w, 1))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                    "-s", f"{w}x{h}", "-i", "-", "-frames:v", "1", "-q:v", "3",
                    str(out / f"{slug}.jpg")],
                   input=np.uint8(np.clip(plate, 0, 255)).tobytes(), check=True)


render("psalm-23", 3, ["547265","f2d99a","81927a","5c7a68","3a5b4a","203e35"])
render("genesis-1", 6, ["947059","ffda9c","ab8168","916852","674d41","463b35"])
render("john-1", 10, ["535d78","f4daa0","858798","626d81","414e66","293449"])
