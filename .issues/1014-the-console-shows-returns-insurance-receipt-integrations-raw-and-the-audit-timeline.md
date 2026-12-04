---
status: open
spec: BackOffice 4695
blocked-by: 1013, BackOffice 4698
---

# 1014: The console shows returns, insurance, receipt, integrations, raw rows and the pinned audit timeline

From BackOffice spec 4695. Prototype: branch `prototype/pos-transaction-console`.

## What to build

**Lines.** An expanded line also shows its picks (serial, batch, GS1), rule units, returned quantity and insurance
split.

**New tabs.**
- **Returns**:
  - on a sale: each return as a card (receipt, store, date, amount, lines and tenders returned), with a
    left-to-refund table per line and the open refund reservations;
  - on a return: a banner reading "This is a return of …" that opens the original;
  - an exchange shows both legs.
- **Insurance**: the claim block, deductible groups (calculated against applied), and the per-line payer and patient
  share. Shown only when insured.
- **Receipt**: a preview built from the receipt fields, the ZATCA number and QR, and the reprint history (when, who,
  copy number).
- **Integrations**: integration attempts, each with the rule that matched it, the recall registry, and the sync
  arrival times.
- **Raw**: table by table, as JSON, with copy (the sync console's `SnapshotDrawer` look). The tab is shown only with
  `canSeeRaw`, and opening it calls `…/Raw`.

**Audit timeline** (the end column of layout B, or the Audit tab below 1280 px):
- events in sequence: time, action, operator, supervisor, line, reason, before → after, success or fail, OTP mobile;
- filter chips by kind: lifecycle, lines, pricing, customer, money, receipt, supervisor;
- a 24-hour strip of events per hour (the `HourStrip` look). Clicking an hour scrolls to it.

## Proof

- [ ] `the returns tab: left to refund per line, original banner on a return, both exchange legs` · vitest on the fixtures
- [ ] `Raw is hidden without :06, and the timeline filters by kind` · vitest
- [ ] `i18n keys exist in en and ar` · vitest
- [ ] Walk: a partly returned dev sale and its return, both ways
