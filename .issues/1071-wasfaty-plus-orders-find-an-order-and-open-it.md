---
status: proving
spec: BackOffice 5048
blocked-by: BackOffice 5049
---

# 1071 — Wasfaty+ orders: find an order by any of its numbers and open it, the national id masked

Spec: BackOffice 5048, *A Wasfaty+ order console*. Built from `C:\Playground\oms-react`. It joins the Wasfaty area of BackOffice 5005 (oms-react 1066).

## What to build

A new **Wasfaty+ orders** / **طلبات وصفتي بلس** page in the Wasfaty area:
- **One search box:** order no, order id, erx reference or national id. The term goes in the request body, never in
  the URL. Several matches list newest first. "No order found" names the kinds of number searched.
- **The order:**
  - a header with the status and the lifecycle stamps;
  - the lines with their trade drugs (stock, price, material) and the selected drug highlighted;
  - the patient name and the masked national id.

## Spine reach

UI over BackOffice 5049

## Proof (→ `tdd` red-green cycles)

- [x] `WpOrders_Menu_HiddenWithoutGrant` · vitest (`layout/menu-wasfaty.test.ts`; plus the page's denial in `features/wasfaty/plus-orders/WpOrdersPage.test.ts`)
- [x] `WpOrders_SearchTerm_NeverInTheUrl` · vitest (`features/wasfaty/plus-orders/WpOrdersPage.test.ts`: fetch stubbed, both doors POST with the term / order id in the body; the page reads nothing from the address)
- [x] `WpOrders_Detail_ShowsLinesAndSelectedTradeDrug` (fixtures) · vitest (same file)
- [x] `WpOrders_NationalId_Masked` · vitest (same file: a leaked full id on the wire is dropped by the reader, in the order and the matches)
- [ ] On production a real order opens. Owner step: walk `/wasfaty/plus-orders` against BackOffice 5049's doors once its grant seed has run.

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes. On production a real order opens.

## Blocked by

- BackOffice 5049 — the search and detail routes and the grant.

## Comments

- 2026-12-10 (built): page `/wasfaty/plus-orders` → `features/wasfaty/plus-orders/WpOrdersPage.tsx` (ns
  `wasfaty-plus-orders`, en + ar; `canOpenWasfatyPlusOrders` = the NEW key `WasfatyPlusOrders:03`, added to
  `SCREEN_KEYS` but not to the seven WPF `WASFATY_SCREEN_KEYS`); wire reader `core/models/wasfaty-plus-orders.ts`
  (5049's DTOs, `WPO-00001`; keeps only `maskedNationalId`). The term and the opened order id live in page state, never the
  address; both doors are POST. "No order found" names `searchedBy` via `listText`. The order view is a stack of
  sections (header, patient, lines) with slot comments for 1072 (timeline, processing, live check) and 1073 (reveal inside
  the patient section; the store list beside `FindBySearch`). `npm test` 1336 files / 16111 tests, typecheck, lint green.

- 2026-12-10 (review fixes, branch oms5048-fixes): the delivery date shows as its day via `wpCalendarDay` (the C# field
  is a string column; a date-time is cut to its day and an unset `0001-01-01` hides the row). A test now covers every
  kind of number in a row's `matchedBy`. Shared `isWpOrderNotFound`/`wpOrderErrorMessage` in `api.ts`, and `Facts`/`Fact`
  moved to `WpFacts.tsx` (the reveal uses them too). CONTEXT.md gained *Wasfaty+ order console*.
