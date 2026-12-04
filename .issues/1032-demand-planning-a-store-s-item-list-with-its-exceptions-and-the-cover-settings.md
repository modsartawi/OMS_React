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

- [x] The page is hidden without the view grant
- [x] Each item of a list says matrix, added or removed, with the rule for the last two
- [x] Adding an item already in the list is refused before it is sent
- [x] A cover setting shows its scope and rank, most specific first
- [x] Every change made here opens its change request
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-04 (branch t1032), test-first. Not yet walked against a local SIS.Api: none was running on :5111 here.

- **Item lists**: `/demand-planning/item-lists?store=|cluster=&day=` (`features/demand-planning/runs/ItemListsPage.tsx`, pure rules in
  `item-lists.ts`, calls in `masters-api.ts`, wire types `core/models/demand-planning-masters.ts`). A store reads
  `GET Masters/ItemList?store=&day=&page=1&pageSize=100000` (the whole list in one answer: the server builds the whole list for any
  page, and the page needs all of it to refuse an add) and `GET Masters/Exceptions?store=`; a cluster reads `Masters/Exceptions?cluster=`
  only (the server builds no cluster list: a cluster's list depends on each store's category). Counts as filter chips (matrix / added
  / removed), an item search, each item's source badge and, for added and removed, the rule: its place, period, reason and change
  request (or "imported"). The exceptions grid shows in force / starts later and, with the propose grant, an End per row.
- **Cover settings**: `/demand-planning/cover?store=&item=&day=` (`CoverPage.tsx`, pure rules in `cover.ts`). Reads `GET Masters/Why`
  for one store and item (see the route needed below): the six settings (cover days, minimum cover, lead time, safety days, pack,
  rounding), each with its value, the place of the rule that set it, its rank, its period and its change request. Change opens a form
  at the place of the rule in force; the reader can pick any place the server knows for this store and item (store, its cluster, its
  warehouses, all; item, its category, its supplier, all). The form says the place's rank and whether it would outrank the rule in
  force (`outranks`: lower rank wins; same rank, the later start).
- **Every change is a change request** (`POST Masters/Changes`, `DemandPlanningMasters:01` = `canProposeMasters`, added to
  `SCREEN_KEYS`): add or remove an item = `add` of one `List` rule (value 1 / 0) for the item at the store or cluster; End = `end`
  with `targetRuleId` and `endDate`; a cover value at the place of the rule in force = `change` with `targetRuleId`, elsewhere = `add`.
  The answer shows the request id, its approver (lead / category manager) and the stores it reaches; "nothing changes until it is
  approved". A 404 says change requests are not switched on. Without the grant the forms are not drawn.
- **Refused before it is sent** (`checkListChange`, `checkSetting`): adding an item the store's list has (`inList`), removing one it
  has not; for a cluster, the same exception already in force; no item, no start, an end before the start, no reason; a cover value not
  a number of zero or more (rounding: one of the seven), or the same value at the same place as the rule in force.
- **Menu**: a Masters group after Supply (`menu.masters`, header opens Item lists) with Item lists and Cover settings, on the view
  grant. Blocks and uplifts (1031) and Change requests (1033) join it when built. Locale keys in their own sections:
  `itemLists.*`, `cover.*`, `masterChange.*` (+ `menu.masters|itemLists|cover`); the cover page reuses `why.kind|storeScope|itemScope|rounding`.
- Tests: `item-lists.test.ts` (11), `cover.test.ts` (10), `masters-i18n.test.ts`, `routes.test.ts` and
  `layout/menu-demand-planning.test.ts` extended. Mutation-checked: dropping `inList` from the add refusal fails two tests.

**Route needed (BackOffice, not built; the "most specific first" box waits on it)**: the server has no route that lists the rules
filtered by store, cluster, category or item. Proposed:

`GET DemandPlanning/Masters/Rules?kind=&storeScope=&storeKey=&itemScope=&itemKey=&store=&item=&day=&waiting=&page=&pageSize=`
(view `DemandPlanning:03`, behind `DemandPlanning:Masters`)
- `kind`: one of `DpRuleKinds.All` (absent: all nine; never `List`, `Block`, `Uplift`).
- **Filter mode** — `storeScope` (`store|cluster|warehouse|all`) + `storeKey`, `itemScope` (`item|category|supplier|all`) + `itemKey`:
  the rules whose own scope is that (a key absent = any key of the scope). So "store S001" = `storeScope=store&storeKey=S001`, "cluster 3"
  = `storeScope=cluster&storeKey=3`, "category C10" = `itemScope=category&itemKey=C10`, "item 1001" = `itemScope=item&itemKey=1001`.
- **Place mode** — `store=&item=`: every rule that APPLIES to that store and item (`DpRuleResolver.Applies` with the place's category,
  cluster, supplier and warehouses), not only the winner, each with `wins: true` on the one in force.
- `day` (default today, local): rules not ended before the day; `waiting=true` also returns rules whose request waits (default: in force
  only, `InForceSql`).
- Answer `{ day, total, page, pageSize, rules: [ { ...DpRule (ruleId, kind, storeScope, storeKey, itemScope, itemKey, fromDate, toDate,
  value, reason, origin, createdBy, addedTime, requestId), rank, inForce: bool, requestState: ""|"waiting"|"approved", wins?: bool } ] }`,
  ordered by kind, then the resolver's order: `rank` ascending, later `fromDate`, later `addedTime`, larger `ruleId` — so the first of a
  kind is the most specific. Paged (default 200, at most 1000).

Left: that route (then the cover page lists the rules by store, cluster, category or item, most specific first, and the box is ticked);
the live walk with `DemandPlanning:Home`, `DemandPlanning:Masters` and `DemandPlanning:Masters:Changes` on and the imports run, checking
the pages right to left in Arabic.

**2026-12-05 (oms 1033)**: the change-request types moved to the shared `core/models/demand-planning-changes.ts`; a rule's request on
Item lists and Cover settings, and the opened message, now link to the request's page (`RequestLink`).

**2026-12-05 (review fixes, branch t4715-review)**:
- **Cover list on `GET Masters/Rules`** (the route asked for above, built as the 4726 follow-up): a "Rules by place" section,
  filtered by a store, a cluster, a category or an item (filter mode: the rules whose own scope is that, with that key), one
  setting or all nine, paged (200). Each row: setting, value, stores, items, rank, since, until, state (in force / waiting approval
  / starts later), reason, request. Most specific first: the server's order, and the page keeps it (`mostSpecificFirst`: by
  setting, then lower rank, later start, later added, larger id). The address carries `by`, `key`, `kind`, `page` beside the
  store and item of the second part (`rulesListQuery` / `rulesListSearch` / `rulesParams` / `rulesListRows` in `cover.ts`,
  `cover.test.ts`; the ordering test is mutation-checked: inverting the rank compare fails it). The box is ticked.
- **Every change opens its request**: adding or removing an item, ending an exception and changing a cover value go to the
  request's page once the server has opened it (`useOpenRequest`), with a toast naming it.
- **Rule cell, bidi**: the item list's rule cell is a cell renderer, so it no longer uses `fsi`; each value is isolated through a
  `<Trans>` slot (`<v>` = `Ltr`, keys `itemLists.storeScope.*`, `itemLists.from|until|request`), the reason in `<bdi>`
  (`masters-i18n.test.ts` checks each sentence keeps its slot).
- **The whole list is still read** (`pageSize=100000`): `GET Masters/ItemList` takes `store`, `day`, `source`, `page` and
  `pageSize` only, with no item filter, so a narrow read for "is this item in the list" does not exist. The page also shows the
  whole list itself (the source chips and the item search work on it), so one read serves both the grid and the refusal of a
  duplicate add. A narrow `item=` on the route would only help the refusal.
Still left: the live walk, the Arabic pages right to left.
