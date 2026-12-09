---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5023, 1074
---

# 1079 — Pick support: a serial conflict on one unit is waived from the pasted box that left

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5023. Wire contract: `built.md` "Built by 5023".

## What to build

**Waive serial conflict**, a repair-menu entry (1074's contract: reason + complaint ref, the server's PICK code and
sentence on refusal, the store's words on success). Unit-scoped: offered on any state but `CONSUMED`; the unit is chosen
among those with a serial (a withheld one counts) and no waiver yet (`serialWaived`, now modelled on both unit shapes).
`POST PickSupport/Document/{no}/Waiver` with `{ lineNumber, pickIndex, scannedText, reason, complaintRef }`.

- **The conflicting sale, shown before granting:** the unit's serial's sales (5025's `GET PickSupport/Serial`) under the
  unit picker. Without the serial grant nothing is looked up; the dialog says the server reads the sale.
- **The GS1 paste** (`waiver-paste.ts`, over 1076's reader): must carry the unit's GTIN and serial (`otherGtin` /
  `otherSerial` refused before sending); its lot is read and shown. A raw scan goes verbatim (U+001D kept); a
  `(01)…(21)…` text goes as the element string it spells; a lost separator is refused. Expiry and a missing lot do not
  refuse (the box is not new stock).
- **Done:** this box beside the earlier sale (store / till / transaction / lot) as the server read it, who and when.

## Seams

`core/pick-support/waiver-paste.ts` and `repair.ts` under vitest; the dialog by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `readWaiverPaste`: GS kept verbatim, lot read; other serial / GTIN refused; withheld serial compares the GTIN only;
  expired box allowed; lost separator refused; human-readable sent as element string · vitest
- [x] `repairMenu` waiver: any state but CONSUMED, `noSerial`, `allWaived`; `repairUnits` offers serial units not waived;
  stale codes 00244/00245/00247 Refresh, 00246 resendable · vitest
- [x] Drive `tools/pick-support-slice3-drive.mjs`: earlier sale shown; real clipboard paste keeps the GS and reaches
  `scannedText`; 00246 keeps the dialog sendable; done shows the conflict; no serial grant → no lookup (LTR + RTL)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, waive the 1082-style unit with its real DataMatrix; it appears in Serial conflicts.

## Done when

The proof is green; on test, a real waiver is granted from a real scan.

## Blocked by

- BackOffice 5023 (on BackOffice `spec5019`); 1074 (the menu and dialog contract).

## Comments

- 2026-12-10 (code review, branch `oms5019-review`): the waiver's paste no longer calls a serial holding `10` or `17dddddd` a lost separator when the box has no lot/expiry (`lotAndExpiryOptional`; only a swallowed serial counts — a serial that swallowed a lot still fails the serial match); the swap keeps its full check. Diagnosis unit rows now show a "serial waived" badge (`waiver.waivedMark`, en+ar; `data-ps-serial-waived`, checked by the repair drive).
