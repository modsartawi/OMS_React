---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4722, 4724
---

# 1023: Demand planning: a warehouse's projected stock, and the shortage list

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

A Shortages page: per warehouse, the items that run out before their next delivery, with the day stock ends, the day the next delivery is expected, the days without stock, and the stores and units affected; items with no delivery expected first; an export. Opening an item shows its projection for 28 days as a chart with a table under it: stock by day, what arrives, what the stores draw.

The routes come from: BackOffice 4722 (Each warehouse's stock is projected by day) and 4724 (The shortage list).

## Proof

- [x] The page is hidden without the view grant
- [x] The chart and the table under it show the same days and figures
- [x] The export has the rows of the list as filtered
- [x] The chart reads in light and dark and at phone width
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch t1023), against BackOffice 4722 / 4724 (spec4714 de1d6243b, route shapes as
`DemandPlanningWebEndpoints.Projection` / `.Shortages` / `.ShortagesExport` answer them).** Status stays open: the walk
against a local SIS.Api with `DemandPlanning:Home` and `DemandPlanning:SupplyAhead:Projection` on is not done.

- `ShortagesPage` at `/demand-planning/shortages` (`GET DemandPlanning/Shortages?warehouse=`): per warehouse, each item that
  runs out before its next delivery: stock today, runs out on, next delivery expected on (or "No delivery expected",
  badged), the purchase order line and supplier of that delivery, the expected and overdue quantities, days without stock,
  short, units affected and the stores affected; the server's order (no delivery expected first, then units affected). No
  column proposes a quantity to buy. Export to Excel (`GET DemandPlanning/Shortages/Export`) is always asked for the
  warehouse of the list shown (as the server answered it, never ''), saved under the server's name.
- A row opens `ProjectionPage` at `/demand-planning/projection?warehouse=&item=&location=` (`GET DemandPlanning/Projection`),
  also reachable by typing an item: stock today, short in the 28 days and the first short day; a chart (`ProjectionChart`,
  recharts, two panes on one day axis: stock at the end of the day above; what arrives, what the stores order and the
  short part below; never one chart with two y-axes) and the table under it, both drawn from the same `projectionRows`;
  the stores short and the item's open purchase order lines (overdue: "not counted"). A location picker when the item is
  projected at more than one storage location.
- Both pages reuse `SupplyHeader` (warehouse kept with Suppliers and Inbound, stamp, the projection night's status and
  error). One menu leaf, Shortages, behind `DemandPlanning:03`. Chart colours: palette slots 1-3 plus the danger ink for
  short, checked with the dataviz validator in light and dark (slot 2 is under 3:1 on white: the table under the chart
  carries every figure).
- Files: `shortages.ts` (pure rules), `projection-api.ts`, `ShortagesPage.tsx`, `ProjectionPage.tsx`,
  `ProjectionChart.tsx`; model `src/core/models/demand-planning-projection.ts`. Locales en + ar (`demand-planning-runs.json`,
  blocks `shortages`, `projection`, a `menu` leaf).
- Proof: `shortages.test.ts` (rows, stores text, file name, link, location), `shortages-i18n.test.ts` (every key in both
  files, the Arabic is Arabic, no "suggested"/"negative"/"promised" wording), `i18n-keys.test.ts` (the files mirror);
  typecheck, lint, the whole vitest suite; `tools/demand-planning-shortages-drive.mjs` 96/96 in LTR and RTL against a stub
  of the three doors on a production build: denied, the server's order, the export carries the list's warehouse after a
  change, a row opens its projection, the chart's tooltips and the table show the same four figures on day 0, the delivery
  day, the first short day and day 27, light and dark (ticks and legend at 4.5:1 on the card), phone width (390 px: no
  page wider than the screen), the value axis at the reading start. Mutation-checked: the chart drawing the draw as the
  arrivals fails the same-figures checks; the export sent for the picker's '' fails the export checks. Screenshots looked
  at (`tools/.demand-planning-shortages-shots`).
- Left: the live walk. The app runs English in both directions (`lng: 'en'`), so the Arabic file is proven by the tests and
  the RTL layout by the drive, as in 1022.
