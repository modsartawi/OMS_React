---
status: done
spec: E:\Projects\BackOffice\.issues\4765-the-supply-room-of-the-command-center-service-level-what-is-owed-shortages-coming-and-inbo-spec.md
blocked-by: BackOffice 4766, 4767
---

# 1044: Command center: the supply room, service level by warehouse, region and category

Spec: BackOffice 4765, "The supply room of the command center: service level, what is owed, shortages coming and inbound, on one page".

## What to build

A new page 'Supply' in the command center. One tile per warehouse: service level by lines and by units, lines asked, lines not sent, against the 28-day figure. A bar of the reasons for lines not sent. A 13-week line of service level with a switch between chain, warehouse, region and category. A table by region and one by category, each row opening the stores behind it and each store opening its profile. Pending lines are shown apart. The data-as-of day is on the page.

## Proof

- [x] The page and its menu entry are hidden without the analytics view grant
- [x] With the supply room switch off the page says so
- [x] A night that did not run is a gap in the line, not a zero
- [x] No colour is drawn for good or poor until the limits are set
- [x] A restricted reader sees the band 'your N stores' and no warehouse tiles
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] The analytics help entry for the page exists in both languages: BackOffice 4771's `Services/SIS.Api/Help/analytics/{en,ar}/16-supply-room.md` (slug `supply-room`), quoting the final labels - page title and menu leaf "Supply" / "التوريد" (renamed by 1045)

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

- Built on t1044. The switch is learnt from the route (decision O8): a bare 404 on `GET CommandCenter/Supply` shows "The supply room is switched off"; the leaf stands on `canOpenCommandCenter`.
- Files: `src/features/analytics/command-center/SupplyPage.tsx`, `SupplyLine.tsx`, `supply-api.ts`, `supply-view.ts`, `supply.test.ts`, `__fixtures__/supply.ts`; types in `src/core/models/command-center.ts` (1045's owed, shortages, inbound and cards modelled too); route `CC_ROUTES.supply` / `supplyHref`; leaf `command-center:menu.supply`.
- 1045's sections go at the marked spot at the end of `RoomBody` in `SupplyPage.tsx`.
- The help box stays open for BackOffice 4771.
