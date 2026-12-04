---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4720, 4723
---

# 1021: Demand planning: unmet demand shows where a sent line stopped, and when it is expected

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

The Unmet demand page gains the delivery side. Per warehouse and day: lines sent, issued, received, issued short and never delivered, in lines and units, with the undelivered share. A line list filtered by state. Beside every unsent or undelivered line, "expected on" with the purchase order it relies on, or "no delivery expected".

The routes come from: BackOffice 4720 (The record follows a sent line to the shelf) and 4723 (Every unsent or undelivered line gets an expected date).

## Proof

- [ ] The page is hidden without the view grant
- [ ] The totals of a warehouse and day add up to its lines sent
- [ ] A never-delivered line is counted as unmet demand, beside the lines never sent
- [ ] The expected date is labelled as expected, never as a promise
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
