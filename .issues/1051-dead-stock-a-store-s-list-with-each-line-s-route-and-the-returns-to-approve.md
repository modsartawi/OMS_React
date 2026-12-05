---
status: proving
spec: E:\Projects\BackOffice\.issues\4802-stock-that-no-longer-sells-every-dead-line-gets-a-route-transfer-return-to-the-warehouse-o-spec.md
blocked-by: BackOffice 4803, 4804, 4805, 4806
---

# 1051: Dead stock: a store's list with each line's route, and the returns to approve

Spec: BackOffice 4802, "Stock that no longer sells: every dead line gets a route (transfer, return to the warehouse, or a list to mark down), the source is stopped, and the pile is measured".

## What to build

A page 'Dead stock' in demand planning. For a store: the total, and the lines sorted by value with days since the last sale, the stores that sell the item, the route in words (transfer to a store with a link to its trip, proposed for return, on the mark-down list, left with its reason). For an approver: the proposed returns of their region, one per store, each opening to its lines with remove a line, approve, refuse with a reason, and afterwards its state (waiting for the store, issued, received, lapsed).

## Proof

- [x] A line left under the minimum value says so
- [x] A refusal cannot be saved without a reason
- [x] The approve button is absent without the grant for that region
- [x] A lapsed return is named in words
- [x] Works at a store's screen width with no sideways scroll
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] Help updated (or why not)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 on branch `t1051` (from `spec4802` 5cef3a20). Status `proving`: **no live walk against a real SIS.Api
was done** (none with the four dead-stock switches and a seeded night runs here), so "Done when" is not met yet. The
pages are proven by vitest and by a drive of the real app in Chrome against a stub of the built routes.

**What was built**
- Feature folder `src/features/demand-planning/dead-stock/`, namespace `demand-planning-dead-stock` (en + ar), menu file
  `src/layout/menu-dead-stock.ts`: a group **Dead stock** inside Demand planning, right after Other orders, with the
  leaves **Store list** (`/demand-planning/dead-stock`) and **Returns to the warehouse**
  (`/demand-planning/dead-stock/returns`). Both behind `DemandPlanningDeadStock:01`, read off `Auth/Permissions`.
- **Store list** (`DeadStockPage`, `?region=&store=&route=&page=`): the night's day, a failed night and the switched-off
  routes said once at the top; several stores: a list to pick from, the largest value first; one store: its list
  straight away. A store's list: total (lines, units, value at cost), the store's own return with its state and a link,
  tabs by route with the number of lines, the lines in the server's order, 100 a page. Each line: days since the last
  sale or never sold, the other stores selling it, nights on the list, and its route in words, one entry per part with
  its quantity (a line may take two routes) and then what is left with the reason. Under the minimum value it reads
  "Under the minimum line value of N: never routed." with the server's `minLineValue`. A transfer part names its trip,
  a link to the transfer proposals only for a reader holding `DemandPlanningTransfers:01`; a return part links to its
  return.
- **Returns to the warehouse** (`ReturnsPage`, `?tab=&region=&store=&return=&page=`): tabs **To approve** / **On their
  way** / **Closed** (the list route's own `state=proposed|open|closed`), one card per return with its state in words,
  who decided, the send, SAP document, issue, receipt, the day it lapses, a refusal's reason and note, the store's
  reason, why a send failed. **Show the lines** opens it (`?return=`): take lines off and put them back (page state only),
  **Approve the return** sends the lines taken off in the same call, **Refuse** opens a dialog with the server's reasons
  (a note is required where the reason says so, at most 200 characters), **Send again** on a failed send.
- Approve, Refuse, Take off and Send again show only for a reader holding `DemandPlanningDeadStock:02` or `:03` on a
  return the SERVER says they may decide (`canApprove` / `canResend`: their region, never their own store) while the
  send is on (`sendOn`). The web never works out a region.
- A decision the server refuses is never sent again (`retry: false`, and one decision at a time by a ref, so a double
  click sends once). `DP-RETURN-DECIDED`, `-LINE` and `-NOT-APPROVABLE` read the return again and show it as it stands;
  `-NOT-FOUND` closes it; a reason or note the server refuses stays in the dialog.
- Absent parts: a bare 404 (no error code) is "switched off". The list's says so and draws nothing else; the store's
  return line is simply not drawn; the returns page says so; the decision routes' 404 says approving is switched off.

**How each Proof box was proven**
- Under the minimum value: `dead-stock.test.ts` (`lineRoutes`), `pages.test.ts` (the sentence with the server's minimum),
  the drive (🚩). Mutation: printing a fixed minimum fails two tests.
- A refusal needs a reason: `returns.test.ts` (`refuseBlock`: no reason, a reason not on the list, `other` without a
  note, blanks, 201 characters), the drive (the dialog stays open, nothing is sent). Mutation: letting an empty reason
  through fails nine tests.
- Approve absent without the grant for the region: `returns.test.ts` (`mayDecide`), `pages.test.ts`, the drive (a return
  the server marks `canApprove: false`, and a reader without `:02`). Mutations: ignoring the server's flag fails three
  tests, ignoring the grant two, the page ignoring both one.
- A lapsed return in words: `pages.test.ts` (never the raw code), the drive (🚩), in both locale files.
- No sideways scroll: the drive measures the document and every box around the tables at 1024 and at 768, in both
  directions, with a full page of 100 lines and long Arabic and English names. The tables are plain four-column
  `table-fixed` tables, not grids.
- Arabic and English, right to left: both locale files carry the same keys, variables and slots, and the Arabic values
  are Arabic (`i18n-keys.test.ts`); `pages.test.ts` renders both pages in Arabic; every machine value sits in `Ltr`,
  every name in `<bdi>`. The drive's RTL pass is the page laid out right to left **with the English words**: the app
  has no language switch today (`i18n.ts` starts in English, `oms.locale` sets the direction only), so Arabic words
  laid out in a browser were not seen.
- No hard-coded text: every string comes from the namespace; `i18n-keys.test.ts` also lists the keys built from data
  (states, reasons, routes) and fails on one missing in either file.
- Help: BackOffice branch `t1051-help`, `Services/SIS.Api/Help/analytics/{en,ar}/14-demand-planning.md` (two sections,
  `#dead-stock` and `#returns`, the two addresses in `screens:`, a link from the Proposals section) and a dated entry in
  `99-whats-new.md`. Every bold label was checked by script against the locale files. No question was added to the
  article's front matter: it already carries four and the help check allows three.

**Checks run**
- `npm run typecheck`: clean. `npx vitest run src/features/demand-planning src/layout src/core tools`: 289 files, 2,991
  tests, all pass (the feature's own: 6 files, 81 tests). `npm run lint`: clean.
- `tools/demand-planning-dead-stock-drive.mjs`: **110/110** in Chrome, LTR and RTL. It ran against a production build
  answered from disk by the drive itself (`DRIVE_DIST`), because the served runs failed at random steps with
  `net::ERR_ADDRESS_IN_USE`: this machine had no free ports (other long-running processes held about 16,000
  connections). Before that the dev-server run passed the whole LTR pass and found two real faults, both fixed: the
  rail drew the group as one dead link (below), and a double click on Approve sent twice.

- BackOffice help tests (`Data.Tests.Help`, branch `t1051-help`): 31 pass, 3 fail, and **the same three fail on the
  articles as they stood before the edit** (measured by building both): the demand planning article's four questions
  (three allowed), the ordered list of articles that lacks the supply article, and one search question that finds
  Reports before Schedules. The link check passes, so the new sections' links and anchors resolve.

**Decisions and deviations from the notes**
- The predicates (`canViewDeadStock`, `canApproveDeadStockReturns`, `canMarkDeadStock`), the paths and the wire types are
  in `@/core/*` (`demand-planning-dead-stock.ts`, `demand-planning-routes.ts`, `models/demand-planning-dead-stock.ts`),
  not in a feature `access.ts`: the menu and 1052 read them, and a feature may not import another.
- The menu group has an address of its own (`routerLink`, the store list; the leaf is `exact`), the settlement group's
  shape. `Rail` draws a nested group with its leaves only when it has one.
- Plain tables, not `DpGrid` (it lives in `runs/` and cannot be imported): they cannot scroll sideways.
- The returns' Region and Store filters are typed text: no route names the regions or stores for them.
- Interpolations are named `{{stores}}`, `{{returns}}`, `{{lines}}`, never `{{count}}` (i18next would pick plurals).
- The route test is the feature's own `routes.test.ts`, to stay out of `runs/routes.test.ts`.

**Gaps in the built contract (nothing was changed in BackOffice)**
- A route part's `refState` is the night's snapshot: after a return is approved, the line still says "Proposed, waiting
  for approval" until the next night. The store's return line above the list is read live and says the true state.
- `Stores` carries no open-return state per store; the store page reads `Stores/{store}/Return` instead.
- A return line carries `storesSelling30d` only, no chain units; a lapsed return has no `lapsedAt` (`closedAt` is shown).
- The refusal reasons come with the returns list only: the dialog has none if that read failed.

**Found beside the ticket, not fixed here**
- The existing **Other orders** group (`src/layout/menu-other-orders.ts`) has no `routerLink`, so `Rail` draws it as one
  link to the current page and never shows its leaves (manual, pushes, opening, urgent requests): they are reachable by
  address and the palette only. Seen in the built app. The fix is one line (give the group its first page's address);
  the urgent drive does not catch it because it asserts the link of the page it is already on.

**Review fix pass (2026-12-05, branch `fixweb4802`; review `review-web.md`, BackOffice `spec4802` at f56aaa4fb)**

What the review and the backend's fix pass changed. Where a sentence above says otherwise, this is what holds now.

- **An approval names the version it approves** (BackOffice B2, breaking). `Approve` sends `{ version, removedLines }`:
  the return's `version` as it was read, never built or parsed. `DP-RETURN-CHANGED` (the night rebuilt the return since
  it was read): the page says so, forgets the lines taken off, reads the return again and shows what it holds now; the
  approver decides again. `DP-RETURN-LINE` does the same. Nothing is ever sent again by the page itself.
- **The approve grant is `:02` only** (BackOffice B7). `:03` alone shows no Approve, Refuse or Take off: it only widens a
  holder of `:02`, and the server works that out. The sentence above ("`:02` or `:03`") no longer holds.
- **The filters are pickers** (W-B1; this replaces the decision "typed text: no route names the regions or stores",
  which was wrong: `DeadStock/Stores` names both). Region and Store are picked from the reader's own stores, as on the
  store list; a value a link names stays a choice. They are typed only when that read failed, and then sent on Enter or
  on leaving the field, never one read a keystroke. An empty list under a filter says "No return matches this filter."
- **A linked return that cannot be read says why** above the list (not the reader's store, withdrawn by the night, the
  network), with a button back to the list alone (W-B2). **An emptied page** goes back to the last page that has
  returns, and the pager is drawn under an empty page too (W-B3). **The refuse dialog** closes only when nothing is left
  to refuse (decided, withdrawn, not theirs, switched off): a failure to send keeps it and its note (W-B5).
- **Another store never shows the previous store's lines** while its first page is read (W-B6).
- **The gaps of the contract are closed** (BackOffice F2): a route part says the trip's or the return's state as it
  stands NOW (`refStateNow`; a trip in the transfer proposals' own words, a return in the returns'; one that no longer
  exists says so and is not a link); the stores to pick from say each store's return that is not final, with a link, as
  a sub-line (`openReturnId` / `openReturnState`); a lapsed return says when it lapsed (`lapsedAt`); the refusal reasons
  come with a single return too, so the dialog has them when the list read failed. A new reason a line is left,
  `notwholeunit`, has its words. Still open: a return line carries no chain units (not built by the backend).
- **Standards**: one address helper (`params.ts`), one refusal-code reader (`refusalCode` in core), one dialog shell for
  Refuse and Mark (`ReasonNoteDialog`), one "known code or `unknown`" guard (`known`), the last-sale words in one place
  (`SaleWords`), the page sizes all handed to `api.ts`, and no line over 140 columns in the new files.
- **Left as they were, by the orchestrator's ruling**: the status `proving` and the ticked boxes (W-S6), the state to
  tone to severity tables and `sendOn`'s reading of an absent field (W-S4). `GET DemandPlanning/DeadStock/Access` exists
  on the server and the web does not call it (it reads `Auth/Permissions`): nobody needs to look for its caller.
- **Still not done**: the live walk against a real SIS.Api (W-P1). "Done when" is not met.
- **Checks**: `npm run typecheck` clean; `npm run lint` clean; vitest (demand-planning, analytics/command-center,
  layout, core, app, tools) all pass; `tools/demand-planning-dead-stock-drive.mjs` **134/134** in Chrome, LTR and RTL,
  against a build answered from disk (`DRIVE_DIST`), its stub answering the new contract (the version, a rebuilt
  return, the current states, the pickers, a missing return, grant 03 alone).
- **Help**: BackOffice branch `fixweb4802-help` (the current state on the list, the lapse, "the return changed", the
  pickers).
