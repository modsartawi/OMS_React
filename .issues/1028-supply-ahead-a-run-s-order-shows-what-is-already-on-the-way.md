---
status: wontfix
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4721
---

# 1028: Supply ahead: a run's order shows what is already on the way

**Wontfix: duplicate of [1024](1024-demand-planning-an-order-line-shows-the-quantity-already-ordered-and-not-yet-issued.md).** Minted 2026-12-04 by mistake before the existing web tickets of spec 4714 were seen on main; build 1024.

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

On the Order page of 1019: when the warehouse is in `Shadow` or `On` for open orders, each line shows the quantity ordered and not yet issued, and in `Shadow` the quantity the run would have ordered beside the one it orders; the store and run totals show both. A list of the open transport order lines older than the age limit (not subtracted) is shown for the planner. A warehouse that is `Off` looks exactly as today.

The routes come from: BackOffice 4721 (a quantity ordered and not yet issued is not ordered again).

## Proof

- [ ] `Off` shows the page exactly as 1019 did
- [ ] `Shadow` shows both quantities and says which one is ordered
- [ ] The old open lines are listed with their age
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
