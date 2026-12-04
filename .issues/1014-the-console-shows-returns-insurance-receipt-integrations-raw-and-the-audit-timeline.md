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

- [x] `the returns tab: left to refund per line, original banner on a return, both exchange legs` · vitest on the fixtures
- [x] `Raw is hidden without :06, and the timeline filters by kind` · vitest
- [x] `i18n keys exist in en and ar` · vitest
- [ ] Walk: a partly returned dev sale and its return, both ways

## Comments

### 2026-12-04: built against the spec 4695 contract, before door 4698 (owner's call)

Built on branch `t1014` while BackOffice 4698 is still unwritten. Every new section is read through `wire.ts`
`readConsole` / `readRaw` from the door fixture (`__fixtures__/door.ts`: `consoleAnswer` extended, `rawAnswer` new), in
vitest (`returns.test.ts`, `timeline.test.ts`, `sections.test.ts`, `layout.test.ts`, `api.test.ts`, `i18n-keys.test.ts`)
and in the stubbed Playwright drive (`tools/pos-transactions-drive.mjs`, 186/186 with 1013's part, LTR + RTL at 1440 and 1024 px; screenshots looked at). The three
vitest boxes are ticked. **Status stays `open`: the walk against the dev SIS.Api waits for 4698.**

**Contract choices the spec left open** (`wire.ts` reads exactly these; reconcile on the BackOffice side or here):

1. `returns` is one object: `{ original, returns[], lineLinks[], tenderLinks[], leftToRefund[], reservations[] }`.
   - On a sale: `original: null`, `returns[]` (each: `transactionId, receiptNumber, storeId, completedAt, grandTotal, kind,
     state, registerId, operatorId, operatorName, lines[], tenders[]`), `leftToRefund[]` for its lines, and the
     reservations of every return against it. `lineLinks` / `tenderLinks` are empty.
   - On a return: `original` (a `TrxRef`: `transactionId, receiptNumber, storeId, completedAt, grandTotal, kind, state`), its
     own `lineLinks[]` / `tenderLinks[]`, its own `reservations[]`, and `leftToRefund[]` **of the original** (shown as
     "Left to refund on the original"). `returns` is empty.
   - A line link: `returnLineNumber, originalLineNumber, quantity, amount, description` (the original line's text). A tender
     link: `returnTenderNumber, originalTenderNumber, amount, tenderType, settlementState` (the return tender's).
   - `leftToRefund[]`: `lineNumber, description, sold, returned, left, amountReturned`, over every **completed** return.
     Each `lines[]` item also carries `returnedQuantity` (0 on a return's own lines).
   - A reservation: `reservationId, returnTransactionId, originalLineNumber, quantity, reservedAt, releasedAt, state`
     (`HELD | CONSUMED | RELEASED`, shown raw).
2. `exchange`: `{ groupId, pair: TrxRef | null }`, or null when not an exchange leg. The screen draws both legs: this
   transaction from its header, the other from `pair`.
3. Per line: `picks[]` (`pickIndex, kind, gtin, serialNumber, batch, expiry, quantity, rsdState`; no `lineNumber`, they
   are nested) and `ruleUnits[]` (`unitIndex, ruleId, role, discount`), plus the insurance split under the mirror's names:
   `approvedQuantity, calculatedDeductible, deductibleAmount, deductibleVat, receivableAmount, receivableVat,
   uncoveredAmount, uncoveredVat`, and `promotionCouponCode`. "The documents and links" of a pick (4698) are **not** read:
   the prototype had no shape for them.
4. The header adds `deductibleAmount, deductibleVat, receivableAmount, receivableVat, uncoveredAmount, uncoveredVat,
   maxPayerShareTotal` (the "who pays" card). Patient pays = deductible + VAT + uncovered + VAT.
5. `coupons[]`, `insurance` (object or null; **null hides the Insurance tab**) and `deductibleGroups[]` use the prototype's
   `PosCoupon` / `PosInsurance` / `PosDeductibleGroup` names (`calculated` against `applied`).
6. `receipt` (object or null): `invoiceNumber, sequentialNumber, zatcaQrBase64, storeName, storeNameAr, vatNumber,
   operatorName, printedAt` — the preview's fields. A receipt without `invoiceNumber` reads as none. The paper is drawn
   from these plus the lines and tenders, not from a stored print image.
7. `audit[]`: the prototype's `PosAuditEvent` names plus `operatorName` and `supervisorName` (master data; '' shows the
   id), in `SequenceNumber` order as served. `reprints[]` is top level: `copyNumber, at, operatorId, operatorName,
   reasonCode, details`.
8. `integrations`: `{ attempts[], recalls[], syncInbox[] }`; every row carries `matchedBy`. Values read as words:
   `transactionId`, `receipt` (attempts), `entityId` (sync inbox); any other value is shown raw. Recalls carry
   `operatorName` and `matchedBy: "transactionId"`.
   ⚠ The fixture applies 4698's rule literally (TransactionId or receipt no.), so the voided call-center pickup's **OMS
   `SUBMISSION_CANCEL` attempts, keyed by the `SubmissionReference`, are not served** — user story 16 asks for OMS
   callbacks. If 4698 adds a `submissionReference` rule, the screen shows its raw name until a `matchRule.*` word is added.
9. Raw: `GET …/{transactionId}/Raw` answers `{ tables: [{ table, rows[] }] }`, one entry per mirror table in a fixed
   order, `rows: []` for an empty one. Read only while the Raw tab is open, under the console's query key (Refresh re-reads
   it, and the server audits each read as `RAW`).
10. Timeline kinds (`timeline.ts`): the ticket's seven filters. Insurance actions count as **customer**, the deductible
    cap as **pricing**, `SUPERVISOR_OVERRIDE` has no kind (All and Supervisor only); Supervisor = any event with a
    `supervisorId`. An unknown action is shown under All only. The strip is the transaction's opening day; events on later
    days (recalls) are counted beside it.

**Also in this slice:** the Overview gains Coupons, Left to refund (a completed sale) and an integrations summary; the tab
strip wraps instead of scrolling sideways (nine tabs plus Audit do not fit the centre column at 1024 px); one hand-styled
control (the hour-strip cell) is allowlisted in `tools/control-baseline.txt`.

**2026-12-04: spec 4695 review.** The tabs now read the doors' real sections (see 1013's comment of the same day):
- Returns: Reservations are when / by whom / amount / HELD. A return that does not count is badged "not counted ·
  {state}", and its refunded bonus-buy conditions are listed. Left to refund gains a "Left amount" column. The
  delivery-fee service line is no longer a refundable line.
- Lines: a pick shows its lot when it differs from the batch; `CHECKED` reads green. Rule units are unit / net /
  discount / paid.
- Integrations: each attempt reads IntegrationType · outcome · done-time · failure reason · store · operator. Recalls
  are store / channel / operator. Arrivals show the action in place of the version.
- Insurance: the payer shows its code only, with policy name and diagnosis added. Deductible groups drop the rule
  column.
- Overview: the integration summary is keyed by IntegrationType, and a coupon shows its material number.
