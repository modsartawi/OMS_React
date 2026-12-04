---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4743
---

# 1038: Demand planning: a store's urgent request, and the planner's list of them

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

Two pages. For a store user: raise a request (item, quantity, a reason from the list), with the number left this week, and the store's own requests with their answer and expected day. For the planner: the requests to answer today, each with the store's stock, its last order of the item and how far it got, what is on its way, and the warehouse's stock; approve, reduce or refuse with a reason; a tab of the answered ones.

The routes come from: BackOffice 4743 (A store raises an urgent request).

## Proof

- [x] The page is hidden without the view grant
- [x] A store user sees only their own store, and never the planner's list
- [x] At the weekly limit the form is closed and says when it opens again
- [x] A refusal cannot be sent without a reason
- [x] A request answered by another planner while the page is open is shown as answered
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**2026-12-04, built (branch `t1038`, from OMS `spec4716` 95f41553), against BackOffice 4743 (`t4743` 66105bf37).** Status
stays open: the walk against a live SIS.Api with `DemandPlanning:Home`, `:OtherOrders` and `:OtherOrders:Urgent` on
(Sql/4743 applied, `Seed-DemandPlanning-Urgent-Authorization.sql` bound, a `DpUrgentStoreUser` line) is not done. Every
Proof box holds against a stub of the doors (`tools/demand-planning-urgent-drive.mjs`, 56/56 in LTR and RTL).

- **Two leaves** in the Other orders group (`menu-other-orders.ts`): *Urgent requests* (`/demand-planning/other-orders/urgent`,
  `DemandPlanningUrgent:03`) and *Urgent request* (`…/urgent/store`, `:01`). A store user holding only `:01` sees that one
  page of demand planning (menu test + drive). Grants `DemandPlanningUrgent:01|03|02|06` added to `SCREEN_KEYS`; the
  predicates in `other-orders/urgent-access.ts`.
- **The store's page** (`UrgentStorePage.tsx`): the stores the server lists for the user (`DpUrgentStoreUser`; the session's
  store is never sent; one store = that store, several = a picker, none = "ask your admin"), the week (`left of limit`, the
  week's days), the form (item, whole quantity, a reason from the fixed list in the page's language, an optional note), Send
  closed until each is given; at the limit the form is replaced by "opens again on `reopensOn`". Its requests of the last
  8 weeks with the answer (approved / reduced to n / refused and why) and the expected day.
- **The planner's page** (`UrgentRequestsPage.tsx`): a day (local, default today) and a warehouse filter; tab *To answer*
  with the store's stock, what is on its way, the warehouse and its stock, and how far the last order got (never, waiting
  for the night, not sent, sent, issued, issued short, received, never delivered); tab *Answered* with the answer, who and
  the expected day. A picked request: approve (empty = all, a smaller whole number reduces, no more than asked; the warehouse
  asked for when none was found) or refuse (not without a reason). Never Approve on a request one raised. The list is read
  again every 30 s and on focus; an answer refused `DP-UR-ANSWERED` reads the list again and the panel says another planner
  answered it meanwhile, showing that answer. A third tab, *Store users*, with `:06` only: list, add, remove
  `DpUrgentStoreUser` lines (the admin route had no screen otherwise; an admin also needs `:03` to open the page).
- Files apart from 1035's and 1037's (`urgent*.ts`, model `src/core/models/demand-planning-urgent.ts`), words in the
  `demand-planning-other-orders` namespace under `urgent*` keys.
- Proof: `urgent.test.ts`, `urgent-api.test.ts`, `i18n-keys.test.ts`, `src/layout/menu-other-orders.test.ts`, the drive,
  typecheck, lint and the whole suite.
