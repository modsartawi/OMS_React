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

- [x] The page is hidden without the view grant
- [x] A run with no difference says so in one line
- [x] A difference names its rule and links to the rule's change request
- [x] With masters off for the warehouse the section is not shown
- [x] The export has the rows as filtered
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 (branch t1034, on spec4715 e0ebe540), test-first. Not yet walked against a local SIS.Api: none was running on
:5111 here, so the "works against a local SIS.Api" Done-when, the right-to-left box and the request-link box stay open.

- **Where**: below the release-vs-SAP comparison on `/demand-planning/comparison` (`runs/MasterDifferences.tsx`, pure rules in
  `runs/master-differences.ts`, wire types `MasterDifference`/`MasterDifferenceView` and `Run.mastersMode` in
  `core/models/demand-planning.ts`, calls `runsApi.masterDifferences` (every page, 1000 a page) and `runsApi.ruleAnswer`).
  Inside the page's `ScreenGate` (`DemandPlanning:03`), so it is hidden without the view grant like the rest of the page.
- **Which run** (`runsOf`): the warehouse's regular runs of the day (`GET DemandPlanning/Runs?day=`); the one picked (a select
  when there are several), else the run the day's release came from (the comparison's `runId`: 4733 records the excluded list at
  the release), else the newest.
- **Hidden** (`sectionOf`): a run that started with masters `Off` is not asked; a view whose mode is `Off` is not drawn; a 404
  (`DemandPlanning:Masters` off on the server) draws nothing; a warehouse with no run that day draws nothing.
- **Header**: the masters mode as off / trial / on (`mastersModeOf`: `Shadow` = trial), the difference count (the route's
  `total`) and, when any, the stores whose rules could not be read. `total = 0` says "No difference" in one line.
- **Rows**: store, item, description, desktop and new quantities, the rule (`ruleLabel`: its kind; a list difference with no
  exception is "the matrix"; `failed`; `excluded-list`), the request, excluded list yes/blank, the warehouse's stock (drawn only
  for a line on the excluded list), the note. Filters (`filterDifferences`): store code or its start; every difference / made by a
  rule / the excluded list would remove (`onExcludedList` or kind `excluded-list`) / stores that failed. The grid and the export
  read the same filtered rows; the export (`differenceSheet`) is one xlsx sheet, quantities and stock as numbers.
- **The rule's request** (`requestLookup` / `requestOf`): the difference row carries `ruleId`, not `requestId`, and no route reads
  a rule by id, so each kind asks the route that lists it for the store and item on the run's day, as the row comes into view
  (cached 5 min): cover settings `Masters/Rules?store=&item=&day=&kind=` (place mode, every rule that applies), a block
  `Masters/Blocks/Check`, an uplift `Masters/Uplifts/For`, a list exception `Masters/Exceptions?store=`. A rule with no request
  says "Imported, no request".
  **Gap**: two cases come back "Not found" (with the rule id): a list exception made for a cluster (the store's exceptions route
  lists only the store's own), and an uplift that made the difference without being the winner (the route gives the winner).
  The missing field is **`requestId` on the `MasterDifferences` row** (`DpMasterDifferenceRow`, read with the rule in
  `DemandPlanningMasterDifferences.RunAsync`); with it the page would link directly and the four lookups go. Backend follow-up.
- Tests: `master-differences.test.ts` (22), `master-differences-i18n.test.ts` (2).

Left: the live walk with `DemandPlanning:Home`, `DemandPlanning:Masters` = `X` and `DemandPlanning:Masters:Mode:<warehouse>` =
`Shadow` (a run with differences, a run with none, a Shadow release in warehouse mode for the excluded-list rows, a warehouse Off),
the Arabic page right to left, and the backend's `requestId` on the difference row.

**2026-12-05 (review fixes, branch t4715-review)**: each `MasterDifferences` row carries `requestId` (BackOffice review fix 6:
the rule's request, `''` for an imported rule or a row with no rule). The Request column links it directly
(`differenceRequest` in `master-differences.ts`): a request, "Imported, no request", or nothing without a rule. The four
per-kind lookups (`requestLookup` / `requestOf`, `runsApi.ruleAnswer`) and their "loading / not found / failed" states are
gone, so the two "Not found" cases above (a cluster's list exception, an uplift that did not win) now link too. A row from a
server before the field reads as imported. Box ticked on `master-differences.test.ts`; the live walk still owes it a look.
