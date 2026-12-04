---
status: open
spec: E:\Projects\BackOffice\.issues\4700-demand-planning-in-the-back-office-the-auto-order-runs-on-the-server-is-released-from-the-web-spec.md
blocked-by: BackOffice 4704
---

# 1019: Demand planning: a run's order is reviewed by store and exported

Spec: BackOffice 4700, "Demand planning in the back office: the auto order runs on the server, is released from the web, and every line is accounted for".

## What to build

An Order page for a run: stores on the left with lines and units; the store's lines with average sale, stock, reorder point, fill-up level and quantity; export of the regular and the vendor-direct file; saved store lists.

The routes come from: BackOffice 4704 (A run's order is read by store and exported as the same file as today).

## Proof

- [x] A store with 600 lines scrolls smoothly (virtual rows)
- [x] Export downloads the file the server returns, named as today
- [x] A saved list can be made, renamed and deleted by its owner
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch spec/4700-demand-planning), against BackOffice 4704 (bacab2cc6).** Status stays open until the
walk against a local SIS.Api with `DemandPlanning:Home` on.

- In the `runs` feature (one feature for a run's pages, so they share its grants and calls): `OrderPage` at
  `/demand-planning/runs/:runId/order`, opened from a run's stores ("Open the order"). Stores with lines and units on the
  start side; the chosen store's lines in an AG Grid (rows drawn only in view) with average sale, stock, reorder point,
  fill-up level, pack and quantity; Export (only with `DemandPlanning:06`, disabled while the run works) saves the
  server's bytes under the server's name.
- Saved lists (`StoreLists`) on the Runs page's start form: pick (fills the paste box), save as new, save changes
  (rename / new stores), delete (asked once). Names are the owner's once, at most 100 characters.
- Proof: `runs.test.ts` (list names, export name), `i18n-keys.test.ts`, typecheck, lint, whole suite;
  `tools/demand-planning-order-drive.mjs` 28/28 in LTR and RTL (600 lines: 29 rows in the DOM, the last line reached by
  scrolling; the download's name and bytes; no Export without the run grant; a list made, picked, renamed, deleted).
