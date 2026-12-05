---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
---

# 1030: Demand planning: why this quantity, for one store and item

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

A page that takes a store, an item and a run day and explains the line. The calculation, step by step: average sale, uplift, cover days, fill-up level, stock in the store, ordered and not yet issued, need, pack, quantity. The rules in force: each setting, its value, the rule that set it, the rank of that rule and since when. How far the line got: calculated, sent or reduced or removed with its reason, issued, received, and what is still owed with its expected date. An order line on the Order page links here.

The routes come from: BackOffice 4726 (Tracer: the rules in force for a store and item).

## Proof

- [x] The page is hidden without the view grant
- [ ] The steps of the calculation add up to the quantity shown on the order line
- [x] A setting shows the rule that set it and its rank, and links to its change request when it has one
- [x] A store and item with no line says why nothing was ordered
- [x] The Order page's line opens this page for that store, item and run
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-04 (branch t1030), test-first. Not yet walked against a local SIS.Api: none was running on :5111 here.

- **Page**: `/demand-planning/why?store=&item=&day=&run=` (`features/demand-planning/runs/WhyPage.tsx`, `why-api.ts`, pure rules in
  `why.ts`, wire types `core/models/demand-planning-why.ts`). It reads `GET DemandPlanning/Masters/Why?store=&item=&day=` (4726) and
  says "not switched on" on a 404 (`DemandPlanning:Masters` off). Behind `DemandPlanning:03` (ScreenGate + the menu leaf).
- **Menu**: "Why this quantity" is now shown under Order (`layout/menu-model.ts`), on the view grant; `/demand-planning/why` lights
  it. Proven by `layout/menu-demand-planning.test.ts` and `runs/routes.test.ts`.
- **Order page**: each line has a "Why" link to this page with the store, the item, the run's day and the run id
  (`whyHref`; the address round trip is in `why.test.ts`).
- **Which line**: the server answers the store and item's LAST line (newest `MRPOrderDetailHistory`), not one run's. The page says
  whether that line is the run's it was opened from (`lineState`: `thisRun` / `otherRun` / `last` / `none`) rather than passing
  another run's line off as this one's.
- **Absent is not zero**: a desktop line's run figures (reorder point, fill-up level) are shown as "the desktop calculated this
  line"; open orders not counted (desktop line, switch Off, run before 4721) as "not counted"; a setting no rule sets as "No rule
  sets it"; outcome and delivery only once the server has them.

**Gaps (the server does not carry these; nothing is worked out on the web)**
1. **Uplift** step: no field on `DpLastLine` (named on the page as `DpLastLine.Uplift`).
2. **Need** (the quantity before rounding to packs): no field (named as `DpLastLine.Need`). So the box "the steps add up to the
   quantity" stays open: the page shows average sale, cover, lead time, safety and minimum cover days, reorder point, fill-up level,
   stock, ordered not yet issued, pack, rounding and the quantity, but without the need the reader cannot see the sum close.
3. **Change request link** on a rule: `DpRule` has no change-request id (ticket 4730 not built). The settings table says the link
   comes once change requests are on the server.
4. **How far the line got**: the server carries the outcome, its reason, the SAP document and quantity and the delivery state. The
   quantities issued and received, what is still owed and its expected date are not on `DpLastLine`; the page says so.
5. **Why nothing was ordered**: with no line the page says no run ordered the item and shows the settings in force, but the
   server gives no per-item reason (stock above the reorder point, not in the store's master, blocked), so that box stays open.
6. The prototype's "Item list", "Block" and "Uplift" rows of the rules table, and its "other ways to cover what is owed" card, are
   not drawn: not in the 4726 response (blocks and uplifts are 4727).

Left: the server fields above (then the two open logic boxes), and the live walk with `DemandPlanning:Home` and
`DemandPlanning:Masters` on and the import run, checking the page right to left in Arabic.

**2026-12-05 (review fixes, branch t4715-review)**: the page reads the 4730 fields.
- **Need**: `DpLastLine.need` is the Need step; null (a desktop line) is "the desktop calculated this line", never 0.
- **How far the line got**: a followed delivery shows the quantities issued and received; once the promise night has looked at
  the line (`expectedStatus` not empty), an "owed" stage shows what is still owed, Expected / No delivery expected / Not covered,
  and the expected day. Before that there is no owed stage (never "0 owed").
- **No line**: `noLineReason` (blocked / not-in-list / no-run-line) is said in a line of its own (`noLineReason` in `why.ts`).
- **Change request**: each setting's rule carries `requestId`; the settings table's Request column links it (`RequestLink`) or
  says "imported". The "linked once change requests are on the server" notes are gone. The why-model `DpRule` now has
  `requestId`, `DpWhyView` has `block`, `uplift`, `noLineReason`.
- Tests: `why.test.ts` (need, requestId, noLineReason, the delivery and owed stages), `why-i18n.test.ts`. The sentinel days are
  read through the one helper `rule-days.ts` (`sinceDay` / `untilDay`).
- Two boxes ticked on those tests (the live walk still owes them a look). **Still open**: "the steps add up to the quantity". The
  page now shows fill-up level, stock, ordered not yet issued, need, pack, rounding and the quantity, but the pack rounding (seven
  modes) is the engine's, and checking the sum here would be working it out on the web. The uplift step is still not on the line
  (`DpLastLine.Uplift`; the view's `uplift` is the rule in force on the asked day, not the line's). Proving the box needs the live
  walk on a run's line, or the line's uplift on the server.
