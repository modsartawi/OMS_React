---
status: proving
spec: E:\Projects\BackOffice\.issues\4974-store-targets-in-the-back-office-the-month-s-targets-are-loaded-compared-and-published-to-spec.md
blocked-by: BackOffice 4975, 4976, 4977
---

# 1063: Store targets: load a month, check it, compare, publish, and correct a store

Spec: BackOffice 4974, "Store targets".

## What to build

A page for the target owner. Upload a workbook; the refusals are listed by row. The draft's checks, each to accept with a note. The compare, store by store and in total, against the target table and last month, with only-different as a filter. Publish, with a clear statement of how many stores will be written, absent when the publish switch is off. A store's month with its versions, and 'correct' with a reason. A month's corrections by area. A store user's page shows their store's target and its parts.

## Proof

- [x] A refused file lists every bad row with its reason
- [x] Publish is disabled while a warning is unaccepted and says which
- [x] With the publish switch off the page says 'compare only'
- [x] A correction cannot be saved without a reason
- [x] Amounts show three decimals where the currency has them
- [x] The store's page works at a till's screen width
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Built

Branch `spec4974` (oms-react). Proofs are vitest: pure rules in `src/core/store-targets/month.test.ts`, pages as static markup
with the server's shapes seeded (`src/features/store-targets/month/page.test.ts`); proofs 2 and 4 mutation-checked red. The live
walk against a local SIS.Api with `StoreTargets:Enabled=X` (and `Publish` on and off) could not run on the build box:
**status proving** until it does.

- **Pages** (`src/features/store-targets/month/`, namespace `store-target-months`, en + ar):
  - `/store-targets/month?month=` (`StoreTargets:02|03`): load the workbook (a refused file lists every problem by row, the
    column and the server's reason; the draft is kept), the draft, the checks by check (accept the ticked stores or every open
    warning of a check, with a note), the compare (in total figure by figure with "tills after publish"; store by store for one
    figure, against the tills and last month, only-different + store filter; each store opens its month), the publish ("compare
    only" while `canPublish` is false; held and disabled while a warning is unaccepted, naming each; else "Publishing writes N
    stores: x new, y replaced; z left as they are").
  - `/store-targets/store?month=&store=` and `/store-targets/correct?store=&month=&request=` (same page; the second opens the
    correction at once): what the store holds now, its versions (FOUND / PUBLISH / CORRECT, who, when), its corrections with
    before and after; "Correct" (owner, publish on): only the figures the table keeps (`StoreTargets/Columns`), a reason from the
    reasons list (never saved without one), a note, STT-206's warnings listed and accepted with the note, the request answered.
  - `/store-targets/corrections?month=&area=` (any reader of targets, server reach): by area with each change; owner/view-all
    also get the chain's totals.
  - `/store-targets/mine?month=` (store users): each own store's target and its parts (payments, categories, the rest) as one
    narrow column of cards, no table, nothing that scrolls sideways.
- **Core**: `src/core/store-targets/month.ts` (refusal problems by row, `publishOffer`, amounts at currency decimals, compare
  rows, correction form/block/body, Arabic digits read), `src/core/models/store-target-months.ts`, `StLangFrame.tsx` (the
  language frame lifted from 1064's parts), `routes.ts` (paths, hrefs, month param), `access.ts` (`canOpenStoreTargetMonth`,
  `canReadOwnStoreTarget`). Menu: three leaves (month, corrections, my store target). `no-access-probes` allows
  `StoreTargets/Access` (the publish switch).
- **1064's hook connected**: the answer card links `stCorrectionHref`; `ST_CORRECTION_PAGE_BUILT` and its sentence are gone.
- **Code review** (high, since origin/main): fixed a month switched mid-upload/accept writing the old month's answer into the new
  month's cache; state (ticks, notes, refusals, publish result) carried across months; `?request=` surviving a store/month change
  and a successful answer; the corrections page linking area managers to a page they cannot open; the publish card spinning on a
  failed read and saying "load first" while the draft loads; "0 problems" titles; Arabic-Indic digits refused; duplicate keys
  for store-less warnings; an un-isolated `title`.

## Open points

1. **No currency on `Mine`, `Corrections` or `Totals`** (BackOffice 4977). The compare and a store's month draw three decimals
   for a BHD store (the draft row's / current row's `DocumentCurrency`); my store's target reads an optional `currency` the
   server does not send yet, and the corrections list and totals have none. There a figure shows three decimals only when it
   carries a third (`1,500.000` BHD reads `1,500.00`). [Ask BackOffice to add `currency` to `StoreTargetCurrentView` and
   `StoreTargetCorrectionView`; the web reads it when present.]
2. **A ViewAll reader without Maintain** sees no publish card at all (the access answer's `canPublish` is Maintain AND the
   switch, so the switch is unknown to them); the owner reads "compare only". [Default.]
3. **Figure names** (Capsurance, Casurance, the `…Man` columns, NupcoBorder, KPI) are worded from the column names, Arabic
   transliterated; owner to confirm the business words.
4. **Republish**: after a publish the card offers the publish again (the draft stays); a second publish writes the stores again
   as new versions. [As the server allows.]
5. **Live walk** against a local SIS.Api with the switches on (and Publish off for "compare only"): not run here.
