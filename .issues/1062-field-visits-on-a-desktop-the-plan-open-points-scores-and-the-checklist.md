---
status: open
spec: E:\Projects\BackOffice\.issues\4966-field-visits-in-the-back-office-a-supervisor-visits-a-store-on-a-phone-scores-the-checklis-spec.md
blocked-by: BackOffice 4968, 4970, 4971, 4972
---

# 1062: Field visits on a desktop: the plan, open points, scores, and the checklist

Spec: BackOffice 4966, "Field visits".

## What to build

A month plan as a calendar per visitor with copy from last month, and planned against done. A store's page: its visits, scores over time and open points, with 'done by the store'. An area's page: scores by store and section, open points by age, stores not visited. The checklist master for the holder of that grant, with its versions. The command center's store profile shows the last visit, its score and the open points.

## Proof

- [ ] A plan day shows planned, visited and unplanned in words as well as colour
- [ ] The checklist page shows which version a change made
- [ ] The profile's card is absent when the route does not return it
- [ ] The store's page works at a till's screen width
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
