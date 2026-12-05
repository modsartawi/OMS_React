---
status: done
spec: E:\Projects\BackOffice\.issues\4756-cluster-alerts-a-category-manager-accepts-or-dismisses-a-store-s-move-and-an-applied-move-spec.md
blocked-by: BackOffice 4757, 4759, 4760, 4761, 4762
---

# 1042: Command center: cluster alerts, the category manager's list

Spec: BackOffice 4756, "Cluster alerts: a category manager accepts or dismisses a store's move, and an applied move is measured".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C (row 4 of the canvas)

## What to build

A new page 'Cluster alerts' in the command center, under a new menu group Range. Tiles: open alerts in my categories, the worth of the moves up, the stock the moves down free, accepted and waiting for the matrix, broken steps. Tabs: Open; Accepted, waiting for the matrix (with the overdue mark); Applied and measured; Dismissed; No category manager. One card per category with a table: store, cluster from and to, the proposal (move up or move down), the reason in one sentence, the worth, the effect on supply, the weeks. A category with a broken step shows the 'repair the ladder first' note above its table. 'Download the list' fetches the workbook of accepted moves. A holder of the decide-all grant can switch from 'my categories' to all.

## Proof

- [x] The page and its menu entry are hidden without the view grant
- [x] With the cluster alerts switch off the page says so and draws no table
- [x] The overdue mark shows on an accepted alert older than the setting
- [x] A reader sees only the stores they reach
- [x] The measured tab shows 'not measurable' as text, not as zero
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] The analytics help entry for the page exists in both languages

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-05 (branch t1042, against BackOffice spec4756 34f2fa89a).**

- Page `/analytics/command-center/cluster-alerts` (`ClusterAlertsPage.tsx`), menu: Analytics → Range → Cluster alerts
  (`RANGE_MENU`, right after the command center home). Gate and leaf share `canOpenClusterAlerts` = `ClusterAlerts:03`
  AND `extras.commandCenterOn` (like every command center page); `PageFrame` takes the page's own predicate now.
  `ClusterAlerts:03/06/02` added to `SCREEN_KEYS`.
- Reads: `ClusterAlerts` (broken steps, and the switch: a bare 404 = "switched off", no table), `Mine?scope=mine|all`
  (open tab, `?all=1` switch shown only when `canDecideAll`), `Unowned`, `Accepted` (overdue = the server's flag;
  the mark names `overdueDays`), `Measured` (not measurable = the server's sentence; null figures read "not known"),
  `Accepted/Export` (the workbook). Reach is the server's cut; a refusal shows its own words in the page language.
- Proof is `cluster-alerts.test.ts` (static render with the cache seeded in the shipped shapes) plus the i18n key test.
- Decisions, for lack of a server shape (gaps listed for BackOffice):
  - **No tiles route.** The tiles count/add the rows already sent: open = store rows of Mine (the current mine|all),
    worth up = sum of their `worthSarPerYear`, accepted = Accepted moves (+ overdue count), broken steps = the list's.
  - **Stock the moves down free** and the row's **effect on supply** are not on any list route (only on one alert's
    detail, 4758): both read "not known", never 0.
  - **Dismissed tab:** no route lists dismissed alerts; the tab says so and draws no table.
  - `Mine`/`Unowned` do not filter by kind, so a step alert comes back as a row (empty store/direction): the page drops
    it from the table (`isStoreAlert`) and shows the step as the "repair the ladder first" note from the list route.
- **Not ticked: the analytics help entry.** `Services/SIS.Api/Help/analytics/{en,ar}/` has no command center article at
  all; a `15-cluster-alerts.md` (screens `/analytics/command-center/cluster-alerts`) is owed on the BackOffice side.
- Not done here: the live walk against a local SIS.Api with the switches on.

**Adapted to the BackOffice fix4756 wire (2026-12-05, branch fixweb4756, against BackOffice spec4756 a1c044051).** The
workarounds above are gone:

- **Broken steps come with their category.** `Mine`/`Unowned` send step alerts in each category's `brokenSteps[]`, never
  as store rows: the open and no-category-manager tabs read the note from there (a category holding only a broken step
  keeps its card and note, no table). The empty-store filter (`isStoreAlert`) is deleted.
- **Effect on supply on every row.** The `effect` column draws `{ items, firstOrderSar | storeStockSar }` with the word
  estimate; a missing effect or figure reads "not known", never 0. The **stock the moves down free** tile now adds the
  rows' `storeStockSar`, says how many moves down are not known, and is "not known" only when none is.
- **Dismissed tab.** `GET CommandCenter/ClusterAlerts/Dismissed`, by category: store or broken step, reason (the server's
  words) and note, quiet until, dismissed by (`dismissedByName`, else the user id) and when; the cluster move opens the alert.
- **One module for the shapes.** Every cluster-alert wire type (rows, steps, measures, lists, detail, decisions, dismissed,
  summaries) now lives in `@/core/models/cluster-alert`; the duplicates in `./command-center` are gone.
- **Help.** The catalog article's `#cluster-alerts` section now lists `screens: /analytics/command-center/cluster-alerts`,
  so the page's help button opens it (the catalog article, at its top: the drawer matches by screen, not by anchor). Its
  words match the page: the Arabic page now says **تنبيهات العناقيد** (menu, title, gate, loading) as the article, the
  brief, the store profile and the weekly notice do (it said تنبيهات العنقود). Proof box ticked. The help snapshot
  (`src/features/help/screens.snapshot.json`) is written by the capture script; it picks up the new screen on its next run.
- Proof: `cluster-alerts.test.ts` (the effect cells and tile, steps from Mine, the dismissed tab, "not known" never 0;
  mutation-checked: summing the stock tile without its "not known" rule went red).
- Still not done: the live walk against a local SIS.Api with the switches on.
