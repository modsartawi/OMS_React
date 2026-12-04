---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4726
---

# 1030: Demand planning: why this quantity, for one store and item

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A page that takes a store, an item and a run day and explains the line. The calculation, step by step: average sale, uplift, cover days, fill-up level, stock in the store, ordered and not yet issued, need, pack, quantity. The rules in force: each setting, its value, the rule that set it, the rank of that rule and since when. How far the line got: calculated, sent or reduced or removed with its reason, issued, received, and what is still owed with its expected date. An order line on the Order page links here.

The routes come from: BackOffice 4726 (Tracer: the rules in force for a store and item).

## Proof

- [ ] The page is hidden without the view grant
- [ ] The steps of the calculation add up to the quantity shown on the order line
- [ ] A setting shows the rule that set it and its rank, and links to its change request when it has one
- [ ] A store and item with no line says why nothing was ordered
- [ ] The Order page's line opens this page for that store, item and run
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
