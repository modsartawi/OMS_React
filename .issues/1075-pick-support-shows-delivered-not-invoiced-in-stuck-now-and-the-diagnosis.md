---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5021
---

# 1075 — Pick support: a delivered pick that was never invoiced shows as DELIVERED_NOT_INVOICED

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5021. Wire contract: `built.md` "Built by 5021".

## What to build

- The shape `DELIVERED_NOT_INVOICED` joins the closed list (the Stuck now filter offers it) and the action
  `INVOICE_AT_TILL` joins the actions.
- **Stuck now.** Census rows now carry `documentNo`, `sourceType`, `sourceKey`. The grid shows the document and its
  source, and every shape reads its label (EN/AR) beside its code. A DNI row is keyed by document (an approval pick has
  no delivery): Open goes to its delivery when it has one, else to its document. When DNI rows are listed, one line says
  what the shape means and what to do: invoice it at the till.
- **The diagnosis.** The DNI card shows its label and the server's explanation and fix (EN beside AR), and no Apply fix
  button: there is no data fix (the fix door refuses it `PICK-00003`). It says "no data fix: the store invoices it at the
  till" instead.

## Spine reach

UI (Stuck now tab + shared diagnosis panel) over BackOffice 5021

## Seams

Pure modules under vitest: `census-view.ts` (row id, open target), `core/pick-support/fix.ts` (`hasDataFix`), the
locales' parity test (a label for every shape). The screen by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `CensusRow_DocumentKeyed_OpensItsDeliveryElseItsDocument` + `CensusRowId_TwoDocumentsOfOneShape_Differ` · vitest
- [x] `HasDataFix_DeliveredNotInvoiced_None` · vitest
- [x] `EveryShape_HasItsLabel_EnAr` · vitest
- [x] Drive: a DNI approval row opens its document; the DNI card has no Apply fix
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, a delivered, uninvoiced pick past its limit is listed in Stuck now and reads its label in both languages.

## Boundaries

Read-only. No new permission key.

## Done when

The proof is green; on test, a delivered uninvoiced pick shows in Stuck now with its label.

## Blocked by

- BackOffice 5021 (merged on BackOffice `spec5019`).

## Comments

- 2026-12-10 (build, branch `oms5019-5020`): labels for all four shapes (en+ar), not only DNI, so the Stuck now column reads
  alike; the explanation line only for DNI. `pick-support-drive.mjs`'s census helper now reads the shape cell's first line as
  the code (the label is the second).
- 2026-12-10 (code review, branch `oms5019-review`): a Stuck now row opens on Diagnosis and a new key drops the old `doc`/`gtin`/`serial` (`openDelivery` in `census-view.ts`); the shape filter's option is `fsi(formatPair(code, label))`; `ShapeCell` isolates the code in `Ltr`, the label in `<bdi>`.
