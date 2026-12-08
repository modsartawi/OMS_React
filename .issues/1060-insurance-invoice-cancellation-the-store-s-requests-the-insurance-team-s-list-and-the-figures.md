---
status: open
spec: E:\Projects\BackOffice\.issues\4960-a-store-asks-the-insurance-team-to-cancel-an-insurance-invoice-in-the-back-office-the-requ-spec.md
blocked-by: BackOffice 4961, 4962, 4963, 4964
---

# 1060: Insurance invoice cancellation: the store's requests, the insurance team's list, and the figures

Spec: BackOffice 4960, "Insurance invoice cancellation requests".

## What to build

For a store user: 'New request' finds one of the store's insurance invoices by number or day, shows its payer and amount, takes a reason, a note and a file, and the store's requests with their state and age, with withdraw on a waiting one. For the insurance team: the waiting list oldest first with filters and the overdue count; a request opens to the invoice's lines, the file, whether a return exists, and the two answers. A figures page by reason, payer, store and week. A reasons page for the holder of that grant.

## Proof

- [ ] A request cannot be sent without a reason, or 'other' without a note
- [ ] A rejection cannot be saved without a reason
- [ ] The answer buttons are absent without the grant
- [ ] An overdue request is marked in words, not by colour alone
- [ ] The store pages work at a till's screen width with no sideways scroll
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
