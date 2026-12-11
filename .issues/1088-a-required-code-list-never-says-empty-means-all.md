---
status: proving
spec: BackOffice 5005
blocked-by: —
---

# 1088 — A required code list never says "Empty means all"

From the BackOffice production walk of 2026-12-11 (Wasfaty reports).

## What happened

"Wasfaty dispense performance" requires its stores (WPF: "You should select store"; the definition sets
`Required = true`). The console still drew the box as "Stores (all)" with the hint "One per line, or paste a column
from Excel. Empty means all." Run with it empty, the request door refused: "Name the stores for 'stores'". Every
code list was drawn as optional, because the form never read `required` for one.

## What was built

- A required code list, when empty, says **(required)** / **(مطلوب)** instead of "(all)", and its hint drops "Empty
  means all".
- `formProblems` catches an empty required list before the door (`noCodes`): "Name at least one code." /
  "أدخل رمزًا واحدًا على الأقل.", under the box.
- An optional list is unchanged.

## Proof

- [x] `ParametersForm.test.ts`: "a required list never says "(all)" or "Empty means all"; empty it is marked required
  and refused here" (en + ar, filled list counts, optional neighbour unchanged). Red before the change.
- [x] All 118 reporting tests, `tsc`, `npm run lint` green.

## Done when

On production the dispense performance form says "(required)" by Stores, and an empty run is stopped in the form.
