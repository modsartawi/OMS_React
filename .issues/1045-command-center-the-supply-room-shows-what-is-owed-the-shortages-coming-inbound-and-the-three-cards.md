---
status: open
spec: E:\Projects\BackOffice\.issues\4765-the-supply-room-of-the-command-center-service-level-what-is-owed-shortages-coming-and-inbo-spec.md
blocked-by: BackOffice 4768, 4769, 4770
---

# 1045: Command center: the supply room shows what is owed, the shortages coming, inbound and the three cards

Spec: BackOffice 4765, "The supply room of the command center: service level, what is owed, shortages coming and inbound, on one page".

## What to build

Four more sections on the Supply page. Owed: units and value, the share with an expected date, the largest items. Shortages coming: items each warehouse runs out of within the setting, with the day and whether a delivery is expected. Inbound: due this week, late lines with days late and stores owed, the suppliers whose lead time slipped. Cards for transfer proposals, pushes and urgent requests, each drawn only when the route returns it. Every figure links to its demand-planning page for a reader who holds that page's grant, and is plain text otherwise.

## Proof

- [ ] A section whose route says not available shows that sentence and no empty table
- [ ] A card the route does not return is not drawn
- [ ] A link to a demand-planning page is absent without that page's grant
- [ ] A restricted reader gets the owed section only
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
