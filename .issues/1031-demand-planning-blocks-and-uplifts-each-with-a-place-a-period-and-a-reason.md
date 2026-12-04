---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4727, 4728, 4730
---

# 1031: Demand planning: blocks and uplifts, each with a place, a period and a reason

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

One page with the blocks and the uplifts: what, where, from, to, the raise, the reason and the state (in force, waiting approval, ends in N days, to review). Tabs: in force; ending this week; blocks with no end date older than 90 days; ended. A form for a new block or uplift: kind, what (an item, a category or a supplier's items), where (a store, a cluster, a warehouse's stores or all stores), from, to, the raise for an uplift, and a reason. Submitting creates a change request and opens it; nothing is in force until it is approved.

The routes come from: BackOffice 4727 (Blocks), 4728 (Uplifts) and 4730 (Change requests).

## Proof

- [ ] The page is hidden without the view grant
- [ ] The form is shown only with the propose grant
- [ ] A block needs a reason; an uplift needs a percentage and an end date
- [ ] An imported block with no end date is on the review tab
- [ ] After submitting, the row shows as waiting approval and links to its request
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
