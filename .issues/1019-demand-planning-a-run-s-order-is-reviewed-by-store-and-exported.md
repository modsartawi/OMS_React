---
status: open
spec: E:\Projects\BackOffice\.issues\4700-demand-planning-in-the-back-office-the-auto-order-runs-on-the-server-is-released-from-the-web-spec.md
blocked-by: BackOffice 4704
---

# 1019: Demand planning: a run's order is reviewed by store and exported

Spec: BackOffice 4700, "Demand planning in the back office: the auto order runs on the server, is released from the web, and every line is accounted for".

## What to build

An Order page for a run: stores on the left with lines and units; the store's lines with average sale, stock, reorder point, fill-up level and quantity; export of the regular and the vendor-direct file; saved store lists.

The routes come from: BackOffice 4704 (A run's order is read by store and exported as the same file as today).

## Proof

- [ ] A store with 600 lines scrolls smoothly (virtual rows)
- [ ] Export downloads the file the server returns, named as today
- [ ] A saved list can be made, renamed and deleted by its owner
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
