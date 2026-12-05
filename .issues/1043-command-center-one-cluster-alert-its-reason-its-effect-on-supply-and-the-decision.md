---
status: open
spec: E:\Projects\BackOffice\.issues\4756-cluster-alerts-a-category-manager-accepts-or-dismisses-a-store-s-move-and-an-applied-move-spec.md
blocked-by: BackOffice 4758, 4759, 4762, 4763
---

# 1043: Command center: one cluster alert, its reason, its effect on supply and the decision

Spec: BackOffice 4756, "Cluster alerts: a category manager accepts or dismisses a store's move, and an applied move is measured".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C (row 4 of the canvas)

## What to build

The page behind a row. The store against the typical store of its own cluster and the next ones; what the move does to supply (items joining or leaving, the first order at cost, items in stock at the warehouse, the largest items with a link to all); the history of the alert; the decision card (Accept, or Dismiss with a reason from the list and a quiet period); what happens after an accept; and, once applied, the eight-week measure. The store profile's range section and the category profile's cluster section show their alerts with a link to this page.

## Proof

- [ ] Accept and Dismiss are absent without the decide grant, and for a category that is not the reader's
- [ ] Dismiss is disabled until a reason is chosen, and 'other' asks for a note
- [ ] A decision already taken by someone else shows their name and refreshes the page
- [ ] Warehouse stock reads 'not known' when the route says so
- [ ] Every estimate carries the word estimate
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
