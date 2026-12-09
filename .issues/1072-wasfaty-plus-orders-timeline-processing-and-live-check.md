---
status: open
spec: BackOffice 5048
blocked-by: BackOffice 5050, 5051, 1071
---

# 1072 — Wasfaty+ orders: the order's timeline and processing, and a live check with Wasfaty+

Spec: BackOffice 5048, *A Wasfaty+ order console*. Built from `C:\Playground\oms-react`. It joins the Wasfaty area of BackOffice 5005 (oms-react 1066).

## What to build

On the order page:
- **Timeline:** one list in time order, each event with its icon, time and detail. A failure reason or rejection is
  shown in red. The invoice event links to the OMS document.
- **Processing:** the outbox jobs (failed and stuck ones first) and the Wasfaty+ calls (action, time, status,
  duration).
- **Check with Wasfaty+ now:**
  - their order and authorization status shown beside ours;
  - a mismatch marked on the order and on each line;
  - "Wasfaty+ did not answer" kept apart from "Wasfaty+ has no such order".

## Spine reach

UI over BackOffice 5050 + 5051

## Proof (→ `tdd` red-green cycles)

- [ ] `WpOrders_Timeline_InTimeOrder` · vitest
- [ ] `WpOrders_LiveCheck_FlagsMismatch` · vitest
- [ ] `WpOrders_LiveCheck_DidNotAnswer_DiffersFromNoSuchOrder` · vitest

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes.

## Blocked by

- BackOffice 5050 (timeline) and 5051 (live check).
- [1071](1071-wasfaty-plus-orders-find-an-order-and-open-it.md) — the page.
