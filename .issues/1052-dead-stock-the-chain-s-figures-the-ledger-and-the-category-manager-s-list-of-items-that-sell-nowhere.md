---
status: open
spec: E:\Projects\BackOffice\.issues\4802-stock-that-no-longer-sells-every-dead-line-gets-a-route-transfer-return-to-the-warehouse-o-spec.md
blocked-by: BackOffice 4808, 4809, 4810
---

# 1052: Dead stock: the chain's figures, the ledger, and the category manager's list of items that sell nowhere

Spec: BackOffice 4802, "Stock that no longer sells: every dead line gets a route (transfer, return to the warehouse, or a list to mark down), the source is stopped, and the pile is measured".

## What to build

The chain page: dead-stock value by region and store with 13 weeks behind it, what entered and left by route, and the two eight-week measures. The category manager's list of items that sell nowhere, with the four marks and a note, and its workbook. The change requests list marks a block proposed by the dead-stock list with that source. The command center's store profile shows the store's dead-stock value, its change and a link to the store's list; the supply room shows its card.

## Proof

- [ ] Entries and exits are shown so that they explain the change
- [ ] A mark is saved with a note and shows who made it
- [ ] The card and the profile figure are absent when the route does not return them
- [ ] No colour carries meaning alone
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
