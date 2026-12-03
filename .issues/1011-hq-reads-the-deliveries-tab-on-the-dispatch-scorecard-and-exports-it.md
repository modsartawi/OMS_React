---
status: done
spec: BackOffice 4634
blocked-by: BackOffice 4638
---

# 1011: HQ reads the Deliveries tab on the dispatch scorecard and exports it

From BackOffice spec 4634 (`.issues/4634-the-dispatch-scorecard-reports-every-competed-delivery-and-exports-it-spec.md`).

## What to build

The dispatch scorecard page (`features/oms/dispatch-scorecard`) gets a **Deliveries** tab, behind the scorecard's
existing access probe and grant. It has:
- the existing filter form (range, type, channel, store), plus a **customer city** filter that is labelled as the
  customer's city, not the store's; there is no region filter on this tab;
- a summary strip: deliveries, take rate, fallback (fell back / not competed), median seconds to take, near misses,
  nearest-won %, failed takes, and best/worst hours;
- the delivery grid: `GET DispatchScorecard/Deliveries`, with outcome labels Taken / Fell back / Not competed (with its
  reason) / Withdrawn / Open, null seconds shown blank, and no sideways scroll beyond the grid's own;
- an **Export Excel** button that downloads `GET DispatchScorecard/Deliveries/Export` with the **same** query the grid
  used (`core/util/download-file`).

The analysis sheets are in the workbook only; the tab does not draw them. Labels are in `locales/{en,ar}`.

## Proof

- [x] `deliveries columns and outcome labels`, including the not-competed reason and blank null seconds · vitest (prior art `figures.test.ts`)
- [x] `the export carries the grid's filters`: the same from/to/type/channel/city/store · vitest (prior art `range.test.ts`)
- [ ] The tab is walked against the dev SIS.Api and an export is opened.

## Blocked by

BackOffice 4638 (the export door). The JSON door lands with BackOffice 4635.

## Build notes

Built 2026-12-03 on `spec/4634-dispatch-deliveries`.

- **Where:** `features/oms/dispatch-scorecard/` — `deliveries.ts` (pure: the column plan, outcome/reason/after-take
  words, blank seconds, best/worst hour parts), `deliveries-columns.tsx` (the grid), `DeliveriesTab.tsx` (summary strip,
  grid, Export Excel); `api.ts` gains `deliveries` / `deliveriesExport`; `range.ts` gains the `deliveries` tab and
  `deliveriesQuery`, the ONE function both the grid and the export send. Wire types in `core/models/dispatch-scorecard.ts`
  (only what the tab reads; the analysis sets are the workbook's).
- **Customer city is its own URL key** (`customerCity`), sent as the door's `city`. Sharing `city` with Stores/Staff
  (where it is the STORE's city) would let a store city silently narrow Deliveries to a customer city of the same name.
  The Deliveries tab's filter form shows type, channel, customer city and store; no region.
- **Words:** the outcome and not-competed reasons are the dispatch board's words, copied into this feature's
  `deliveries.*` keys (a feature does not read another feature's namespace); Open reads "Open" / "مطروحة", as the
  workbook writes it (the board says "On callout"). After-take outcomes reuse the scorecard's own `afterTake.*`. The
  Arabic matches `DispatchDeliveriesWorkbook`'s labels, pinned by a test. A reason or outcome the screen does not know
  reads as sent.
- **Blank, not 0:** a seconds figure, km or Y/N that does not apply is an empty cell; the summary's empty figures read
  the dash. A near miss rides beside the runner-up gap.
- **Export:** `api.blob('DispatchScorecard/Deliveries/Export', query)` → `saveBlob` (`core/util/download-file`), named by
  the server's `Content-Disposition` (fallback `dispatch-deliveries.xlsx`); a `CALLOUT-301/302` refusal toasts its own
  sentence.
- `FilterForm` takes an optional `inputs` list (default unchanged), so Closes and Stores/Staff are untouched.
- **Checks:** typecheck, lint (all six gates), the dispatch-scorecard suite (83) and the whole vitest suite (1073 files,
  13 910 tests) green; `npm run build` green. Both proofs mutation-checked (sending the store city as `city` fails the
  two query tests; a null seconds reading `0` fails the blank test).
- ⚠ **Walk not done:** no SIS.Api was reachable on :5111 from this session, so the tab has not been walked against the
  dev door and no export has been opened. The third Proof box stays open until someone does.
- **review fixes:** Apply writes only the tab's shown inputs (hidden keys keep their applied values; `filter-draft.ts`); Failed take is blank unless the row was Taken or has an after-take outcome; Export Excel needs a successful read with rows; the export toast has its own `deliveries.export.failedDetail`; gap + near miss is the `deliveries.gapNearMiss` template; the best/worst hour is one `formatPair` isolated once (`{{hourRate}}`); `filtersToParams` doc says `tab` is written for every tab but Stores.
