---
status: open
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4924, 4930
---

# 1055: The protected list: entries by product, brand and sub-category, what is due for review, and the offers

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

A page 'Protected' in the price command center. The entries with scope, reason, note, review date, who and when; add (product, brand or sub-category), renew, change, end. A 'to review' tab with entries past their date. The share of each category's sales that is protected. An 'Offers' tab: each offer with its scope, reason and the decisions it rests on, and confirm, change or decline.

## Proof

- [ ] A review date beyond the limit is refused in words
- [ ] A manager cannot pick a brand that holds another manager's products
- [ ] An entry past its date stays listed as in force
- [ ] A confirmed offer appears in the list at once
- [ ] A declined offer leaves the list
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
