---
status: open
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

- [ ] `deliveries columns and outcome labels`, including the not-competed reason and blank null seconds · vitest (prior art `figures.test.ts`)
- [ ] `the export carries the grid's filters`: the same from/to/type/channel/city/store · vitest (prior art `range.test.ts`)
- [ ] The tab is walked against the dev SIS.Api and an export is opened.

## Blocked by

BackOffice 4638 (the export door). The JSON door lands with BackOffice 4635.
