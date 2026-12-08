---
status: proving
spec: E:\Projects\BackOffice\.issues\4960-a-store-asks-the-insurance-team-to-cancel-an-insurance-invoice-in-the-back-office-the-requ-spec.md
blocked-by: BackOffice 4961, 4962, 4963, 4964
---

# 1060: Insurance invoice cancellation: the store's requests, the insurance team's list, and the figures

Spec: BackOffice 4960, "Insurance invoice cancellation requests".

## What to build

For a store user: 'New request' finds one of the store's insurance invoices by number or day, shows its payer and amount, takes a reason, a note and a file, and the store's requests with their state and age, with withdraw on a waiting one. For the insurance team: the waiting list oldest first with filters and the overdue count; a request opens to the invoice's lines, the file, whether a return exists, and the two answers. A figures page by reason, payer, store and week. A reasons page for the holder of that grant.

## Proof

- [x] A request cannot be sent without a reason, or 'other' without a note
- [x] A rejection cannot be saved without a reason
- [x] The answer buttons are absent without the grant
- [x] An overdue request is marked in words, not by colour alone
- [x] The store pages work at a till's screen width with no sideways scroll
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

- [ ] Live walk: the pages against a local SIS.Api with `InsuranceCancellation:Enabled` = X (not done here, see below)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-08 on oms-react branch spec4960 (from origin/main d82411de), against BackOffice spec4960's routes (4961-4964).
Every Proof box but the live walk is proved by vitest; `status` stays `proving` for that walk alone: there is no built SIS.Api
with the switches on (and the 4961 SQL run) on this box, as for 1047/1048.

- **Pages** (feature `src/features/insurance/cancellation/`, namespace `insurance-cancellation`, in the Insurance area):
  `/insurance/cancellation` the store's requests (01 or 03): state, invoice, payer, the insurance share with the total, age,
  due day / OVERDUE in words, withdraw on a waiting one of the reader's store; `/insurance/cancellation/new` a new request (01):
  one of the reader's stores (`Access.stores`), the invoice found by number or by day (one already waiting is said and cannot be
  picked), a REQUEST reason in the page language, a note (required for a reason that needs one), files filed on the request once
  raised (`AttachmentWeb`, owner kind / category `INSURANCE_CANCEL`, kind `CORRECTION`); `/insurance/cancellation/requests/:id`
  one request (01/02/03): lines, return exists / none / head office unread, files, events, withdraw, and the team's answer
  (execute with an optional note, reject with a REJECTION reason) only with `InsuranceCancellation:02`;
  `/insurance/cancellation/team` (02) waiting oldest first, filters payer / reason / store / only overdue, waiting and overdue
  counts; `/insurance/cancellation/figures` (01/02/03) by reason, payer, store, area, week with a date range (server default:
  the last 90 days); `/insurance/cancellation/reasons` (`InsuranceCancellationReasons:02`) both lists: rename in both
  languages, reorder, add, retire, bring back (OTHER never offers retire).
- **Menu**: four leaves in the Insurance group (`layout/menu-insurance.ts`), each on its own predicate (`access.ts`); the five
  keys added to `SCREEN_KEYS`. `InsuranceCancellation/Access` added to the allowed data reads of `no-access-probes.test.ts`
  (it carries the reader's STORES, as `SpecialRequests/Access` does).
- **Proofs**: `rules.test.ts` (request / rejection blocks, overdue words, withdraw, reasons, range), `pages.test.ts` (static
  render: buttons wait and say why, answer absent without 02, overdue in words, ?lang=ar right to left, store pages hold no
  grid / table / sideways scroll / fixed width), `i18n-keys.test.ts`, `api.test.ts`, `route.test.ts`,
  `layout/menu-insurance-cancellation.test.ts`. The 1024-px proof is the static markup check the special-requests pages use;
  no browser drive was run.
- **Code review** (built-in, medium): seven findings, all fixed - a reason row keyed by code only could carry the other list's
  OTHER into a save (now keyed by list and code); the invoice picker kept another store's results after the store changed (now
  reset per store); a team-only reader got a back link to the store's page; the invoice search was not read again after a
  raise / answer / withdrawal; retire / bring back discarded unsaved edits (now waits for Save); the figures could not be read
  again for the same range; a nameless payer's code was isolated as free text (now left to right).

## Open points (for the owner)

1. **Placement**: the pages live in the Insurance area (`/insurance/cancellation/*`), four menu leaves; the store's leaf shows
   for 01 or 03, the team's for 02, the figures for 01/02/03, the reasons for `InsuranceCancellationReasons:02`. Say if the
   store's page belongs in a store-facing group instead.
2. **No import page**: BusinessMonitor's one-time import (`POST InsuranceCancellation/Import`, grant 06) has no web page; an
   admin runs it with a tool (curl / Postman). Say if you want a page.
3. **Answer on the request page only**: the team opens a request from its list to execute or reject (the lines, file and return
   are read there); the list itself carries no answer buttons.
4. **Files** go up after the request is raised (the register keys them by the request id); a file that fails is retried from the
   request's page. Kind `CORRECTION` is used for every file (4963 O4); the picker of kinds is not offered.
5. **Figures**: the area manager sees what the server gives a Raise holder (their stores); the page adds nothing. The range is
   two dates; empty = the server's last 90 days.
6. **Arabic wording** of the pages was drafted by the implementer and waits on your read (`src/locales/ar/insurance-cancellation.json`).
