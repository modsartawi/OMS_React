---
status: proving
spec: BackOffice 5005
blocked-by: BackOffice 5010
---

# 1070 — The reporting console takes pasted rows for a report that asks for them

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace; on the build box `E:\Projects\OMS_React`).

## What to build

The reporting console's `ParametersForm` draws the new **`PastedRows`** parameter:
- a paste box headed by the definition's column labels (English or Arabic);
- a live row count against the cap;
- the server's per-row refusals, shown against their lines.

Erx status (Wasfaty folder) is the first report to use it. The existing parameter kinds render as before.

## Spine reach

UI (reporting console) over BackOffice 5010

## Proof (→ `tdd` red-green cycles)

- [x] `ParametersForm_PastedRows_ShowsColumnsAndCount` · vitest
- [x] `ParametersForm_PastedRows_ShowsServerRowErrors` · vitest
- [x] `ParametersForm_ExistingKinds_Unchanged` · vitest

## Boundaries

- A shared console component: the existing reports' forms must not change. No flag.

## Done when

The tests are green and lint passes. On test, Erx status runs on a pasted list.

- [x] Tests green, typecheck and lint pass.
- [ ] On test, Erx status runs on a pasted list. Owner step: open Wasfaty › Erx status in the reporting console on test, paste reference / patient id pairs from Excel, run; paste a malformed row and see it refused against its line.

## Blocked by

- BackOffice 5010 — the `PastedRows` kind in the catalogue contract.

## Comments

- 2026-12-09 · built on `oms5005-1070`. Files: `reporting-console/api.ts` (kind `pastedRows`, optional `columns`/`maxRows`),
  `console-model.ts` (`FormState.pasted`, `pastedRowCount`, `formProblems` noRows/overCap, `runParameters` sends the
  paste as ONE string, `pastedRowsRefusal(err)` reads the `RPTJ-00004` `data`), `ParametersForm.tsx` (the paste box,
  column chips, live `n / max` count, the refusal's lines), `ReportingConsolePage.tsx` (keeps the refusal until the form
  changes or the next run), `locales/{en,ar}/reporting-console.json` (`form.pasted.*`, `form.problem.noRows|overCap`).
- Row problems are drawn from their reason in the page's language (columnCount / empty / tooLong, the column's label from
  the definition); an unknown reason shows the server's English sentence. Fixture `ERX_STATUS` mirrors 5010's JSON.
- `ParametersForm_ExistingKinds_Unchanged` is a golden markup file (`__snapshots__/existing-kinds.{en,ar}.html`)
  captured from the form BEFORE this change, every existing kind in both languages.
- An address (4918) never fills a pasted-rows parameter (`formFromAddress` skips it), as 5010 forbids drill-downs to.
