---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4718, 4719
---

# 1022: Demand planning: each supplier's real lead time, and what is on its way to a warehouse

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

A Suppliers page: per warehouse, each supplier with its measured lead time in days, the slower end beside it, the number of receipts behind the figure, and the share of lines that arrived on the SAP date; slowest first. An Inbound page: a warehouse's open purchase order lines by item, with the SAP date, our expected date and which of the two rules gave it, and the overdue lines on top.

The routes come from: BackOffice 4718 (Tracer: each supplier's measured lead time) and 4719 (Inbound: open purchase order lines to each warehouse).

## Proof

- [x] The page is hidden without the view grant
- [x] A lead time measured on fewer than five receipts says which fallback it used
- [x] An overdue line is marked and sorted first
- [x] The warehouse filter is kept between the two pages
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch t1022), against BackOffice 4718 / 4719 (spec4714 4231867b1, route shapes as
`DemandPlanningWebEndpoints.LeadTimes` / `.Inbound` answer them).** Status stays open: the walk against a local SIS.Api
with `DemandPlanning:Home`, `DemandPlanning:SupplyAhead:LeadTimes` and `DemandPlanning:SupplyAhead:Inbound` on is not done.

- `SuppliersPage` at `/demand-planning/suppliers` (`GET DemandPlanning/LeadTimes?warehouse=`): per warehouse, each supplier
  with its lead time in days, the slower end (80th percentile), receipts, lines ordered, the share on the SAP date and what
  the figure is based on; slowest first (the server's order). A lead time on fewer than five receipts is badged with its
  fallback: SAP's planned time with its days (`source = planned`), or "measured on fewer than 5 receipts".
- `InboundPage` at `/demand-planning/inbound` (`GET DemandPlanning/Inbound?warehouse=`): the overdue lines on top (longest
  overdue first, badged), then the items (overdue items first, badged), and a picked item's lines (overdue first). Each line
  shows SAP's date, our expected date and the rule that gave it in words (confirmation / measured / warehouse / planned).
- Both: the week's / night's stamp, when it was written, the newest job's status and its error (the figures are then the
  last good ones), and a link to the other page on the same warehouse. The warehouse picked on either is kept for the other
  (session storage, `?warehouse=` wins), so the menu opens the other page on it.
- Two menu leaves under Demand planning, both behind `DemandPlanning:03` (`canOpenDemandPlanning`).
- Files: `supply.ts` (pure rules), `supply-api.ts`, `SupplyHeader.tsx`, the two pages; model
  `src/core/models/demand-planning-supply.ts`; `DpGrid` takes an optional `onRowClicked`. Locales en + ar
  (`demand-planning-runs.json`, blocks `supply`, `suppliers`, `inbound`, two `menu` leaves).
- Proof: `supply.test.ts` (fallback, overdue first, the warehouse kept, dates), `supply-i18n.test.ts` (every built key in
  both files, the Arabic is Arabic), `i18n-keys.test.ts` (the files mirror); typecheck, lint, the whole vitest suite;
  `tools/demand-planning-supply-drive.mjs` 60/60 in LTR and RTL against a stub of the two doors (mutation-checked: with the
  kept warehouse not read, the four warehouse checks fail).
- Left: the live walk; the BackOffice help article `14-demand-planning` does not list these two pages in its `screens` yet
  (the page drawer opens no article here).
