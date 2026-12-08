---
status: proving
spec: E:\Projects\BackOffice\.issues\4966-field-visits-in-the-back-office-a-supervisor-visits-a-store-on-a-phone-scores-the-checklis-spec.md
blocked-by: BackOffice 4967, 4968, 4969, 4970
---

# 1061: A field visit on a phone: start, score section by section, findings, photos, end

Spec: BackOffice 4966, "Field visits".

## What to build

Phone first. 'Start a visit' offers the visitor's stores, with today's planned ones first. The visit opens on the store's open points (close or keep), then the checklist one section per screen: each item is its wording and four large score buttons (0, 1, 3, 5); a score below 5 opens a finding box and a photo button; compulsory items are marked; a bar shows progress. Staff present, objective and notes on a last screen. 'End visit' shows what is still unanswered, then the score. Every tap is saved; a failed save is shown and retried.

## Proof

- [x] Usable with one thumb at 360 px wide with no sideways scroll
- [x] A compulsory item left unanswered is named when ending
- [x] A score below the maximum cannot be left without a finding
- [x] A lost connection shows the unsaved answers and retries
- [x] A photo is resized before upload
- [x] The visit of yesterday cannot be edited
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Built (2026-12-08, branch spec4966)

- Routes `/field-visits/visit` (Start a visit) and `/field-visits/visit/:visitId` (the visit) in `src/app/field-visits-routes.tsx`;
  feature `src/features/field-visits/visit/`; shared rules in `src/core/field-visits/` (`visit.ts`, `access.ts`, `routes.ts`, `lang.ts`)
  and wire shapes in `src/core/models/field-visits.ts`; words in `src/locales/{en,ar}/field-visits.json`.
- Menu: new **Field visits** group, leaf **Visit a store** behind `FieldVisits:01` AND `offered` by `GET FieldVisits/Access`
  (404 = switched off = no leaf; `canVisit: false` = no leaf). `FieldVisits/Access` is allowed as a data read in
  `src/app/no-access-probes.test.ts` (level, stores and the switch, not a grant).
- The visit: open points first (each closed by a 5, kept by a lower score with its finding), one screen per section with
  four 48-px score buttons, a finding box and photo button below the maximum, a progress bar, staff/objective/notes/photo
  on the last screen, **End visit** naming the compulsory items still unanswered, then the score. Every tap goes through a
  save queue (`save-queue.ts` + `use-save-queue.ts`): one change on its way at a time, newest wins, a lost connection keeps
  it and retries (2 s, 5 s, 10 s, then 30 s, and at once when back online), a `FV-*` refusal is shown in the server's words;
  answers, staff and words survive a reload (localStorage). Photos are redrawn at 1600 px longest edge as JPEG q0.8 before
  `POST FieldVisits/{id}/Photos` (`photo.ts`).

Proof — vitest: `src/core/field-visits/visit.test.ts`, `src/features/field-visits/visit/{save-queue,photo,api,i18n-keys}.test.ts`,
`src/layout/menu-field-visits.test.ts`. 360 px, one thumb, RTL, lost connection, resize and yesterday also driven in Chrome
against stubbed doors: `tools/field-visits-drive.mjs` (42/42), screenshots in `E:\Projects\spec4966-notes\shots-1061\`.

**What remains:** the walk against a local SIS.Api with the switches on (`FieldVisits:Enabled` = X, a seated supervisor
holding `FIELD_VISITS_VISITOR`), and the real-phone walk of the pilot (BackOffice 4973).

## Open points

- O1 `FieldVisits/Access` does not carry the photo limits (`Photos:MaxPerVisit`, `:MaxBytes`). The phone resizes every
  photo (1600 px JPEG, typically 0.1-0.5 MB) and leaves the count and size caps to the server; its `FV-PHOTO-*` refusal is
  shown in the server's words. Add the two limits to Access if the phone should say so before the tap.
- O2 `FieldVisits/Stores` returns store codes and the area, no store names: 'Start a visit' shows the code and area only.
- O3 Access has no `plannedToday` (4971 open point); the phone reads `GET FieldVisits/Plan?month=` (own plan) to put today's
  planned stores first. An unreadable plan only loses the ordering.
- O4 An OPEN visit of an earlier day (the midnight close has not run yet) is read only on the phone, although the server's
  `FvRules` would still take answers on it (see the 4967 review finding "an Open visit past its VisitDay"). Default taken:
  the ticket's "yesterday's visit cannot be edited".
- O5 "Close or keep" an open point = the item's score on this visit (5 closes, lower keeps, per spec decision); there is no
  separate door. A point whose item is not on the visitor's checklist (another level, a retired item) cannot be answered and
  says it stays open.
- O6 A photo is offered on an item scored below its maximum and on the visit (last screen), as the ticket says; a photo
  waiting to upload is lost on a reload (its bytes are not kept in the phone's storage), answers are not.
- O7 Scoring an item at its maximum sends an empty finding (a finding is what was wrong). The score screen says "no score"
  when nothing was answered (server's `ScorePercent` 0, 4968 review question).
- O8 The phone does not read the open points' "done" photo (`DonePhotoId`) — the store's note is shown; opening the photo
  is for 1062's desktop pages.
