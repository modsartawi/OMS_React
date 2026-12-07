---
status: open
spec: E:\Projects\BackOffice\.issues\4802-stock-that-no-longer-sells-every-dead-line-gets-a-route-transfer-return-to-the-warehouse-o-spec.md
blocked-by: BackOffice 4803, 4804, 4805, 4806
---

# 1051: Dead stock: a store's list with each line's route, and the returns to approve

Spec: BackOffice 4802, "Stock that no longer sells: every dead line gets a route (transfer, return to the warehouse, or a list to mark down), the source is stopped, and the pile is measured".

## What to build

A page 'Dead stock' in demand planning. For a store: the total, and the lines sorted by value with days since the last sale, the stores that sell the item, the route in words (transfer to a store with a link to its trip, proposed for return, on the mark-down list, left with its reason). For an approver: the proposed returns of their region, one per store, each opening to its lines with remove a line, approve, refuse with a reason, and afterwards its state (waiting for the store, issued, received, lapsed).

## Proof

- [ ] A line left under the minimum value says so
- [ ] A refusal cannot be saved without a reason
- [ ] The approve button is absent without the grant for that region
- [ ] A lapsed return is named in words
- [ ] Works at a store's screen width with no sideways scroll
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
