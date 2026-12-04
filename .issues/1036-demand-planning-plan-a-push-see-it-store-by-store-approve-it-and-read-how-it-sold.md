---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4740, 4741, 4744
---

# 1036: Demand planning: plan a push, see it store by store, approve it, and read how it sold

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Pushes page. A plan: name, items (typed or uploaded), stores (a list, a cluster or a region), the quantity or the rule, and the three guards with the cover ceiling. Beside the form, the result before confirming: stores in the plan, stores that get it, stores skipped, units against the warehouse's stock, and a row per store with its stock, days of cover, quantity and why it is skipped or reduced. Ask for approval; approve. A plan in progress shows how many stores are drawn. A measured tab lists earlier pushes with the share sold within eight weeks.

The routes come from: BackOffice 4740 (A push is planned on the web), 4741 (the guards) and 4744 (A push is measured).

## Proof

- [x] The page is hidden without the view grant
- [x] The totals above the table equal the rows under it
- [x] A guard turned off is shown to the approver before Approve
- [x] An upload with unknown stores or items names the rows and saves nothing
- [x] A priority line says pushes come last when stock is short
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**2026-12-04, built (branch `t1036`, from OMS `spec4716`), against BackOffice 4740 / 4741 / 4744 (BackOffice `spec4716`
29438db28).** Status stays open: the walk against a live SIS.Api with `DemandPlanning:Home`, `DemandPlanning:OtherOrders` and
`DemandPlanning:OtherOrders:Pushes` on (Sql/4740, 4741, 4744 applied, `Seed-DemandPlanning-Pushes-Authorization.sql` bound, a
matrix copy for a rule) is not done. Every Proof box holds against a stub of the doors (`tools/demand-planning-pushes-drive.mjs`,
52/52 in LTR and RTL).

- **Menu**: Other orders gains **Pushes** (`/demand-planning/other-orders/pushes`) on its own grant `DemandPlanningPushes:03`;
  `:01` plans (preview, upload, save, change, cancel), `:02` approves. The three keys are in `SCREEN_KEYS`.
- **Page** (`features/demand-planning/other-orders/PushesPage.tsx`, rules `pushes.ts`, calls `pushes-api.ts`, model
  `core/models/demand-planning-pushes.ts`): three tabs. *Plans*: state and warehouse filters, each plan with "x of y stores
  drawn" and how many guards are off; one plan shows who planned and approved it, how many stores' releases drew it, a warning
  naming every guard turned off (above Approve, so the approver reads it first), its items (per store, shelf maximum), and
  store by store each line's planned quantity, what the guards saw when it was saved, the release that drew it (a link) or
  that it waits for the store's next release, its outcome and reason, and what was sent; the measure (share sold, reading)
  when 4744 has one. *Plan a push*: name, warehouse, storage location, reason; items and stores typed, uploaded (template;
  a refused file names its rows, row / column / value / why, and nothing is saved) or by a rule (items in units or packs,
  clusters, regions from the matrix, stores, ranged only); the three guards with the cover ceiling and per-item shelf
  maximums. "See it store by store" shows, beside the form, stores in the plan, stores that get it, stores skipped and units
  of those planned — summed from the very rows of the table under them — and a row per store and item with stock, on the way,
  average sale, days of cover, shelf maximum, planned, push and the result (gets it / reduced / skipped, with the guard).
  The preview is marked stale when the form changes. Ask for approval saves a draft; the author never sees Approve.
  *Measured*: earlier pushes with stores, units sent and sold, the share sold within eight weeks and the reading
  (Sold / Mostly still on the shelf / Never delivered), the week's measure status.
- **Priority line** (`core/demand-planning/PriorityLine.tsx`, BackOffice 4739): on the Pushes page ("when stock is short the
  order is: urgent requests, then opening orders, then the regular order, then pushes") and on the Release page, from the
  release's own `priority` (nothing at parity). In core because both features show it.
- **Reason and outcome labels**: `demand-planning-runs` gains `TakenByUrgent|Opening|Regular|Push` (4739),
  `PushBlocked|PushCoverAboveCeiling|PushShelfMaximum` (4741) and the outcome `Skipped`, so the Order, Release, Unmet demand,
  Manual orders and Pushes pages name them (`REASONS`/`OUTCOMES` in `core/models/demand-planning.ts`, held by the runs
  `i18n-keys.test.ts`).
- Words in `demand-planning-other-orders` under `push.*` and `priority.*` (en and ar), held by `i18n-keys.test.ts`.
- **Left open**: "units against the warehouse's stock" — no push door answers the warehouse's stock (the preview carries
  each store's stock, not the supplying warehouse's), so the units tile reads against the units planned. A BackOffice
  follow-up adding the warehouse stock to `PushPlanResolution` would let the tile read "of N in C200" as the prototype does.
- Proof: `pushes.test.ts`, `pushes-api.test.ts`, `core/demand-planning/priority.test.ts`, `i18n-keys.test.ts`,
  `menu-other-orders.test.ts`, `runs/release.test.ts`, the drive, typecheck, lint and the whole suite.

**2026-12-05 — review fixes (branch `t1036-review`, web review of spec 4716, 1035-1038).** Fixed: push refusals that name
stores/items/lines (`DP-XO-STORE|ITEM|LINE`) show the server's list after the page's words; the guards-off warning sits
above Approve (and in the attention colours — the `warning-*` classes were not tokens); the priority line on the preview
and the plan reads the warehouse's own order (`priority: string[]` on Resolve and the plan view, default when absent, no
page-level default line); the urgent planner's last order reads `Skipped` / an unknown outcome honestly; the urgent admin
(`DemandPlanningUrgent:06`) reaches the page and its Store users tab (and only that tab without `:03`); the preview's
stale check compares with the form that was SENT; Order / Release / Delivery read every line (paged to the server's total,
capped at 20,000 with "first N of M"); units against the warehouse's stock from `warehouseStock` on Resolve (the previous
"left open" above is now closed, falling back to the units-planned tile when absent); bidi pairs/ranges whole, no `fsi()`
in a cell renderer; Delivery's count follows the type filter; extra-only grid keyed by item + storage location; a plan's
measure found past the newest 200 (its warehouse's measures paged); New hidden when Pushes are off; a guard turned off no
longer blocks the form with its hidden field; numeric columns sort as numbers. Unmet demand's other-warehouse grid shows
the type once BackOffice adds it to `UnmetLine` (it carries none today: BackOffice follow-up).
**Left as is (review nits, by decision):** editing an uploaded plan saves it with basis `Lines` (the record of how it was
made changes; harmless) — review nit 14. Duplication smells (review 16): `stamp()` in `manual.ts` and `urgent.ts`,
`dayOf` copying `runs/supply.ts`, `useRefusal` in Opening and Pushes, the author check repeated ~7 times beside
`actionsOf`/`planActions`, per-page `DEFAULT_COL_DEF` instead of `runs/DpGrid`, and the guards-off sentence joined with
`t('push.detail.and')` — a tidy-up for later, not a behaviour change.
