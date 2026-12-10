---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5024, 1074
---

# 1076 — Pick support: a unit's serial is swapped from a pasted GS1 scan

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5024. Wire contract: `built.md` "Built by 5024".

## What to build

**Swap serial**, the repair menu's second entry (ticket 1074's contract: reason + complaint ref, the server's PICK code
and sentence on refusal). Unit-scoped: offered on an `OPEN` / `COMPLETE` document of a covered source, the unit chosen
from the document's units. `POST PickSupport/Document/{no}/Unit/{line}/{index}/SwapSerial`.

- **Paste the scan.** The pasted DataMatrix is read as the till reads it (AIs 01, 17, 11, 10, 21; the GS U+001D, or `#`,
  ends a lot or serial) and previewed field by field, the separators shown. A paste that kept its separators is sent
  verbatim as `scannedText` (the GS kept). A human-readable `(01)…(21)…` text is sent as the four fields. A paste that
  lost its separators (a lot or serial swallowed the rest) is refused before sending, with "enter the fields".
- **Or enter the fields.** GTIN, lot, serial, expiry (`yyMMdd` or `yyyy-MM-dd`), sent as fields.
- Checked before sending, as the till would refuse: GTIN check digit, the four fields present, lot/serial charset and
  20-character cap, expiry at least 30 days ahead. A GTIN other than the unit's is a warning (the server decides the
  article: `PICK-00249`).
- The answer shows the box before → after and whether the hold moved; serials as the server sends them (`[restricted]`
  without the serial grant).

## Spine reach

UI (repair menu) over BackOffice 5024

## Seams

`core/pick-support/swap-paste.ts` (reading the paste and the fields into a request) and `repair.ts` (the entry) under
vitest. The dialog by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `ReadPaste_KeepsTheGs_SendsVerbatim` (the 5024 incident's DataMatrix shape) · vitest
- [x] `ReadPaste_LostSeparator_Refused` / `_HumanReadable_SendsFields` / `_BadCheckDigit` / `_Expired` / `_OtherGtinWarns` · vitest
- [x] `ReadFields_ValidatesAndSendsFields` · vitest
- [x] `RepairMenu_Swap_OnlyOnOpenOrComplete` · vitest
- [x] Drive: a paste with GS reaches the door with `\u001d` in `scannedText`; a lost separator never sends
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, paste a real pack's DataMatrix (scanner into the paste box) onto a unit; the unit reads the new box.

## Done when

The proof is green; on test, a real scan replaces a unit's box.

## Blocked by

- BackOffice 5024 (merged on BackOffice `spec5019`); 1074 (the menu and dialog contract).

## Comments

- 2026-12-10 (build, branch `oms5019-5020`): `swap-paste.ts` mirrors `Gs1Parser` (01/17/11 fixed, 10/21 variable up to 20, GS
  or `#`, check digit, charset, 30-day floor, a `00` day = month end); also drops a leading FNC1 / `]d2` and turns a spelled-out
  `<GS>` into U+001D. A lost separator is recognised when the swallowed text carries an AI the box lacks, so a lot-level code
  stays "no serial". The drive pastes through the real clipboard: the GS survives the input and reaches `scannedText`.
