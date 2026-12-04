---
status: open
spec: E:\Projects\BackOffice\.issues\4700-demand-planning-in-the-back-office-the-auto-order-runs-on-the-server-is-released-from-the-web-spec.md
blocked-by: BackOffice 4703
---

# 1018: Demand planning: a planner starts a run and watches it finish

Spec: BackOffice 4700, "Demand planning in the back office: the auto order runs on the server, is released from the web, and every line is accounted for".

## What to build

A new area, Demand planning, with a Runs page: choose the warehouse and storage location, regular or direct, paste stores or pick a saved list, start; a table of runs with progress per store and the stores that failed with their reason.

The routes come from: BackOffice 4703 (A run calculates the order for a warehouse and its stores on the server, equal to the desktop's).

## Proof

- [ ] The page is hidden without the view grant, and Start without the run grant
- [ ] A pasted list is checked: unknown or closed stores are named before the run starts
- [ ] Progress refreshes without a reload
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
