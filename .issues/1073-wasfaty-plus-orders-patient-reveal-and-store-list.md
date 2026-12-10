---
status: proving
spec: BackOffice 5048
blocked-by: BackOffice 5052, 5053, 1071
---

# 1073 — Wasfaty+ orders: patient details on request, and a store's orders by date and status

Spec: BackOffice 5048, *A Wasfaty+ order console*. Built from `C:\Playground\oms-react`. It joins the Wasfaty area of BackOffice 5005 (oms-react 1066).

## What to build

- **Show patient details:** reveals the full national id, date of birth, blood group, address and a map link. The
  button says the reveal is logged. The details are not kept after leaving the order.
- **Store list:** a store and a date range (max 31 days), a status filter (new, allocated, submitted, picked up,
  cancelled, still active), paged, newest first. A row opens the order.

## Spine reach

UI over BackOffice 5052 + 5053

## Proof (→ `tdd` red-green cycles)

- [x] `WpOrders_Reveal_ShowsFullFields_OnlyAfterClick` · vitest
- [x] `WpOrders_StoreList_FiltersAndOpensAnOrder` · vitest

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes.

## Blocked by

- BackOffice 5052 (reveal) and 5053 (store list).
- [1071](1071-wasfaty-plus-orders-find-an-order-and-open-it.md) — the page.

## Comments

- 2026-12-10 (built): both proofs in `features/wasfaty/plus-orders/WpOrderPatientAndStoreList.test.ts`. **Reveal**
  (`WpPatientReveal.tsx`, inside the order view's patient section): "Show patient details" + "each reveal is logged";
  `POST WasfatyWeb/WpOrders/Reveal {orderId}` (5052's `WpOrderPatientDetails`, `WPO-05202` → "not logged, nothing
  shown") held as a `useMutation` with `gcTime: 0` and no query key, so closing/switching the order (the view is keyed
  by order id) drops it — the test proves an empty query cache and an empty mutation cache once the view lets go.
  National id, date of birth, blood group and coordinates in `Ltr`, the address (`formatParts`) in `<bdi>`, a Google
  Maps link. **Store list** (`WpOrderStoreList.tsx` + pure `store-list.ts`): a "By number / By store" switch beside the
  search (both stay mounted; the opened order is shared); store code `Input`, two `Input type="date"`, a `Select` of
  every status + 5053's `new|allocated|submitted|pickedUp|cancelled|active`; 31 days both ends counted checked first
  (`windowProblem`); `POST WasfatyWeb/WpOrders/List {storeCode, fromDate, toDate, status, page, pageSize: 50}`; rows via
  the matches' table (extracted to `WpOrderRows.tsx`), `GridPager` on `totalCount`. No new hand-written controls. Proof
  is static markup + the api/mutation seams (no RTL: the click itself is the mutation, driven through a
  `MutationObserver`). Production walk remains.

- 2026-12-10 (review fixes, branch oms5048-fixes): the date of birth goes through `wpCalendarDay`, so `0001-01-01`, the
  mapper's `0` and an empty value show no row. A non-zero epoch-number DOB is still shown as stored. The store list keeps
  the page on screen during a page turn (placeholder for the same filter only) and branches on `data`, so `GridPager`'s
  busy state shows. A missing or non-positive `page`/`pageSize` falls back to the requested values. An empty list names the
  store and dates it searched. `PatientReveal` was renamed `WpPatientReveal`, and `RevealedPatient` uses the shared `Fact`.
  CONTEXT.md gained *Patient-details reveal*, kept apart from the multi-pharmacy *Reveal*.
