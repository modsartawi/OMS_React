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

- [x] The page is hidden without the view grant, and Start without the run grant
- [x] A pasted list is checked: unknown or closed stores are named before the run starts
- [x] Progress refreshes without a reload
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch spec/4700-demand-planning), against BackOffice 4703 (c56057add, fe04aa1a8).** Status stays open:
the walk against a live SIS.Api with `DemandPlanning:Home` and `DemandPlanning:RunWorker` on is not done yet, and the
"pick a saved list" half waits for the saved store lists of BackOffice 4704.

- New area `features/demand-planning/` (URL `/demand-planning/*`, menu group after Stock), feature `runs`: start form
  (regular / direct, warehouse, storage location from `GET DemandPlanning/Warehouses`, pasted stores), the day's runs with
  progress per run, a run's stores with the reason a store failed. Polls every 5 s while a run is open, stops when done.
- Grants `DemandPlanning:03` (page, leaf) and `:06` (start form), added to `SCREEN_KEYS`.
- A pasted list is checked by the server before the run starts: unknown stores (`DP-RUN-UNKNOWN-STORES`) and closed ones
  (`DP-RUN-CLOSED-STORES`, BackOffice fe04aa1a8) are named under the refusal.
- Locales `en` + `ar` (`demand-planning-runs.json`), mirrored and held by `i18n-keys.test.ts`. The app's i18n is still
  pinned to English; Arabic flips the direction only (`@/core/help/help-lang`), so the Arabic words show once Arabic is on.
- Proof: `runs.test.ts`, `i18n-keys.test.ts`, typecheck, lint, the whole suite; `tools/demand-planning-runs-drive.mjs`
  42/42 in LTR and RTL against a stub of the doors. (On a box without `C:/Playground`: `PLAYWRIGHT_FROM=<repo>/package.json
  PLAYWRIGHT_CHANNEL=msedge`.)
- 2026-12-04, with 1019: a saved list can now be picked on the start form (BackOffice 4704). Left: the live walk only.
