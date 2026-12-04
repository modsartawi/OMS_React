---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4735
---

# 1029: Demand planning: the menu is grouped, and Today is its first page

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

The Demand planning menu is grouped: Today; Order (Runs, Comparison, Unmet demand, Why this quantity); Supply (Shortages, Inbound, Supplier lead times); Masters (Change requests, Blocks and uplifts, Item lists, Cover settings). A group or entry whose pages are not built or not granted is not shown. Today shows, for a day: a row of totals; each warehouse with its wave, run state, release mode, lines sent and unmet, and a link to its next step; what waits for the reader, each count a link to its list; and the first shortages coming. Existing routes and bookmarks keep working.

The routes come from: BackOffice 4735 (Today).

## Proof

- [ ] The page is hidden without the view grant
- [ ] A count on Today equals the number of rows of the list it opens
- [ ] A part the server returns as absent is not drawn; it is never shown as zero
- [ ] Every existing demand planning URL still opens its page
- [ ] The table scrolls inside its box at phone width; the menu stacks
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
