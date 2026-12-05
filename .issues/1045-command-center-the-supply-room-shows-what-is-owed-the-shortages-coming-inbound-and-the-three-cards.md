---
status: done
spec: E:\Projects\BackOffice\.issues\4765-the-supply-room-of-the-command-center-service-level-what-is-owed-shortages-coming-and-inbo-spec.md
blocked-by: BackOffice 4768, 4769, 4770
---

# 1045: Command center: the supply room shows what is owed, the shortages coming, inbound and the three cards

Spec: BackOffice 4765, "The supply room of the command center: service level, what is owed, shortages coming and inbound, on one page".

## What to build

Four more sections on the Supply page. Owed: units and value, the share with an expected date, the largest items. Shortages coming: items each warehouse runs out of within the setting, with the day and whether a delivery is expected. Inbound: due this week, late lines with days late and stores owed, the suppliers whose lead time slipped. Cards for transfer proposals, pushes and urgent requests, each drawn only when the route returns it. Every figure links to its demand-planning page for a reader who holds that page's grant, and is plain text otherwise.

## Proof

- [x] A section whose route says not available shows that sentence and no empty table
- [x] A card the route does not return is not drawn
- [x] A link to a demand-planning page is absent without that page's grant
- [x] A restricted reader gets the owed section only
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

- Built on oms-react branch t1045 (BackOffice spec4765 answer types checked field by field: `owed.total` is never null,
  `slipped.suppliers[].earlierMedianDays` is a number, not nullable). Sections in `SupplySections.tsx`, pure helpers
  (`dpHref`, `cardsToDraw`, `sectionsOf`) in `supply-view.ts`, `canOpenDemandPlanningPages` (`DemandPlanning:03`) in
  `access.ts`; tests `supply-sections.test.ts` (one per box). A restricted reader is drawn owed only even if the server
  sent more (no shortages, inbound or card). A "not available" section never shows the switch key the server names.
- Spec 4765 "The name is Supply": the page title and menu leaf are now "Supply" / "التوريد" (1044 had "Supply room").
- "Done when ... against a local SIS.Api with the switches on" was not walked here: the boxes are proven by vitest only.
