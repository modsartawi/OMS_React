---
status: open
spec: E:\Projects\BackOffice\.issues\4765-the-supply-room-of-the-command-center-service-level-what-is-owed-shortages-coming-and-inbo-spec.md
blocked-by: BackOffice 4766, 4767
---

# 1044: Command center: the supply room, service level by warehouse, region and category

Spec: BackOffice 4765, "The supply room of the command center: service level, what is owed, shortages coming and inbound, on one page".

## What to build

A new page 'Supply' in the command center. One tile per warehouse: service level by lines and by units, lines asked, lines not sent, against the 28-day figure. A bar of the reasons for lines not sent. A 13-week line of service level with a switch between chain, warehouse, region and category. A table by region and one by category, each row opening the stores behind it and each store opening its profile. Pending lines are shown apart. The data-as-of day is on the page.

## Proof

- [ ] The page and its menu entry are hidden without the analytics view grant
- [ ] With the supply room switch off the page says so
- [ ] A night that did not run is a gap in the line, not a zero
- [ ] No colour is drawn for good or poor until the limits are set
- [ ] A restricted reader sees the band 'your N stores' and no warehouse tiles
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label
- [ ] The analytics help entry for the page exists in both languages

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
