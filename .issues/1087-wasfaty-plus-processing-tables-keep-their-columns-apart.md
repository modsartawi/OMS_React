---
status: proving
spec: BackOffice 5048
blocked-by: —
---

# 1087 — The Wasfaty+ order's Processing tables keep their columns apart

From the BackOffice production walk of 2026-12-10 (spec 5059), order 70649869.

## What happened

In the order's **Processing** panel (`src/features/wasfaty/plus-orders/WpOrderProcessing.tsx`), neighbouring columns
run into each other:

- **Outbox jobs:** the headers read `AttemptsQueued` and `DurationError`, and a row reads `12026-12-10 13:34` (the
  attempt count `1` glued to the queued time).
- **Calls to Wasfaty+:** the headers read `DurationService` and a row reads `327 msWasfatyPlus` (the duration glued to
  the service name).

The cause: an end-aligned number column (`Attempts`, `Duration`) sits beside a start-aligned one with no cell padding
between them.

## What to build

- Give every cell of both tables horizontal padding (for example `px-2`, or the table component the other console
  tables use), so an end-aligned column never touches its neighbour.
- Keep numbers end-aligned and text start-aligned. Keep RTL correct (`text-start` / `text-end`, logical padding).
- Errors and long service names wrap or truncate with a tooltip inside their own column.

## Proof

- [x] `WpOrderProcessing` test renders the fixture (`wp-order-activity-fixtures.ts`) and asserts every `th`/`td` carries the padding class
- [x] Looked at in the browser, both tables, EN and AR: `Attempts`, `Queued`, `Duration`, `Service`, `Error` read as separate words

## Boundaries

UI only. No API change.

## Done when

On production the Processing panel's headers and rows read as separate columns in both languages.

## Blocked by

None — can start immediately.

## Comments

**2026-12-10 — built (proving: the production look is still owed).** Every `th`/`td` of both tables now carries one
padding class (`CELL = 'px-2 py-1 align-top'`), numbers stay `text-end` (and `whitespace-nowrap`), times are
`whitespace-nowrap` (a wrapped date read out of order in RTL), and the error and service cells are
`min-w-32 break-words text-start` with `data-cell="error|service"`, so free text wraps inside its own column.
Test `WpOrderProcessing_Cells_KeepTheirColumnsApart` (in `WpOrderActivity.test.ts`) draws the order with the
`PROCESSING_WIRE` fixture in EN and AR and asserts all 58 cells carry `px-2` and the free-text cells wrap; mutation
check: dropping `px-2` from `CELL` turns it red. Looked at: the component's real markup (EN + AR, plus a long service
name and a long error) rendered with the dev server's compiled Tailwind CSS in Chromium at 1000 px —
`Attempts` / `Queued`, `Duration` / `Error` and `Duration` / `Service` read as separate columns in both directions,
no sideways overflow. Not driven against a live SIS.Api; the production walk of order 70649869 closes it.
