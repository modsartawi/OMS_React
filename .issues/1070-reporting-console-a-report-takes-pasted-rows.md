---
status: open
spec: BackOffice 5005
blocked-by: BackOffice 5010
---

# 1070 — The reporting console takes pasted rows for a report that asks for them

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace).

## What to build

The reporting console's `ParametersForm` draws the new **`PastedRows`** parameter:
- a paste box headed by the definition's column labels (English or Arabic);
- a live row count against the cap;
- the server's per-row refusals, shown against their lines.

Erx status (Wasfaty folder) is the first report to use it. The existing parameter kinds render as before.

## Spine reach

UI (reporting console) over BackOffice 5010

## Proof (→ `tdd` red-green cycles)

- [ ] `ParametersForm_PastedRows_ShowsColumnsAndCount` · vitest
- [ ] `ParametersForm_PastedRows_ShowsServerRowErrors` · vitest
- [ ] `ParametersForm_ExistingKinds_Unchanged` · vitest

## Boundaries

- A shared console component: the existing reports' forms must not change. No flag.

## Done when

The tests are green and lint passes. On test, Erx status runs on a pasted list.

## Blocked by

- BackOffice 5010 — the `PastedRows` kind in the catalogue contract.
