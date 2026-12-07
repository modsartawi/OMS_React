---
status: open
spec: E:\Projects\BackOffice\.issues\4974-store-targets-in-the-back-office-the-month-s-targets-are-loaded-compared-and-published-to-spec.md
blocked-by: BackOffice 4975, 4976, 4977
---

# 1063: Store targets: load a month, check it, compare, publish, and correct a store

Spec: BackOffice 4974, "Store targets".

## What to build

A page for the target owner. Upload a workbook; the refusals are listed by row. The draft's checks, each to accept with a note. The compare, store by store and in total, against the target table and last month, with only-different as a filter. Publish, with a clear statement of how many stores will be written, absent when the publish switch is off. A store's month with its versions, and 'correct' with a reason. A month's corrections by area. A store user's page shows their store's target and its parts.

## Proof

- [ ] A refused file lists every bad row with its reason
- [ ] Publish is disabled while a warning is unaccepted and says which
- [ ] With the publish switch off the page says 'compare only'
- [ ] A correction cannot be saved without a reason
- [ ] Amounts show three decimals where the currency has them
- [ ] The store's page works at a till's screen width
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
