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

- [ ] The page is hidden without the view grant
- [ ] A lead time measured on fewer than five receipts says which fallback it used
- [ ] An overdue line is marked and sorted first
- [ ] The warehouse filter is kept between the two pages
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
