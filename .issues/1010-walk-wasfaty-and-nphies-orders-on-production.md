---
status: open
spec: 1006
blocked-by: 1009
---

# 1010: Walk Wasfaty and Nphies orders on production

**HITL.** On the local walk (SIS.Api `ProdWalk`, hosted services off, the vite console), as for spec 160. The
owner places the test orders and cancels them.

## Walk

1. A phone order with a fired 1+1 and a coupon, switched to **Wasfaty**:
   - the notice names both;
   - the price rises by the discount;
   - payment is locked;
   - there is no fee.
2. Back to **phone order**: the offer fires again, the coupon stays off, and the fee is back.
3. **Wasfaty delivery** with a patient ID and reference, and no items: submit. The OMS row has `WSFD`,
   `CallCenterWasfaty`, `PatientId`, `CustomerNationalId`, `ApprovalNumber`, the regular store and no fee.
4. **Nphies delivery** to a district whose `InsuranceStoreCode` differs from its `StoreCode`, with one item:
   - the store moves to the insurance store;
   - submit;
   - the OMS row has `NPHS` and the fields.
5. The same patient ID and reference again: the duplicate modal names order 3 or 4. Confirm, and it mints.
6. Pick-in-store on Nphies: the agent's store is kept.
7. Read the minted orders back in OMS (read-only SQL). The owner cancels them.

## Findings (2026-11-28, first session)

Fixed on the walk, committed with this note:

1. **A below-stock line crashed the console** ("Objects are not valid as a React child"), on every
   refresh. The server sends line `warnings` as objects `{code, requested, available}`; the console typed
   them `string[]` and rendered them raw. Now typed as objects; `BELOW_ATP` is left to the line's badge
   (`lineWarningCodes`, `basket-view.ts`).
2. **A qualified offer with nothing to give read *already counted — a better offer applied*** while
   nothing had fired (ONE TOUCH 2+1, OMS000003747, with two strips of its group and no third). The
   projection copied the engine's READY flag, which counts `ConditionShort` as ready. The web projections
   now send `getShortfall: true`, `isReady: false` (contract §3.6, spec 412 BO-1 in part). The engine's
   shared predicate is unchanged: the WPF Check-Offer chip depends on it.
3. **The shortfall card had no way forward:** without `rewards[]` it drew one sentence. A shortfall without
   arms now draws as the offer card, with its add options.
4. **The Price column showed the after-discount unit price** (52.50 for a 105.00 strip on a 2+1, beside
   Discount −105.00). New line field `unitPriceBeforeDiscount`; the column reads it.
5. **Owner asks:** the promotions area is resizable (min 120 px, the basket keeps 200 px, remembered); the
   step rail, the order sentence and the offer card's tags and unit strip restyled slim, after the
   offer-card design (canvas *Call center offer card for agents*).

Still open:

- The server half of spec 412 — `rewards[]`, `rewardLink`, `couponsSpent` and `ResolveReward` — so a
  shortfall card names the reward to add.
- On a VAT line, the Discount column lists the engine's ex-VAT discount beside VAT-inclusive Price and
  Total.

Walk so far: step 3 — Wasfaty delivery **2037095965**: `WSFD`, source `COBE`, store P721, PatientId
2026047957, ApprovalNumber 2341231, no items, no fee. Cancellation requested by the owner.

## Proof

- [ ] Every step above, with the document numbers, recorded here.
- [ ] Any finding filed as its own ticket.
