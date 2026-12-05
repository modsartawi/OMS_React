---
status: open
spec: E:\Projects\BackOffice\.issues\4756-cluster-alerts-a-category-manager-accepts-or-dismisses-a-store-s-move-and-an-applied-move-spec.md
blocked-by: BackOffice 4757, 4759, 4760, 4761, 4762
---

# 1042: Command center: cluster alerts, the category manager's list

Spec: BackOffice 4756, "Cluster alerts: a category manager accepts or dismisses a store's move, and an applied move is measured".

Prototype of the screen (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C (row 4 of the canvas)

## What to build

A new page 'Cluster alerts' in the command center, under a new menu group Range. Tiles: open alerts in my categories, the worth of the moves up, the stock the moves down free, accepted and waiting for the matrix, broken steps. Tabs: Open; Accepted, waiting for the matrix (with the overdue mark); Applied and measured; Dismissed; No category manager. One card per category with a table: store, cluster from and to, the proposal (move up or move down), the reason in one sentence, the worth, the effect on supply, the weeks. A category with a broken step shows the 'repair the ladder first' note above its table. 'Download the list' fetches the workbook of accepted moves. A holder of the decide-all grant can switch from 'my categories' to all.

## Proof

- [ ] The page and its menu entry are hidden without the view grant
- [ ] With the cluster alerts switch off the page says so and draws no table
- [ ] The overdue mark shows on an accepted alert older than the setting
- [ ] A reader sees only the stores they reach
- [ ] The measured tab shows 'not measurable' as text, not as zero
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label
- [ ] The analytics help entry for the page exists in both languages

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
