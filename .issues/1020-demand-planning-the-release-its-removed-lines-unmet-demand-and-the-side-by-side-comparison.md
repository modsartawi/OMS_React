---
status: open
spec: E:\Projects\BackOffice\.issues\4700-demand-planning-in-the-back-office-the-auto-order-runs-on-the-server-is-released-from-the-web-spec.md
blocked-by: BackOffice 4706, BackOffice 4709, BackOffice 4710
---

# 1020: Demand planning: the release, its removed lines, unmet demand and the side-by-side comparison

Spec: BackOffice 4700, "Demand planning in the back office: the auto order runs on the server, is released from the web, and every line is accounted for".

## What to build

A Release page for a run: the wave code, the lines sent and the lines removed with their reasons, confirm, and the file. An Unmet demand page: by warehouse and day, top items, top stores, where another warehouse held the stock. A Comparison view for a warehouse in shadow: only ours, only theirs, quantity differences, unexplained first.

The routes come from: BackOffice 4706 (The release applies the desktop step's rules and saves every line's outcome); BackOffice 4709 (A day's release is compared with what the desktop step sent, per warehouse); BackOffice 4710 (Unmet demand is read by warehouse, item and store, and reaches the command center).

## Proof

- [ ] Confirm asks once and cannot be pressed twice
- [ ] A warehouse that is Off shows no Release
- [ ] Every reason has a plain label in both languages
- [ ] Help updated (or why not)
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
