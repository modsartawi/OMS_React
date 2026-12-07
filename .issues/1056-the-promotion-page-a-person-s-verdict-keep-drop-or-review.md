---
status: open
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4931
---

# 1056: The promotion page: a person's verdict, keep, drop or review

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

On the promotion results page: the latest verdict with who gave it and when, the earlier ones on demand, and a control to give one (keep, drop, review) with a reason and a note. The page says that a verdict is a record and changes no promotion.

## Proof

- [ ] The control is absent without the grant
- [ ] 'Other' cannot be saved without a note
- [ ] A new verdict replaces the one shown and the earlier one stays in the list
- [ ] The section is absent when the read returns no verdict part
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
