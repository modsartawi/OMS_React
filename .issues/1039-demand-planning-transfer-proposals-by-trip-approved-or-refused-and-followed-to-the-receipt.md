---
status: open
spec: E:\Projects\BackOffice\.issues\4717-store-transfers-a-store-s-need-is-met-from-another-store-s-excess-spec.md
blocked-by: BackOffice 4749, 4750, 4752, 4753
---

# 1039: Demand planning: transfer proposals by trip, approved or refused, and followed to the receipt

Spec: BackOffice 4717, "Store transfers: a store's need is met from another store's excess".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Proposals page under a new menu group, Transfers. Tabs: shortage; dead stock (says "switched off" when it is); approved; measured. A trip is a card: the giving and the receiving store, same city or same region, the number of items, the value at cost and the trip cost; under it a row per item with what the receiver needs, what the warehouse expects and when, what the giver holds and in days of cover, what the giver keeps, and the quantity to move. Approve the trip, or refuse with a reason. A trip under the minimum is shown for information and cannot be approved. After approval the card follows the transfer: waiting for the store, confirmed (with any lowered quantity), issued, received, or refused or expired by the store with the reason. Beside the list, the rules in force and what happens on approval.

The routes come from: BackOffice 4749 (trips), 4750 (approval and DRS), 4752 (dead stock) and 4753 (measured).

## Proof

- [ ] The page is hidden without the view grant
- [ ] Approve and Refuse are shown only with the approve grant
- [ ] A trip under the minimum has no Approve
- [ ] A lowered quantity shows the proposed and the confirmed quantity side by side
- [ ] A trip approved by someone else while the page is open is shown as approved, not sent twice
- [ ] A card reads at phone width; its table scrolls inside the card
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
