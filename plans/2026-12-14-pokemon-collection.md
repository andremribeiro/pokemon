# Pokémon Collection Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A separate Pokémon card collection site for André's girlfriend, starting with Pitch Black, the 30th Celebration set with its Classic Collection, and Delta Reign, built by cutting down the Riftbound collection site.

**Architecture:** A static GitHub Pages page (`docs/index.html`) reads `cards.json` and sprite sheets made by `build.py` from TCGdex, and `prices.json` made daily by `prices.py` from Cardmarket's price guide. Owned counts live on the device and sync to her own Supabase project. Everything is copied from `~/personal/riftbound` at `ec5ad11` and shares nothing with it at run time.

**Tech Stack:** Plain HTML/CSS/JS with supabase-js from a CDN; Python 3 (stdlib, plus Pillow via `uv run` for the build); Supabase (Postgres with row level security); GitHub Actions and Pages; tests are plain-assert Python scripts, pgserver for SQL, headless Chromium for the page.

**Spec:** `specs/2026-12-14-pokemon-collection-design.md` (repo root; read it before any task).

## Global Constraints

- Repo `~/personal/pokemon`, fresh git history. Copy sources from `~/personal/riftbound` at commit `ec5ad11` (`git -C ~/personal/riftbound show ec5ad11:<path>`), never from its working tree.
- `docs/` is what Pages serves: only site files go there. Specs and plans live at the repo root.
- Card ids are TCGdex card ids (`30th-001`, `30th-c-001`) and never change between builds: saved counts are keyed by them.
- Never show another card's picture or price. A card without one shows without one. Sole exception: a reverse holo shows its regular card's picture, labelled "Reverse holo".
- Browser storage keys use the prefix `pk-` (the Riftbound page uses `rb-` on the same origin, `andremribeiro.github.io`).
- No decks, Meta, friends, trades, wants-list export, spares, or password reset by email.
- `prices.py` stays stdlib-only; the build runs as `uv run --with pillow python -I build.py`.
- JavaScript tooling goes through pnpm (`pnpm dlx playwright install chromium-headless-shell` for the test browser).
- Conventional Commits, one logical change per commit; check each commit's exit status.

## Review Focus

1. A card TCGdex gives no Cardmarket id (`cm` is null): it gets no price, and `prices.py` neither crashes nor counts it as a shared id. Test: Task 2, `test_card_without_product_id_has_no_price`.
2. One picture download fails (TCGplayer answers 403 for some products): the build tries the card's next picture, else leaves the tile empty with `art: false`, and carries on. Test: Task 1, `test_first_picture_falls_through_failures`.
3. A device that also opens the Riftbound site: the Pokémon page never reads or writes `rb-*` keys. Test: Task 4, "Riftbound's saved data is left alone".
4. The Classic Collection has no TCGdex rarity: its rarity is the set name, the Rarity filter offers it, and picking it shows exactly those 30 cards. Test: Task 1, `test_record_without_rarity_takes_set_name`; Task 4, "the Classic Collection is a rarity of its own".
5. 34 cards are named Pikachu: search by name and number finds the one card. Test: Task 4, "name and number find one Pikachu".

---

### Task 1: Repo and card build

**Files:**
- Create: `.gitignore` (copy of Riftbound's: `__pycache__/`, `.venv/`)
- Create: `build.py` (new; reuse Riftbound's `get_json`, `fetch_art` and sheet-writing code)
- Create: `test/test_build.py`
- Generated: `docs/cards.json`, `docs/sheets/*.webp`

**Interfaces:**
- Produces:
  - `SETS: list[str] = ["me05", "30th-c", "30th", "me06"]`: TCGdex set ids in release order; new sets are appended. The page shows the last first.
  - `records(set_info: dict, card: dict) -> list[dict]`: the `cards.json` entries for one TCGdex card (from `/sets/<id>` and `/cards/<id>`), without `art`: the card, then, when `variants.reverse` is true, its reverse holo (id `<id>|reverse`, `"reverse": true`, other fields equal).
  - `picture_urls(card: dict) -> list[str]`: this card's picture candidates, in order.
  - `first_picture(urls: list[str], fetch=fetch_art) -> Image.Image | None`
  - `docs/cards.json`: `{"build": str, "sets": [{"id", "name", "main": true}], "tile": [200, 279, 8, 5], "cards": [{"id", "name", "set", "no", "rarity", "category", "energy", "cm", "image", "art", "reverse"?}]}`, `reverse` present (true) on reverse holos only. A reverse holo's sheet tile repeats its card's picture. Sheet and slot come from the card's index, as in Riftbound. `main` is always true: it keeps the page's set strip code unchanged.

- [ ] **Step 1: Create the repo and commit the spec and plan**

```bash
cd ~/personal/pokemon && git init -b main
git -C ~/personal/riftbound show ec5ad11:.gitignore > .gitignore
git add .gitignore specs plans && git commit -m "docs: add the design and build plan"
```

- [ ] **Step 2: Write the failing tests** in `test/test_build.py` (header and `sys.path` lines as in Riftbound's `test/test_build.py`; at the bottom, run each `test_*` function in order and print `PASS <name>`, as `test/test_prices.py` will too)

```python
SET = {"id": "30th", "name": "30th Celebration"}
CLASSIC = {"id": "30th-c", "name": "30th Classic Collection"}
exeggcute = {"id": "30th-001", "localId": "001", "name": "Exeggcute", "category": "Pokemon", "rarity": "Common",
             "types": ["Grass"], "image": "https://assets.tcgdex.net/en/me/30th/001",
             "pricing": {"cardmarket": {"idProduct": 907607},
                         "tcgplayer": {"unit": "USD", "holofoil": {"productId": 716435}}}}
charizard = {"id": "30th-c-001", "localId": "001", "name": "Charizard", "category": "Pokemon", "rarity": None,
             "types": ["Fire"], "pricing": {"cardmarket": {"idProduct": 907940},
                                            "tcgplayer": {"unit": "USD", "holofoil": {"productId": 714372}}}}
trainer = {"id": "30th-120", "localId": "120", "name": "Professor's Research", "category": "Trainer",
           "rarity": "Uncommon", "pricing": {}}
PITCH = {"id": "me05", "name": "Pitch Black"}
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
        if url == "bad": raise OSError("403")
        return url
    assert build.first_picture(["bad", "good"], fetch) == "good"
    assert build.first_picture(["bad"], fetch) is None
    assert build.first_picture([], fetch) is None
```

- [ ] **Step 3: Run the tests and check they fail**

Run: `uv run -q --with pillow python -I test/test_build.py`
Expected: fails with `ModuleNotFoundError: No module named 'build'`

- [ ] **Step 4: Implement `build.py`**

- `records`: `image` is the first of `picture_urls(card)` or `""`; `cm` is `pricing.cardmarket.idProduct` or `None`; `energy` is `types` or `[]`; a missing `variants` means no reverse holo.
- `picture_urls`: TCGdex `image + "/high.webp"` when `image` is set, then `https://tcgplayer-cdn.tcgplayer.com/product/<productId>_in_1000x1000.jpg` for each entry of `pricing.tcgplayer` that is a dict with a `productId`, without repeats.
- `first_picture`: tries each URL in order, prints `WARN` for each failure, returns the first image or `None`.
- `main(out)`: for each set in `SETS`, `GET /sets/<id>`, then `GET /cards/<id>` per card (thread pool of 8); cards in `SETS` order, then card order within the set. Fetch pictures with `first_picture(picture_urls(card))` (thread pool of 16), once per TCGdex card; its reverse holo reuses that image in its own sheet tile. Set `art`, and set `image` to the URL that worked. Write sheets and `cards.json` as Riftbound's `main` does, with the shape in Interfaces. Print `<cards> cards, <sets> sets, <sheets> sheets, <n> without art`.
- Fail with a clear message if two cards share an id.
- User-Agent `pokemon-collection-build`. The module docstring says what it builds, where the data comes from, and that a new set means appending its TCGdex id to `SETS` and re-running.

- [ ] **Step 5: Run the tests and check they pass**

Run: `uv run -q --with pillow python -I test/test_build.py`
Expected: every line `PASS`, exit 0

- [ ] **Step 6: Run the build**

Run: `uv run --with pillow python -I build.py`
Expected: `613 cards, 4 sets, 16 sheets, 0 without art` (452 cards plus 161 reverse holos; if the reverse count differs from 74 in me05 and 87 in me06, compare with TCGdex's set `cardCount.reverse` before going on) (a non-zero "without art" is acceptable only with a `WARN` per card; look at each one)

- [ ] **Step 7: Commit**

```bash
git add build.py test/test_build.py docs/cards.json docs/sheets && git commit -m "feat(build): build the card list and sheets from TCGdex"
```

### Task 2: Prices

**Files:**
- Create: `prices.py` (keep Riftbound's `get_json` with retries and the `createdAt` date fix; drop `norm`, `pair` and all name matching)
- Create: `test/test_prices.py`
- Generated: `docs/prices.json`

**Interfaces:**
- Consumes: `docs/cards.json` card fields `id`, `set`, `cm` (Task 1)
- Produces:
  - `GAME = 6`
  - `lookup(cards: list[dict], guides: list[dict]) -> dict[str, float]`: card id → euros: `trend` for a regular card, `trend-holo` for a reverse holo, no entry when that value is 0 or missing; raises `ValueError` naming both cards when two regular cards, or two reverse holos, share a non-null `cm`.
  - `docs/prices.json`: `{"updated": ISO date, "trend": {card id: euros}}`

- [ ] **Step 1: Write the failing tests** in `test/test_prices.py`

```python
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
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `python3 -I test/test_prices.py`
Expected: fails with `ModuleNotFoundError: No module named 'prices'`

- [ ] **Step 3: Implement `prices.py`**

`main(site)` downloads `productCatalog/priceGuide/price_guide_6.json`, calls `lookup`, writes `prices.json` only after the download and lookup succeed (temp file, then `os.replace`), and prints `<set>: <priced>/<cards> priced` per set and the guide date. The docstring explains the exact product-id lookup and why there is no holo fallback.

- [ ] **Step 4: Run the tests and check they pass**

Run: `python3 -I test/test_prices.py`
Expected: every line `PASS`

- [ ] **Step 5: Run it on the real data**

Run: `python3 -I prices.py docs`
Expected: `me05: 194/194`, `30th-c: 30/30`, `30th: 161/161`, `me06: 228/228 priced` (reverse holos included) or close to it; look up any card left unpriced on Cardmarket before accepting the gap.

- [ ] **Step 6: Commit**

```bash
git add prices.py test/test_prices.py docs/prices.json && git commit -m "feat(prices): price cards from Cardmarket by product id"
```

### Task 3: Database

**Files:**
- Create: `supabase.sql` (Riftbound's `owned` table, grants and policy only; no `decks`)
- Create: `test/test_sql.py` (Riftbound's harness: `ok`, `as_user`, `refused`, `count` and the auth stub; loads only `supabase.sql`)

**Interfaces:**
- Produces: table `public.owned(user_id uuid, card_id text, n smallint 0..999)`, primary key `(user_id, card_id)`, readable and writable only by its owner.

- [ ] **Step 1: Write the failing tests** (users A and B, one connection)

- `ok("a user saves and reads their own count", ...)`: A inserts `30th-001` with n 2, then `count(conn, A, "30th-001", A) == 2`
- `ok("a user can't see another's counts", count(conn, B, "30th-001", A) is None)`
- `ok("a user can't write another's counts", refused(conn, B, "insert into owned (user_id, card_id, n) values (%s, '30th-002', 1)", (A,), "row-level security"))`
- `ok("counts above 999 are refused", refused(conn, A, "update owned set n = 1000 where card_id = '30th-001'", contains="check"))`
- `ok("the anon role reads nothing", ...)`: as `anon`, `select * from owned` raises permission denied
- `ok("there is no decks table", ...)`: `to_regclass('public.decks') is null`

- [ ] **Step 2: Run the tests and check they fail**

Run: `uv run -q --python 3.12 --with pgserver --with "psycopg[binary]" python -I test/test_sql.py`
Expected: fails reading `supabase.sql` (file not found)

- [ ] **Step 3: Write `supabase.sql`**: Riftbound's first block (`owned`, row level security, revoke from anon, grants, "own rows" policy); header comment `-- Run once in the Supabase SQL editor of the Pokémon project.`

- [ ] **Step 4: Run the tests and check they pass**

Run: same as Step 2. Expected: every line `PASS`

- [ ] **Step 5: Commit**

```bash
git add supabase.sql test/test_sql.py && git commit -m "feat(db): add the owned-cards table and its access rules"
```

### Task 4: The page: Collection and Stats

**Files:**
- Create: `docs/index.html` (from Riftbound's, cut down and adapted)
- Create: `test/fake-supabase.js`, `test/sync-test.js`, `test/run.sh` (from Riftbound's, trimmed)

**Interfaces:**
- Consumes: `cards.json` (Task 1), `prices.json` (Task 2), table `owned` (Task 3).
- Produces: `const SUPABASE_URL = ""; const SUPABASE_KEY = "";` near the top of the script. Empty until André creates the project (Task 5); the page then says sync isn't set up. `test/run.sh` and the workflow read these two lines.

- [ ] **Step 1: Copy the three test files and the page, then trim the tests to their new cases (failing first)**

`run.sh`: drop `test_meta.py` and the `meta.json` link; page variants become `""` and `"?restart"`. `fake-supabase.js`: keep `owned` and auth; drop `decks`, profiles, friendships, trades, `rpc`, `resetPasswordForEmail`, `updateUser`; seed rows use Pokémon ids (`30th-001`, and the 1200 `x…` rows stay); `signUp` returns a session (confirmation is off). In `sync-test.js`, use `byId["30th-001"]` as the test card and keep these cases, reworded for this site:

- sync: taps before the first load on a new device are ignored; loads all 1202 saved rows across 1000-row pages; three quick taps saved in one request; a tap during a save is not lost; a load running during a save doesn't bring back old counts; a failed save keeps the change on the device and says so; the queued change saves when the app comes back; a change queued before closing the app saves on the next start (`?restart`); a failed sign-out keeps the device copy; sign-out clears the device copy (`pk-saved`)
- collection: the tile shows the count; the shown count follows taps; the set strip holds All sets and the four sets, newest first (Delta Reign, 30th Celebration, 30th Classic Collection, Pitch Black); Per row cases (picked, kept in `pk-per-row`, auto); sorting by price puts the dearest card first; the card sheet removes a copy; the card sheet links to Cardmarket for the card
- stats: the value counter is copies times trend price; with every owned card priced there's nothing to show; Show which (both focus and filter cases); Most valuable (at most 10, dearest first, ×n for several copies); without prices Stats says so; with nothing owned Most valuable says so
- sign-in: the signed-out view is read-only; Create account signs in straight away (`#login` hidden, account email shown); there is no Forgot password link (`!document.querySelector('[data-mode="reset"]')`)
- new: `ok("Riftbound's saved data is left alone", ...)`: the test writes `localStorage.setItem("rb-saved", '{"ogn-001-298":4}')` before tapping; after the save `rb-saved` is unchanged and `pk-saved` holds the card's count
- new: `ok("the Classic Collection is a rarity of its own", ...)`: picking rarity `30th Classic Collection` shows exactly the 30 `30th-c` cards
- new: `ok("name and number find one Pikachu", ...)`: typing `pikachu 030` in `#q` leaves exactly `30th-030` visible
- new: `ok("reverse holos are hidden by default", ...)`: with `pk-reverse` unset, no visible tile has `c.reverse`, and the count line and the set progress on Stats leave them out
- new: `ok("showing reverse holos adds them and is kept", ...)`: switching the option to Show makes all 161 reverse-holo tiles visible and stores `pk-reverse`; the `?restart` page starts with them shown
- new: `ok("a reverse holo says so and has its own price", ...)`: `byId["me05-001|reverse"]`'s tile and card sheet contain "Reverse holo", and its sheet price is `prices["me05-001|reverse"]`
- new: `ok("hidden reverse holos still count in worth", ...)`: with reverse holos hidden, owning one copy of `me05-001|reverse` raises the Stats worth by its price

Drop every deck, legend, meta, friend, trade, wants-list, spares, signature, K/DA alias, energy-cost sort, reset-link and new-password case.

- [ ] **Step 2: Run the tests and check they fail**

Run: `bash test/run.sh`
Expected: Python tests PASS; the page tests FAIL or crash (the page still expects Riftbound's data)

- [ ] **Step 3: Cut the page down.** Delete from `docs/index.html`:

- markup: Decks and Friends tabs (header and bottom bar), sections `view-decks`, `view-meta`, `view-friends`, `view-friend`, `view-deck`, the trade bar, dialogs `#export` and `#offer`, the `#export-wants` button, the `data-mode="reset"` link, and their CSS
- script: `BANNED`, `LABEL`, `nameKey`, `printings`, `firstOf`, `aliases`, `aliasCounts`, `decksError`, `savedDecks`, `pendingDecks`, `KEEP`, `spare`, `cheapest`, `cmName`, `MAIN_TYPES`, `DECK_SECTIONS`, `VARIANTS`, `DOMAINS`, `TYPES`, `RARITIES`; every function from `isChampionFor` to `renderDeckList`, `buildDecks`, the Meta functions (`metaDeck` to `allCards`), the Friends and trade functions (`loadSocial` to `buildFriends`), `showWants`, `domainTag`, `rulesText`; any helper only those used (keep `cardLine`, `panel`, `button` only if Stats still calls them)
- sync: the decks and alias branches of `flush`, `fetchOwned`, `load`, `onSession`, sign-out and Discard; `loadSocial` calls; the `reset` and `newpass` login modes and the `PASSWORD_RECOVERY` handling; the `add-`, `deck-` and `friend-` routes

- [ ] **Step 4: Adapt the rest to Pokémon cards**

- Title "Pokémon Collection", brand and app title "Pokémon"; tabs Collection and Stats; login intro "Sign in to track your cards."
- All storage keys `rb-*` → `pk-*`.
- Filters (sheet): Show (All, Owned, Missing, Unpriced), Rarity, Category, Energy. Rarity and Energy options are read from `cards` in first-seen order. Category labels: `Pokemon` → "Pokémon", `Trainer`, `Energy`. State `f = { set, q, show, rarity, category, energy, sort }`.
- Reverse holos: a Show / Hide group in the filter sheet, Hide by default, stored in `pk-reverse` (as Per row is in `pk-per-row`) and not reset by Clear filters. Hidden ones leave the grid, the search, the count line and Stats set progress; worth and Most valuable count every owned card. A reverse holo's tile carries a "Reverse holo" mark (as Riftbound marks Signed) and its card sheet says the picture is the regular card's.
- Sorts: set and number, price high to low, price low to high, name.
- Search matches name and number (`no`), every word in any order, as now.
- Card sheet: picture, name, set name and number, rarity, category, energy, trend price and date, a Cardmarket link (`https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=<name>`; use the product page from `cm` instead only if a product-id URL resolves when tried by hand), the copies stepper.
- `shortSet(s)` is `s.name`. Stats set progress counts owned cards in each set out of its cards.
- `boot` no longer handles aliases or builds decks or friends; it still splits main and other sets (all are main).

- [ ] **Step 5: Run the tests and check they pass**

Run: `bash test/run.sh`
Expected: every line `PASS`, exit 0

- [ ] **Step 6: Look at it.** Serve `docs/` (`python3 -m http.server -d docs`), drive it with the headless browser to Collection (filters open, card sheet open) and Stats, take screenshots at 390x844 (her phone) and 1280x720, and read them. Fix what looks wrong.

- [ ] **Step 7: Commit**

```bash
git add docs/index.html test/fake-supabase.js test/sync-test.js test/run.sh && git commit -m "feat(page): show the Pokémon collection and its stats"
```

### Task 5: Icon, workflow and go-live

**Files:**
- Create: `docs/icon.png` (a plain generic icon, 180x180, no Pokémon logos)
- Create: `.github/workflows/deploy.yml` (from Riftbound's)
- Modify: `docs/index.html` (Supabase URL and key, at go-live)

**Interfaces:**
- Consumes: `prices.py docs` (Task 2), the `SUPABASE_URL`/`SUPABASE_KEY` lines (Task 4).

- [ ] **Step 1: Make the icon** (Pillow; look at it before committing).

- [ ] **Step 2: Write `deploy.yml`.** Riftbound's, without the meta step, the `TOPDECK_API_KEY` env and `docs/meta.json` in the commit step; the commit message becomes `chore(data): update prices`. Add a build-job step that keeps the Supabase project awake: read the URL and key from the two lines in `docs/index.html`, `GET <url>/rest/v1/owned?select=card_id&limit=1` with the `apikey` header, and pass on HTTP 200 or 401, fail on anything else (a paused project then shows as a failed run). Skip it while the URL is empty. Before writing it, look up Supabase's current rule for what counts as activity for free-project pausing, and cite it in a comment on the step; if a REST request doesn't count, use what does.

- [ ] **Step 3: Check the workflow parses**: `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/deploy.yml'))"` (or `uv run --with pyyaml …`). Expected: no error.

- [ ] **Step 4: Commit**

```bash
git add docs/icon.png .github/workflows/deploy.yml && git commit -m "ops(deploy): publish the site and refresh prices daily"
```

- [ ] **Step 5: Go-live, done by André or with his explicit go-ahead for each outward step**

1. Create the public GitHub repo `andremribeiro/pokemon`, add it as `origin`, push `main`; Settings → Pages → Source: GitHub Actions.
2. Create the Supabase project; run `supabase.sql` in its SQL editor; Authentication: email confirmation off, Site URL and redirect URL `https://andremribeiro.github.io/pokemon/`.
3. Put the project URL and publishable key into `docs/index.html`; commit `feat(page): connect to the Pokémon Supabase project`; push.
4. Check the deploy run is green (the keep-awake step included), open the site, create a test account, tap a card on two devices, delete the test account from the dashboard.
5. She creates her account.
