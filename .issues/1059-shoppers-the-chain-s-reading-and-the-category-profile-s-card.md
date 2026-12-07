---
status: open
spec: E:\Projects\BackOffice\.issues\4952-the-shopper-reading-every-member-gets-a-nightly-behaviour-record-and-a-group-and-a-promoti-spec.md
blocked-by: BackOffice 4953, 4954, 4955, 4958
---

# 1059: Shoppers: the chain's reading, and the category profile's card

Spec: BackOffice 4952, "The shopper reading".

## What to build

A page 'Shoppers' in analytics: coverage by category, members, sales and discount by months active, by frequency group, by promotion group and by both, and the sensitivity bands. The command center's category profile shows a card with the category's mix beside the chain's. Definitions come from the server.

## Proof

- [ ] The page's totals are shown so that the groups can be seen to add up
- [ ] The card is absent when the route does not return it
- [ ] 'Fewer than 20' is shown as words
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
