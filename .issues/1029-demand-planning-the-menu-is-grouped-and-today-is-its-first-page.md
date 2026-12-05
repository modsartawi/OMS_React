---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4735
---

# 1029: Demand planning: the menu is grouped, and Today is its first page

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

The Demand planning menu is grouped: Today; Order (Runs, Comparison, Unmet demand, Why this quantity); Supply (Shortages, Inbound, Supplier lead times); Masters (Change requests, Blocks and uplifts, Item lists, Cover settings). A group or entry whose pages are not built or not granted is not shown. Today shows, for a day: a row of totals; each warehouse with its wave, run state, release mode, lines sent and unmet, and a link to its next step; what waits for the reader, each count a link to its list; and the first shortages coming. Existing routes and bookmarks keep working.

The routes come from: BackOffice 4735 (Today).

## Proof

- [x] The page is hidden without the view grant
- [x] A count on Today equals the number of rows of the list it opens
- [x] A part the server returns as absent is not drawn; it is never shown as zero
- [x] Every existing demand planning URL still opens its page
- [ ] The table scrolls inside its box at phone width; the menu stacks
- [ ] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-04 (branch t1029), test-first. Not yet walked against a local SIS.Api: none was running on :5111 on this
workstation, so the "works against a local SIS.Api" Done-when and the two layout boxes (phone width, right to left) stay open.

- **Today** is `/demand-planning/today` (`features/demand-planning/runs/TodayPage.tsx`, `today-api.ts`, pure rules in `today.ts`,
  wire types `core/models/demand-planning-today.ts`); `/demand-planning` opens it. It reads `GET DemandPlanning/Today?day=&top=5`
  and says "not switched on" on a 404, as the supply pages do.
- **Routes**: the area's leaves moved unchanged out of `app/router.tsx` into `app/demand-planning-routes.tsx` (the `pos-routes`
  pattern), so the old addresses are proven by `runs/routes.test.ts`.
- **Menu**: Today; Order (Runs, Comparison, Unmet demand); Supply (Shortages, Inbound, Supplier lead times). Why this quantity and
  the whole Masters group are not drawn until 1030-1033 build them (no greyed places). The rail draws a sub-group only with a
  link, so the Order header opens Runs and the Supply header opens Shortages. Proven by `layout/menu-demand-planning.test.ts`.
- **Each count opens its list, on its API route's own filters** (`openHref`), and each page reads them back off its address:
  - failed stores → Runs `?day=&run=&stores=failed`; the store list then shows the failed stores only, with "Show every store";
  - old open orders → the run's Order page `?old=TooOld`: a new whole-run list above the stores (the open-order list and its API
    call take `store=''` and `reason=`; the list names each line's store);
  - unmet → Unmet demand `?from=&to=&warehouse=` (summary), plus `&day=&state=Unmet` for the outcome lines (`DeliverySection`);
  - shortages → Shortages `?warehouse=`;
  - change requests → drawn without a link: their page is not built (1033). The part is absent until 4730 anyway.
  The round trip API route → web address → the page's reading is asserted in `today.test.ts`; that each open's count equals its
  list's rows is the server's proof (BackOffice 4735).
- **Absent is not zero**: a total, a waiting row or a warehouse column (Run, Release, Sent) whose part the server returns as
  null is not drawn; a present zero is. A warehouse whose release is absent shows an empty Release cell when another warehouse
  has one.
- **Next step** per warehouse: watch a running run; see failed stores; release (mode not Off, a regular run not released); see
  the release; else open the order.
- Deviation: the prototype's "lines calculated", "stores in today's waves" and "reached the shelf" tiles are not drawn - the
  4735 response does not carry them. Today's tiles are the server's totals (warehouses, runs, failed stores, lines sent, lines
  unmet, shortages).

Left: the live walk with the switches on (`DemandPlanning:Home`, `RunWorker`, `Release:<warehouse>`, `SupplyAhead:Projection`),
checking the phone-width scroll and the stacked menu, and the Arabic page right to left.

**2026-12-05 (review fixes, branch t4715-review)**:
- **Masters menu order** is the spec's: Change requests, Blocks and uplifts, Item lists, Cover settings; the group header opens
  Change requests (`layout/menu-model.ts`, `layout/menu-demand-planning.test.ts`).
- **One link shows its own count**: a Today count with one link draws that list's own rows (`countShown` in `today.ts`, used by
  `TodayPage`'s `CountCell`), so the number equals what the click opens; with several links the server's count stays, each link
  with its own beside it (`today.test.ts`).
Still left: the live walk (phone width, right to left).
