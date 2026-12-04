---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4732, 4733
---

# 1034: Demand planning: a run on the new masters beside the old, by warehouse

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

The Comparison page gains a second comparison: for a run of a warehouse in shadow, the lines whose quantity differs between the desktop's masters and the new ones, each with both quantities and the rule that made the difference, and the lines the excluded list would have removed with the warehouse's stock. A header says the warehouse's masters mode (off, trial, on) and the number of differences.

The routes come from: BackOffice 4732 (The engine reads the new masters) and 4733 (The excluded list is retired).

## Proof

- [ ] The page is hidden without the view grant
- [ ] A run with no difference says so in one line
- [ ] A difference names its rule and links to the rule's change request
- [ ] With masters off for the warehouse the section is not shown
- [ ] The export has the rows as filtered
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
