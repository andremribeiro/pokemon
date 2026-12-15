"""Price the cards in cards.json from Cardmarket's daily Pokémon price guide.

Run:  python3 prices.py [site_dir]      (stdlib only; the deploy workflow runs it daily)
Writes <site_dir>/prices.json: {"updated": ..., "trend": {card id: euros}}.

Each card carries its Cardmarket product id (from TCGdex, see build.py), so a
price is an exact lookup, never a match by name: the 30th Celebration alone has
34 cards named Pikachu. A regular card takes the product's trend price, a
reverse holo its holo trend: for Pokémon, Cardmarket's holo columns are the
reverse-holo printing of the same product. Neither stands in for the other,
since that would show another printing's price; a card without its own price
shows none. Cardmarket's files carry no CORS headers, so the page can't fetch
them itself.
"""

import json
import os
import sys
import time
import urllib.request
from collections import defaultdict
from datetime import datetime
from pathlib import Path

CM = "https://downloads.s3.cardmarket.com/productCatalog"
GAME = 6  # Pokémon's game id on Cardmarket


def get_json(url, tries=3):
    req = urllib.request.Request(url, headers={"User-Agent": "pokemon-collection-prices"})
    for attempt in range(1, tries + 1):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except OSError:
            if attempt == tries:
                raise
            time.sleep(10 * attempt)


def lookup(cards, guides):
    """{card id: euros} for every card whose own product and printing have a price."""
    by_product = {g["idProduct"]: g for g in guides}
    seen, out = {}, {}
    for c in cards:
        if c.get("cm") is None:
            continue
        key = (c["cm"], bool(c.get("reverse")))  # a card and its reverse holo share the product
        if key in seen:
            raise ValueError(f"{seen[key]} and {c['id']} share Cardmarket product {c['cm']}")
        seen[key] = c["id"]
        price = by_product.get(c["cm"], {}).get("trend-holo" if c.get("reverse") else "trend")
        if price:
            out[c["id"]] = price
    return out


def main(site):
    data = json.loads((site / "cards.json").read_text(encoding="utf-8"))
    guide = get_json(f"{CM}/priceGuide/price_guide_{GAME}.json")
    prices = lookup(data["cards"], guide["priceGuides"])
    # Cardmarket writes the offset as +0100, which Safari's date parser rejects.
    updated = datetime.strptime(guide["createdAt"], "%Y-%m-%dT%H:%M:%S%z").isoformat()
    tmp = site / "prices.json.tmp"  # written whole, then swapped in, so a failure can't leave half a file to commit
    tmp.write_text(json.dumps({"updated": updated, "trend": prices}, separators=(",", ":")))
    os.replace(tmp, site / "prices.json")
    per_set = defaultdict(list)
    for c in data["cards"]:
        per_set[c["set"]].append(c["id"] in prices)
    for s, priced in per_set.items():
        print(f"{s}: {sum(priced)}/{len(priced)} priced")
    print(f"{len(prices)}/{len(data['cards'])} cards priced, guide of {updated}")


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / "docs"))
