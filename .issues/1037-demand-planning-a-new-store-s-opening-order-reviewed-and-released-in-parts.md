---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4742
---

# 1037: Demand planning: a new store's opening order, reviewed and released in parts

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

An Opening orders page: generate the order for a new store, see its lines by category with the quantity and the days it covers, change or remove lines, and release a part (a category, or chosen lines). Each line shows whether it is released and in which part. A button marks the opening order finished, after which the regular order takes over.

The routes come from: BackOffice 4742 (A new store's opening order).

## Proof

- [ ] The page is hidden without the view grant
- [ ] A released line cannot be chosen for another part
- [ ] Finishing asks for confirmation and says the regular order starts for this store
- [ ] A store with sales history shows the refusal, not an empty order
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
