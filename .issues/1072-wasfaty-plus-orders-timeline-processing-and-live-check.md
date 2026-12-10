---
status: proving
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

- [x] `WpOrders_Timeline_InTimeOrder` · vitest
- [x] `WpOrders_LiveCheck_FlagsMismatch` · vitest
- [x] `WpOrders_LiveCheck_DidNotAnswer_DiffersFromNoSuchOrder` · vitest

## Boundaries

- In `features/wasfaty/`, under the area's lint-enforced boundaries; English and Arabic. Gated by `WasfatyPlusOrders:03`. No flag.

## Done when

The tests are green and lint passes.

## Blocked by

- BackOffice 5050 (timeline) and 5051 (live check).
- [1071](1071-wasfaty-plus-orders-find-an-order-and-open-it.md) — the page.

## Comments

- 2026-12-10 (built): `features/wasfaty/plus-orders/` gains `WpOrderLiveCheck.tsx`, `WpOrderTimeline.tsx`,
  `WpOrderProcessing.tsx` (sections in `WpOrderView`); wire readers in `core/models/wasfaty-plus-order-activity.ts`
  (5050's `timeline` on the detail, `Processing`, 5051's `LiveCheck`); doors `processing` + `liveCheck` in `api.ts`.
  Processing and the live check are asked only on a button (`enabled: false` queries), as 5050 serves processing on demand.
  The live check reads the server's `outcome` (`Answered` | `NoSuchOrder` | `DidNotAnswer`, an unknown one read as
  `DidNotAnswer`) — both are 200 answers, not errors; the refusals `WPO-00001` / `WPO-05101` show in the error banner. A
  mismatch is marked in the check's table (order row, each line, their unmatched rows) and on the order's header status
  and its lines. ⚠ The invoice event links to `/reports/invoice?store=&trx=` (new `core/reports/retail-invoice-path.ts`):
  the OMS document route `/oms/document/:documentNo` needs a document number, and 5050 sends only the sale's store and
  transaction number — the Invoices screen is the one that opens a sale by those. Outbox order: failed, then not done
  (P/G), then done; queue order within. Tests in `WpOrderActivity.test.ts` (3 Proof + processing).

- 2026-12-10 (review fixes, branch oms5048-fixes): a failed recheck clears the header and line marks as well as the
  panel (`shownLiveCheck`), and only an `Answered` check marks the order. The live check and processing are on-demand
  `queryOptions` in `api.ts` with `gcTime: 0`, so reopening an order starts clean. `NotAsked` and an unknown outcome
  (now `'Unknown'`, which used to be read as `DidNotAnswer`) each get their own notice; only `Answered` compares. The invoice
  event is a link only with `RetailInvoice:03` (`canOpenRetailInvoice` moved to `core/reports/retail-invoice-path.ts`) and
  plain text without it. The age and ms strings are one plural key each, en + ar, and the concern's parentheses moved into
  the locale. The POS console's shadow-trx link and the Invoices menu leaf now use the same core path.
  CONTEXT.md gained *Live check*.
