---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4721
---

# 1024: Demand planning: an order line shows the quantity already ordered and not yet issued

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

On the Order page, a line shows the quantity open in SAP and not yet issued, and, while the warehouse is in shadow, the reduced quantity beside the one ordered. A filter for lines the open quantity changes, and the list of open orders too old to count.

The routes come from: BackOffice 4721 (A quantity ordered and not yet issued is not ordered again).

## Proof

- [ ] The page is hidden without the view grant
- [ ] With the warehouse switched off the page is exactly as before
- [ ] In shadow both quantities show and the export carries the one that is ordered
- [ ] An order older than the limit is listed and not subtracted
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
