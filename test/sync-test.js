const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Headless Chromium may report the page as hidden; the resume handler needs "visible".
Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true });
const resume = () => document.dispatchEvent(new Event("visibilitychange"));

(async () => {
  const out = [], ok = (name, cond) => out.push((cond ? "PASS " : "FAIL ") + name);
  try {
    while (!cards.length) await sleep(100);  // cards.json is real I/O, not virtual time
    await sleep(300);
    const c = byId["30th-001"], add = c.t.add;
    const server = () => __db.find((r) => r.card_id === c.id && r.user_id === "u1")?.n;
    const queued = () => JSON.parse(localStorage.getItem("pk-pending") || "{}");
    const removeOne = (x = c) => { x.t.tile.querySelector(".art").click(); $("#card-body .stepper button").click(); $("#card").close(); };
    const visible = () => cards.filter((x) => !x.t.tile.hidden);
    const chip = (key, value) => document.querySelector(`#filter-groups .chip[data-key="${key}"][data-value="${value}"]`).click();
    const search = (q) => { $("#q").value = q; $("#q").dispatchEvent(new Event("input")); };
    const setLine = (id) => (document.querySelector(`#stat-sets [data-set="${id}"]`)?.textContent ?? "").match(/(\d+) of (\d+) cards/);

    if (location.search.includes("restart")) {
      await sleep(1000);
      ok("a change queued before closing the app saves on the next start", server() === 5 && qty(c) === 5 && !Object.keys(queued()).length);
      ok("the Per row picked before closing the app applies on the next start", getComputedStyle($("#grid")).gridTemplateColumns.split(" ").length === 5
        && [...document.querySelectorAll("select.per-row")].every((s) => s.value === "5"));
      ok("reverse holos shown before closing the app are shown on the next start", visible().filter((x) => x.reverse).length === 161);
    } else {
      ok("signed-out view is read-only", document.body.classList.contains("ro") && !$("#login").hidden);
      ok("there is no Forgot password link", !document.querySelector('[data-mode="reset"]'));
      document.querySelector('.login-alt [data-mode="signup"]').click();
      $("#email").value = "new@example.com"; $("#password").value = "longenough"; $("#login").requestSubmit();
      await sleep(300);
      ok("Create account signs in straight away", __signups.includes("new@example.com") && $("#login").hidden
        && $("#who-email").textContent === "new@example.com");
      $("#signout").click(); await sleep(300);
      ok("after signing out, the form offers Sign in again", !$("#login").hidden && $("#login-go").textContent === "Sign in");

      localStorage.setItem("rb-saved", '{"ogn-001-298":4}');  // what the Riftbound page keeps on the same origin
      $("#email").value = "me@example.com"; $("#password").value = "pw"; $("#login").requestSubmit();
      await sleep(10);
      add.click();
      await sleep(1000);
      ok("taps before the first load on a new device are ignored", qty(c) === 2 && server() === 2 && __calls === 0);
      ok("loads all 1202 saved rows across 1000-row pages", Object.keys(saved).length === 1202);

      add.click(); add.click(); add.click();
      await sleep(1000);
      ok("three quick taps saved in one request", __calls === 1 && server() === 5);
      ok("Riftbound's saved data is left alone", localStorage.getItem("rb-saved") === '{"ogn-001-298":4}'
        && JSON.parse(localStorage.getItem("pk-saved"))[c.id] === 5);
      ok("the tile shows the count", c.t.qty.textContent === "5" && !c.t.tile.classList.contains("missing"));

      // Reverse holos: hidden by default everywhere but worth.
      const rev = byId["me05-001|reverse"];
      ok("reverse holos are hidden by default", local.get("pk-reverse", null) === null && visible().length === 452
        && !visible().some((x) => x.reverse) && $("#count").textContent.startsWith("452 cards"));
      location.hash = "stats"; await sleep(50);
      ok("set progress leaves hidden reverse holos out", setLine("me05")?.[2] === "120");
      const worth = () => $("#worth-value").textContent;
      const before = worth();
      rev.t.add.click(); await sleep(50);
      ok("hidden reverse holos still count in worth", prices[rev.id] > 0
        && worth() === euro(cards.reduce((s, x) => s + qty(x) * (prices[x.id] || 0), 0)) && worth() !== before
        && setLine("me05")?.[1] === "1");  // me05-002 from the database; the reverse holo isn't counted while hidden
      location.hash = "collection"; await sleep(50);
      chip("reverse", "show");
      ok("showing reverse holos adds them and is kept", visible().filter((x) => x.reverse).length === 161
        && local.get("pk-reverse") === true && $("#count").textContent.startsWith("613 cards"));
      openCard(rev); await sleep(50);
      ok("a reverse holo says so and has its own price", rev.t.tile.textContent.includes("Reverse holo")
        && !byId["me05-001"].t.tile.textContent.includes("Reverse holo")
        && $("#card-body").textContent.includes("Reverse holo") && $("#card-body").textContent.includes(euro(prices[rev.id])));
      $("#card").close();
      location.hash = "stats"; await sleep(50);
      ok("shown, reverse holos count in set progress", setLine("me05")?.[2] === "194" && setLine("me05")?.[1] === "2");
      location.hash = "collection"; await sleep(50);
      removeOne(rev); await sleep(50);
      chip("reverse", "hide");

      location.hash = "stats"; await sleep(50);
      const expected = cards.reduce((sum, x) => sum + qty(x) * (prices[x.id] || 0), 0);
      ok("the value counter is on Stats, copies times trend price", !$("#view-stats").hidden && prices[c.id] > 0
        && !$("#worth").hidden && worth() === euro(expected) && Math.abs(expected - 5 * prices[c.id] - prices["me05-002"]) < 1e-9);
      ok("the shown count follows taps", $("#count").textContent.endsWith(", 2 owned"));  // this card and me05-002
      ok("with every owned card priced, there's nothing to show", $("#show-unpriced").hidden);
      const unpriced = byId["me06-001"], heldPrice = prices[unpriced.id];
      delete prices[unpriced.id];
      unpriced.t.add.click(); await sleep(50);
      // Filters left on Collection must not hide what Show which promises.
      search("zzz");
      document.querySelector('#sets [data-set="me05"]').click();
      chip("energy", "Fire");
      $("#show-unpriced").focus(); $("#show-unpriced").click(); await sleep(50);
      ok("after 'Show which' the keyboard focus is on the Collection heading, not lost", document.activeElement === $("#view-collection h1"));
      ok("'Show which' on Stats opens Collection with exactly the owned cards without a price", !$("#view-collection").hidden
        && visible().length === 1 && visible()[0] === unpriced && $("#worth-label").textContent.includes("1 owned card has no price"));
      ok("'Show which' clears the search and set left on Collection, and says so", $("#q").value === ""
        && document.querySelector('#sets [data-set="all"]').getAttribute("aria-pressed") === "true"
        && [...$("#sets").querySelectorAll(".chip")].filter((x) => x.getAttribute("aria-pressed") === "true").length === 1);
      removeOne(unpriced); await sleep(50);
      prices[unpriced.id] = heldPrice;
      chip("show", "all");

      ok("the Classic Collection is a rarity of its own", (chip("rarity", "30th Classic Collection"), visible().length === 30)
        && visible().every((x) => x.set === "30th-c"));
      chip("rarity", "");
      search("pikachu 030");
      ok("name and number find one Pikachu", visible().length === 1 && visible()[0] === byId["30th-030"]);
      const onlyNamed = (name) => visible().length > 0 && visible().every((x) => x.name === name);
      search("pokemon catcher");
      ok("search finds a name without its accents", onlyNamed("Pokémon Catcher"));
      search("POKÉ pad");
      ok("search with accents and capitals still finds the name", onlyNamed("Poké Pad"));
      search("");

      const pressed = (sel) => document.querySelector(sel)?.getAttribute("aria-pressed") === "true";
      const strip = [...document.querySelectorAll("#main-sets .chip")].map((b) => b.dataset.set);
      ok("the set strip holds All sets and the four sets, newest first", strip.join() === "all,me06,30th,30th-c,me05" && pressed('#sets [data-set="all"]'));
      document.querySelector('#sets [data-set="30th-c"]').click();
      ok("a set chip shows only that set", visible().length === 30 && visible().every((x) => x.set === "30th-c"));
      document.querySelector('#sets [data-set="all"]').click();
      // Per row: kept on this device; auto fits the width again.
      const perRow = () => [...document.querySelectorAll("select.per-row")], cols = () => getComputedStyle($("#grid")).gridTemplateColumns.split(" ").length;
      const pickRow = (s, v) => { s.value = v; s.dispatchEvent(new Event("change")); }, autoCols = cols();
      pickRow(perRow()[0], "2"); await sleep(50);
      ok("Per row sets the collection's columns and is kept", perRow().length === 1 && autoCols !== 2 && cols() === 2 && local.get("pk-per-row") === 2);
      pickRow(perRow()[0], ""); await sleep(50);
      ok("Per row: auto fits the width again", cols() === autoCols && local.get("pk-per-row") === 0);
      // A reverse holo has its card's picture, so a tile too small for the label still needs a mark (6 per row on a phone).
      chip("reverse", "show"); pickRow(perRow()[0], "6"); $("#grid").style.width = "360px"; await sleep(100);
      const revTile = byId["me05-001|reverse"].t.tile, revMark = revTile.querySelector(".rev");
      ok("a reverse holo stays marked on a small tile", revTile.getBoundingClientRect().width <= 60 && revMark.offsetWidth > 0);
      $("#grid").style.width = ""; pickRow(perRow()[0], ""); chip("reverse", "hide"); await sleep(50);
      chip("sort", "price-desc");
      const first = byId[$("#grid").querySelector(".tile:not([hidden]) .art").dataset.id];
      ok("sorting by price puts the dearest shown card first", prices[first.id] === Math.max(...visible().map((x) => prices[x.id] ?? 0)));
      chip("sort", "set");

      add.click(); await sleep(620); add.click();  // second tap lands while the first save is in flight
      await sleep(1000);
      ok("a tap during a save is not lost", server() === 7 && qty(c) === 7 && !Object.keys(queued()).length);
      removeOne();
      await sleep(1000);
      ok("the card sheet removes a copy", server() === 6);
      c.t.tile.querySelector(".art").click();
      const link = document.querySelector('#card-body a[href*="cardmarket.com"]');
      ok("the card sheet links to Cardmarket for the card", new URL(link.href).searchParams.get("searchString") === "Exeggcute"
        && link.href.includes("/Pokemon/") && link.target === "_blank");
      $("#card").close();

      __latency = 700;  // a slow load; the save below would finish first without serialising
      resume(); await sleep(10); add.click();
      await sleep(4000);
      __latency = 50;
      ok("a load running during a save doesn't bring back old counts", server() === 7 && qty(c) === 7);
      __fail = true; add.click();
      await sleep(1000);
      ok("a failed save keeps the change on the device and says so", queued()[c.id] === 8 && server() === 7 && $("#status").classList.contains("err"));
      __fail = false; resume();
      await sleep(500);
      ok("the queued change saves when the app comes back", server() === 8 && !Object.keys(queued()).length);

      // Most valuable: a card and its reverse holo share a name, so the rows must tell them apart.
      location.hash = "stats"; await sleep(50);
      const pair = [byId["me06-001"], byId["me06-001|reverse"]];
      for (const x of pair) x.t.add.click();
      await sleep(50);
      const topCards = [...document.querySelectorAll("#stat-top .nm")].map((b) => byId[b.dataset.id]);
      const ownedPriced = cards.filter((x) => qty(x) > 0 && prices[x.id] != null).sort((a, b) => prices[b.id] - prices[a.id]);
      ok("Most valuable lists your dearest owned cards, at most 10, dearest first", topCards.length > 0
        && topCards.length === Math.min(10, ownedPriced.length) && topCards.every((x, i) => prices[x.id] === prices[ownedPriced[i].id]));
      const topLines = [...document.querySelectorAll("#stat-top .trade-line")];
      ok("a card you own several copies of shows how many", topLines.some((l) => l.querySelector(".num").textContent.startsWith("×"))
        && topLines.every((l) => { const x = byId[l.querySelector(".nm").dataset.id]; return l.querySelector(".num").textContent === (qty(x) > 1 ? `×${qty(x)}` : ""); }));
      const label = (row) => row && [...row.children].filter((e) => !e.matches(".price, .num")).map((e) => e.textContent).join(" ");
      const rows = pair.map((x) => label(document.querySelector(`#stat-top .nm[data-id="${x.id}"]`)?.closest(".trade-line")));
      ok("Most valuable tells a card from its reverse holo", rows.every(Boolean) && rows[0] !== rows[1] && rows[1].includes("Reverse holo"));
      for (const x of pair) removeOne(x);
      await sleep(50);
      const [heldPrices, heldDate] = [prices, pricesDate];
      prices = {}; pricesDate = null; renderAll();  // what a failed prices.json load leaves
      ok("without prices, Stats hides the value and says prices aren't loaded", $("#worth").hidden && $("#stat-top").textContent === "Prices aren't loaded.");
      prices = heldPrices; pricesDate = heldDate; renderAll();

      // Collection UI: undo, filter chips, set headings, list view, paging through details, adding a pack.
      location.hash = "collection"; await sleep(50);
      const rowOf = (x) => __db.find((r) => r.card_id === x.id && r.user_id === "u1")?.n ?? 0;
      const sk = byId["me06-002"], skBefore = qty(sk);
      sk.t.add.click(); await sleep(50);
      ok("a tap says what changed, with Undo", !$("#toast").hidden && !$("#toast-undo").hidden
        && $("#toast-text").textContent === `Added ${sk.name}. You have ${skBefore + 1}.`);
      ok("the message is read out from a live region that's always there", $("#toast-live").textContent === $("#toast-text").textContent
        && !$("#toast-live").closest("[hidden]") && !$("#toast").hasAttribute("role"));
      await sleep(1000);
      const savedTap = rowOf(sk);
      $("#toast-undo").click(); await sleep(1000);
      ok("Undo puts the count back and saves it", savedTap === skBefore + 1 && qty(sk) === skBefore && rowOf(sk) === skBefore && $("#toast").hidden);
      sk.t.add.click(); sk.t.tile.querySelector(".art").click(); $("#card-body .stepper button:last-of-type").click(); $("#card").close();
      $("#toast-undo").click(); await sleep(50);
      ok("Undo leaves a card alone once it has changed again", qty(sk) === skBefore + 2);
      removeOne(sk); removeOne(sk); await sleep(50);

      const activeChips = () => [...document.querySelectorAll("#active-filters .chip")].map((b) => b.textContent.replace("×", "").trim());
      ok("with no filters on, there are no filter chips", $("#active-filters").hidden && !activeChips().length);
      chip("show", "owned"); chip("rarity", "Rare");
      ok("each active filter shows as a chip, with Clear all", !$("#active-filters").hidden && activeChips().join() === "Owned,Rare"
        && !!document.querySelector("#active-filters [data-clear]"));
      ok("a filter chip is a button that removes, not a toggle", !document.querySelector("#active-filters [aria-pressed]"));
      document.querySelector('#active-filters .chip[data-key="rarity"]').focus();
      document.querySelector('#active-filters .chip[data-key="rarity"]').click();
      ok("after removing a filter, the focus stays on the filter chips", $("#active-filters").contains(document.activeElement));
      ok("a chip's × removes just that filter", f.rarity === "" && f.show === "owned" && activeChips().join() === "Owned"
        && !document.querySelector("#active-filters [data-clear]") && visible().every((x) => qty(x) > 0));
      chip("energy", "Fire"); document.querySelector("#active-filters [data-clear]").click();
      ok("Clear all removes every filter", f.show === "all" && f.energy === "" && $("#active-filters").hidden && visible().length === 452);

      const heads = () => [...document.querySelectorAll("#grid .set-h")].filter((h) => !h.hidden);
      const cardOf = (e) => byId[e?.querySelector(".art")?.dataset.id];
      ok("sorted by set, each set starts with a heading and its count", heads().length === 4 && heads().every((h) => {
        let e = h.nextElementSibling; while (e && e.hidden) e = e.nextElementSibling;
        const s = sets.find((x) => x.id === h.dataset.set), pool = cards.filter((x) => x.set === s.id && inView(x));
        return cardOf(e)?.set === s.id && h.textContent.includes(s.name)
          && h.textContent.includes(`${pool.filter((x) => qty(x) > 0).length} of ${pool.length} owned`);
      }));
      ok("set headings sit one level below the page heading", heads().every((h) => h.querySelector("h2")));
      chip("sort", "price-desc");
      ok("other sorts have no set headings", heads().length === 0);
      chip("sort", "set"); document.querySelector('#sets [data-set="me05"]').click();
      ok("one set shown needs no heading", heads().length === 0);
      document.querySelector('#sets [data-set="all"]').click();

      const viewBtn = (v) => document.querySelector(`#layout-switch [data-view="${v}"]`);
      ok("the collection starts as a grid", viewBtn("grid").getAttribute("aria-pressed") === "true" && !$("#grid").classList.contains("list"));
      viewBtn("list").click();
      const lt = sk.t.tile.getBoundingClientRect();
      ok("List shows one card per row and is kept", $("#grid").classList.contains("list") && local.get("pk-view") === "list"
        && lt.width > $("#grid").getBoundingClientRect().width * 0.9 && lt.height < 90
        && $("#view-collection select.per-row").hidden);
      const skNow = qty(sk);
      sk.t.add.click(); await sleep(50);
      ok("a row's round button adds a copy", qty(sk) === skNow + 1 && sk.t.qty.textContent === String(skNow + 1));
      $("#toast-undo").click(); await sleep(50);
      viewBtn("grid").click();
      ok("Grid brings the tiles back", !$("#grid").classList.contains("list") && local.get("pk-view") === "grid"
        && sk.t.tile.getBoundingClientRect().height > 90);

      chip("sort", "price-desc");
      const order = [...$("#grid").querySelectorAll(".tile:not([hidden]) .art")].map((a) => byId[a.dataset.id]);
      const pos = () => $("#card-pos")?.textContent, title = () => $("#card-body h2").textContent;
      order[0].t.tile.querySelector(".art").click();
      ok("details from the grid say where the card is among those shown", pos() === `1 of ${order.length}` && $("#card-prev").disabled);
      $("#card-next").click();
      ok("Next shows the next card shown, in the grid's order", title() === order[1].name && pos() === `2 of ${order.length}`);
      document.activeElement.blur();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      ok("the right arrow key goes on, wherever the focus is", title() === order[2].name);
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true }));
      ok("Alt with an arrow is left to the browser", title() === order[2].name);
      $("#card-body .pager").dispatchEvent(new PointerEvent("pointerdown", { clientX: 300, clientY: 200, isPrimary: true, bubbles: true }));
      $("#card-body .pager").dispatchEvent(new PointerEvent("pointerup", { clientX: 120, clientY: 210, isPrimary: true, bubbles: true }));
      ok("swiping left goes on", title() === order[3].name);
      const pinch = $("#card-body .pager");
      pinch.dispatchEvent(new PointerEvent("pointerdown", { clientX: 150, clientY: 200, isPrimary: true, bubbles: true }));
      pinch.dispatchEvent(new PointerEvent("pointerdown", { clientX: 300, clientY: 200, isPrimary: false, bubbles: true }));
      pinch.dispatchEvent(new PointerEvent("pointerup", { clientX: 150, clientY: 200, isPrimary: true, bubbles: true }));
      ok("a pinch on the picture isn't a swipe", title() === order[3].name);
      ok("the picture can't be dragged off, which would stop a mouse swipe", [...document.querySelectorAll("#card-body .shot img")].every((i) => !i.draggable));
      $("#card-body .pager").dispatchEvent(new PointerEvent("pointerdown", { clientX: 100, clientY: 200, isPrimary: true, bubbles: true }));  // the sheet was rebuilt
      $("#card-body .pager").dispatchEvent(new PointerEvent("pointerup", { clientX: 280, clientY: 190, isPrimary: true, bubbles: true }));
      ok("swiping right goes back", title() === order[2].name);
      $("#card").close(); order[1].t.tile.querySelector(".art").click(); $("#card-prev").focus(); $("#card-prev").click();
      ok("at the first card the focus moves to Next instead of being lost", title() === order[0].name && document.activeElement === $("#card-next"));
      $("#card").close(); chip("sort", "set");
      location.hash = "stats"; await sleep(50);
      document.querySelector("#stat-top .nm").click();
      ok("details opened from Stats show just that card", $("#card").open && !$("#card-pos") && !$("#card-next"));
      $("#card").close(); location.hash = "collection"; await sleep(50);

      const typed = (v) => { $("#pack-nos").value = v; $("#pack-nos").dispatchEvent(new Event("input")); };
      const packRows = () => [...document.querySelectorAll("#pack-list .pack-row")];
      const packed = () => document.querySelector('#pack-sets [aria-pressed="true"]')?.dataset.set;
      $("#open-pack").click();
      ok("Add a pack starts on the newest set when All sets is picked", $("#pack").open && packed() === sets[0].id && $("#pack-add").disabled);
      $("#pack").close(); document.querySelector('#sets [data-set="me06"]').click(); $("#open-pack").click();
      ok("Add a pack starts on the set picked in the strip", packed() === "me06");
      const [pa, pb, pr] = ["me06-002", "me06-010", "me06-003|reverse"].map((id) => byId[id]), was = [pa, pb, pr].map(qty);
      typed("2");
      pa.t.add.click(); await sleep(50);
      ok("the pack's counts follow a change made while it's open", packRows()[0].querySelector(".n").textContent.startsWith(`have ${was[0] + 1}`));
      $("#toast-undo").click(); await sleep(1000);
      const calls0 = __calls;
      typed("2, 010 3r 2 999");
      ok("each typed number lists its card; a repeat counts twice, an r means the reverse holo, an unknown number says so",
        packRows().map((r) => r.dataset.id ?? "miss").join() === `${pa.id},${pb.id},${pr.id},miss`
        && packRows()[0].querySelector(".n strong").textContent === "+2" && packRows()[3].textContent.includes("999")
        && $("#pack-add").textContent === "Add 4 cards" && !$("#pack-add").disabled);
      $("#pack-add").click(); await sleep(1000);
      ok("Add puts the pack in, in one save, and says so", !$("#pack").open && [pa, pb, pr].map(qty).join() === `${was[0] + 2},${was[1] + 1},${was[2] + 1}`
        && rowOf(pa) === was[0] + 2 && rowOf(pb) === was[1] + 1 && rowOf(pr) === was[2] + 1 && __calls - calls0 === 1 && $("#toast-text").textContent === "Added 4 cards from Delta Reign.");
      $("#toast-undo").click(); await sleep(1000);
      ok("Undo takes the whole pack back out", [pa, pb, pr].map(qty).join() === was.join() && rowOf(pa) === was[0] && rowOf(pb) === was[1] && rowOf(pr) === was[2]);
      $("#open-pack").click(); typed("002/132 0010"); $("#pack").close(); $("#open-pack").click();
      ok("closing the pack clears what was typed", $("#pack-nos").value === "" && !packRows().length);
      typed("002/132 0010");
      ok("numbers typed as printed, with the set's total or extra zeros, still match", packRows().map((r) => r.dataset.id).join() === `${pa.id},${pb.id}`);
      $("#pack").close();
      $("#open-pack").click(); document.querySelector('#pack-sets [data-set="30th"]').click(); typed("r g 0r");
      ok("a card printed with a letter is found by it, not taken for a reverse holo", packRows().map((r) => r.dataset.id ?? "miss").join() === "30th-R,30th-G,miss");
      $("#pack").close(); document.querySelector('#sets [data-set="all"]').click();

      location.hash = "%E0%A4%A"; await sleep(50);
      ok("a malformed address opens the collection instead of breaking the page", !$("#view-collection").hidden);
      __signOutFail = true; $("#signout").click();
      await sleep(300);
      ok("a failed sign-out keeps the device copy", JSON.parse(localStorage.getItem("pk-saved"))[c.id] === 8 && editable());
      __signOutFail = false;
      const quickSignOut = sb.auth.signOut;
      sb.auth.signOut = async () => { await sleep(100); return quickSignOut.call(sb.auth); };  // a slow network
      $("#signout").click(); await sleep(30);
      sk.t.add.click(); await sleep(300);
      sb.auth.signOut = quickSignOut;
      ok("a tap while signing out isn't kept for the next account", !pending.size && !Object.keys(queued()).length);
      ok("signing out drops the Undo", $("#toast").hidden);
      ok("signed out, there's no Add a pack", $("#open-pack").hidden);
      ok("sign-out clears the device copy", !localStorage.getItem("pk-saved").includes(c.id) && document.body.classList.contains("ro"));
      location.hash = "stats"; await sleep(50);
      ok("with nothing owned, Most valuable says so", ($("#stat-top")?.textContent ?? "").includes("Cards you own with a price show up here."));
    }
  } catch (e) {
    out.push(`FAIL test crashed: ${e.message}`);
  }
  const pre = document.createElement("pre"); pre.id = "result"; pre.textContent = out.join("\n"); document.body.append(pre);
})();
