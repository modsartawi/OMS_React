---
status: open
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4932, 4933, 4934
---

# 1057: Decisions: my own, my team's, the monthly page, and how the system is used

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

A page 'Decisions'. 'Mine': the reader's decisions over every kind, each with its reason, the figures at that moment, proposed against applied, and the result. 'Team', with its grant: the same with names and the filters; no table of totals per person and no sorting by person. 'Month', with its grant: counts by kind and category with no names, and the measured result against the expected, with what could not be measured shown apart. 'Usage', with the team grant: uses by role and page, the unused pages and tools, and the period it covers.

## Proof

- [ ] A tab is absent without its grant
- [ ] The team tab offers no sort by person
- [ ] The month tab shows no name anywhere
- [ ] Not-measurable results are shown apart from measured ones
- [ ] The usage tab states its period and the 180-day limit
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
