---
status: open
spec: E:\Projects\BackOffice\.issues\4780-special-requests-in-the-back-office-a-store-raises-a-customer-s-request-the-stock-answer-i-spec.md
blocked-by: BackOffice 4782, 4784, 4787
---

# 1048: Special requests: the insurance list, the purchasing list and all requests

Spec: BackOffice 4780, "Special requests in the back office: a store raises a customer's request, the stock answer is automatic, and the request closes on the sale".

## What to build

Three lists. Insurance: the requests waiting for the team, oldest first, with approve, send back and refuse. Purchasing: the lines waiting for stock with the open purchase quantity and expected date, with set an expected date, code a described line, refuse. All requests: filters by state, store, item and age, overdue marked, each row opening the request. The command center's store profile shows the two counts with a link to the store's list.

## Proof

- [x] A refusal cannot be saved without a reason
- [x] A list is absent from the menu without its grant
- [x] An overdue request is marked in words, not only by colour
- [x] The counts on the store profile equal the list they link to
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-05 on oms-react branch t1048 (from spec4780 e4c6137b). All six Proof boxes are proved by vitest; `status` stays
`open` for the one thing not done: the walk against a local SIS.Api with the switches on (no built SIS.Api with an
`appsettings.json` on this box, as for 1047).

- **Pages** (feature `special-requests/requests`, beside 1047's, reusing `parts.tsx`): `/special-requests/insurance`
  (`SpecialRequestsInsurance:03`; answers with `:02`), `/special-requests/purchasing` (`SpecialRequestsPurchasing:03`; `:02`),
  `/special-requests/all` (`SpecialRequests:03`). Cards, not grids (no sideways scroll). Shared pure rules in
  `src/core/special-requests/lists.ts` (filter in the address, `srProfileLinks`, refusal/send-back/expected-day blocks,
  `waitWords`, `srBackHref`).
- **Proofs**: refusal blocked without a reason of the server's list (OTHER needs words) - `core/special-requests/lists.test.ts`;
  menu - `layout/menu-special-requests.test.ts`; overdue in words - `lists-page.test.ts` (insurance, all requests) +
  `lists.test.ts`; profile counts = linked list - `lists.test.ts` (the server's count rule vs. the link's filter) +
  `analytics/command-center/special-requests-profile.test.ts`; Arabic/RTL + locale parity - `lists-page.test.ts`,
  `i18n-keys.test.ts`.
- **Store profile link**: no `CcTarget` per feature - a generic `{ kind: 'link', href }` target; `storeSectionView` links the
  `waitingForStore` / `arrivedNotCollected` cells to all requests (`?store=&state=WaitingForStore|arrived`) for a view-all reader,
  to the store's page with the same filter for a Raise holder, no link otherwise. The store's page (1047) now reads
  `?store=&state=` and shows "Showing: ..." with "Show all the requests".
- **One request's page** opens for any list grant (the server's read admits them); its back link goes to the list the reader may
  open. The insurance/purchasing actions are on the lists only, not on the request page.
- **O5**: the planner's urgent list marks a request raised for a customer's special request ("Customer's request" badge beside
  the reason; the answer panel links to the request) from `sourceKind`/`sourceNumber`.
- **4789 (orchestrator's extra)**: on the request page a line with `stateReason = ImportedOnTheWay` offers "It has arrived" to the
  store's own reader (`POST SpecialRequests/{id}/Arrived` `{ lineId }`), the server's refusal shown in its words.
- ⚠ **Server gap**: coding a described line uses `GET SpecialRequests/Items`, which is behind the Raise grant; a purchasing-only
  user gets a refusal from the search and types the item number instead (the page says so). A purchasing-admitted search door
  would close it.
- ⚠ **Help** (BackOffice `16-supply-room.md#special-requests`, not edited here): it says "The requests themselves are on the
  pharmacy's special requests page"; the counts are now links, and a view-all reader lands on **All requests** filtered to the
  pharmacy. Suggest: "Each count opens the list of those requests: All requests for a reader of every store, the pharmacy's
  page for its own staff." Labels otherwise match (the server sends the column titles).

**Review-fix pass (t4780fixweb, 2026-12-05).** S3: one `labelOf(reason, lang)` in `core/special-requests/lang.ts` for a server
reason in the page language. The server gap above is closed (BackOffice 4784 review fix (d): `SpecialRequests/Items` admits
purchasing's Answer), and the help wording suggested above is in (BackOffice 4787 review fix (e)).
