---
status: open
spec: BackOffice 4456
blocked-by: —
---

# 1041 — An editor opens a line's top position, and opens positions on the OPX and Pro lines

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## Why

Found on production on 2026-12-04, before the BusinessMonitor seed (BackOffice 4481) was run. The board was empty, and
there was no way to start it: every create action is "Open a position **under** this one" (1002), so with no positions
there was nothing to click. The OPX and Pro lines are worse off: their view (1001) offers Attach only, so no position can be
opened there at all, and a new Pro supervisor could never be added from the screen, even after the seed.

BusinessMonitor is retired after the cut-over, so the board is the only place the hierarchy is kept. It must be able to
build a line from nothing. The seed becomes a shortcut, not a dependency.

The server needs nothing: `OrganisationWeb/Positions` already opens a line's top level (rank 1) with no parent, and refuses
a parent there (`OrgParentInvalid`); the levels below need a parent one level above on the same line.

## What to build

- **Operations, empty day.** An editor sees **Open the top position…** in the tree pane when the Operations tree has no
  position on the day. It opens a Director, with no parent.
- **OPX and Pro.** An editor sees **Open a top position…** on each line (OPX Regional Operation Manager, Pro Project
  Supervisor; a line may hold several), and **Open under…** on each row whose level has one below it (OPX Regional → Senior
  → Supervisor). Pro has one level, so its rows have none.
- One dialog for all three, on the shared `ActionDialog` frame (date, reason, note, the OMS preview, refusals): the level in
  words, "At the top of the line" or "Under" the parent, the names, and an optional person to seat.
- **The seed note.** While the Operations tree is empty, the dialog says that the BusinessMonitor import runs only on an
  empty organisation, so opening a position by hand means the import can no longer run.
- A viewer or a manager (read-only board) sees the line buttons disabled, as Attach is; the empty-tree button is not drawn.
- The OPX and Pro levels are named in words (EN and AR, from the level table) instead of their codes.

## Proof (→ `tdd`)

- [x] `LineLevels_TopAndChild`: each line's top level, and the level under each; none under a patch or a Pro supervisor · vitest
- [x] `EmptyOpsTree_EditorGetsOpenTop_ViewerDoesNot` · vitest (markup)
- [x] `LineView_OpenTopAndUnder_ForAnEditor_DisabledReadOnly` · vitest (markup)
- [x] `OpenInLine_SendsNoParentAtTheTop_AndTheParentBelow`, and names the seed only on an empty tree · vitest
- [ ] HITL: walked on a BackOffice host

## Boundaries

No server change. No "open a second Director" while the Operations tree has one: re-parenting and closing cover that.

## Done when

Proof green, and an editor builds an empty line from the screen.

## Comments

**2026-12-04 — built (branch `t1041`).** The four vitest Proof boxes are green in `open-in-line.test.ts` (13 tests; with
the rest of `src/features/organisation`, 239 green). Mutation-checked, each turning a test red: the empty-tree button drawn on
a read-only board, and a top position sent with a blank parent instead of none. The stubbed drive
`tools/organisation-1041-drive.mjs` passes 60/60 in LTR and RTL, light and dark (editor on an empty board, editor on OPX,
viewer). 🚩 Its RTL run lays out right-to-left but still draws English text, so the Arabic strings are proven by the markup
test (`draws in Arabic too`) and the i18n key tests, not by the drive. Typecheck, lint and build clean. HITL on a real BackOffice host is **not done** (box left unticked).

What landed: `dialog-ctx.ts` gains `LINE_LEVELS`, `lineTopLevel`, `lineChildLevel`, `openInLineBody` and
`seedStillPossible`; `OpenInLineDialog` on the shared `ActionDialog` frame (`openIn`), sharing the person picker with 1002's
open dialog; `EmptyTreeStart` in the Operations tree pane while it is empty; Open a top position / Open position… on the
OPX and Pro lines; the OPX and Pro levels named in EN and AR.
