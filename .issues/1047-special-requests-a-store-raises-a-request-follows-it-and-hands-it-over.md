---
status: open
spec: E:\Projects\BackOffice\.issues\4780-special-requests-in-the-back-office-a-store-raises-a-customer-s-request-the-stock-answer-i-spec.md
blocked-by: BackOffice 4781, 4785, 4786
---

# 1047: Special requests: a store raises a request, follows it and hands it over

Spec: BackOffice 4780, "Special requests in the back office: a store raises a customer's request, the stock answer is automatic, and the request closes on the sale".

## What to build

A page 'Special requests' for a store user: the store's requests by state with age, a form to raise one (customer, mobile, cash or insurance, item search, quantity, note, documents), one request's page with its lines, each line's state in words (waiting for insurance, on the way with its day, expected on a date, arrived, collected, refused with its reason), the events, and the actions the state allows: answer the insurance team, hand over with a receipt number, cancel.

## Proof

- [x] An 'arrived, call the customer' request is at the top of the list
- [x] A refused line shows its reason
- [x] The hand-over refuses a receipt that does not hold the item, with the server's message
- [x] The mobile is masked for a reader who cannot raise for that store
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] Works at a store's small screen width with no sideways scroll

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

- [ ] Live against a local SIS.Api with the switches on — not done (see Comments)

## Comments

Built on branch `t1047` (web 1047). Proof:
- Pure rules `src/core/special-requests/requests.test.ts` (list order, line words, actions, masking); doors `features/special-requests/requests/api.test.ts`;
  form/refusal `form.test.ts`; rendered pages `page.test.ts` (static markup, seeded cache: arrived first, refused reason, hand-over
  refusal in the server's words, masked mobile + no action for a view-all reader, `?lang=ar` = `dir="rtl"`, no grid / sideways
  width); locale parity `i18n-keys.test.ts`; menu `src/layout/menu-special-requests.test.ts`.
- Browser drive `tools/special-requests-drive.mjs` (stubbed envelopes, Chrome via `DRIVE_CHANNEL=chrome`): 72/72 at 1366, 768 and
  360 px, English and Arabic — list order, refused reason, hand-over refused with the server's message, masked view-all reader, and
  `scrollWidth == clientWidth` on the list, a request, the refused hand-over and the raise form.
- Mutation-checked: list order unsorted, mobile not masked client-side, refusal banner showing the page's fallback — each fails a test.

Decisions taken (deviations to review):
- Language is the page's (`?lang=en|ar`, a switch on the page, `dir` on the page root), as the command center does; the app's
  chrome stays English. The hook is in `@/core/special-requests/lang` for 1048.
- Documents picked on the raise form are filed through `AttachmentWeb/Upload` right after the raise answers (the register keys them
  by the request id, O12) and their progress shows on the request's page; kind `PRESCRIPTION` with a caption ("insurance card"…),
  since the shared panel files one kind. Not withdrawable (4782 gave the rail no withdraw reasons).
- `SpecialRequests/Access` is allow-listed in `src/app/no-access-probes.test.ts`: it answers the STORES a reader raises for (data the
  permissions answer does not carry) and its 404 is how the page learns the switch is off. The menu reads `Auth/Permissions` only.
- New nav group "Special requests" (`/special-requests/*`) after Transfers; leaf "Store's requests" on `SpecialRequests:01` or `:03`.
  `SCREEN_KEYS` also carries 1048's `SpecialRequestsInsurance:02/03` and `SpecialRequestsPurchasing:02/03`.
- Live walk not done: the int worktree's SIS.Api is not built and has no `appsettings.json` (the host config lives outside the repo
  with production secrets), so no local SIS.Api with `SpecialRequests:Enabled` could be started from it in this run. Status stays open
  for that walk.

**Review-fix pass (t4780fixweb, 2026-12-05).** R5: the raise form's note and the store's answer box say "no customer name or
number here" (en + ar, `noCustomerInText`) - notes are not masked by the server (BackOffice 4781's Comments name the limit).
R6: new page **Stock not collected** (`/special-requests/not-collected`, `NotCollectedPage.tsx`) from
`GET SpecialRequests/NotCollected`: each line with the units that came, the warehouse to return it to, its days and its request;
a store user reads their stores, a view-all reader every store; window 30 / 90 / 366 days. Menu leaf under Special requests on
`SpecialRequests:01` or `:03` (a list grant alone does not show it); en + ar; tests `not-collected-page.test.ts`, menu, api.
S1: the hand-over's line option isolates its code · name pair once (`fsi(formatPair(...))`).
