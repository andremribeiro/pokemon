"""Build the card list and sprite sheets for the Pokémon collection page.

Run from anywhere:  uv run --with pillow python -I build.py [out_dir]
To add a set, append its TCGdex id to SETS and re-run; the page needs no change.

Card data comes from TCGdex (api.tcgdex.net, free, no key). Pictures are each
card's own TCGdex scan, else its own TCGplayer product's picture (TCGdex has no
scans of the 30th Classic Collection), else none: a card never shows another
card's picture. The one exception is a reverse holo, which shows its regular
card's picture (they differ only in the shine) and is labelled on the page.
Pictures are packed into sprite sheets so the page loads a few files instead of
one per card.
"""

import hashlib
import io
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

API = "https://api.tcgdex.net/v2/en"
# TCGdex set ids in release order; append new sets. The page shows the last first.
SETS = ["me05", "30th-c", "30th", "me06"]
TILE_W, TILE_H = 200, 279  # a Pokémon card is 63x88 mm; same aspect
COLS, ROWS = 8, 5  # 40 cards per sheet keeps each decode under 2 MP for phones
PER_SHEET = COLS * ROWS
UA = {"User-Agent": "pokemon-collection-build"}


def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.load(r)


def fetch_art(url):
    last = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                im = Image.open(io.BytesIO(r.read())).convert("RGB")
            if im.width > im.height:
                im = im.rotate(90, expand=True)
            return im.resize((TILE_W, TILE_H), Image.LANCZOS)
        except Exception as e:  # retried, then reported by first_picture
            last = e
    raise last


def picture_urls(card):
    """This card's own pictures, best first: its TCGdex scan, then its TCGplayer products' pictures."""
    urls = [card["image"] + "/high.webp"] if card.get("image") else []
    for v in ((card.get("pricing") or {}).get("tcgplayer") or {}).values():
        if isinstance(v, dict) and v.get("productId"):
            url = f"https://tcgplayer-cdn.tcgplayer.com/product/{v['productId']}_in_1000x1000.jpg"
            if url not in urls:
                urls.append(url)
    return urls


def first_picture(urls, fetch=fetch_art):
    for url in urls:
        try:
            return fetch(url)
        except Exception as e:  # TCGplayer answers 403 for some products; try the next picture
            print(f"WARN no picture from {url}: {e}", file=sys.stderr)
    return None


def records(set_info, card):
    """The cards.json entries for one TCGdex card: the card, then its reverse holo if it has one."""
    urls = picture_urls(card)
    rec = {
        "id": card["id"],
        "name": card["name"],
        "set": set_info["id"],
        "no": card["localId"],
        # TCGdex gives the 30th Classic Collection no rarity, written as the string "None";
        # the set's name is the closest thing it has.
        "rarity": card.get("rarity") if card.get("rarity") not in (None, "", "None") else set_info["name"],
        "category": card["category"],
        "energy": card.get("types") or [],
        "cm": ((card.get("pricing") or {}).get("cardmarket") or {}).get("idProduct"),
        "image": urls[0] if urls else "",
    }
    if (card.get("variants") or {}).get("reverse"):
        # Its own id, so its count and price are its own; ids never change, so saved counts keep matching.
        return [rec, {**rec, "id": rec["id"] + "|reverse", "reverse": True}]
    return [rec]


def main(out):
    sets = [get_json(f"{API}/sets/{s}") for s in SETS]
    with ThreadPoolExecutor(8) as pool:
        details = [list(pool.map(lambda c: get_json(f"{API}/cards/{c['id']}"), s["cards"])) for s in sets]
    pairs = [(s, c) for s, cs in zip(sets, details) for c in cs]
    with ThreadPoolExecutor(16) as pool:  # (url, image) of the first picture that loads, or None
        pictures = list(pool.map(lambda sc: first_picture(picture_urls(sc[1]), lambda u: (u, fetch_art(u))), pairs))

    cards, images = [], []
    for (s, c), got in zip(pairs, pictures):
        url, im = got or ("", None)
        for rec in records(s, c):
            rec["art"], rec["image"] = im is not None, url
            cards.append(rec)
            images.append(im)  # a reverse holo repeats its card's picture in a tile of its own
    ids = [c["id"] for c in cards]
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    assert not dupes, f"duplicate card ids: {dupes}"

    (out / "sheets").mkdir(parents=True, exist_ok=True)
    for old in (out / "sheets").glob("*.webp"):
        old.unlink()
    for first in range(0, len(cards), PER_SHEET):
        sheet = Image.new("RGB", (COLS * TILE_W, ROWS * TILE_H), (20, 22, 30))
        for p, im in enumerate(images[first:first + PER_SHEET]):
            if im is not None:
                sheet.paste(im, ((p % COLS) * TILE_W, (p // COLS) * TILE_H))
        sheet.save(out / "sheets" / f"{first // PER_SHEET}.webp", quality=72, method=6)

    set_meta = [{"id": s["id"], "name": s["name"], "main": True} for s in sets]
    # The page adds the build id to sheet URLs, so a phone never pairs new card data with cached old sheets.
    build_id = hashlib.sha1("\n".join(ids).encode()).hexdigest()[:10]
    with open(out / "cards.json", "w", encoding="utf-8") as fh:
        fh.write('{"build":"%s","sets":' % build_id + json.dumps(set_meta, ensure_ascii=False)
                 + ',"tile":[%d,%d,%d,%d],"cards":[\n' % (TILE_W, TILE_H, COLS, ROWS))
        fh.write(",\n".join(json.dumps(c, ensure_ascii=False) for c in cards))
        fh.write("\n]}\n")
    missing = sum(1 for im in images if im is None)
    print(f"{len(cards)} cards, {len(sets)} sets, {-(-len(cards) // PER_SHEET)} sheets, {missing} without art")


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / "docs"))
