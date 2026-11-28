---
status: open
spec: BackOffice 4456
blocked-by: BackOffice 4468
---

# 1001 — The hierarchy board shows the company tree, read-only

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## What to build

Organisation › Hierarchy board, after prototype `BackOffice/.issues/assets/4408-hierarchy-board-prototype.html`
(layout 1; a reference, not ported line for line). EN and AR on every label, RTL mirrors (the tree indents from
the right), dark mode on tokens; desk width the target, on a phone the tree with cards below.

- The Operations tree with store cards: holder, store count, vacancy, acting person, deputies, "move planned".
- Right panel tabs: Unplaced (count), Planned, People (Holder has left / Seated without a login once BackOffice 4473
  lands).
- Line switcher (OPX / Pro lists + marks once 4471 lands); store side sheet (place, class, log, "Duty: today's
  hours ›").
- Search drop-down grouped stores / people / positions; as-of toolbar date.
- A manager sees everything read-only, a banner, a "yours" mark; actions shown disabled, not hidden.

## Spine reach

UI (oms-react) → SIS.Api endpoints of the BackOffice tickets it is blocked by

## Proof (→ `tdd` red-green cycles)

- [x] `BoardTree_RendersPositionsAndCards` · vitest
- [x] `ManagerMode_ActionsDisabledNotHidden` · vitest
- [x] `Rtl_TreeIndentsFromTheRight` · vitest
- [x] `Search_GroupsResults` · vitest
- [ ] HITL: walked against a BackOffice host in English and Arabic, light and dark

## Boundaries

Reachable only through the `Organisation` view grant.

## Done when

Proof green; board walks against a BackOffice test host.

## Blocked by

BackOffice 4468

## Comments

**2026-11-28 — implemented on branch `t1001` (vitest Proof green; HITL against a live host still open).**

- Proof modules → tests: `board-tree.ts` → `board-tree.test.ts` (+ static markup of `BoardTree` / `StoreCards`);
  `manager-mode.ts` → `manager-mode.test.ts` (+ `PositionBar` markup, buttons present with `disabled`);
  `indentClass` → `board-tree-rtl.test.ts` (logical `ps-*`, no physical utility in the markup); `search.ts` →
  `search.test.ts`. Extra: `side-panel.test.ts` (tabs by mode, line switcher, URL), `store-sheet.test.ts`,
  `board-keys.test.ts` (every built and literal key in EN and AR).
- Stubbed drive `tools/organisation-1001-drive.mjs`: 100/100 in LTR/RTL × light/dark (run with
  `DRIVE_CHANNEL=msedge PLAYWRIGHT_REQUIRE=E:/Projects/OMS_React/package.json` on a box without
  `C:/Playground` Playwright). Under `oms.locale=ar` the page is RTL but the app's i18n `lng` stays `en` (Arabic is
  not switched on app-wide), so the AR words are proved by the key tests, not the drive.
- Actions: everything 1002 owns (Deputy cover, Make vacant, Merge into…, End seat…, Cancel planned, Reverse…, Attach…)
  is shown **disabled** for everyone in 1001; `actionsFor` already holds the mode rule (a manager's cover enabled only
  on a "yours" position), and the bar enables an action once 1002 passes its handler. History is live.

**Server gaps (BackOffice spec4456), degraded gracefully — no field invented:**

1. **Store class** — `OrgBoardStore` has no `classCode`. Cards show no class pill; the store sheet derives it from
   `ChangeLog?storeCode=` (latest `SET_STORE_CLASS` `toValue` + its effective date), else "Not known". Weak: a store
   classed only by the seed shows "Not known". Follow-up: `classCode` on `OrgBoardStore` (`IStoreClassAnswers`).
2. **Arabic store name** — none on the store master; `nameEn` is shown in a `<bdi>` in both languages.
3. **Reverse / Cancel planned** — no HTTP door (`OrganisationWeb/Changes/*`); buttons shown disabled (1002 blocker).
4. **"Kept off the tree"** has no door; not shown.
5. Prototype extras not served: a person's "left" / "no login" pills on tree rows (only the two side lists carry
   them), the Unplaced card's "opened <date>" (no opening date on `OrgBoardStore`).

- 2026-11-28 — Built on integration branch `spec/4456-hierarchy-duty` (b79e0155, with the code-review fixes). vitest Proof green; typecheck/test/lint green; stubbed Playwright drive green in EN/AR, light/dark. **Left open only for the HITL walk against a BackOffice host built from BackOffice `spec4456`** — set `status: done` once walked.
