---
status: open
spec: BackOffice 4456
blocked-by: BackOffice 4469, 4470, 4471, 4472, 4474
---

# 1002 — The hierarchy board moves stores and people, with the OMS preview, one dialog per action

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## What to build

The board's actions.

- Selection tray; drag one card or a selection; a drop accepted **only on a patch**.
- One dialog per action: date (default the as-of date), reason catalogue, note (required on a past date), a line
  saying in force / planned / past-dated, and the server's OMS before/after table.
- Drag a person onto a vacant or filled seat (warning when they hold a seat); make vacant naming who acts; open /
  close / rename / merge / re-parent; add / edit a person (Latin, 30 characters for English).
- Deputy cover (all or chosen stores, end required) — the only action a manager has; OPX/Pro attach; store class.
- Reverse / cancel / edit planned from the log and the Planned tab.

## Spine reach

UI (oms-react) → SIS.Api endpoints of the BackOffice tickets it is blocked by

## Proof (→ `tdd` red-green cycles)

- [x] `DropTarget_OnlyAPatch` · vitest
- [x] `SelectionTray_BlockMove_OneDialog` · vitest
- [x] `Dialog_PastDateNeedsANote_LatinAnd30` · vitest
- [x] `Dialog_ShowsTheServersPreview` · vitest
- [ ] HITL: walked against a BackOffice host in English and Arabic, light and dark

## Boundaries

—

## Done when

Proof green.

## Blocked by

BackOffice 4469, 4470, 4471, 4472, 4474

## Comments

**2026-11-28 — built on stubs (branch `t1002`).** The four vitest Proof boxes are green: `drop-target.test.ts`,
`selection.test.ts`, `dialog-form.test.ts` and `preview-table.test.ts` (the last includes a markup render of the table).
Extra tests: `refusals.test.ts` (every `Org…` code, warning and reason has EN and AR keys, plus the "EN / AR" split),
`dialog-ctx.test.ts` and `dialog-keys.test.ts`. 1001's `manager-mode.test.ts` was extended for the new position
actions (open, rename, re-parent, close): shown to a manager, disabled. The stubbed drive
`tools/organisation-1002-drive.mjs` passes 80/80 in EN and AR, light and dark, editor and manager, and 1001's drive
still passes 100/100. HITL against a real BackOffice host is **not done** (box left unticked).

What landed: the selection tray; store drag onto a patch only, which opens one Move dialog with one `OrgMoveStores` body;
a person dragged from People or the holder chip onto a seat slot (Seat when vacant, Replace when filled); one dialog per
action on a shared frame `ActionDialog`: date (defaults to the as-of day), reason, note (required on a past date), the
in force / planned / past line, the server's `…/Preview` OMS table and warnings, and refusals by code. The dialogs are
Make vacant (also "End seat…" on Holder has left), Open, Close, Rename, Merge, Re-parent, Add / Edit person (Ua
employee picker, Latin and 30 characters), Deputy cover (head office `Covers*`, or a manager's `Covers/Mine*` when
`board.readOnly`; End early / Cancel planned on existing covers), OPX/Pro Attach, and Store class.

Gaps and open items:

- **No server door** for Reverse, Cancel planned and Edit planned (wire-organisation §5; the service methods exist in
  `OrganisationService.Undo.cs`). These buttons stay **shown, disabled**: Reverse in the change log, Cancel and Edit on
  the Planned tab, each with a tooltip saying the server has no door yet (`actions.noDoor`, `log.reverseHint`). They
  need a BackOffice follow-up for `POST OrganisationWeb/Changes/{Cancel,Edit,Reverse}` (+ Preview), gated
  `Organisation:02`. No endpoint was invented.
- **Reason catalogue** is client-side (`reasons.ts`: the prototype's seven reasons). 🚩 Owner to confirm.
- **Refusals** arrive as one "EN / AR" string. Known `Org…` codes map to our own `dialog.refusal.<code>` keys in EN and
  AR. The server's own side, cut by `serverSide`, is shown beneath because it carries specifics (e.g. the clashing
  cover); an unknown code falls back to it.
- **Edit person:** `OrganisationWeb/People` carries no email or mobile, and `People/Edit` overwrites both. The dialog
  says so; a BackOffice read with those fields would fix it.
- **Detach (`Attachments/End`)**, **shorten a cover (`Covers/Shorten`)** and a deputy cover on an OPX/Pro line position
  are not built; the line view's "Deputy cover" button stays disabled.
- The store class pill still waits on `classCode` on `OrgBoardStore` (1001's gap). The Set class dialog takes the
  current class from the log, as the side sheet does.

- 2026-11-28 — Built on integration branch `spec/4456-hierarchy-duty` (b79e0155, with the code-review fixes). vitest Proof green; typecheck/test/lint green; stubbed Playwright drive green in EN/AR, light/dark. **Left open only for the HITL walk against a BackOffice host built from BackOffice `spec4456`** — set `status: done` once walked.
