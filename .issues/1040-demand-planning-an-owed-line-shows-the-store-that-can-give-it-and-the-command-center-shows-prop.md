---
status: proving
spec: E:\Projects\BackOffice\.issues\4717-store-transfers-a-store-s-need-is-met-from-another-store-s-excess-spec.md
blocked-by: BackOffice 4747, 4754
---

# 1040: Demand planning: an owed line shows the store that can give it, and the command center shows proposals

Spec: BackOffice 4717, "Store transfers: a store's need is met from another store's excess".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

Unmet demand and Why this quantity show, beside a line that is owed, the nearest store that can give it (its stock and days of cover) with a link to the proposal. An order line reduced by an approved transfer says it comes from a store, and which. The command center's store profile gains a card with what the store is proposed to give and to receive, and the Forecast & Supply room a card with the day's proposals, both linking to the Proposals page.

The routes come from: BackOffice 4747 (the nightly pairs), 4751 (on its way) and 4754 (the command center).

## Proof

- [x] The page is hidden without the view grant
- [x] A line with no store that can give it shows nothing extra
- [x] The link opens the Proposals page on that trip
- [x] With the transfers switch off none of the additions is drawn
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] Help updated (or why not)

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-04 on branch `w1040` (from `spec4717` 13374ce4). Status `proving`: no local SIS.Api with the transfer
switches and a seeded night could be run here, so the page has not been walked live. The Done-when walk is what is left.

**What was built**
- **Unmet demand**: in "Where the sent lines got to", the lines grid gains the column **A store can give it** beside
  **Expected**, only for a reader with `DemandPlanningTransfers:01` and only when `GET DemandPlanning/Transfers?by=receiver`
  answers (today's night). A line shows it only while it is owed (`expectedQty > 0`, not `isExpectedClosed`), matched by store
  and item. Nearest = a giver of the receiver's city first, then the most moved, then the lower store code; shortage case only.
  The cell: the giving store (a link to the Proposals page on that trip), what it **holds** and its **days of cover** (stock /
  its average sale a day, whole days; "sells none of it" with no average), and **same city** / **same region**.
  Pure: `features/demand-planning/runs/transfers.ts` (`givingStores`, `givingStoreOfLine`, `daysOfCover`); read:
  `transfers-api.ts`; wire types `core/models/demand-planning-transfers.ts`.
- **Command center store profile**: the card **Transfers proposed today** after the server's sections
  (`GET CommandCenter/StoreProfile/{store}/Transfers`): **It gives** / **It receives**, trips, lines and value, the trips held
  back apart, each proposal linking to its trip; **Open the proposals** opens the pharmacy's day (`?store=`).
- **Forecast & Supply card**: the web has no Forecast & Supply room, so the card **Forecast & Supply: transfer proposals**
  (`GET CommandCenter/Supply/Transfers`) stands on the **command center home** (`/analytics/command-center`), under the brief
  and the map. Totals, a table by region (each region links `?region=`), and a restricted reader's note. If a supply room is
  built later, move `SupplyTransfersCard` (`features/analytics/command-center/TransferCards.tsx`) there unchanged.
- Grants: `DemandPlanningTransfers:01` / `:02` added to `SCREEN_KEYS`; `canViewTransfers`, `canApproveTransfers` and
  `transfersAbsent` (a 404 = switch off, draw nothing) in `core/demand-planning-transfers.ts`. The command center cards sit
  behind the analytics grant like the page; their links go to the Proposals page only for a reader holding
  `DemandPlanningTransfers:01`, the figures stand alone for others. Any other failure shows one muted line, not the grid.

**The Proposals page route (for oms 1039)**: `/demand-planning/transfers/proposals`, query keys `day` (yyyy-MM-dd),
`store`, `region`, `trip` (the `tripId` to open). Built in `core/demand-planning-routes.ts` (`TRANSFER_PROPOSALS_PATH`,
`transferProposalsHref`); 1039 registers `TRANSFER_PROPOSALS_PATH.slice(1)` in `app/router.tsx` and reads those keys. Until
1039 lands the links fall to the app's catch-all.

**Not built here**
- ~~"An order line reduced by an approved transfer says it comes from a store, and which"~~: built 2026-12-05 once
  BackOffice 4751 landed, see below.
- **Why this quantity**: the page is oms 1030, not built yet on the web. When it is, its owed line can show the same cell:
  `givingStores(transfersApi.day({ by: 'receiver', store }))` and `givingStoreOfLine`, read with the same grant and 404 rule.

**Proof**
- vitest: `core/demand-planning-routes.test.ts`, `core/demand-planning-transfers.test.ts`,
  `features/demand-planning/runs/transfers.test.ts`, `transfers-i18n.test.ts` (both features),
  `features/analytics/command-center/transfers-card.test.ts`. Typecheck, lint and the full vitest (14,494) green.
- Arabic and English, right to left: both locale files carry every key (tested), the values are isolated (`Ltr` slots in
  `<Trans>`, `<bdi>` for cities and regions), and the command center cards follow the page's `?lang=` and `dir`. Not seen
  rendered live, so the box stays open for the live walk.
- Help: BackOffice branch `w1040-help` (from `spec4717`): `14-demand-planning.md#transfers` (after Items owed),
  `03-boards.md#your-stores-command-center` and `99-whats-new.md`, both languages.

**The order line (BackOffice 4751), built 2026-12-05 on branch `w1040b` (from `spec4717` 538cef79)**
- The Order page's lines carry `transferQty`, `transferFrom` and `transferTrips` (`RunOrderLine`). Where the warehouse's
  open-order switch is Shadow or On and a line of the store has a transfer on its way, the grid gains the column
  **From another store**: "12 from store T47G" (several stores comma-separated). Each store links to the Proposals page on
  its trip (`?trip=`) for a reader with `DemandPlanningTransfers:01`, plain text for others. Off, or nothing coming: no column.
- Stores and trips are paired by position; when the two lists differ in length a store links to its own trips of the day
  (`?store=`) rather than guess. Pure: `features/demand-planning/runs/order-transfers.ts` (`transferSources`, `hasTransfers`).
- "Only lines the open orders change" now also keeps a line changed by a transfer alone (`changedByOpenOrders`).
- `sort=transferQty` is not used: the page reads all a store's lines and the grid sorts them itself (click the column).
- `reducedQuantity` keeps its label (**Less open orders**); the help says it now has the transfers taken off too. Owner: say if
  the label should change (e.g. "Less what is on its way").
- Also in this commit: the files 538cef79 had run through prettier with no options (double quotes, semicolons, a full
  re-wrap of `command-center.ts`, `CommandCenterPage.tsx`, `StoreProfilePage.tsx`, `DeliverySection.tsx`) are put back to
  the repo's style (single quotes, no semicolons, 140 columns); the existing files now differ from 13374ce4 by the 1040 lines
  only.
- Help: BackOffice branch `w1040b-help`: `14-demand-planning.md#open-orders` names the column; `99-whats-new.md` line.
