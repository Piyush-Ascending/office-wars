#!/usr/bin/env python3
"""Make sure every page in docs/ has the visit counter. Safe to run again.

    python3 tools/add_counter.py

Run it after replacing a game's index.html with a new build. publish.py runs it by itself.
"""
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
PAGES = {
    "index.html": ("office-wars", "Office Wars"),
    "games/index.html": ("games-page", "Games page"),
    "playground/index.html": ("playground", "Playground"),
    "gurgaon-heist/index.html": ("gurgaon-heist", "Gurgaon Heist"),
}


def add_counter():
    for name, (page, title) in PAGES.items():
        path = DOCS / name
        # bytes, so nothing else in a big build can change
        data = path.read_bytes()
        if b"/counter/counter.js" in data:
            continue
        tag = f'<script src="/office-wars/counter/counter.js" data-page="{page}" data-title="{title}" async></script>\n'
        end = data.rfind(b"</body>")
        if end < 0:
            raise SystemExit(f"{path} has no </body>")
        path.write_bytes(data[:end] + tag.encode() + data[end:])
        print(f"counter added to docs/{name}")


if __name__ == "__main__":
    add_counter()
