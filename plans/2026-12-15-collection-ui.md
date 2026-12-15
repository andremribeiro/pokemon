# Collection UI: six improvements (Pokémon and Riftbound)

Approved from the mock-up page "Collection UI ideas" (the first six ideas); André asked
for them on both sites and to commit, push and merge once they pass. Built first in
`~/personal/pokemon/docs/index.html`, then ported to `~/personal/riftbound/docs/index.html`
(same page code). Each feature is one commit per repo, with page tests in `test/sync-test.js`.

## Features and the calls made

1. **Undo after a tap.** A + on a tile (grid or list) and a pack's cards show a message
   at the bottom ("Added Surskit. You have 2.") with Undo for 6 seconds. Undo queues the
   previous counts (writes are absolute). A new tap replaces the message; the card
   sheet's stepper shows no message (its count is in view). Signing out or switching
   accounts drops a pending Undo.
2. **Active filters as chips.** Under the count, one chip per filter that differs from
   its default (the same filters the Filters badge counts), each removing just itself,
   plus Clear all when two or more are on. Defaults live in one `FILTERS` object that
   Clear filters and "Show which" also use. Sort, set, search and Reverse holos are not
   filters here (they have their own controls).
3. **Set headings in the grid.** When sorted by set and cards from two or more sets are
   shown, each set starts with its name, owned of total (the set chip's count) and a bar.
   Hidden for other sorts and for a single set.
4. **List view.** A Grid/List switch beside Per row, kept on the device (`pk-view` /
   `rb-view`). The list is the same tiles restyled as rows (thumbnail, name, number and
   rarity, price, count button), so filters, sorting, headings and counts need no second
   renderer. Per row hides in list view. The whole row opens the details; the round
   button adds a copy.
5. **Swipe through card details.** Opened from the collection grid, the sheet pages
   through the cards shown, in their current order: arrows on the picture, a horizontal
   swipe on it, or the arrow keys, with "12 of 452" at the top. Opened from anywhere
   else (Stats, decks) it has no paging.
6. **Add a pack.** An Add pack button (signed in only) opens a sheet: pick the set
   (defaults to the set picked in the strip, else the newest), type the numbers printed
   on the cards separated by spaces or commas. Leading zeros don't matter; a number
   repeated adds that many copies; on Pokémon an r after a number means its reverse
   holo. Matches list with their pictures and current counts; a number with no card, or
   with several cards (Riftbound token numbers), is listed and not added. Add puts all
   copies in one save and shows the Undo message.
