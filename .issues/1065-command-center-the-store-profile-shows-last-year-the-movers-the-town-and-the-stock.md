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
  `change`, `changeValue`, `changeShare`, `growth`, `peerMedianGrowth` and a share `difference` (category / payer-type
  mixes, stock by category) carry a `+` when positive. `growthDifference` is labelled in points by the server and reads
  as signed points.
- **Units km and days**: the server sends `distance` (km, two decimals) and `coverDays` (one decimal) as plain
  numbers; the page shows the distance to one decimal and cover days as whole days. The label carries the unit.
- **The duplicate Dead stock panel**: the page's own `StoreDeadStockCard` (today's dead stock, its transfers and
  return) and the server's `dead-stock` section (the period's last night) both say "Dead stock". The card is retitled
  "Dead stock today" so the two read apart; both stay.
- **Wide tables**: `town`, `movers`, `products`, `dead-stock`, `overstock` and `empty-shelf` span both columns of the
  grid on a wide screen, so their many columns are not squeezed into half the width.
- **Links**: a `category` cell of `movers`, `dead-stock`, `overstock`, `empty-shelf` and `stock-by-category` opens
  the category profile, as `category-mix` and `products` do; a Town row's pharmacy opens its store profile.

## Proof

- [ ] Every new section key draws as a table from its columns, in the server's order
- [ ] A positive change reads with `+`, a negative with `-`; an empty change stays empty, never 0
- [ ] Distance reads to one decimal and cover days whole
- [ ] The two dead-stock panels read apart (the card says "Dead stock today")
- [ ] The wide sections span the grid
- [ ] Category cells of the new sections and Town pharmacies link
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page renders every new section for a real store (a live walk against a SIS.Api with spec 4980 deployed) and the
boxes are ticked.

## Comments
