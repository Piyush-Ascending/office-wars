#!/usr/bin/env python3
"""Put a build of the game into docs/, the folder GitHub Pages serves.

    python3 tools/publish.py GAME_DIR [--keep-old v1] [--forbid words.txt]

--keep-old v1   first keep the version that is live now at /v1/
--forbid FILE   stop if any word in FILE (one per line) appears in the build.
                Keep that file outside this repository: the repository is public.
"""
import argparse
import re
import shutil
import sys
import time
from pathlib import Path

from add_counter import add_counter

DOCS = Path(__file__).resolve().parent.parent / "docs"
SERVED = {".html", ".js", ".css", ".json", ".mp3", ".ogg", ".m4a", ".png", ".jpg", ".webp", ".svg", ".woff2", ".md"}
TEXT = {".html", ".js", ".css", ".json", ".svg"}
SKIP_DIRS = {"tools", "test", "node_modules"}
VERSION = re.compile(r"v\d+$")
SEPARATE = {"games", "playground", "gurgaon-heist", "counter"}  # pages of their own beside the game; publishing the game leaves them alone


def live_files():
    return [p for p in DOCS.iterdir() if p.name != ".nojekyll" and p.name not in SEPARATE and not VERSION.match(p.name)]


def build_files(src):
    for p in sorted(src.rglob("*")):
        rel = p.relative_to(src)
        hidden = any(part.startswith(".") for part in rel.parts)
        if p.is_file() and not hidden and not SKIP_DIRS & set(rel.parts[:-1]) and p.suffix.lower() in SERVED:
            yield p, rel


def check_words(files, forbid):
    words = [w.strip() for w in forbid.read_text(encoding="utf-8").splitlines() if w.strip()]
    if not words:
        sys.exit(f"{forbid} has no words in it")
    pattern = re.compile(r"(?<!\w)(" + "|".join(map(re.escape, words)) + r")(?!\w)", re.I)
    hits = []
    for p, rel in files:
        if pattern.search(str(rel)):
            hits.append(f"{rel}: file name")
        if p.suffix.lower() in TEXT:
            for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
                hits += [f"{rel}:{n}: {m.group(0)}" for m in pattern.finditer(line)]
    if hits:
        sys.exit("Not published, forbidden words found:\n" + "\n".join(hits))


def keep_old(name):
    target = DOCS / name
    if not VERSION.match(name):
        sys.exit("--keep-old takes a name like v1")
    if target.exists():
        sys.exit(f"docs/{name} already exists")
    old = live_files()
    target.mkdir()
    for p in old:
        (shutil.copytree if p.is_dir() else shutil.copy2)(p, target / p.name)
    # Every page on this address shares one browser storage, so an old version
    # gets its own save keys and can't damage the save of the latest one.
    for p in target.rglob("*"):
        if p.suffix in {".js", ".html"}:
            text = p.read_text(encoding="utf-8")
            p.write_text(re.sub(r"(['\"`])officewars\.", rf"\1officewars.{name}.", text), encoding="utf-8")


def stamp(index):
    # Browsers cache each file separately. A new address per publish keeps a
    # player from getting a mix of old and new scripts just after an update.
    tag = time.strftime("%Y%m%d%H%M%S", time.gmtime())
    text = index.read_text(encoding="utf-8")
    text = re.sub(r'(<(?:script|link)\b[^>]*\b(?:src|href)=")(?!https?:|//|data:)([^"?#]+)(")', rf"\1\2?v={tag}\3", text)
    index.write_text(text, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("game_dir", type=Path)
    ap.add_argument("--keep-old", metavar="vN")
    ap.add_argument("--forbid", type=Path)
    args = ap.parse_args()

    files = list(build_files(args.game_dir))
    if not any(str(rel) == "index.html" for _, rel in files):
        sys.exit(f"{args.game_dir} has no index.html")
    if args.forbid:
        check_words(files, args.forbid)
    if args.keep_old:
        keep_old(args.keep_old)
    for p in live_files():
        shutil.rmtree(p) if p.is_dir() else p.unlink()
    for p, rel in files:
        (DOCS / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, DOCS / rel)
    add_counter()
    stamp(DOCS / "index.html")
    print(f"{len(files)} files in docs/")


if __name__ == "__main__":
    main()
