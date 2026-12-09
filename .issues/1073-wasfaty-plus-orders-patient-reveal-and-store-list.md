---
status: open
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

- [ ] `WpOrders_Reveal_ShowsFullFields_OnlyAfterClick` · vitest
- [ ] `WpOrders_StoreList_FiltersAndOpensAnOrder` · vitest

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes.

## Blocked by

- BackOffice 5052 (reveal) and 5053 (store list).
- [1071](1071-wasfaty-plus-orders-find-an-order-and-open-it.md) — the page.
