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

- [ ] `rows map from the wire`: state, returned and undispense labels, and a blank null undispense · vitest
- [ ] `the link follows linkKind and the grant`: the undispense link, the referral link, and the tooltip without the grant · vitest
- [ ] `an empty box does not search, and the URL round-trips q/from/to` · vitest
- [ ] `i18n keys exist in en and ar` · vitest, prior art the referrals console's `i18n-keys.test.ts`
- [ ] The screen is walked against the dev SIS.Api: an authorization with a full return shows Ready and opens the undispense page on it
