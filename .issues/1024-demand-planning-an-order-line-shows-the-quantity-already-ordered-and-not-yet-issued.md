---
status: open
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4721
---

# 1024: Demand planning: an order line shows the quantity already ordered and not yet issued

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

On the Order page, a line shows the quantity open in SAP and not yet issued, and, while the warehouse is in shadow, the reduced quantity beside the one ordered. A filter for lines the open quantity changes, and the list of open orders too old to count.

The routes come from: BackOffice 4721 (A quantity ordered and not yet issued is not ordered again).

## Proof

- [x] The page is hidden without the view grant
- [x] With the warehouse switched off the page is exactly as before
- [x] In shadow both quantities show and the export carries the one that is ordered
- [x] An order older than the limit is listed and not subtracted
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch t1024), against BackOffice 4721 as amended on `t4721b`** (seam note: an open line counts only
once SAP made its delivery, or on its creation day; `RunOpenOrderView` gains `deliveredQty` and
`reason: "" | "NoDelivery" | "TooOld"`). Status stays open: the walk against a local SIS.Api with `DemandPlanning:Home`
and `DemandPlanning:SupplyAhead:OpenOrders:<warehouse>` = `Shadow` / `On` is not done.

- Order page (`OrderPage.tsx`): where the store's saved `openOrderMode` is `Shadow` or `On`, the line grid adds "Ordered,
  not yet issued" (`openOrderQty`) and the quantity the file does NOT carry (Shadow: less open orders; On: without open
  orders), and the quantity column is named as the one in the file. A badge and one sentence say which is sent. A chip
  keeps only the lines the open orders change (reduced != today's, after the packs). On trial a store's button also shows
  its units less open orders. Rules pure in `open-orders.ts`.
- `OpenOrdersList.tsx`: under the grid, the store's open orders not subtracted (`GET .../OpenOrders?store=&old=true`, every
  page), each with its reason in words ("Older than the limit" / "SAP made no delivery"; an unknown reason reads "Not
  counted"), and ordered / on a delivery / issued / not yet issued.
- Off, or a run before 4721 (`""`): the page is as it was: same nine columns, no badge, no chip, no list, no `OpenOrders` call.
- Tests: `open-orders.test.ts` (modes, columns, the filter, reasons, both locale files carry every label, Arabic is Arabic,
  nothing says "in transit"). Drive `tools/demand-planning-open-orders-drive.mjs` against a stub of the routes, LTR and
  RTL, 50/50: denied without `DemandPlanning:03` (no call); Off as before; Shadow columns, the file carries the ordered 12
  not the reduced 6; the filter; the not-counted list with both reasons, its 20 not in the line's open quantity; On.
  The existing order drive (`demand-planning-order-drive.mjs`) reran 28/28.
- Left: the live walk. "Not subtracted" for an old order is the server's (4721's tests); the page proves it lists it and
  shows the line's open quantity without it.
