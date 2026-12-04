---
status: proving
spec: E:\Projects\BackOffice\.issues\4717-store-transfers-a-store-s-need-is-met-from-another-store-s-excess-spec.md
blocked-by: BackOffice 4749, 4750, 4752, 4753
---

# 1039: Demand planning: transfer proposals by trip, approved or refused, and followed to the receipt

Spec: BackOffice 4717, "Store transfers: a store's need is met from another store's excess".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A Proposals page under a new menu group, Transfers. Tabs: shortage; dead stock (says "switched off" when it is); approved; measured. A trip is a card: the giving and the receiving store, same city or same region, the number of items, the value at cost and the trip cost; under it a row per item with what the receiver needs, what the warehouse expects and when, what the giver holds and in days of cover, what the giver keeps, and the quantity to move. Approve the trip, or refuse with a reason. A trip under the minimum is shown for information and cannot be approved. After approval the card follows the transfer: waiting for the store, confirmed (with any lowered quantity), issued, received, or refused or expired by the store with the reason. Beside the list, the rules in force and what happens on approval.

The routes come from: BackOffice 4749 (trips), 4750 (approval and DRS), 4752 (dead stock) and 4753 (measured).

## Proof

- [x] The page is hidden without the view grant
- [x] Approve and Refuse are shown only with the approve grant
- [x] A trip under the minimum has no Approve
- [x] A lowered quantity shows the proposed and the confirmed quantity side by side
- [x] A trip approved by someone else while the page is open is shown as approved, not sent twice
- [ ] A card reads at phone width; its table scrolls inside the card
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] Help updated (or why not)

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 on branch `w1039` (from `spec4717` 538cef79). Status `proving`: no local SIS.Api with the transfer
switches and a seeded night could be run here, so the page has not been walked live, and the **measured tab is a marked
stub** until BackOffice 4753 lands.

**What was built**
- `ProposalsPage` at `TRANSFER_PROPOSALS_PATH` (`/demand-planning/transfers/proposals?day=&store=&region=&trip=&tab=`),
  under a new menu group **Transfers** (leaf **Proposals**) right after Demand planning, behind `DemandPlanningTransfers:01`
  (`canViewTransfers`, read off `Auth/Permissions` like the rest of the menu; `GET DemandPlanning/Access` is not read).
- Tabs: **Shortage** (`Trips?case=shortage`), **Dead stock** (`case=deadstock`; a 404 says "switched off"), **Approved**
  (the approved trips of both reads, latest decided first), **Measured after 8 weeks** (stub). A case tab lists every trip
  of its case, decided ones too, so a trip decided meanwhile stays on its card with its state.
- A trip card: giver → receiver, the cities, same city/region, items, value at cost, trip cost, rank; a row per line with
  needs, from the warehouse (expected, runs out), holds (days of cover), keeps, move. Approve / Refuse (a reason, 1-200)
  only for `DemandPlanningTransfers:02` on a trip the server says `canApprove`, still `proposed`, not below its minimum.
  After approval the card shows the state (approved, sent, sendfailed, waiting, storerefused, expired, confirmed, issued,
  received) with its reason (`decisionReason`, `sendError`, `storeRefusalReason`, `sendLastError`), who decided and when,
  DRS draft, SAP and receipt documents, `pollError`; the rows gain Confirmed / Issued / Received, a lowered confirmed
  quantity marked beside the proposed one.
- **Decided by someone else**: on `DP-TRIP-DECIDED` (also `NOT-APPROVABLE`, `NOT-FOUND`) the page reads the trip again
  (`GET .../Trips/{id}`), puts it in place and says so; mutations have `retry: false`, nothing resends. A 404 on
  approve/refuse = the send switch off.
- A `?trip=` link with no `tab` opens on the trip's own tab and scrolls to the card (marked).
- Beside the list: **What happens on approval** and **The rules** (words only: the server does not answer the settings,
  so no figures are shown there; each card carries its own trip cost and minimum).
- Pure: `runs/proposals.ts`; reads: `transfers-api.ts` (`trips`, `trip`, `approve`, `refuse`); wire types in
  `core/models/demand-planning-transfers.ts` (`TransferTrip`, `TransferTripDay`, `TRIP_STATES`).

**Open points**
- **Dead stock switched off vs. none**: the trips route answers 200 with no trips when only `DemandPlanning:Transfers:DeadStock`
  is off, so the tab cannot tell the two apart; it says "switched off" only on a 404, and its empty text says none are
  made while the switch is off. A `deadStock` flag on the day view (BackOffice) would let it say so plainly.
- **Measured**: waits for BackOffice 4753's route.

**Proof**
- vitest: `runs/proposals.test.ts` (tabs, who may decide, below the minimum, status and reason, lowered quantities,
  decision refusals incl. `DP-TRIP-DECIDED`, reason length, URL target, a trip's tab, cache swap),
  `runs/proposals-i18n.test.ts`, `layout/menu-transfers.test.ts` (hidden without `:01`, `DemandPlanning:03` or `:02` alone
  open nothing). Mutation-checked: the leaf gated on demand planning's own grant, and `mayDecide` ignoring the minimum,
  each turned red. Typecheck, lint and the full vitest (14,525) green.
- Phone width: the line table scrolls inside its card (`overflow-x-auto`, min 40rem); not seen rendered.
- Arabic and English: every label in both locale files (tested), values isolated (`Ltr` / `<bdi>` slots in `<Trans>`,
  `fsi` in toasts and the dialog title). Not seen rendered live, so the box stays open for the live walk.
- Help: BackOffice branch `w1039-help` (from `spec4717`): `14-demand-planning.md#proposals` and `99-whats-new.md`,
  both languages.

**2026-12-05, second pass (branch `w1039b`): the measured tab and the dead-stock switch** (BackOffice 4753 merged)
- **Measured after 8 weeks** is wired to `GET DemandPlanning/Transfers/Measured?from=&to=&store=` (`MeasuredTab.tsx`, pure
  `measured.ts`, `transfersApi.measured`, wire types `TransferMeasured` / `MeasuredTrip` / `MeasuredLine` / `MeasuredTotal`). It shows
  the days measured (empty = the server's 12 weeks), the newest measure week's problem (failed, or waiting with an error), totals by
  case (share sold, units, trips sold / on the shelf / not received), and a card per trip: received when and the receipt, the sales
  window, the share and its reading, and per item received, sold in 8 weeks, share and reading. A sold figure above the received
  quantity is marked (the receiver's whole sales; the share counts the line in full). The page's store narrows it; a 404 says
  switched off.
- **Dead stock switched off**: the trips day view's `deadStock` is read (`deadStockOff`): `false` or a 404 says "switched off" on
  the tab and in its body; an older server that does not send it is taken as on. The empty text is now plainly "No dead-stock
  trips this day." The open point above is closed.
- Proof: `runs/measured.test.ts` (the switch, the share as a percentage, the week's problem, sold beyond received);
  `proposals-i18n.test.ts` now covers the measured keys. Typecheck, lint and the full vitest green. Help: BackOffice `w1039b-help`.
- Still left: the live walk (the page and the measured tab not seen rendered; Arabic RTL box open).
