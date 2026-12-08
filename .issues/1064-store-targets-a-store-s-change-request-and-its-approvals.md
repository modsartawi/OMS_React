---
status: proving
spec: E:\Projects\BackOffice\.issues\4974-store-targets-in-the-back-office-the-month-s-targets-are-loaded-compared-and-published-to-spec.md
blocked-by: BackOffice 4978
---

# 1064: Store targets: a store's change request and its approvals

Spec: BackOffice 4974, "Store targets".

## What to build

For a store: 'Ask for a change' with month, period, reason, note and file, and the store's requests with where each stands and who has it. For a supervisor and an area manager: the requests waiting for them, each to approve or refuse with a note. For the target owner: the approved requests, each to answer with a correction or to decline with a reason; and the reasons list with 'needs a file'.

## Proof

- [x] A reason that needs a file refuses the request without one, in words
- [x] The approve buttons are absent for a store outside the reader's reach
- [x] A request shows its steps with who and when
- [x] A refused request shows the refusal's note to the store
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Built

Branch `spec4974` (oms-react). Proofs are vitest, static markup with the server's shapes seeded (no RTL, per the repo's spec 083 ruling).
The live walk against a local SIS.Api with `StoreTargets:Enabled=X` could not run on the build box: **status proving** until it does.

- **Area** `/store-targets/*` (new nav group "Store targets", after Special requests): `src/app/store-targets-routes.tsx`,
  `src/layout/menu-store-targets.ts`. Leaves: `requests` (Raise / Approve / View / `StoreTargets:03|02`), `requests/new`
  (`StoreTargetRequests:01`), `requests/:id`, `approvals` (`StoreTargetRequests:02`), `answers` + `reasons` (`StoreTargets:02`).
- **Core** `src/core/store-targets/`: `access.ts` (predicates), `routes.ts` (paths, `?lang=`, the 1063 correction hook),
  `lang.ts` (`useStLang`), `requests.ts` (steps with who/when, where it stands, the closing note, `offeredActions`, the ask form's
  block, note/reason blocks); wire types `src/core/models/store-targets.ts`. `SCREEN_KEYS` += `StoreTargets:02|03`,
  `StoreTargetRequests:01|02|03`.
- **Feature** `src/features/store-targets/requests/`: `api.ts` (every `StoreTargetRequests*` door + the file upload on the request),
  `parts.tsx` (frame, gate, badges, `Steps`, `ClosingNote`, `DecisionForm`, `AnswerForm`, `RequestCard`), pages
  `StoreTargetRequestsPage`, `AskChangePage`, `RequestPage`, `ApprovalsPage`, `AnswersPage`, `ReasonsPage`. Namespace `store-targets`
  (en + ar). `no-access-probes` allows `StoreTargetRequests/Access` (the stores the reader reaches).
- **Ask** = three doors in one send: raise the draft, file each picked file (`AttachmentWeb/Upload`, `STORE_TARGET_REQ`,
  `SUPPORTING_DOCUMENT`), submit. A reason that needs a file blocks the send in words before anything goes; should a file or the
  submit be refused, the draft is kept and its page shows "Send this draft" with the file panel and the same check.
- **Code review** (high, since origin/main): fixed the stranded-draft case (no file grant), the sent step read "Approved",
  the decision banner showing a stale refusal, the Latin comma in Arabic name lists, the cards' generic screen-reader label.
- **Approve buttons** drawn only when the server's `awaitsMe`, the Approve grant AND the store in `Access.stores` all hold.

## Open points

1. **Answer with a correction (web 1063).** The owner's answer card says the correction opens from the month page "not available
   yet". The hook: `ST_CORRECTION_PATH` / `stCorrectionHref({store, month, requestId})` / `ST_CORRECTION_PAGE_BUILT` in
   `src/core/store-targets/routes.ts`. 1063 mounts its correction page there (reading `?store=&month=&request=`, sending
   `requestId` in 4977's correction body) and flips the flag. [Not linked until then.]
2. **Level names.** `OPS_SENIOR` is worded "Area manager" / "مدير المنطقة" (BackOffice 4978 open point 1 keeps OPS_SENIOR as the
   default second step); `OPS_DISTRICT` is "District manager" / "مدير القطاع". Owner to confirm the words with the level.
3. **People are shown by name, the deciders by user id.** The server's events carry the actor's user id only (`by`), so a decided
   step reads "by 5001"; who has a waiting step comes with names. [As sent.]
4. **A refused list row does not say at which step** (the server zeroes `stepNo` on refusal and the list sends no events); the
   request's own page does.
5. **Months offered when asking**: last month, this month and the two ahead. [Default; the server only checks the format.]
6. **The 500-row cap** (BackOffice `StoreTargetRequestService.MaxList`, newest first): the owner's answers list reverses it to
   oldest first, and the store list's open/closed tabs cut it in the browser, so past 500 requests the oldest drop off. A month's
   volume stays far below it. [Left as is; a server sort/paging is BackOffice's if it grows, as 4978 open point 11 says.]
7. **No file grant or no File Server**: the ask offers no file and refuses a reason that needs one in words, before any draft.
8. **Live walk** against a local SIS.Api with the switch on, and a look at a real till width in Arabic: not run here.

