---
status: proving
spec: E:\Projects\BackOffice\.issues\4966-field-visits-in-the-back-office-a-supervisor-visits-a-store-on-a-phone-scores-the-checklis-spec.md
blocked-by: BackOffice 4968, 4970, 4971, 4972
---

# 1062: Field visits on a desktop: the plan, open points, scores, and the checklist

Spec: BackOffice 4966, "Field visits".

## What to build

A month plan as a calendar per visitor with copy from last month, and planned against done. A store's page: its visits, scores over time and open points, with 'done by the store'. An area's page: scores by store and section, open points by age, stores not visited. The checklist master for the holder of that grant, with its versions. The command center's store profile shows the last visit, its score and the open points.

## Proof

- [x] A plan day shows planned, visited and unplanned in words as well as colour
- [x] The checklist page shows which version a change made
- [x] The profile's card is absent when the route does not return it
- [x] The store's page works at a till's screen width
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Built (2026-12-08, branch spec4966)

- Routes in `src/app/field-visits-routes.tsx`: `/field-visits/plan` (month plan), `/field-visits/area` (scores, open points by
  age, stores not visited), `/field-visits/store/:store?` (a store's page; no store = a code picker), `/field-visits/visits/:visitId`
  (one visit read on a desktop), `/field-visits/checklist` (the master and its versions). Feature `src/features/field-visits/desk/`;
  paths and the store-profile link in `src/core/field-visits/routes.ts`; grants (`FieldVisits:03`, `FieldVisitsChecklist:02`),
  menu offers and the shared `useFvAccess` in `src/core/field-visits/access.ts`; wire shapes in `src/core/models/field-visits.ts`;
  the photo resize moved from 1061's feature to `src/core/field-visits/photo.ts` (the store's "done" photo uses it too); words in
  the shared `field-visits` locale files.
- Menu: Visit plan (`FieldVisits:01` or `:03`), Scores and open points and A store's visits (`:03`), Visit checklist
  (`FieldVisitsChecklist:02`), each also `offered` by `FieldVisits/Access` (404 = switched off = no leaf).
- The plan: a calendar (Sunday first) from `Plan/Done`; each store on a day carries a badge whose WORD says planned and visited,
  planned and not visited, planned (still ahead) or visited and not planned, beside its colour; the month in numbers; copy the
  month before (what the copy left out, with why in words); plan one of my stores on a day; other work (activities) with hours;
  planned against done for each visitor the reader reads (pick one to see their month). Only one's own month changes.
- A store: the card (last visit, score, level, ended by, open points, oldest), its open points as cards with "mark done by the
  store" (note and/or photo, resized, uploaded to `OpenPoints/{id}/Photo`, then `Done`), the store's done photo opened through
  `AttachmentWeb/{id}/Content`, scores by month and the visits (newest first, each opens the read page).
- The checklist: every change sends ONE `Changes` call with only what changed (an add sends everything); the version it made is
  named at the top and marked "Made by your change" in the versions list (`?made=`); old versions open read only; CSV import.
- The command center store profile's `field-visits` card is the server's section, drawn generically: absent when the route
  does not return it; its open points and last visit link to the store's page for a `FieldVisits:03` reader.
- Fix carried into 1061: photo `clientRequestId` minted by `mintRequestId` (`crypto.randomUUID` is undefined on plain http).

Proof - vitest: `src/features/field-visits/desk/{plan,checklist,api,pages,i18n-keys}.test.ts`,
`src/features/analytics/command-center/field-visits-profile.test.ts`, `src/layout/menu-field-visits.test.ts`; typecheck and
all lint gates clean; full suite 1298 files / 15836 tests green. Chrome drive against stubbed doors at 1366 and 1024 px, English
and Arabic: `tools/field-visits-desk-drive.mjs` (64/64: menu on/off, plan words and four colours, checklist "made version 4",
no sideways scroll on every page at 1024 px, right to left, no raw key, no page error); screenshots in
`E:\Projects\spec4966-notes\shots-1062\`.

**What remains:** the walk against a local SIS.Api with the switches on (`FieldVisits:Enabled` = X; a supervisor holding
`FIELD_VISITS_VISITOR`, an area manager holding `FIELD_VISITS_VIEW`, a maintainer holding `FIELD_VISITS_CHECKLIST`).

## Open points

- O1 People are shown by user id (`sup1`): Plan/Visitors, Plan/Done, Scores by visitor and the visits carry no name. Add a
  display name to those reads if the area managers want names.
- O2 `FieldVisits/Access` does not say who the caller is, so "my plan" is `visitor=''`; a reader who picks their own id from the
  visitors list reads it as another's (read only). Harmless; an `userId` on Access would fix it.
- O3 The area filter is free text (the district's id or English name, as the server takes it): no door lists the areas a
  reader reads. A list door would make it a picker.
- O4 Stores are shown by code only (no store names on any FV read), as on the phone (1061 O2).
- O5 HR's averages (`FieldVisitsHr/Averages`, its own grant) have no page: the ticket does not ask for one and the spec gives HR
  a read, not a screen. The scores page reads by store and by visitor for View holders.
- O6 The store profile card shows the visitor's level as the server's code (`SUPERVISOR`): the card is drawn generically from the
  server's section; worded levels would need the server to send words (as other sections do) or a profile-specific mapping.
- O7 Before any checklist version exists only an import can make one (the server refuses a change with no base version,
  `FV-CL-STALE`); the page offers only the import then.
- O8 An activity can be added only for a day already lived (server `FV-ACT-DAY`) and a plan row only from today on: the date
  fields are bounded so, and the server's refusal is shown in its words otherwise.
- O9 `/field-visits` still opens the phone's 'Start a visit' (1061's index); a View-only reader lands on its denial and uses the
  menu. Pointing the index at the plan is a one-line change if wanted.
