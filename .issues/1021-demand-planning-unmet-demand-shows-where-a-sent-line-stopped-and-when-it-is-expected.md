---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4720, 4723
---

# 1021: Demand planning: unmet demand shows where a sent line stopped, and when it is expected

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

The Unmet demand page gains the delivery side. Per warehouse and day: lines sent, issued, received, issued short and never delivered, in lines and units, with the undelivered share. A line list filtered by state. Beside every unsent or undelivered line, "expected on" with the purchase order it relies on, or "no delivery expected".

The routes come from: BackOffice 4720 (The record follows a sent line to the shelf) and 4723 (Every unsent or undelivered line gets an expected date).

## Proof

- [x] The page is hidden without the view grant
- [x] The totals of a warehouse and day add up to its lines sent
- [x] A never-delivered line is counted as unmet demand, beside the lines never sent
- [x] The expected date is labelled as expected, never as a promise
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch t1021), against BackOffice 4720 / 4723 (spec4714 39a1b1454; route shapes as
`DemandPlanningWebEndpoints.Outcomes` / `.OutcomeLines` and `CommandCenterStoreProfileService.OwedAsync` answer them).**
Status stays open: the walk against a local SIS.Api with `DemandPlanning:Home` and `DemandPlanning:SupplyAhead:Promise`
on (and `CommandCenter:UnmetDemand` for the store profile) is not done.

- Unmet demand page (`/demand-planning/unmet`) gains `DeliverySection.tsx` under the 1020 "By warehouse and day" grid, for
  one day (default the day before yesterday), filtered by the page's warehouse:
  - "Where the sent lines got to" (`GET DemandPlanning/Outcomes?day=`): per warehouse, sent (in full + reduced + different
    quantity), awaiting, issued, received, issued short, never delivered, not followed yet (sent less the five), and the
    never-delivered share of sent; the outcome night's status.
  - "Unmet demand of the day, sent lines included": the server's `unmetLines` beside never sent, never delivered and issued
    short, and `unmetUnits` beside the never-sent units (what the total leaves), `notDeliveredUnits` and `shortUnits`.
    Awaiting is not unmet, and the page says so.
  - The lines (`GET DemandPlanning/Outcomes/Lines`, first 1000, "showing N of M" beyond): opens on Unmet; a filter for never
    sent, sent reduced and each delivery state, or all; a warehouse row click narrows to it. Each unsent or undelivered
    line says "Expected on {date} (PO {document}/{line})", "Expected on {date}" (stock on hand), "No delivery expected" or
    "Not within 4 weeks", "Sent again since" when closed, and the quantity owed. Where the line route is off (404) the
    totals still show and the list says it is not switched on.
- Command center store profile, Items owed: the server already adds "Expected on" / "متوقع في" and "Expected" / "المتوقع"
  where the promise switch is on; `profile-table.ts` now shows the status in words (`storeProfile.expected.*` in
  `command-center.json`), never the code. Nothing else in that section changes.
- Files: `delivery.ts` (pure rules), `delivery-api.ts`, `DeliverySection.tsx`, model
  `src/core/models/demand-planning-delivery.ts`; one line in `UnmetPage.tsx`; locales en + ar (`demand-planning-runs.json`
  block `delivery`, `command-center.json` `storeProfile.expected`).
- Proof: `delivery.test.ts` (the add-up to sent, the share, unmet as the server counts it, the expected wording rule;
  mutation-checked: drop never delivered from the followed sum and the add-up test fails), `delivery-i18n.test.ts` (every key
  in both files, the Arabic is Arabic, nothing says promise / due / committed in either language),
  `owed-expected.test.ts` (store profile), `i18n-keys.test.ts` (the files mirror); typecheck, lint, the whole vitest suite.
  `tools/demand-planning-delivery-drive.mjs` 52/52 in LTR and RTL against a stub of the two routes (denied without
  `DemandPlanning:03` with no call; the add-up on screen; unmet 30 = 20 + 4 + 6 and 186 = 140 + 37 + 9; the expected wording;
  filter, warehouse click and day ask the server again; lines off). The app's language stays English in RTL (`lng: 'en'`),
  so the Arabic words are proven by the locale tests, as for 1022 / 1024.
- Help: the Unmet demand page is under `/demand-planning`, not `/analytics`, so the help rule does not bind it (the
  BackOffice article `14-demand-planning` does describe it and could gain a paragraph on the delivery side). The store
  profile is under `/analytics`: its Items owed paragraph in `14-demand-planning.md` does not yet mention the expected
  date - a BackOffice help edit, left for the BackOffice side of spec 4714.
- Left: the live walk; the help paragraph above.
