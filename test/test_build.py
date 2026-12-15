"""Checks how build.py turns TCGdex cards into cards.json records and which
picture each card gets: its own TCGdex scan, else its own TCGplayer product's
picture (the Classic Collection has no TCGdex scans), never another card's.
Run: uv run --with pillow python -I test/test_build.py (test/run.sh runs it too)."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import build  # noqa: E402

SET = {"id": "30th", "name": "30th Celebration"}
CLASSIC = {"id": "30th-c", "name": "30th Classic Collection"}
PITCH = {"id": "me05", "name": "Pitch Black"}
exeggcute = {"id": "30th-001", "localId": "001", "name": "Exeggcute", "category": "Pokemon", "rarity": "Common",
             "types": ["Grass"], "image": "https://assets.tcgdex.net/en/me/30th/001",
             "pricing": {"cardmarket": {"idProduct": 907607},
                         "tcgplayer": {"unit": "USD", "holofoil": {"productId": 716435}}}}
charizard = {"id": "30th-c-001", "localId": "001", "name": "Charizard", "category": "Pokemon", "rarity": None,
             "types": ["Fire"], "pricing": {"cardmarket": {"idProduct": 907940},
                                            "tcgplayer": {"unit": "USD", "holofoil": {"productId": 714372}}}}
trainer = {"id": "30th-120", "localId": "120", "name": "Professor's Research", "category": "Trainer",
           "rarity": "Uncommon", "pricing": {}}
tropius = {"id": "me05-001", "localId": "001", "name": "Tropius", "category": "Pokemon", "rarity": "Common",
           "types": ["Grass"], "image": "https://assets.tcgdex.net/en/me/me05/001",
           "variants": {"normal": True, "reverse": True}, "pricing": {"cardmarket": {"idProduct": 895789}}}


def test_record_from_tcgdex():
    assert build.records(SET, exeggcute) == [{"id": "30th-001", "name": "Exeggcute", "set": "30th", "no": "001",
        "rarity": "Common", "category": "Pokemon", "energy": ["Grass"], "cm": 907607,
        "image": "https://assets.tcgdex.net/en/me/30th/001/high.webp"}]


def test_reverse_holo_follows_its_card():
    card, rev = build.records(PITCH, tropius)
    assert "reverse" not in card and rev == {**card, "id": "me05-001|reverse", "reverse": True}


def test_record_without_rarity_takes_set_name():
    assert build.records(CLASSIC, charizard)[0]["rarity"] == "30th Classic Collection"


def test_rarity_written_as_none_takes_set_name():
    # TCGdex's real records for the Classic Collection carry the string "None", not null.
    assert build.records(CLASSIC, {**charizard, "rarity": "None"})[0]["rarity"] == "30th Classic Collection"


def test_trainer_has_no_energy_and_no_product_id():
    [r] = build.records(SET, trainer)
    assert r["energy"] == [] and r["cm"] is None and r["image"] == ""


def test_picture_order():
    assert build.picture_urls(exeggcute) == ["https://assets.tcgdex.net/en/me/30th/001/high.webp",
        "https://tcgplayer-cdn.tcgplayer.com/product/716435_in_1000x1000.jpg"]
    assert build.picture_urls(charizard) == ["https://tcgplayer-cdn.tcgplayer.com/product/714372_in_1000x1000.jpg"]
    assert build.picture_urls(trainer) == []


def test_first_picture_falls_through_failures():
    def fetch(url):
        if url == "bad":
            raise OSError("403")
        return url
    assert build.first_picture(["bad", "good"], fetch) == "good"
    assert build.first_picture(["bad"], fetch) is None
    assert build.first_picture([], fetch) is None


for name, test in list(globals().items()):
    if name.startswith("test_"):
        test()
        print(f"PASS {name}")
