---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5026
---

# 1078 — Pick support: a pick is found by approval, receipt, patient or mobile, and a store's day is listed

Spec: BackOffice 5019, *Pick support becomes a repair console*. Companion (UI half) of BackOffice ticket 5026.
Wire contract: `E:\Projects\spec5019-notes\built.md` "Built by 5026".

## What to build

- **Key hint**: the search box says it also takes an approval / prescription / episode number, a receipt, a
  patient id or a mobile. The four new `matchedBy` kinds (`APPROVAL`, `RECEIPT`, `PATIENT`, `MOBILE`) read in words.
- A delivery row matched by patient or mobile shows the server's masked mobile (`********4567`), as sent.
- The **approval picks** the key names (`approvalDocuments`, no delivery) are listed, so an approval-number answer
  is not read as "names no delivery". Each row opens its till attempts or hold ledger (1077).
- A **Store day** tab: store + date (today by default, local) + source + state → `GET PickSupport/StoreDay`; a row
  opens the document on Search.

## Spine reach

UI (Pick support) over BackOffice 5026

## Seams

Pure view modules under vitest: `resolve-view.ts` (approval picks in the answer), `store-day-view.ts` (URL state,
the door's params, today in local time).

## Proof (→ `tdd` red-green cycles)

- [x] `Resolve_ApprovalPicksOnly_IsAList_NotNoDelivery` · vitest (`resolve-view.test.ts`)
- [x] `StoreDay_BlankStoreAsksNothing_DateDefaultsToLocalToday_FiltersUpperCased` · vitest (`store-day-view.test.ts`)
- [x] `PickSupportLocales_ArabicMirrorsEnglish` · vitest (`core/pick-support/i18n-keys.test.ts`)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, an approval number, a 14-digit receipt and a mobile find their picks; a store's day lists.

## Boundaries

- Read-only; `PickSupport:03`. The mobile is masked by the server; the client never sees or builds the full number.

## Done when

The proof is green; on test, the four new keys and the store day read real data.

## Blocked by

- BackOffice 5026 — the keys and the StoreDay door (merged on BackOffice `spec5019`).

## Comments

- 2026-12-09 (build, branch `oms5019-5025`): the client had never modelled `approvalDocuments` (BackOffice 2806), so
  an approval-number answer would have read "This number names no delivery". `PickSupportApprovalDocument` is now
  modelled and listed read-only (`ApprovalList`); each row opens Attempts / Holds (1077). The 5020 / 5031 companions
  (release, move) may add actions to that list: it is the place.
- The mobile column shows only when the server sent a masked mobile; the client never rebuilds it.
- Store day: `?tab=day&dayStore=&date=&source=&state=` (`dayStore`, not `store`, which is the census's). The day is
  `localDay(new Date())`, never `toISOString()`. A row opens Search with `key` = `doc` = the document.
- 2026-12-10 (code review, branch `oms5019-review`): an unlisted source/state from the URL is offered upper-cased (`withAsked` moved to `store-day-view.ts`, tested).
