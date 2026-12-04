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

- [ ] `the search URL round-trips q/store/from/to, an empty box does not search, and the chip shows matchedAs` · vitest
- [ ] `rows and the header map from the wire`: kind, state, origin and returned labels · vitest
- [ ] `the line conditions panel sums to the line net` · vitest on the fixture
- [ ] `the timeline column folds into a tab below 1280 px` · vitest
- [ ] `i18n keys exist in en and ar` · vitest
- [ ] The menu shows POS → Transactions only with the grant, and a dev transaction opens by its receipt (walk against the dev SIS.Api)
