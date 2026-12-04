---
status: open
spec: BackOffice 4695
blocked-by: BackOffice 4696, BackOffice 4697
---

# 1013: HQ searches NewPos transactions and opens one in the console (layout B shell)

From BackOffice spec 4695
(`.issues/4695-hq-opens-any-newpos-transaction-in-one-console-with-everything-connected-to-it-spec.md`).
Prototype: branch `prototype/pos-transaction-console` (`a2aca640`), `src/features/reports/pos-transaction/__prototype__/`.
The owner chose **layout B**.

## What to build

**Menu and routes.**
- A new `src/layout/menu-pos.ts` group, **POS**, placed after Mini POS / Returns, with a **Transactions** leaf. Update
  the menu tests that pin the tail.
- Routes `/pos/transactions` and `/pos/transactions/:transactionId`.

**Code layout.** `features/pos/transactions/`:
- `access.ts`: `canViewPosTransactions = PosTransactionConsole:03` and `canSeeRaw = :06`. Both fail closed;
- `api.ts`, `wire.ts`, `words.ts`;
- locales en/ar.

`ScreenGate` on both pages. Add both keys to `SCREEN_KEYS`.

**Search page.**
- One box: "Mobile, receipt, ZATCA invoice, delivery/order no. or TransactionId".
- Optional store and from/to, with the hint "A mobile search covers the last 90 days unless dates are set".
- A **Matched as** chip shows the server's `matchedAs`.
- The criteria live in the URL.
- Results grid, newest first, no sideways scroll:
  - store, receipt no., date;
  - kind, state;
  - mobile, origin;
  - items, total;
  - returned, an insurance mark.
- A "showing the first 500" note on `truncated`. A row opens the console.

**Console, layout B.**
- Three columns:
  - start: the connected rail, a placeholder until 1015;
  - centre: the header card and tabs;
  - end: the audit timeline column, a placeholder until 1014.
- Below 1280 px, the end column folds into an **Audit** tab.
- The header card carries:
  - receipt, store, register, state and kind badges;
  - opened/completed, operator, shift id;
  - loyalty: mobile, id, tier, unverified;
  - the ZATCA invoice and sequential number;
  - the totals strip: gross, sales/promotion/coupon discount, net, VAT, grand total, tendered, change;
  - flag chips.
- Tabs (`?tab=`, the `Chip` tablist from the sync console's `StoreTabs`; only the open panel is mounted, with a
  Refresh):
  - **Overview**: money breakdown, tenders summary, key moments;
  - **Lines**: grid, and an expandable line with its conditions;
  - **Conditions**: grouped by line, header line 0 first;
  - **Tenders**: one card per tender, with the masked card number as served.

Build it from the prototype's parts, and move its fixtures to `__fixtures__` for the vitests.

## Proof

- [x] `the search URL round-trips q/store/from/to, an empty box does not search, and the chip shows matchedAs` · vitest
- [x] `rows and the header map from the wire`: kind, state, origin and returned labels · vitest
- [x] `the line conditions panel sums to the line net` · vitest on the fixture
- [x] `the timeline column folds into a tab below 1280 px` · vitest
- [x] `i18n keys exist in en and ar` · vitest
- [ ] The menu shows POS → Transactions only with the grant, and a dev transaction opens by its receipt (walk against the dev SIS.Api)

## Comments

### 2026-12-04: built against the spec 4695 contract, before the doors (owner's call)

Built on branch `t1013` while BackOffice 4696 / 4697 were still being written, so every door is exercised through a
mocked `@/core/api` (`api.test.ts`) and a stubbed Playwright drive (`tools/pos-transactions-drive.mjs`, 82/82, LTR + RTL at
1440 and 1024 px), both serving the prototype's transactions as the doors are expected to answer
(`src/features/pos/transactions/__fixtures__/door.ts`). Every vitest box above is ticked. **Status stays `open`: the
last box, the walk against the dev SIS.Api, waits for 4696 + 4697.**

**Contract choices the spec left open** (`wire.ts` reads exactly these; reconcile on the BackOffice side or here):

1. Search answer: `{ matchedAs: string[], truncated: bool, rows: [] }` (no `asOf`). Row fields are the spec's list, plus an
   optional `currency` (the store's, for its decimals; absent = 2 decimals). `insured` is a bool; `mobile` is
   `Header.LoyaltyMobile`, null/'' when anonymous.
2. Codes as strings: `kind` `Sale|Return|ExchangeSale|ExchangeReturn`, `state` `Invoiced|OpenAtStore|Voided` (4649's
   mapping), `origin` `WalkIn|Delivery|CallCenter`, `returned` `Not|Partly|Fully`, `matchedAs` items
   `transactionId|mobile|receipt|zatca|delivery|order`. An unknown code is shown raw. A return row's `returned` is not
   shown.
3. Console header: the prototype's `PosHeader` names (mirror columns camelCased: `grossValue`, `salesDiscount`,
   `promotionDiscount`, `promotionCouponDiscount`, `netValue`, `taxValue`, `grandTotal`, `totalTendered`, `totalChange`,
   `loyaltyMobile`, `loyaltyId`, `loyaltyTier`, `loyaltyGroups`, `loyaltyUnverified`, `isTraining`, `ruleOfflineMode`,
   `promotionsSuppressed`, `originalTransactionId`, `exchangeGroupId`, `exchangePairTransactionId`, `status`, ...),
   **plus** the same derived `kind`, `state` and `origin` the row carries (so `origin` on the header is the mapped value,
   not the raw `Header.Origin` column), and `storeName` / `operatorName` from master data.
4. ZATCA on the header (spec: "from `PosReceipt`"), under the prototype's `PosReceipt` names: `invoiceNumber`,
   `sequentialNumber`, `zatcaQrBase64`, and the flag `reprinted` + `reprintCount`.
5. `lines[]` carry the prototype's `PosLine` names plus nested `conditions[]`; `descriptionAr` (master data) and each
   condition's `conditionName` (the condition type's text) are optional.
6. `conditions[]` and `tenders[]`: the prototype's `PosCondition` / `PosTender` names. `cardNumber` is shown as served.
7. A mirror `''` reads as absent (null) on every nullable field. An unknown id is a 404: shown as "No NewPos transaction
   with this id."

**Where the next slices plug in**
- 1014: tabs in `layout.ts` (`CONSOLE_TABS` / `consoleTabs`, before Audit; Raw behind `canSeeRaw`, already in
  `access.ts`) + one branch each in `ConsoleTabs.tsx`; the timeline in `AuditTimeline.tsx` (one component, used both
  pinned and as the folded tab); the line's picks / returns / insurance split in `LinesTab.tsx` `LineDetail`; overview
  cards in `OverviewTab.tsx`; `raw()` in `api.ts`; the new sections in `wire.ts` `readConsole`.
- 1015: the connected rail in `ConnectedRail.tsx` (reads `connected[]`); `byDelivery()` in `api.ts` for the delivery
  page's back-link.

**2026-12-04: spec 4695 review, lines panel and the wire**

- **Header-condition copies (H) are priced into the line net** (finding 1). `isPriced` no longer drops
  `conditionOrigin = 'H'`. It now follows the engine's own rule for what goes into a line net. Evidence:
  - The engine, `C:\Work\Pricing\SIS.Pricing` @ 4941b56, `src/SIS.Pricing.Core/Pricing/SubtotalCalculator.cs`
    (~l. 38-51), adds every active (`InactiveReason` empty), non-statistical condition that has a class, except the
    Tax class and Payment category, to `item.NetValue`. Origin is never tested.
    `PricingCompleteCalculator.DuplicateHeaderCondition` adds the H copies to the work conditions *before* the items are
    recalculated, so they are in the net.
  - OMS dev `ConditionsTransaction`, doc 1000038219: item 0 DFEE rate 12.000, value .000 (M); item 1 DFEE **H** rate
    12.000, value **12.000**. This is the shape in `.claude/rules/header-condition-money.md`: the H copy carries the
    money, and the line-0 row is never valued.
  - Dev mirror (`.\SQLEXPRESS`): `PosTransactionCondition` has no `ConditionOrigin = 'H'` rows and no `LineNumber = 0`
    rows in either POS_Server or POS_Test. NewPos does not distribute a header fee today, so the dev data does not
    exercise this case. The engine rule (drop statistical, MWST, inactive and category `P`) matches the stored line
    `NetValue` on POS_Server 239/262 lines and POS_Test 150,381/152,632. The rows that differ are not H rows.
  - New fields on `ConsoleCondition` that the rule needs: `conditionCategory`, `inactiveReason`. The fixture fee line is
    now priced by its H copy alone. `lines.test` has a worked line 26.500 net / 30.475 total, and its mutation check
    (exclude H again) turns 2 tests red.
- **Wire reconciled to the doors as built** (Part B). `wire.ts` and `__fixtures__/door.ts` / `connected.ts` now
  serialise what `PosTransactionConsoleAnswer.Mirror.cs` / `PosConnectedSources.cs` send:
  - picks: `lot` (GS1 AI 10) apart from `batch` (SAP).
  - rule units: `{unitIndex, net, discount, paid}`. There is no ruleId or role per unit.
  - `leftToRefund`: item lines only, plus `amountLeft`.
  - reservations: only the unreleased ones, `{reservationId, originalTransactionId, amount, reservedBy, reservedAt, state:'HELD'}`.
  - return docs: `counts` (false for a voided or open return) and `conditions`.
  - exchange: `matchedBy`, and a pair-only leg is still an exchange.
  - attempts: `{integration (IntegrationType), outcome, message (FailureReason), storeCode, operatorId, shippedAt}`, now
    matched by `submissionReference` too.
  - recalls: `{requestingStore, channel, requestingUser, operatorName}`.
  - sync inbox: `{inboxId, action, attemptsCount, errorMessage}`, with no version.
  - coupons: `materialNumber`, replacing campaignId.
  - insurance: no payerName, prescriber or facility, which the mirror never holds. It gains `policyName` and `diagnosis`.
  - deductible groups: no description.
  - header: no `suspendedAt`.
  - Match rules `submissionReference` / `entityEvents` now have words (en + ar).
- Proof: vitest 14,341/14,341 (1,153 files), typecheck, lint, build, and the stubbed drive at 242/242.
  `door-shapes.test.ts` holds each door answer as the door writes it.
