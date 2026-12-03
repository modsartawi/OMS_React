---
status: open
spec: BackOffice 4649
blocked-by: BackOffice 4651
---

# 1012: The insurance team searches NewPos invoices by approval, authorization or patient

From BackOffice spec 4649
(`.issues/4649-the-insurance-team-finds-every-newpos-invoice-of-an-approval-authorization-or-patient-spec.md`).

## What to build

**Route and menu.** `/insurance/invoices` is a leaf in `app/insurance-routes.tsx`, under its own slot comment, with a
menu entry in the Insurance group.

**Code layout.** The code lives in `features/insurance/invoices/` and follows the referrals console's layout:
- `access.ts`: `canViewInsuranceInvoices = InsuranceInvoiceLookup:03`. It fails closed;
- `api.ts` and `wire.ts`;
- `words.ts`;
- `locales/{en,ar}`.

The page sits behind a `ScreenGate`.

**Search form.**
- One box, labelled "Approval no., authorization ID or patient ID". It is required.
- An optional from/to. A hint under it says a patient search covers the last 90 days unless dates are set.
- The criteria live in the URL (`?q=&from=&to=`), so a link reopens the same search.

**Grid.** `GET InsuranceInvoiceLookup`, newest first, with no sideways scroll.
- Columns:
  - Store
  - Receipt no.
  - Date
  - State: Invoiced, Open at store or Voided
  - Payer
  - Claim type
  - Approval no.
  - Auth ID
  - Patient ID
  - Total
  - Returned: Not, Partly or Fully
  - Undispense: blank, Ready, Pending, Failed or Done
- A row with returns expands to list each return: receipt, store, date and amount.
- A "showing the first 500" note appears when `truncated` is set.

**The link in the Undispense column.**
- `linkKind = undispense`: holders of `Nphies:03` (`canOpenNphies`) get a link to
  `/nphies/undispense?authId=<AuthorizationId>`. Others see the state, with a tooltip: "Ask Nphies support to
  undispense <AuthorizationId>".
- `linkKind = referral`: holders of `InsuranceReferralSupport:03` get a link to `/insurance/referrals/<episodeNumber>`.
  Others see a tooltip with the episode number.

## Proof

- [x] `rows map from the wire`: state, returned and undispense labels, and a blank null undispense · vitest
- [x] `the link follows linkKind and the grant`: the undispense link, the referral link, and the tooltip without the grant · vitest
- [x] `an empty box does not search, and the URL round-trips q/from/to` · vitest
- [x] `i18n keys exist in en and ar` · vitest, prior art the referrals console's `i18n-keys.test.ts`
- [ ] The screen is walked against the dev SIS.Api: an authorization with a full return shows Ready and opens the undispense page on it

## Build notes

Built 2026-12-04 on `impl-1012`, test-first. `features/insurance/invoices/`: `access.ts` (`canViewInsuranceInvoices` =
`InsuranceInvoiceLookup:03`, added to `SCREEN_KEYS`; `canOpenReferralCase` = `InsuranceReferralSupport:03`, its own
predicate because a feature may not import the referrals feature), `api.ts`, `wire.ts`, `words.ts`, `filter.ts` (URL-held
`?q=&from=&to=`), `link.ts` (the link by `linkKind` and grant), `grid-rows.ts`, `columns.tsx`, `InsuranceInvoicesPage.tsx`;
namespace `insurance-invoices` in en and ar. Leaf `invoices` in `app/insurance-routes.tsx` and `menu-insurance.ts`.

- Tests (vitest): `wire`, `link` (mutation-checked: the undispense branch reading the referral grant turns 2 red),
  `filter`, `api`, `access`, `grid-rows`, `route`, `i18n-keys`, and `layout/menu-insurance-invoices.test.ts`. Full suite,
  typecheck and lint green.
- The grid is AG Grid. Community has no master/detail, so an expanded row's returns are one full-width row under it.
  Columns flex from minimums that sum to 924 px, so there is no sideways scroll at 1024 wide; a long ID trims with a
  tooltip there and reads whole from ~1280. A referral row has no undispense state, so its link shows as "Referral case".
- `tools/insurance-invoices-drive.mjs` drives the screen against a stub of the door (LTR and RTL, 1440 and 1024): the
  gate, the empty-box refusal, the URL, the rows, no sideways scroll and no clipped badge or header, the expansion, the
  links and hints by grant, the truncated note. 54/54.

**Review fixes (2026-12-04)**, test-first (`columns.test.ts` new; `filter.test.ts`, `i18n-keys.test.ts` extended; each red
first):
- Wire meaning (BackOffice 4651 review): `undispense` is now null on a referral row (its `linkKind = referral` stands) and
  on a sale superseded by a later completed sale under the same authorization (`linkKind = none`). The shape is unchanged,
  so the screen needed no code for it: a null badge shows nothing, and a referral still shows "Referral case".
- The Date column shows the OPENED day and time (the day the range filters on), headed "Opened" / "تاريخ الفتح"; it showed
  the completed day before.
- Search with unchanged criteria asks the door again (`isSameSearch` → `refetch()`); it was a silent no-op.
- The search hint adds "Returns made on a legacy till are not counted here." in en and ar (owner ruling: NewPos tables only).
- Full vitest 13962/13962, typecheck and lint green.

**Left:** the walk against the dev SIS.Api. The door (BackOffice 4650/4651) is on `spec4649` and not deployed, no SIS.Api
answers on :5111 here, and BackOffice 4651 notes the dev mirror has no returned insurance sale. Status stays open until
that walk is done.
