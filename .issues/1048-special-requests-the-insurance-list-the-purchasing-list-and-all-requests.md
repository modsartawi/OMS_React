---
status: open
spec: E:\Projects\BackOffice\.issues\4780-special-requests-in-the-back-office-a-store-raises-a-customer-s-request-the-stock-answer-i-spec.md
blocked-by: BackOffice 4782, 4784, 4787
---

# 1048: Special requests: the insurance list, the purchasing list and all requests

Spec: BackOffice 4780, "Special requests in the back office: a store raises a customer's request, the stock answer is automatic, and the request closes on the sale".

## What to build

Three lists. Insurance: the requests waiting for the team, oldest first, with approve, send back and refuse. Purchasing: the lines waiting for stock with the open purchase quantity and expected date, with set an expected date, code a described line, refuse. All requests: filters by state, store, item and age, overdue marked, each row opening the request. The command center's store profile shows the two counts with a link to the store's list.

## Proof

- [ ] A refusal cannot be saved without a reason
- [ ] A list is absent from the menu without its grant
- [ ] An overdue request is marked in words, not only by colour
- [ ] The counts on the store profile equal the list they link to
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
