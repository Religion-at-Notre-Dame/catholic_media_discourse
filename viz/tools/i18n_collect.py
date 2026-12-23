#!/usr/bin/env python3
"""Collect every translatable string the classroom pages render, using headless Chrome.

Serve viz/ first (python3 -m http.server 8791 --bind 127.0.0.1 from viz/), then run:
    python3 viz/tools/i18n_collect.py
Writes viz/tools/i18n/strings.json (sorted keys, numbers as {#}).
"""

from __future__ import annotations

import html
import json
import re
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
OUT = TOOLS / "i18n" / "strings.json"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE = "http://127.0.0.1:8791/pages/"
PAGES = [
    "index.html", "findings.html", "triage.html", "language.html", "methods.html",
    "misconceptions.html", "label.html", "next.html", "present.html",
    "explore.html#/places", "explore.html#/topics",
]


def dump(url: str) -> list[str]:
    proc = subprocess.run(
        [CHROME, "--headless=new", "--disable-gpu", "--no-first-run",
         "--user-data-dir=/tmp/chrome-i18n",
         "--virtual-time-budget=60000", "--dump-dom", url],
        capture_output=True, text=True, timeout=180,
    )
    m = re.search(r'<pre id="i18n-dump">(.*?)</pre>', proc.stdout, re.S)
    if not m:
        print(f"  no dump for {url}", file=sys.stderr)
        return []
    return json.loads(html.unescape(m.group(1)))


EN_WORDS = set("the a an and of to in is are on for with by not that this it as be from or at".split())
ES_PT_WORDS = set(
    "el la los las del que y en un una por para con es se su al como más pero "
    "o os as do da dos das em um uma com não é ao mais mas na no nas nos".split()
)


def looks_english(key: str) -> bool:
    words = re.findall(r"[a-zà-ÿ]+", re.sub(r"</?\d+/?>", " ", key.lower()))
    en = sum(w in EN_WORDS for w in words)
    other = sum(w in ES_PT_WORDS for w in words)
    if re.search(r"[ñãõç¿¡]", key):
        other += 2
    return en >= other


def main() -> int:
    keys: dict[str, set[str]] = {}
    seen_en: set[str] = set()
    for page in PAGES:
        for lang in ("en", "es", "pt"):
            path, _, frag = page.partition("#")
            url = f"{BASE}{path}?i18n=collect&lang={lang}" + (f"#{frag}" if frag else "")
            got = dump(url)
            print(f"{page} [{lang}]: {len(got)}")
            for k in got:
                keys.setdefault(k, set()).add(path)
                if lang == "en":
                    seen_en.add(k)
    kept = {
        k: sorted(v)
        for k, v in keys.items()
        if (k in seen_en or looks_english(k)) and not re.search(r"\w…$", k)
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(dict(sorted(kept.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT} ({len(kept)} of {len(keys)} strings)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
