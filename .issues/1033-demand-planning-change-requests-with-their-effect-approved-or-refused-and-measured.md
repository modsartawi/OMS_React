---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
---

# 1033: Demand planning: change requests with their effect, approved or refused, and measured

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

The list of change requests in tabs: waiting, approved, refused, measured. A row: number, the change, where, the period, the effect on the next order, who asked. Opening a request shows its reason and its effect: units added or removed, value at cost, stores that order more, stores unchanged, how much the warehouse can cover, and the day the effect was computed, with "compute again". Approve, or refuse with a reason. The measured tab shows sales and days of stock against peer stores and the reading.

The routes come from: BackOffice 4730 (Change requests), 4731 (The effect) and 4734 (Measured after eight weeks).

## Proof

- [x] The page is hidden without the view grant
- [x] Approve and refuse are shown only with the approve grant of that kind, and never to the author
- [x] While the effect is being computed the page says so and polls; a failed computation says why
- [x] A refusal cannot be sent without a reason
- [x] A request decided by someone else while the page is open is shown as decided, not approved twice
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 (branch t1033, on spec4715 159952f2), test-first. Not yet walked against a local SIS.Api: none was running on
:5111 here, so the "works against a local SIS.Api" Done-when and the right-to-left box stay open.

- **List**: `/demand-planning/changes?tab=waiting|approved|refused|measured&page=&failed=1` (`features/demand-planning/runs/ChangesPage.tsx`,
  calls in `changes-api.ts`, pure rules in `changes.ts`). Tabs read `GET Masters/Changes?state=` (100 a page) and the measured tab
  `GET Masters/Changes/Measured?status=measured|failed` (50 a page; a chip switches to the failed measures). A row: the number (a link
  to the request), the change (kind and action), what, where, the period, the value, the effect on the next order (net units, or
  computing / not computed / failed), who asked and when, and on decided tabs who decided. Measured rows: in effect from, the stores
  against their peers, sales and days of stock against the peers in percent points (the scope's and the peers' own changes in the
  tooltip, null = "cannot be told", never 0), the reading or its note. A 404 says change requests are not switched on.
- **Request page**: `/demand-planning/changes/{id}` (`ChangePage.tsx`): the change with its rules and its target (an end's new last day),
  the reason, who asked, who approves and the stores, who decided and the refusal's reason; the effect (`effectView`): net units,
  units added and removed, value at cost added and removed, stores ordering more / less / unchanged / never run, the warehouse's
  share in percent (none when nothing is added), "on N of M stores" for a sample, and the day and time it was computed, with
  "Compute again" (`POST .../Effect`, a waiting request only).
- **Polling** (`effectPollMs`): every 5 s while a WAITING request's effect is waiting or running; never for a decided request, so the
  4731 gap (a request approved before its effect was computed keeps a waiting effect forever) shows "not computed: decided first"
  and stops, instead of polling for ever. A failed effect shows the server's `error`.
- **Decision** (`decisionRights`): Approve and Refuse only on a waiting request, with `DemandPlanningMasters:02` (`canApproveMasters`),
  and `:06` too (`canApproveMastersAbove`) when its approver is `category`; never to the author (the session's `userId` against
  `createdBy`, case and spaces ignored; no session = nothing offered). The reader is told why the buttons are not there. Both keys
  were added to `SCREEN_KEYS`, read off the one permissions answer (not `DemandPlanning/Access`: `no-access-probes.test.ts`).
  A refusal needs a reason (`refusalError`; the send is refused before it leaves). A refused decision (`decisionRefusal`):
  `DP-CR-DECIDED` reads the request again and says someone else decided it, by whom and how - it is never approved twice;
  `DP-CR-OWN-REQUEST`, `DP-CR-REASON`, `DP-CR-NOT-FOUND` and a bare 403 (category level without 06) each say what happened.
- **One change-request model**: `core/models/demand-planning-changes.ts` holds the request, its effect, its rules, the proposal and the
  measured page; the duplicates in `demand-planning-blocks.ts` and `demand-planning-masters.ts` are gone (blocks' `DpRule` is now the
  model's `DpRequestRule`). One "request opened" message: Blocks and uplifts uses 1032's `MasterChangeResult`, which now links the
  request; `blocks.form.sent|approver.*` were dropped from both locales.
- **Links**: `RequestLink` links every request number - the opened message (all three masters pages), the Request column of Blocks
  and uplifts, a rule's request on Item lists and on Cover settings. Today's "change requests waiting" count now opens the list
  (`openHref`, `today.test.ts`).
- **Menu**: "Change requests" is the Masters group's fourth leaf, on the view grant; a request's page lights it.
- Tests: `changes.test.ts` (41), `changes-i18n.test.ts` (2), `routes.test.ts`, `layout/menu-demand-planning.test.ts`, `today.test.ts`
  extended; the 1031/1032 tests stay green on the shared model.

Left: the live walk with `DemandPlanning:Home`, `DemandPlanning:Masters` and `DemandPlanning:Masters:Changes` on (propose as one user,
see the effect computed, approve and refuse as a lead and a category manager, open the page in two tabs and decide in both), and the
Arabic page right to left. Open for the owner (4731): should a sampled effect be scaled up to the whole scope? The page says "on N of
M stores" and shows the sample's units.

**2026-12-05 (review fixes, branch t4715-review)**:
- **Author check against the stored name**: `decisionRights` compares the session user and `createdBy` as the server stores them,
  trimmed, then cut to 30 characters (`USER_WIDTH`, `Dp.Clamp(user, 30)`), case ignored. Test with a 37-character name,
  mutation-checked (a 300 width fails it).
- **D5, a category manager holding only 06**: a lead-level request is decided with 02 or 06, a category-level one with 06
  (BackOffice review fix 3: the routes need only the view grant at the filter, and the handler decides). Tests in `changes.test.ts`.
- **Measured windows**: built with `formatRange`, so a window with no last day is its first day alone, not "a – ".
- **One sentinel helper**: `rule-days.ts` (`SINCE_ALWAYS`, `OPEN_END`, `sinceDay`, `untilDay`) replaces the copies in
  `blocks.ts`, `changes.ts`, `ChangePage.tsx`, `why.ts` and `item-lists.ts` (`rule-days.test.ts`).
- The masters menu now opens on Change requests (1029).
Still left: the live walk, the Arabic page right to left.
