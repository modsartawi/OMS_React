---
status: proving
spec: E:\Projects\BackOffice\.issues\4802-stock-that-no-longer-sells-every-dead-line-gets-a-route-transfer-return-to-the-warehouse-o-spec.md
blocked-by: BackOffice 4808, 4809, 4810
---

# 1052: Dead stock: the chain's figures, the ledger, and the category manager's list of items that sell nowhere

Spec: BackOffice 4802, "Stock that no longer sells: every dead line gets a route (transfer, return to the warehouse, or a list to mark down), the source is stopped, and the pile is measured".

## What to build

The chain page: dead-stock value by region and store with 13 weeks behind it, what entered and left by route, and the two eight-week measures. The category manager's list of items that sell nowhere, with the four marks and a note, and its workbook. The change requests list marks a block proposed by the dead-stock list with that source. The command center's store profile shows the store's dead-stock value, its change and a link to the store's list; the supply room shows its card.

## Proof

- [x] Entries and exits are shown so that they explain the change
- [x] A mark is saved with a note and shows who made it
- [x] The card and the profile figure are absent when the route does not return them
- [x] No colour carries meaning alone
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] Help updated (or why not)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 on branch `t1052` (from `spec4802` d63aaf40, which holds web 1051). Status `proving`: **no live walk
against a real SIS.Api was done** (none with the dead-stock switches on and a seeded night runs here), so "Done when" is
not met yet. The pages are proven by vitest and by a drive of the real app in Chrome against a stub of the built routes.
The contract is the built backend (BackOffice branch `spec4802`, tickets 4807-4810), read from the code, not the proposals.

**What was built**
- **Figures** (`FiguresPage`, `/demand-planning/dead-stock/figures?by=&key=&region=`, decision C12: in demand planning):
  the value at cost, the change over four weeks, lines and units for the chain, a region or a store; the ledger's 13
  weeks, the oldest first, each row its eight figures as the server sent them (opening, + entered, − sold,
  − transferred, − returned, − written down, − other, = closing) with the equation said once above the table; the two
  eight-week measures with what they were measured on; the chain's regions and a region's stores, each opening its own
  figures; a store links to its dead-stock list. Route `GET DemandPlanning/DeadStock/Ledger`.
- **Items that sell nowhere** (`SellsNowherePage`, `…/dead-stock/sells-nowhere?manager=&category=&topCategory=&classB=&mark=&item=&page=`):
  a manager's list in the server's order, 100 a page, with the picker (my categories, each manager, nobody's, everyone's),
  the category and mark filters, the totals and how much is not marked; each item with its stock in the stores, the
  warehouses beside it, its last sale in the chain and its mark with the note, who made it and when. **Who holds it**
  opens the stores and warehouses. **Mark** opens a dialog: one of the server's four marks and a note (required, at most
  the server's `noteWidth`, 200). **Export to Excel** downloads the server's workbook. Routes `SellsNowhere`, `…/Export`,
  `…/{item}/Holders`, `…/{item}/Mark`.
- Both are leaves of the **Dead stock** menu group (`menu-dead-stock.ts`) behind `DemandPlanningDeadStock:01`. Mark shows
  only with `:06` AND on a row the server marks `canMark` (the category is the reader's or nobody's).
- **Command center** (smallest additive lines in files spec 4773 also edits): the store profile's card
  (`StoreDeadStockCard`, `GET CommandCenter/StoreProfile/{store}/DeadStock`) and the category profile's block
  (`CategorySellsNowhereCard`, the sibling route `GET CommandCenter/Category/{category}/SellsNowhere?classB=`), both in the
  new `DeadStockCards.tsx` with their own `dead-stock-api.ts`; the supply room's `deadStock` card through the room's own
  `cards` (one key in `CC_SUPPLY_CARDS`, one figure kind `change` for a signed amount).
- **Returns on the supply pages** (decision C8, BackOffice 4807): the Shortages list gains **Returns on the way** and
  **Proposed back from stores**; the Projection page gains the day's **Returns arrive** column, the line **Proposed back
  from stores** (not counted) and the list **Returns from stores** (on its way; late, not counted; proposed, not
  counted), a row opening its return. All only while the answer says `returnsOn`.
- **`PushDeadStock`** (decision C9, BackOffice 4808): the reason label in `demand-planning-runs.json` and the code in
  both reason lists (`REASONS`, `PUSH_GUARD_REASONS`).

**How each Proof box was proven**
- Entries and exits explain the change: `ledger.test.ts` (the eight columns in the equation's order; a row is printed as
  sent even when it does not add up, so the web computes nothing), `chain-pages.test.ts` (every week's eight cells, the
  equation's sentence, signed column names), the drive (the eight cells of the newest week read back off the screen add
  up: opening + entered − the five exits = closing). Mutations: computing the closing in the web fails 1 test, dropping a
  column 3.
- A mark is saved with a note and shows who made it: `sells-nowhere.test.ts` (`markBlock`: no mark, a mark not on the
  list, no note, blanks, 201 characters; `whoMarked`), `api.test.ts` (the `Mark` body, the note trimmed),
  `chain-pages.test.ts` (the row's mark in words, its note, "by … at …"), the drive (the dialog stays open and nothing
  is sent without a mark, without a note, with 201 characters; a double click sends once; the row then shows the mark,
  the note and who). Mutations: a mark without a note fails 1 test, 201 characters 1, ignoring the server's `canMark` 2,
  ignoring the grant 2, hiding who made it 2.
- The card and the profile figure are absent when the route does not return them: `dead-stock-cards.test.ts` (a bare 404
  draws nothing for the store card and the category block; the supply card is not drawn when `cards` lacks it; the
  change is left out while it is null), the drive (both profiles with the routes answering and absent). Mutations:
  drawing either card on a 404 fails 1 test each; writing a null change as 0 fails 1.
- No colour carries meaning alone: every state and mark is a badge WITH its words; the ledger's columns carry their
  sign in their names; a change is written with its sign; "not known yet" and "nothing is measured yet" are words.
- Arabic and English, right to left: both dead-stock locale files mirror each other key for key, variable for variable
  and slot for slot (`i18n-keys.test.ts`, the whole namespace); `chain-pages.test.ts` renders both pages in Arabic;
  `dead-stock-cards.test.ts` renders the cards in Arabic and checks every new command-center key is Arabic;
  `projection-returns.test.ts` checks the new supply-page keys. The drive's RTL pass lays the demand-planning pages out
  right to left **with the English words** (the app has no language switch today), and drives the command-center pages
  in Arabic (`?lang=ar`).
- No hard-coded text: `i18n-keys.test.ts` reads the two pages' sources: every `t()` / `i18nKey` key is in both files and
  no words stand between tags; the keys built from data are listed there too.
- Help: BackOffice branch `t1052-help`, `Services/SIS.Api/Help/analytics/{en,ar}/`: `14-demand-planning.md` (three
  sections after `{#returns}`: `#dead-stock-figures`, `#sells-nowhere`, `#dead-stock-elsewhere`; the two addresses in
  `screens:`; the returns on the Shortages and Projection pages; a link from the mark-down route), `16-supply-room.md`
  (four cards), `03-boards.md` (a manager who sees only their stores), and a dated entry in `99-whats-new.md`. Every bold
  label was checked by script against the locale files (63 English, 66 Arabic: all found). No question was added to the
  article's front matter (it carries four; the check allows three).

**Checks run**
- `npm run typecheck`: clean. `npx vitest run src/features/demand-planning src/features/analytics/command-center
  src/layout src/core src/app tools`: 318 files, 3,259 tests, all pass. `npm run lint`: clean (six gates).
- `tools/demand-planning-dead-stock-figures-drive.mjs` (new): **122/122** in Chrome, LTR and RTL, against a production
  build answered from disk by the drive (`DRIVE_DIST`). No sideways scroll at 1024 and 768 on the figures (nine-figure
  values, 13 weeks) and on a full page of the list (100 items, long Arabic and English names, holders open).
  `tools/demand-planning-dead-stock-drive.mjs` (web 1051's, its menu check now names four pages): **110/110**.
- The screenshots were looked at: at 768 the ledger's nine-figure openings broke across two lines; the opening and
  closing columns were widened and the table's type is 11px under 1024, and they now stay on one line.

**Decisions and deviations**
- **The category manager's page is not on this branch** (spec 4773 is unmerged; decisions B12 / C3). The list is its own
  demand-planning page and the category profile has its block. **Follow-up to mint, blocked by the 4773 merge:** on
  `MyCategoriesPage` show, per category, the items that sell nowhere (count, value, not marked) with a link to
  `deadStockSellsNowhereHref({ manager, category })`; the list's own `categories[]` already carries those figures per C
  category, so no new route is needed.
- **The Changes page is not edited** (decision C5): the ticket's sentence "the change requests list marks a block
  proposed by the dead-stock list with that source" is NOT built. A proposal of the dead-stock list shows there as a
  request created by `DP-DEADSTOCK` with its reason in words; the source column follows spec 4791's `Source` after both
  merge.
- The category profile's block is a card after the profile's sections (as the store profile's cards are), not a section
  in the server's order: the profile answer carries no `sellsNowhere` block or section key (the backend built a sibling
  route). `category-view.ts` is untouched.
- A change that is not known: the figures page says **Not known yet**; the two cards leave the figure out (the supply
  card's key is absent on the wire; the store card's is null). Never 0.
- Money on the figures page is to the riyal (nine columns must fit a store's screen); the list of items keeps two
  decimals as the store list does.
- The supply room's card has no link (the room's cards are figures only); the store card and the category block link to
  demand planning only for a holder of `DemandPlanningDeadStock:01`.
- The return fields on the projection and shortage types are optional and filled by `projection-api.ts`, so an answer
  from a server without ticket 4807 reads as "off".
- The projection's chart is unchanged (the returns are a column of the table under it and a list).
- `{{count}}` is never an interpolation name (i18next plurals), as in web 1051.

**Gaps in the built contract (nothing was changed in BackOffice)**
- The list's `topCategory` / `classB` filters cannot name "no category": the category profile's key `(unclassified)` is
  mapped by the command-center route only, and an empty filter means every category. From an unclassified profile the
  block therefore opens the list of the categories nobody manages (or, for an unclassified second level, its top level).
- The profile treats `OTHERS` as unclassified too; the sibling route maps only `(unclassified)`. Not verified which the
  night stores for such items.
- `Holders` carries a store's `route` and `reason` but no `minLineValue`; the page prints the route only.
- `OpeningLineView` has no `reason` (already noted by 4808): an opening line skipped for dead stock shows the new label
  only where the part's own lines are shown.
- The ledger answer has no per-child `units` and no reference day for `change4w` (the page cannot say "against which
  night"); the supply card and the store card carry no link target of their own (the web builds them).
- The store card's `openReturn.state` is the night's snapshot (the same staleness as F2a of the fix list).

**Found beside the ticket, not fixed here**
- Web 1051's finding stands: `OTHER_ORDERS_MENU` has no `routerLink`, so the rail hides its leaves.

**Review fix pass (2026-12-05, branch `fixweb4802`; review `review-web.md`, BackOffice `spec4802` at f56aaa4fb)**

What the review and the backend's fix pass changed. Where a sentence above says otherwise, this is what holds now.

- **A ledger week is printed so that it adds up** (W-B4; this replaces "each row its eight figures as the server sent
  them … the web computes nothing"). The server keeps the equation to three decimals; eight cells each rounded to the
  riyal on their own could miss their own sum by up to four riyals. Now the opening and the closing are plainly rounded
  and the six figures between them share the difference by largest remainder (`printedFigures`), so every printed
  figure is within a riyal of the server's and the row closes. A row that does not add up as SENT is not made to. The
  sentence above the table says the figures are rounded. A figure under half a riyal prints `0`, never `-0` (the
  figures page and the command center's signed change).
- **The stores with no region open their own figures** (W-P2): the row "No region" is a link (`?by=region&key=`), the
  page lists their stores, and the trail names it. Not a decision before; the route always answered it.
- **A mark answered with no row** (the night made a new list current between the write and the read) no longer throws:
  the mark is saved, the page says so and reads the list again (W-B7).
- **An unclassified category is named to the list** (BackOffice F4 a, b; this replaces the detour to "the categories
  nobody manages"). The category profile's block links with the profile's own keys at both levels,
  `topCategory=(unclassified)` included; `OTHERS` is a real top-level category and is matched by its own name. The list
  says "Unclassified" in words, never the raw key.
- **The four-week change names the night it is measured from** (`referenceDay`, BackOffice F4 c): "since <day>" under
  the figure on the figures page, and in the label of the store profile's card. No night named: the change stands alone.
- **The store card's open return is the return's state now** (F4 d): no code change, the comment says so.
- **An opening line says why the release skipped or reduced it** (BackOffice P3: `OpeningLineView.reason`), under
  "Drawn into run …" on the Opening orders page, in the release's own words (`PushDeadStock`: the item is on the store's
  dead-stock list). The gap noted above is closed.
- **Standards**: as in web 1051's fix-pass comment (one dialog shell, one known-code guard, the page sizes handed in,
  the long lines wrapped).
- **Still not built, still by decision**: the Changes page's source column (C5) and the list on the category manager's
  page (C3 / B12). The follow-up tickets are the BackOffice fix pass's to mint (W-P3).
- **Still not done**: the live walk against a real SIS.Api (W-P1). "Done when" is not met.
- **Checks**: `npm run typecheck` clean; `npm run lint` clean; vitest (demand-planning, analytics/command-center,
  layout, core, app, tools) all pass; `tools/demand-planning-dead-stock-figures-drive.mjs` **134/134** in Chrome, LTR
  and RTL (`DRIVE_DIST`): a region's 13 weeks with halalas each add up on the screen, the stores with no region, the
  unclassified filter, the reference day, a mark answered with no row.
- **Help**: BackOffice branch `fixweb4802-help` (the rounded ledger, "since" the reference day, the stores with no
  region, **Open the list** for an unclassified category).
