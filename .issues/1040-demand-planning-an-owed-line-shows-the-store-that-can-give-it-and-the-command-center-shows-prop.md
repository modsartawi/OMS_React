---
status: open
spec: E:\Projects\BackOffice\.issues\4717-store-transfers-a-store-s-need-is-met-from-another-store-s-excess-spec.md
blocked-by: BackOffice 4747, 4754
---

# 1040: Demand planning: an owed line shows the store that can give it, and the command center shows proposals

Spec: BackOffice 4717, "Store transfers: a store's need is met from another store's excess".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

Unmet demand and Why this quantity show, beside a line that is owed, the nearest store that can give it (its stock and days of cover) with a link to the proposal. An order line reduced by an approved transfer says it comes from a store, and which. The command center's store profile gains a card with what the store is proposed to give and to receive, and the Forecast & Supply room a card with the day's proposals, both linking to the Proposals page.

The routes come from: BackOffice 4747 (the nightly pairs), 4751 (on its way) and 4754 (the command center).

## Proof

- [ ] The page is hidden without the view grant
- [ ] A line with no store that can give it shows nothing extra
- [ ] The link opens the Proposals page on that trip
- [ ] With the transfers switch off none of the additions is drawn
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
