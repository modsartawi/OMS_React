---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4722, BackOffice 4724
---

# 1026: Supply ahead: an item's projected stock and the shortage list

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

A Projection page: choose the warehouse, storage location and item; the next 28 days, each with the stock, what arrives (and from which purchase order) and what the stores draw; a day short is marked, and the shortfall is shown apart (stock never below zero). A Shortage list page by warehouse: items that run out before their next expected delivery, items with no inbound first, sorted by units affected: runs out on, next delivery expected on, days without stock, stores and units affected; a row opens the item's projection; the export downloads the same rows.

The routes come from: BackOffice 4722 (each warehouse's stock projected by day) and BackOffice 4724 (the shortage list and its export).

## Proof

- [ ] Hidden without the view grant; hidden when the server answers 404 (switch off)
- [ ] The projection never shows stock below zero; the shortfall has its own column
- [ ] The shortage list proposes no quantity to buy
- [ ] The export has the same rows as the screen
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
