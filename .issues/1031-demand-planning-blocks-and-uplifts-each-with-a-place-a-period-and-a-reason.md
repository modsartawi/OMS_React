---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
---

# 1031: Demand planning: blocks and uplifts, each with a place, a period and a reason

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

One page with the blocks and the uplifts: what, where, from, to, the raise, the reason and the state (in force, waiting approval, ends in N days, to review). Tabs: in force; ending this week; blocks with no end date older than 90 days; ended. A form for a new block or uplift: kind, what (an item, a category or a supplier's items), where (a store, a cluster, a warehouse's stores or all stores), from, to, the raise for an uplift, and a reason. Submitting creates a change request and opens it; nothing is in force until it is approved.

The routes come from: BackOffice 4727 (Blocks), 4728 (Uplifts) and 4730 (Change requests).

## Proof

- [x] The page is hidden without the view grant
- [x] The form is shown only with the propose grant
- [x] A block needs a reason; an uplift needs a percentage and an end date
- [x] An imported block with no end date is on the review tab
- [x] After submitting, the row shows as waiting approval and links to its request
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-04 (branch t1031), test-first. Not yet walked against a local SIS.Api: none was running on :5111 here.

- **Page**: `/demand-planning/blocks?tab=&kind=&page=&store=&item=` (`features/demand-planning/runs/BlocksPage.tsx`, `blocks-api.ts`,
  pure rules in `blocks.ts`, wire types `core/models/demand-planning-blocks.ts`). Behind `DemandPlanning:03` (ScreenGate + the
  menu leaf). A 404 says "not switched on" (`DemandPlanning:Masters` off).
- **Menu**: "Blocks and uplifts" is the Masters group's third leaf, after 1032's Item lists and Cover settings (merged from
  spec4715; the group header opens Item lists). Change requests are not drawn until 1033. Proven by `layout/menu-demand-planning.test.ts`, `runs/routes.test.ts`.
- **Tabs**: In force (Blocks | Uplifts), Ending this week, To review.
  - Blocks in force: `GET Masters/Blocks` (paged by the server, 200 a page, with a store and item filter on the rule's keys).
  - Uplifts in force: `GET Masters/Uplifts?top=5000` (the server does not page it; the page says when the cap is reached).
  - Ending: `GET Masters/Ending` (both kinds, paged).
  - To review: `GET Masters/Blocks/Review` (paged: the imported blocks are millions).
- **State column** (`ruleState`): waiting approval; ends today / tomorrow / in N days (last day within the server's seven days);
  to review (a block with no end in force 90 days or more, imported "since always" included); else in force.
- **Waiting rows** (`waitingRows`): read from `GET Masters/Changes?state=waiting`, a Block or Uplift request's rules, shown first
  on the In force tab as "waiting approval" with their request; an `end` request shows its target ending on the asked day.
  A 404 there (`Masters:Changes` off) just adds no rows.
- **Form** (`draftErrors`, `proposalOf`): kind, what (item / category / supplier's items), where (store / cluster / a warehouse's
  stores / all), from, to, the raise for an uplift, a reason. A block needs a reason; an uplift a percentage above zero and an end
  date; the last day not before the first; a cluster is its number. It sends `POST Masters/Changes` `{ action: "add", reason,
  rules: [one rule] }`, then names the request and its approver (lead / category manager, with the stores in scope).
- **Propose grant**: `DemandPlanningMasters:01` read off the one permissions answer (`canProposeMasters`, key added to
  `core/permissions.ts`), not `GET DemandPlanning/Access`: `app/no-access-probes.test.ts` forbids per-area access probes.
  Without it the page says that proposing needs the grant.
- **Locales**: keys in their own `blocks` section of `demand-planning-runs.json` (en, ar), plus `menu.masters` / `menu.blocks`;
  `blocks-i18n.test.ts`.

**Gaps**
1. **No "ended" tab**: the server has no route for rules that have ended (4727 serves in force, ending and review). Needed:
   e.g. `GET DemandPlanning/Masters/Ended?day=&kind=&page=&pageSize=` (block and uplift rules whose last day is before the day,
   latest first, in force predicate as the other lists).
2. **The request is not opened, nor linked**: its page (`/demand-planning/changes/{id}`, oms 1033) is not built, so the form names
   the request number and the grid's Request column shows it as text. The box "links to its request" stays open until 1033.
3. **Review grouping** (4727's open point): the review list is paged, not grouped by store or reason; the server has no grouped
   route.

Left: the live walk with `DemandPlanning:Home`, `DemandPlanning:Masters` and `DemandPlanning:Masters:Changes` on (propose a block
and an uplift, see them waiting, check the review tab after the import), the Arabic page right to left, and the request link
once 1033 is built.

**2026-12-05 (oms 1033)**: the request is linked. The opened message is now the masters' one `MasterChangeResult` (with "Open request
N", to `/demand-planning/changes/{id}`), and the grid's Request column links each request (`RequestLink`, `changeHref` in
`changes.test.ts`); the waiting row was already proven (`waitingRows`, `blocks.test.ts`). Box ticked on those tests and the typecheck;
the live walk still owes it a look. Gap 2 above is closed. The change-request types are now `core/models/demand-planning-changes.ts`.

**2026-12-05 (review fixes, branch t4715-review)**:
- **Ended tab** (gap 1 closed): `GET Masters/Rules?kind=Block|Uplift&ended=true&day=&storeKey=&itemKey=&page=&pageSize=`
  (BackOffice review fix 7), one kind per call as the route takes it (the Blocks / Uplifts chips choose), the store and item
  filter on the rule's own keys, paged by the server. Each row reads "Ended", with its last day and its request
  (`endedParams`, `endedRows` in `blocks.ts`; `blocks.test.ts`).
- **Submit opens its request**: after the server opens it, a toast names the request, its approver and the stores it reaches,
  and the page goes to `/demand-planning/changes/{id}` (`useOpenRequest` in `MasterChange.tsx`, shared with 1032's forms). Back on
  the list, the waiting row still shows with its request (`waitingRows`).
- The sentinel days are read through `rule-days.ts`.
Still left: the live walk, the Arabic page right to left.
