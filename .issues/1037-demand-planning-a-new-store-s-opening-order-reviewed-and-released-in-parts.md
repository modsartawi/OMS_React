---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4742
---

# 1037: Demand planning: a new store's opening order, reviewed and released in parts

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

An Opening orders page: generate the order for a new store, see its lines by category with the quantity and the days it covers, change or remove lines, and release a part (a category, or chosen lines). Each line shows whether it is released and in which part. A button marks the opening order finished, after which the regular order takes over.

The routes come from: BackOffice 4742 (A new store's opening order).

## Proof

- [x] The page is hidden without the view grant
- [x] A released line cannot be chosen for another part
- [x] Finishing asks for confirmation and says the regular order starts for this store
- [x] A store with sales history shows the refusal, not an empty order
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**2026-12-04, built (branch `t1037`, from OMS `spec4716`), against BackOffice 4742 (f6a21d2b9).** Status stays open: the
walk against a live SIS.Api with `DemandPlanning:Home`, `DemandPlanning:OtherOrders` and `DemandPlanning:OtherOrders:Opening`
on (Sql/4742 applied, `Seed-DemandPlanning-Opening-Authorization.sql` bound) is not done; on a live server a build is also
refused `DP-OPEN-MATRIX` until 4740's matrix copy is wired behind `IOpeningMatrixSource` (BackOffice seam 4742). Every Proof
box holds against a stub of the doors (`tools/demand-planning-opening-drive.mjs`, 52/52 in LTR and RTL).

- **Menu**: Other orders gains **Opening orders** (`/demand-planning/other-orders/opening`), on its own grant
  `DemandPlanningOpening:03` (BackOffice's controller for 4742, apart from the manual orders' `DemandPlanningOtherOrders`);
  `:01` builds, changes, releases, cancels a part and finishes; `:02` approves a part. The three keys are in `SCREEN_KEYS`.
- **Page** (`features/demand-planning/other-orders/OpeningOrdersPage.tsx`, rules in `opening.ts`, calls in `opening-api.ts`,
  model in `core/models/demand-planning-opening.ts` — new files, so 1036/1038 do not edit the same lines): the list (store and
  state filters); New opening order (store, supplying warehouse, cover days — empty = the server's setting); a refusal is read
  in the page's own words by its code (`opening.refusal.DP-OPEN-*` and the part doors' `DP-XO-*`), so a store with sales
  history shows "This store has sales history: the regular order orders for it", not an empty order. One order: how it was
  built (cover days, trading stores, average days), its parts (numbered, each with Approve — never shown to its author — and
  Cancel with a question), and its lines by category with the grade, the cluster's average sale, the pack, the proposed and
  the current quantity, the days the quantity covers, and where the line is (not released, in part n and its state, drawn into
  run x, removed, at 0). A quantity is saved only in whole packs; a line is removed or restored. Lines are chosen with a box
  and released as one part, or a category is released whole; a released (or removed, or 0) line cannot be chosen. Finish asks
  first, naming the store and saying the regular order orders for it from the next run; a finished order is read only.
- Words in the `demand-planning-other-orders` namespace under `opening.*` (en and ar), held by `i18n-keys.test.ts`. The
  app runs `lng: 'en'` in both directions (as 1035 found), so the drive proves the RTL layout with English words.
- Proof: `opening.test.ts`, `opening-api.test.ts`, `i18n-keys.test.ts`, `src/layout/menu-other-orders.test.ts`, the drive,
  typecheck, lint and the whole suite.
