---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4729, 4726, 4730
---

# 1032: Demand planning: a store's item list with its exceptions, and the cover settings

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

Item lists: pick a store or a cluster; its items with where each comes from (the matrix, added, removed); add or remove an item for a store or cluster with a period and a reason, as a change request. Cover settings: the rules of cover days, minimum cover, lead time, safety days, pack size and rounding, filtered by store, cluster, category or item, each with its scope and rank; a changed value is a change request.

The routes come from: BackOffice 4729 (The item list of a store), 4726 (the rules) and 4730 (Change requests).

## Proof

- [ ] The page is hidden without the view grant
- [ ] Each item of a list says matrix, added or removed, with the rule for the last two
- [ ] Adding an item already in the list is refused before it is sent
- [ ] A cover setting shows its scope and rank, most specific first
- [ ] Every change made here opens its change request
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
