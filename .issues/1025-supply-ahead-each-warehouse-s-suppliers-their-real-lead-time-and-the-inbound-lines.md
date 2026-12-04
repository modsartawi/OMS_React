---
status: wontfix
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4718, BackOffice 4719
---

# 1025: Supply ahead: each warehouse's suppliers, their real lead time, and the inbound lines

**Wontfix: duplicate of [1022](1022-demand-planning-each-supplier-s-real-lead-time-and-what-is-on-its-way-to-a-warehouse.md).** Minted 2026-12-04 by mistake before the existing web tickets of spec 4714 were seen on main; build 1022.

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

A Suppliers page in Demand planning: choose the warehouse; a table of its suppliers, slowest first, with the measured lead time (median and 80th percentile), the number of receipts, the share received within a day of the SAP date, and where the figure came from (supplier and item, supplier and warehouse, or SAP planned time). An Inbound tab: the warehouse's open purchase order lines by item, with the SAP date, the expected date and where it came from (confirmation or measured), and the overdue lines apart. When the last weekly read failed, the page says so and shows the date of the rows.

The routes come from: BackOffice 4718 (each supplier's measured lead time) and BackOffice 4719 (open purchase order lines with an expected date).

## Proof

- [ ] Hidden without the view grant; the area is hidden when the server answers 404 (switch off)
- [ ] Slowest first; a supplier whose figure fell back says which fallback
- [ ] Overdue inbound lines are shown apart, never mixed with expected ones
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
