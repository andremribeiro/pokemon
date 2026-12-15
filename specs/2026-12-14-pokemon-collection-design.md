# Pokémon collection site: design

2026-12-14. Status: draft, for André's approval.

## Intent

A card collection tracker for André's girlfriend, built from the Riftbound
collection site (`~/personal/riftbound`) but entirely separate from it. She
collects the Pokémon TCG **30th Celebration** set (released 2026-09-16) with
its Classic Collection, **Pitch Black** (2026-07-17) and **Delta Reign**
(2026-11-06), and may collect more sets later. She wants to see which cards of a set she has, how
many copies, which are still missing, and what they are worth.

## Goals

- One tile per card of each collected set, with its picture, owned count and
  Cardmarket price; owned / missing filters and a per-set progress count.
- Her counts sync across her devices through her own sign-in, and survive
  offline use and storage eviction (iPhone Safari can delete a site's saved
  data after 7 days without a visit).
- Adding a set is one line in the build plus a rebuild, done by André.
- Prices refresh daily without anyone touching it.

## Non-goals

- Decks, the Meta view, deck rules, the ban list, friends, trades, the
  Cardmarket wants-list export, spares. All Riftbound-specific or social; she
  needs none of them.
- Every Pokémon set in the catalogue (decided: a list of sets, see Approaches).
- Showing reverse holos by default. They are tracked (see Page) but hidden
  until she switches them on (André, 2026-12-15).

## Anti-goals

- Anything shared with the Riftbound site such that a change to one can break
  the other: no shared code, repo, Supabase project, workflow or browser
  storage keys.
- A wrong picture or wrong price. A card with no picture or no price shows
  without one; never another card's (the Riftbound build learned this:
  pictures borrowed from another printing showed wrong art). One exception,
  labelled: a reverse holo shows its regular card's picture, which differs
  only in the shine, with "Reverse holo" on the tile and in its details.
- Losing her counts.

## Constraints

- Static GitHub Pages site, no page build step, same as Riftbound. Pages on a
  free GitHub plan needs a public repo.
- **Same browser origin as Riftbound.** Both sites live at
  `andremribeiro.github.io/<repo>`, which is one origin, so they share
  `localStorage`. The Riftbound page keeps its data under `rb-*` keys; this
  page must use its own prefix (`pk-*`) or the two would read and overwrite
  each other's saved counts on any device that opens both.
- Supabase free plan: two active projects per organisation; this is the second.
- Card data from TCGdex (`api.tcgdex.net/v2/en`, free, no key). Checked
  2026-12-14: set `30th` (161 cards: 001-158 plus Mew B, G, R; 34 of them are
  Pikachu cards) and `30th-c`, the Classic Collection (30 cards). Every `30th`
  card has a TCGdex picture; no `30th-c` card has one. TCGdex does carry
  Cardmarket product ids for both sets, Classic Collection included (checked:
  `30th-c-001` Charizard → 907940, `30th-c-030` Magikarp → 907968, both priced
  in the guide). Added 2026-12-15: `me05` Pitch Black (120 cards) and `me06`
  Delta Reign (141 cards), every card pictured and with a Cardmarket id; 452
  cards in all (613 records with reverse holos, see Build). Unlike the 30th Celebration, both have reverse
  holos (74 and 87 cards), which Cardmarket prices as the product's "holo"
  trend.
- Prices from Cardmarket's public daily price guide for Pokémon
  (`productCatalog/priceGuide/price_guide_6.json`, about 16 MB, 81,649
  products). The same source the Riftbound site uses (game 22 there).

## Approaches

**Where it lives** (decided: 1)

1. **New repo, copied from Riftbound and cut down.** Own site, own Supabase
   project, own workflow; nothing in Riftbound can break it. Cost: a fix to
   the shared parts (sync, grid) has to be copied across by hand.
2. Second page in the Riftbound repo (`docs/pokemon/`). One deploy, shared
   code, but not separate: Riftbound changes can break it. Rejected.
3. One page with a game switch. Tightest coupling. Rejected.

**Which sets** (decided: 1)

1. **A list of set ids in the build.** Starts as `me05`, `30th-c`, `30th` and
   `me06`; André adds a line when she starts a set. Each set is about 5 picture sheets, so
   the picture packing and fast loading carry over unchanged.
2. Every Pokémon set from day one (~170 sets, ~20,000 cards). She could start
   any set herself, but the page would need per-set loading and hotlinked
   pictures. Rejected as more work than "might do more sets" needs.

## Design

### Repo

- `~/personal/pokemon`, a fresh git repo (no Riftbound history), GitHub repo
  `andremribeiro/pokemon`, site at `andremribeiro.github.io/pokemon/`.
- Copied from Riftbound at `ec5ad11`: `docs/index.html`, `build.py`,
  `prices.py`, `supabase.sql`, `.github/workflows/deploy.yml`, `test/`,
  `.gitignore`. Not copied: `meta.py`, `docs/meta.json`, `supabase-friends.sql`,
  `test/test_meta.py`, the Riftbound sheets, `cards.json`, `prices.json` and
  icon.

### Build (`build.py`)

- `SETS = ["me05", "30th-c", "30th", "me06"]`: TCGdex set ids in release order, new sets
  appended; the page shows the last first, as Riftbound shows newest first.
- For each set, `GET /sets/<id>` for the card list, then `GET /cards/<card id>`
  for each card's details.
- Card record in `cards.json`:
  - `id`: TCGdex card id (`30th-001`, `30th-c-001`). Saved counts are keyed by
    it, so it must never change between builds.
  - `name`, `set` (set id), `no` (TCGdex `localId`: `001`, `B`).
  - `rarity`: TCGdex rarity; when TCGdex has none (all of `30th-c`), the set's
    TCGdex name ("30th Classic Collection").
  - `category`: Pokémon, Trainer or Energy.
  - `energy`: a Pokémon's types (Fire, Water, ...), empty for the rest.
  - `cm`: Cardmarket product id (TCGdex `pricing.cardmarket.idProduct`).
  - `image`: the source picture URL; `art`: whether the tile has a picture.
  - `reverse: true` on reverse-holo records only.
- Reverse holos: every card TCGdex marks `variants.reverse` gets a second
  record right after it, id `<id>|reverse`, same fields and picture. 161
  today (74 in Pitch Black, 87 in Delta Reign; none in the 30th Celebration),
  613 records in all, 16 sheets.
- Picture, first that exists, always of this card:
  1. the TCGdex picture (`<image>/high.webp`);
  2. the TCGplayer picture of this card's own TCGplayer product
     (`pricing.tcgplayer.<variant>.productId` →
     `tcgplayer-cdn.tcgplayer.com/product/<id>_in_1000x1000.jpg`; this is how
     the Classic Collection gets its pictures; checked: 714372, Charizard,
     returns the image);
  3. none: the tile shows the name.
  No borrowing from other cards (`borrow_art` and the Riftbound gallery /
  Riftcodex / TCGplayer-catalogue merging are deleted).
- Sprite sheets as now: 200x279 tiles (Pokémon cards share Riftbound's
  aspect), 8x5 per sheet, build id in sheet URLs.
- Run locally when a set is added, as Riftbound's is:
  `uv run --with pillow python -I build.py`, then commit `docs/`.

### Prices (`prices.py`)

- Download Cardmarket's price guide for game 6 and write
  `prices.json` = `{"updated": ..., "trend": {card id: euros}}` by looking up
  each card's `cm` product id. A regular card takes the product's trend
  price, a reverse holo its "holo" trend (on Cardmarket Pokémon, the holo
  columns are the reverse-holo printing). No fallback from one to the other:
  that would be another card's price (my call, see Calls made).
- Prints price coverage per set, and fails if two regular cards, or two
  reverse holos, share one product id (a card and its reverse holo share it
  by design).
- Exact lookup by product id: the Riftbound name matching (which would fail
  here: 34 cards are named Pikachu) is deleted.
- Writes only after a successful download, so an outage keeps the committed
  file (as now).

### Page (`docs/index.html`)

Keeps, adapted:

- Collection view: set chips, search by name or number, grid with counts,
  card sheet with the copies stepper, sort (set and number, price both ways,
  name).
- Filters: owned / missing, rarity, category, energy type. The rarity list is
  read from `cards.json`, not hard-coded (Pokémon rarities vary by era).
- Reverse holos: a Show / Hide option, Hide by default, kept on the device
  (`pk-reverse`) like Per row. Hidden reverse holos leave the grid, the
  search, the card count and set progress; their saved counts are untouched.
  Collection worth and Most valuable always include the reverse holos she
  owns, since that is money she has either way (my call, see Calls made).
  Shown, a reverse holo's tile and details say "Reverse holo".
- Stats view: collection worth, most valuable, per-set progress.
- Sign-in, sync, offline pending changes, the "device copy belongs to this
  account" guard, all as now, minus decks.
- Header: "Pokémon" brand, title "Pokémon Collection", tabs Collection and
  Stats.
- `localStorage` keys renamed `rb-*` → `pk-*` (see Constraints).
- Card sheet links to Cardmarket (search by name and set, or the product page
  if a product-id URL works).

Deletes: Decks, deck editor, Meta, Friends, friend view, trades and trade bar,
wants-list export, `BANNED`, deck-rule helpers (`nameKey` printings logic,
`KEEP`, `spare`, champion / legend / domain code), energy-cost sort, and the
`aliases` handling (a new site has no old ids to map).

### Supabase

- New project, created by André. Run a trimmed `supabase.sql`: the `owned`
  table with its row level security only (no `decks` table).
- The page gets the new project's URL and publishable key.
- Auth: Site URL and redirect list point at `andremribeiro.github.io/pokemon/`,
  not copied from Riftbound (sign-up and reset links return there).
- Email confirmation off, as on the Riftbound project (André, 2026-12-14):
  she signs up from the page and is signed in straight away.
- No password reset by email: Supabase's built-in mailer only sends to members
  of the project's organisation, and there is no custom mail server. The page
  drops "Forgot password?" rather than show a link whose email never arrives;
  André resets her password from the dashboard if she forgets it (my call,
  see Calls made).
- Free projects pause after a week without activity, and only André can
  restore one from the dashboard; while paused she can't sign in or sync. The
  daily workflow makes one small request to her database to keep it awake
  (my call, see Calls made; check at build time that it counts as activity).

### Workflow (`.github/workflows/deploy.yml`)

- Same shape: build job (prices, commit `prices.json` on scheduled runs,
  upload) and a separate deploy job. The meta step and `TOPDECK_API_KEY` go.
- Daily schedule as now (Cardmarket's guide updates about 01:40 UTC).

### Tests (`test/`)

- `test_build.py`: record shaping from TCGdex data (rarity fallback, energy
  types) and the picture order (TCGdex, then own TCGplayer product, then none;
  never another card's).
- `test_prices.py`: lookup by product id, no price when the product or its
  trend is missing, failure on a product id shared by two cards.
- `test_sql.py`: `owned` row level security only.
- `sync-test.js` / `fake-supabase.js`: owned-count sync, offline pending and
  the account guard; deck and friend cases removed.
- `run.sh`: drops the meta test and the meta.json link.

## Left to the builder

- Colours, accent and the new icon (a plain generic icon; no Pokémon logos).
- TCGdex picture quality and format, within the 200x279 tile.
- Filter and label wording.
- Order of work and commit split.

## Calls made (for André to check)

- Fresh repo without Riftbound's history, named `pokemon`.
- Regular cards priced from the trend, reverse holos from the holo trend,
  never one standing in for the other.
- Hidden reverse holos still count in collection worth and Most valuable.
- A daily keep-awake request to the Supabase project in the workflow, so she
  is never locked out by a paused project.
- Classic Collection rarity shown as "30th Classic Collection", the set's
  name (TCGdex has none).
- "Forgot password?" removed from the sign-in form; André resets her
  password from the Supabase dashboard if needed.
- Decks, Meta, Friends, trades and the wants-list export all removed.
