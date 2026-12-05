---
status: open
spec: E:\Projects\BackOffice\.issues\4780-special-requests-in-the-back-office-a-store-raises-a-customer-s-request-the-stock-answer-i-spec.md
blocked-by: BackOffice 4781, 4785, 4786
---

# 1047: Special requests: a store raises a request, follows it and hands it over

Spec: BackOffice 4780, "Special requests in the back office: a store raises a customer's request, the stock answer is automatic, and the request closes on the sale".

## What to build

A page 'Special requests' for a store user: the store's requests by state with age, a form to raise one (customer, mobile, cash or insurance, item search, quantity, note, documents), one request's page with its lines, each line's state in words (waiting for insurance, on the way with its day, expected on a date, arrived, collected, refused with its reason), the events, and the actions the state allows: answer the insurance team, hand over with a receipt number, cancel.

## Proof

- [ ] An 'arrived, call the customer' request is at the top of the list
- [ ] A refused line shows its reason
- [ ] The hand-over refuses a receipt that does not hold the item, with the server's message
- [ ] The mobile is masked for a reader who cannot raise for that store
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label
- [ ] Works at a store's small screen width with no sideways scroll

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
