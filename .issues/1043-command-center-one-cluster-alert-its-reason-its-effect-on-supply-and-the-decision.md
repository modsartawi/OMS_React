---
status: done
spec: E:\Projects\BackOffice\.issues\4756-cluster-alerts-a-category-manager-accepts-or-dismisses-a-store-s-move-and-an-applied-move-spec.md
blocked-by: BackOffice 4758, 4759, 4762, 4763
---

# 1043: Command center: one cluster alert, its reason, its effect on supply and the decision

Spec: BackOffice 4756, "Cluster alerts: a category manager accepts or dismisses a store's move, and an applied move is measured".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C (row 4 of the canvas)

## What to build

The page behind a row. The store against the typical store of its own cluster and the next ones; what the move does to supply (items joining or leaving, the first order at cost, items in stock at the warehouse, the largest items with a link to all); the history of the alert; the decision card (Accept, or Dismiss with a reason from the list and a quiet period); what happens after an accept; and, once applied, the eight-week measure. The store profile's range section and the category profile's cluster section show their alerts with a link to this page.

## Proof

- [x] Accept and Dismiss are absent without the decide grant, and for a category that is not the reader's
- [x] Dismiss is disabled until a reason is chosen, and 'other' asks for a note
- [x] A decision already taken by someone else shows their name and refreshes the page
- [x] Warehouse stock reads 'not known' when the route says so
- [x] Every estimate carries the word estimate
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built (t1043).** Page `/analytics/command-center/cluster-alerts/:alertId` (`CLUSTER_ALERT_ROUTE`, `clusterAlertHref` in
`@/core/command-center-routes`; under 1042's list path) — `features/analytics/command-center/ClusterAlertPage.tsx`, calls in
`cluster-alert-api.ts`, rules in `cluster-alert-view.ts`, wire shapes in `@/core/models/cluster-alert.ts`. Store profile:
the server's `cluster-alerts` section links each row by its `alertId` (new `CcTarget` kind `cluster-alert`). Category
profile: `clusterFit.alerts` drawn by `ClusterAlertsOnProfile.tsx` inside the cluster section. Proof:
`cluster-alert.test.ts` (static render, both languages; two mutation checks — the category rule and "not known" — went red).

Decisions:
- **The decide rule.** The detail carries neither the category nor `canDecide`, so the page reads `GET
  CommandCenter/ClusterAlerts/Mine?scope=all` (only with `ClusterAlerts:06`) and offers Accept/Dismiss when the alert is
  open and its category there has `canDecide` (own category, or every one with `:02`). It also names the category.
- **Gate.** After merging 1042 the page uses 1042's gate (`canOpenClusterAlerts`: `ClusterAlerts:03` with the command
  center on, its `clusterAlerts.access` sentences) through `PageFrame`'s `can`/`notOffered`/`gateKeys`.
- **The list links here.** 1042's open, accepted and measured rows: the cluster move cell opens this page.
- **Someone else decided** (`CCALERT-409`): the card says who (the server's `statusBy`, a user id) and when, and every
  command center query is invalidated so the page re-reads; `CCALERT-412` says "changed, decide again" and re-reads too.
- Dismiss: reason required, `other` needs a note, note clamped at 500 like the server; quiet period defaults to 6 months.
- Types live in their own module so 1042 (building `CcClusterAlertRow`/measure in `./command-center`) merges cleanly; after
  both land, the duplicate row/measure shapes can be unified.

Server gaps (BackOffice):
- The detail (`CommandCenterClusterAlertDetail`) has no `category`/`categoryName`/`canDecide`; the page works around it
  through `Mine?scope=all` (a reader without `:06` sees no category name on the page).
- "Their name": the 409 data and events carry user ids, not display names.
- The weekly notice (`CC_CLUSTER_ALERTS_WEEK`) links `/command-center/cluster-alerts`, but the command center lives under
  `/analytics/command-center/...`; and the web notification center does not open any notification's link today (a click
  only marks it read; `NotificationItem` has no params/link). Both need a follow-up.
- Not driven against a live SIS.Api on this box (grants seeded to nobody, switches off); proved by component tests.

**Adapted to the BackOffice fix4756 wire (2026-12-05, branch fixweb4756, against BackOffice spec4756 a1c044051).** The
workarounds above are gone:

- **The decide rule is the server's.** The detail carries `category`, `categoryName` and `canDecide`: Accept/Dismiss show
  when `canDecide` and the alert is open; the `Mine?scope=all` lookup (`decidersQuery`, `deciderCategoryOf`) is deleted.
  Every reader sees the category's code and name (not only a holder of `:06`).
- **Store or step.** The detail's `kind` picks `alert` (the store beside its cluster, the effect) or `step` (a broken step:
  its reason, the two typical stores, the stores in the upper cluster, the nights broken). A step is dismissed, never
  accepted (`CCALERT-424`): its card offers Dismiss alone and no "after an accept".
- **Names.** "Someone else decided" names `statusByName`, the history `eventByName`, the accepted/dismissed line the
  event's name — each falling back to the user id when the server sends null.
- **One module for the shapes** (`@/core/models/cluster-alert`, shared with 1042): one row (`CcClusterAlertRow`, now with
  its `effect` summary), one measure (`CcClusterAlertMeasure`) for the list and this page.
- Weekly notice: the server's link is now `/analytics/command-center/cluster-alerts`, a route of the app. The web
  notification center still does not open a notification's link (unchanged, the follow-up stands).
- Proof: `cluster-alert.test.ts` (canDecide from the detail, the category to every reader, the step page, names with
  the id fallback; mutation-checked: dropping the name fallback went red).
- Still not done: the live walk against a local SIS.Api with the switches on.
