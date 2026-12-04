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

- [ ] The page is hidden without the view grant
- [ ] The chart and the table under it show the same days and figures
- [ ] The export has the rows of the list as filtered
- [ ] The chart reads in light and dark and at phone width
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
