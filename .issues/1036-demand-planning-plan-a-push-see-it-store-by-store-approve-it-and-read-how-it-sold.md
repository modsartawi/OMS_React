---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4740, 4741, 4744
---

# 1036: Demand planning: plan a push, see it store by store, approve it, and read how it sold

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Pushes page. A plan: name, items (typed or uploaded), stores (a list, a cluster or a region), the quantity or the rule, and the three guards with the cover ceiling. Beside the form, the result before confirming: stores in the plan, stores that get it, stores skipped, units against the warehouse's stock, and a row per store with its stock, days of cover, quantity and why it is skipped or reduced. Ask for approval; approve. A plan in progress shows how many stores are drawn. A measured tab lists earlier pushes with the share sold within eight weeks.

The routes come from: BackOffice 4740 (A push is planned on the web), 4741 (the guards) and 4744 (A push is measured).

## Proof

- [ ] The page is hidden without the view grant
- [ ] The totals above the table equal the rows under it
- [ ] A guard turned off is shown to the approver before Approve
- [ ] An upload with unknown stores or items names the rows and saves nothing
- [ ] A priority line says pushes come last when stock is short
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
