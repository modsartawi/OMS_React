---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4738
---

# 1035: Demand planning: manual orders, and every order page shows the order type

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Manual orders page under a new menu group, Other orders: enter lines (store, item, quantity) with a reason, ask for approval, approve or cancel, and see for each line the release it was drawn into. The Order, Release and Unmet demand pages show the type of every line (regular, manual, push, opening, urgent) and filter by it; a merged line shows its regular and its extra quantity apart.

The routes come from: BackOffice 4738 (Tracer: a manual order goes through the release).

## Proof

- [x] The page is hidden without the view grant
- [x] An order cannot be sent for approval without a reason, and its author does not see Approve
- [x] A line shows the run it was drawn into, or that it is waiting for the store's next release
- [x] The type filter keeps its value between the Order, Release and Unmet demand pages
- [x] With no extra order the three pages look exactly as before
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**2026-12-04, built (branch `t1035`, from OMS `spec4716`), against BackOffice 4738 (a4eae1d84).** Status stays open: the
walk against a live SIS.Api with `DemandPlanning:Home` and `DemandPlanning:OtherOrders` on (Sql/4738 applied, the
`Seed-DemandPlanning-OtherOrders-Authorization.sql` grants bound) is not done. Every Proof box holds against a stub of the
doors (`tools/demand-planning-manual-drive.mjs`, 52/52 in LTR and RTL).

- **Menu**: Demand planning gains the group **Other orders**, declared in its own module `src/layout/menu-other-orders.ts`
  (`OTHER_ORDERS_MENU`, placed once at the end of the Demand planning group in `menu-model.ts`), so spec 4715's regrouping
  of the same menu does not collide with it. 1036-1038 add Pushes, Opening orders and Urgent requests to its `items`.
- **Locale**: its own namespace `demand-planning-other-orders` (`src/locales/{en,ar}/demand-planning-other-orders.json`,
  registered in `src/core/i18n.ts`), held mirrored by `features/demand-planning/other-orders/i18n-keys.test.ts`. The order
  type's words (`type.*`, `typeCol.*`, `typeFilter.*`) live there too, so `demand-planning-runs.json` (edited by 4715) is untouched.
- **Manual orders** (`/demand-planning/other-orders/manual`, feature `features/demand-planning/other-orders/`): the list
  (state and warehouse filters), a new order (warehouse, storage location, reason, pasted store / item / quantity lines),
  Send for approval blocked until there is a reason and the lines parse, change a draft, approve (never shown to the author),
  cancel; each line shows the run it was drawn into (a link to that run's release) or that it waits for the store's next
  release. Grants `DemandPlanningOtherOrders:03|01|02` added to `SCREEN_KEYS`.
- **Order type** on the Order, Release and Unmet demand pages (`runs/order-types.ts`, `runs/OrderTypeFilter.tsx`): while a
  line of an extra order is in view, a type column ("Regular + Manual" for a merged line), the regular and extra quantities
  apart, and a type filter kept in `sessionStorage` so it follows the planner between the three pages. With no extra order
  in view nothing is added. The Order page reads a released run's release lines for the store (extra lines join at the
  release, never the run) and lists the lines the run did not calculate under the grid. The filter narrows the lines a page
  has read (the server has no type filter: Release and Unmet read their first 1000 lines, as before).
- Proof: `order-types.test.ts`, `manual.test.ts`, `api.test.ts`, `i18n-keys.test.ts`, `src/layout/menu-other-orders.test.ts`,
  the drive, typecheck, lint and the whole suite.
