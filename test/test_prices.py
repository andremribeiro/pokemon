"""Checks prices.lookup: each card is priced from its own Cardmarket product,
regular cards from the trend and reverse holos from the holo trend (Cardmarket's
holo columns are the reverse-holo printing for Pokémon), never one for the other.
Run: python3 -I test/test_prices.py (test/run.sh runs it too)."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import prices  # noqa: E402

guides = [{"idProduct": 907607, "trend": 0.04, "trend-holo": 0},
          {"idProduct": 907940, "trend": 149.2},
          {"idProduct": 5, "trend": 0, "trend-holo": 3.5}]


def test_price_by_product_id():
    assert prices.lookup([{"id": "30th-001", "cm": 907607}, {"id": "30th-c-001", "cm": 907940}], guides) \
        == {"30th-001": 0.04, "30th-c-001": 149.2}


def test_reverse_holo_takes_the_holo_trend():
    assert prices.lookup([{"id": "me05-001", "cm": 895789}, {"id": "me05-001|reverse", "cm": 895789, "reverse": True}],
                         [{"idProduct": 895789, "trend": 0.02, "trend-holo": 0.07}]) \
        == {"me05-001": 0.02, "me05-001|reverse": 0.07}


def test_no_fallback_between_regular_and_reverse():
    assert prices.lookup([{"id": "a", "cm": 5}, {"id": "b|reverse", "cm": 907607, "reverse": True}], guides) == {}


def test_card_without_product_id_has_no_price():
    assert prices.lookup([{"id": "a", "cm": None}, {"id": "b", "cm": None}, {"id": "c", "cm": 999}], guides) == {}


def test_shared_product_id_fails():
    try:
        prices.lookup([{"id": "a", "cm": 907607}, {"id": "b", "cm": 907607}], guides)
    except ValueError as e:
        assert "a" in str(e) and "b" in str(e)
    else:
        raise AssertionError("two cards sharing a product id were accepted")


for name, test in list(globals().items()):
    if name.startswith("test_"):
        test()
        print(f"PASS {name}")
