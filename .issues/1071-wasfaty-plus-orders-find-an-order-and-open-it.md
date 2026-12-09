---
status: open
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

- [ ] `WpOrders_Menu_HiddenWithoutGrant` · vitest
- [ ] `WpOrders_SearchTerm_NeverInTheUrl` · vitest
- [ ] `WpOrders_Detail_ShowsLinesAndSelectedTradeDrug` (fixtures) · vitest
- [ ] `WpOrders_NationalId_Masked` · vitest

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes. On production a real order opens.

## Blocked by

- BackOffice 5049 — the search and detail routes and the grant.
