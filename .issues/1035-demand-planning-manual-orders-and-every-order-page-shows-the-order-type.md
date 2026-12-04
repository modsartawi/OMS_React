---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4738
---

# 1035: Demand planning: manual orders, and every order page shows the order type

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Manual orders page under a new menu group, Other orders: enter lines (store, item, quantity) with a reason, ask for approval, approve or cancel, and see for each line the release it was drawn into. The Order, Release and Unmet demand pages show the type of every line (regular, manual, push, opening, urgent) and filter by it; a merged line shows its regular and its extra quantity apart.

The routes come from: BackOffice 4738 (Tracer: a manual order goes through the release).

## Proof

- [ ] The page is hidden without the view grant
- [ ] An order cannot be sent for approval without a reason, and its author does not see Approve
- [ ] A line shows the run it was drawn into, or that it is waiting for the store's next release
- [ ] The type filter keeps its value between the Order, Release and Unmet demand pages
- [ ] With no extra order the three pages look exactly as before
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
