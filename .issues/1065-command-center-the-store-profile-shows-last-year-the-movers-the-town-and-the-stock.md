---
status: open
spec: E:\Projects\BackOffice\.issues\4980-the-store-profile-for-the-c-suite-any-store-any-dates-with-last-year-the-town-and-the-stock-run-from-the-reporting-console-spec.md
blocked-by: BackOffice 4982, 4983, 4984, 4985, 4986
---

# 1065: Command center: the store profile shows last year, the movers, the town and the stock

Spec: BackOffice 4980, "The Command Center page". BackOffice ticket 4987 links here.

## What to build

The store profile page (`/analytics/command-center/store/:storeCode`) already draws every server section through
`ProfileSection` / `storeSectionView`, so the new sections appear as plain tables with no change. Their words (titles,
notes, column labels) are the server's `{ en, ar }` labels. What the page still owes them:

- **Every new section key renders**: `town` (after the headline), `movers`, `stock`, `dead-stock`, `overstock`,
  `empty-shelf`, `stock-by-category`, and the new columns on `headline` (`growth`, `peerMedianGrowth`,
  `growthPercentile`, `growthDifference`), `category-mix` / `payer-type-mix` / `payers` (`lastYear`, `changeValue`,
  `change`, category's `changeShare`), `by-month` (`lastYearValue`, `lastYearReceipts`, `lastYearDays`,
  `lastYearValuePerDay`, `change`), and `observations` (BO 4986: the period's computed sentences above the stored
  findings, in the `sentence` / `sentenceAr` columns it already reads).
- **Signs on changes**: a change against last year or the peers reads signed (`+12.3%`, `SAR +750`). Columns
  `change`, `changeValue`, `changeShare`, `growth` and `peerMedianGrowth` carry a `+` when positive. A difference of two
  shares - `growthDifference` (labelled in points by the server) and a share `difference` (category / payer-type mixes,
  stock by category) - reads as signed percentage points (`+9.0 pts`). A figure that rounds to zero reads `0.0`, never
  `-0.0`.
- **Units km and days**: the server sends `distance` (km, two decimals) and `coverDays` (one decimal) as plain
  numbers; the page shows the distance to one decimal and cover days as whole days - below 181 to one decimal, rounded
  up, so an overstock line never reads "180" under "over 180 cover days". The label carries the unit.
- **The duplicate Dead stock panel**: the page's own `StoreDeadStockCard` (today's dead stock, its transfers and
  return) and the server's `dead-stock` section (the period's last night) both say "Dead stock". The card is retitled
  "Dead stock, latest list" / "المخزون الراكد، آخر قائمة" (not "today": its list may be an older night's, dated under the
  title) so the two read apart; both stay.
- **Wide tables**: `town`, `movers`, `products`, `dead-stock`, `overstock` and `empty-shelf` span both columns of the
  grid on a wide screen, so their many columns are not squeezed into half the width; the grid packs densely
  (`lg:grid-flow-row-dense`) so a wide section leaves no half-width hole above it.
- **Links**: a `category` cell of `movers`, `dead-stock`, `overstock`, `empty-shelf` and `stock-by-category` opens
  the category profile, as `category-mix` and `products` do; a Town row's pharmacy opens its store profile (not the profiled
  pharmacy's own row, which is the page already open).

## Proof

- [x] Every new section key draws as a table from its columns, in the server's order
- [x] A positive change reads with `+`, a negative with `-`; an empty change stays empty, never 0
- [x] Distance reads to one decimal and cover days whole
- [x] The two dead-stock panels read apart (the card says "Dead stock, latest list")
- [x] The stock sections (at item-master cost) carry no "Money figures include VAT." line; stock by category (stock at
  cost beside sales incl. VAT) says both
- [x] The wide sections span the grid
- [x] Category cells of the new sections and Town pharmacies link
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page renders every new section for a real store (a live walk against a SIS.Api with spec 4980 deployed) and the
boxes are ticked.

## Comments

- 2026-12-08 built on branch `t1065` (merged into `spec4980`). Test `src/features/analytics/command-center/store-profile-4980.test.ts`
  (7, the real page over a profile in the shipped shape of BO 4982-4986: every new key, signs, km/days, wide sections,
  links, the at-cost stock without the VAT line, the card's new title). Mutation-checked: dropping `difference` from the
  signed columns, and the at-cost carve-out, each turn a test red. Code: `profile-table.ts` (signed/points/decimals by
  column key, category links for the new sections, Town pharmacy -> store profile, `wide`, at-cost sections),
  `ProfileSection.tsx` (`lg:col-span-2`), locale `deadStock.storeTitle` "Dead stock today" / "المخزون الراكد اليوم".
  Found on the way: the page printed "Money figures include VAT." under every table with a SAR column, which is wrong for
  the stock sections (item-master cost) - they no longer get it. Analytics + core vitest 333 files / 3663 tests green, tsc
  and lint clean. Observations need nothing: BO 4986's sentences ride the `sentence`/`sentenceAr` columns the page reads.
- 2026-12-08 review fixes (spec4980 web review, 9 findings): share `difference` reads signed points, not percent; no
  "-0.0" / "-0.00" / "-0.0 pts" on a value that rounds to zero; decimals-by-column a `Map` (no prototype-name match);
  overstock cover days under 181 to one decimal, rounded up; page grid `lg:grid-flow-row-dense`; card retitled
  "Dead stock, latest list" / "المخزون الراكد، آخر قائمة"; the test fixture carries each section's real `Col(...)` list from
  BO `CommandCenterStoreProfileService*.cs`, and stock by category says "Stock at item-master cost; sales include VAT."
  (`profile.stockAtCostSalesInclVat`); a signed column in points carries one sign, never "++"; the profiled pharmacy's
  own Town row does not link. Test 8 (was 7). Analytics + core vitest 333 files / 3664 tests green, tsc and lint clean.
- **Owed (owner / live walk):** the page against a SIS.Api with spec 4980 deployed, for a real store, in both languages
  (Done when). Left `open` until then.
