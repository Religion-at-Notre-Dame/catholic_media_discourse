#!/usr/bin/env python3
"""Make Spanish and Portuguese copies of the site logos (name.es.svg, name.pt.svg).

    /usr/bin/python3 viz/tools/build_localized_logos.py      (needs fontTools and Pillow, macOS fonts)

The emblems come unchanged from the original files; only the wording is reset, as outlines.
These are classroom translations, not marks issued by the units they name.
"""

from __future__ import annotations

import base64
import io
import re
import tempfile
import urllib.request
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTCollection, TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image

BRAND = Path(__file__).resolve().parents[1] / "branding"
PARTNERS = BRAND / "partners"
GARAMOND = "https://raw.githubusercontent.com/google/fonts/main/ofl/ebgaramond/"
NAVY = "#08334F"


def system_font(path: str, full_name: str) -> TTFont:
    for font in TTCollection(path).fonts:
        if font["name"].getDebugName(4) == full_name:
            return font
    raise SystemExit(f"{full_name} not found in {path}")


def garamond(filename: str, weight: int) -> TTFont:
    dest = Path(tempfile.gettempdir()) / f"localized-logos-{filename.replace('%', '_')}"
    if not dest.exists():
        dest.write_bytes(urllib.request.urlopen(GARAMOND + filename, timeout=30).read())
    return instantiateVariableFont(TTFont(dest), {"wght": weight})


def outline(font: TTFont, text: str, x: float, y: float, size: float, track: float = 0) -> tuple[str, float]:
    """Text as an SVG path starting at x on baseline y; also returns the end x."""
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    k = size / font["head"].unitsPerEm
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    for ch in text:
        g = glyphs[cmap[ord(ch)]]
        g.draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
        x += g.width * k + track
    return pen.getCommands(), x - track


def path(d: str, fill: str) -> str:
    return f'<path fill="{fill}" d="{d}"/>'


def write(dest: Path, w: float, h: float, label: str, body: str, x0: float = 0) -> None:
    dest.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:g} 0 {w:.1f} {h:g}" '
        f'width="{w:.1f}" height="{h:g}" role="img" aria-label="{label}">\n{body}\n</svg>\n',
        encoding="utf-8",
    )
    print(f"wrote {dest.relative_to(BRAND.parent)} ({dest.stat().st_size:,} B)")


def crop_uri(png: Path, right: int) -> tuple[str, int]:
    im = Image.open(png).convert("RGBA")
    buf = io.BytesIO()
    im.crop((0, 0, right, im.height)).save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(), im.height


def notre_dame() -> None:
    """Reset only the top line, using the mark's own letters (D, A, E scaled from DAME)."""
    src = (BRAND / "academic-mark.svg").read_text(encoding="utf-8")
    shield = re.search(r'<g class="shield".*?</g>', src, re.S)[0]
    paths = re.findall(r'<path d="([^"]+)"', re.search(r'<g class="text".*?</g>', src, re.S)[0])

    def rec(d: str) -> tuple[RecordingPen, tuple]:
        pen, box = RecordingPen(), BoundsPen(None)
        parse_path(d, pen)
        pen.replay(box)
        return pen, box.bounds

    glyphs = [(d, *rec(d)) for d in paths[:-1]]
    bottom = [g for g in glyphs if g[2][1] > 18]
    top = sorted((g for g in glyphs if g[2][3] < 18), key=lambda g: g[2][0])
    assert len(top) == 12, [g[2] for g in top]
    letters = dict(zip("UNIVERSITYOF", top))
    dame = sorted(bottom, key=lambda g: g[2][0])[-4:]
    letters["D"], letters["A"] = dame[0], dame[1]
    e_top, e_big = letters["E"][2], dame[3][2]
    k = (e_top[3] - e_top[1]) / (e_big[3] - e_big[1])
    left, right = top[0][2][0], top[-1][2][2]
    for lang, words in (("es", "UNIVERSIDAD DE"), ("pt", "UNIVERSIDADE DE")):
        scale = {c: (k if c in "DA" else 1.0) for c in letters}
        width = {c: (letters[c][2][2] - letters[c][2][0]) * scale[c] for c in letters}
        n = len(words.replace(" ", ""))
        # Shrink letters a little when the longer word would leave no air between them.
        space, want = 1.7, 5.6
        total = sum(width[c] for c in words if c != " ")
        fit = min(1.0, (right - left - want * (n - 2 + space)) / total)
        gap = (right - left - total * fit) / (n - 2 + space)
        x, base, out = left, e_top[3], []
        for i, c in enumerate(words):
            if c == " ":
                x += gap * (space - 1)
                continue
            _, pen, b = letters[c]
            s = scale[c] * fit
            ref = e_big[3] if c in "DA" else e_top[3]
            sp = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
            pen.replay(TransformPen(sp, Transform(s, 0, 0, s, x - b[0] * s, base - ref * s)))
            out.append(path(sp.getCommands(), "#ffffff"))
            x += width[c] * fit + gap
        text = "\n".join(out + [path(g[0], "#ffffff") for g in bottom])
        label = {"es": "Universidad de Notre Dame", "pt": "Universidade de Notre Dame"}[lang]
        write(BRAND / f"academic-mark.{lang}.svg", 291.5, 68.2, label, shield + "\n" + text)
        write(BRAND / f"wordmark.{lang}.svg", 228, 52, label, text, x0=62)


def lucy() -> None:
    src = (PARTNERS / "lucy-family-institute.svg").read_text(encoding="utf-8")
    emblem = "\n".join(re.findall(r"<path .*?</path>", src, re.S)[:9])
    font = system_font("/System/Library/Fonts/Avenir.ttc", "Avenir Black")
    size = 10.7 / (font["OS/2"].sCapHeight / font["head"].unitsPerEm)
    for lang, lines in (
        ("es", ("Instituto de la", "Familia Lucy para", "Datos y Sociedad")),
        ("pt", ("Instituto da", "Família Lucy para", "Dados e Sociedade")),
    ):
        rows = [outline(font, t, 63.6, y, size) for t, y in zip(lines, (21.0, 39.1, 57.2))]
        write(PARTNERS / f"lucy-family-institute.{lang}.svg", max(r[1] for r in rows) + 2, 67,
              " ".join(lines), emblem + "\n" + "\n".join(path(r[0], NAVY) for r in rows))


def dac() -> None:
    bold = system_font_or_file("Georgia Bold.ttf")
    regular = system_font_or_file("Georgia.ttf")
    for lang, big in (("es", "Datos, IA y Computación"), ("pt", "Dados, IA e Computação")):
        a = outline(regular, "Iniciativa de", 0, 22, 16)
        b = outline(bold, big, 0, 48, 20)
        write(PARTNERS / f"dac.{lang}.svg", max(280, b[1] + 2), 64, f"Iniciativa de {big}",
              path(a[0], NAVY) + "\n" + path(b[0], NAVY))


def system_font_or_file(name: str) -> TTFont:
    return TTFont(f"/System/Library/Fonts/Supplemental/{name}")


def dial() -> None:
    uri, h = crop_uri(PARTNERS / "dial-lab.png", 262)
    font = system_font("/System/Library/Fonts/HelveticaNeue.ttc", "Helvetica Neue Light")
    for lang, lines in (
        ("es", ("Laboratorio de", "Datos, Inferencia,", "Análisis y", "Aprendizaje @ ND")),
        ("pt", ("Laboratório de", "Dados, Inferência,", "Análise e", "Aprendizado @ ND")),
    ):
        rows = [outline(font, t, 272, 57 + i * 38, 30) for i, t in enumerate(lines)]
        write(PARTNERS / f"dial-lab.{lang}.svg", max(r[1] for r in rows) + 4, h, " ".join(lines),
              f'<image href="{uri}" width="262" height="{h}"/>\n'
              + "\n".join(path(r[0], "#111111") for r in rows))


def de_nicola() -> None:
    uri, h = crop_uri(PARTNERS / "de-nicola.png", 340)
    caps = garamond("EBGaramond%5Bwght%5D.ttf", 600)
    light = garamond("EBGaramond%5Bwght%5D.ttf", 400)
    italic = garamond("EBGaramond-Italic%5Bwght%5D.ttf", 400)
    ink = "#12233F"
    for lang, small, rest, label in (
        ("es", "para", "ÉTICA Y CULTURA", "Centro de Nicola para Ética y Cultura"),
        ("pt", "para", "ÉTICA E CULTURA", "Centro de Nicola para Ética e Cultura"),
    ):
        parts, x = [], 412.0
        for text, size, dx in (("CENTRO", 184, 38), ("DE", 150, 26), ("NICOLA", 184, 0)):
            d, x = outline(caps, text, x, 170, size, 3)
            parts.append(d)
            x += dx
        end, x = x, 400.0
        d, x = outline(italic, small, x, 306, 150)
        parts.append(d)
        d, x2 = outline(light, rest, x + 26, 306, 146, 1)
        parts.append(d)
        write(PARTNERS / f"de-nicola.{lang}.svg", max(end, x2) + 12, h, label,
              f'<image href="{uri}" width="340" height="{h}"/>\n' + "\n".join(path(p, ink) for p in parts))


if __name__ == "__main__":
    notre_dame()
    lucy()
    dac()
    dial()
    de_nicola()
