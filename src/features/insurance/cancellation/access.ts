/**
 * Insurance invoice cancellation's grants (BackOffice spec 4960, `Seed-InsuranceCancellation-Authorization.sql`), read off
 * the ONE permissions answer (oms 914): `InsuranceCancellation:01` raises and withdraws for the reader's stores,
 * `:02` is the insurance team (its list and the answer), `:03` reads every store's; `InsuranceCancellationReasons:02`
 * maintains the two reason lists. Apart from `./api` so the menu, which imports it eagerly, costs the main bundle only this.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing. For drawing only: every door checks again, and the
 * server's switch (`InsuranceCancellation:Enabled`) answers 404 when off.
 */
import type { Permissions } from '@/core/permissions'

/** `InsuranceCancellation:01` — raise a request for one of the reader's stores, withdraw it before an answer. */
export const canRaiseCancellation = (p: Permissions): boolean => p.has('InsuranceCancellation:01')

/** `InsuranceCancellation:02` — the insurance team: every store's waiting requests, executed or rejected. */
export const canAnswerCancellation = (p: Permissions): boolean => p.has('InsuranceCancellation:02')

/** `InsuranceCancellation:03` — read every store's requests; never raises or answers. */
export const canViewAllCancellation = (p: Permissions): boolean => p.has('InsuranceCancellation:03')

/** The store's page (its requests): Raise or view all. */
export const canOpenStoreCancellation = (p: Permissions): boolean => canRaiseCancellation(p) || canViewAllCancellation(p)

/** One request's page and the figures: any of the three (the doors admit each; the figures cut to the reader's stores). */
export const canReadCancellation = (p: Permissions): boolean => canOpenStoreCancellation(p) || canAnswerCancellation(p)

/** `InsuranceCancellationReasons:02` — add, rename, reorder, retire and bring back reasons. */
export const canMaintainCancellationReasons = (p: Permissions): boolean => p.has('InsuranceCancellationReasons:02')
