/**
 * Ticket 1012 (BackOffice spec 4649) — the Undispense column's link follows the server's `linkKind` and the reader's grant:
 * a live link only for a holder of the page it opens (`Nphies:03` for the undispense page, `InsuranceReferralSupport:03`
 * for a referral case); everyone else gets the hint naming what to ask for, never a link that refuses them.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { finishLink } from './link'
import type { InvoiceRow } from './wire'
import { readPage } from './wire'

const holding = (...screens: string[]) => permissionsOf({ screens })
const row = (change: Partial<InvoiceRow>): InvoiceRow => ({ ...readPage({ rows: [{}] }).rows[0], authorizationId: 'AUTH 7', approvalNumber: 'REF-292', ...change })

describe('the link follows linkKind and the grant', () => {
  it('undispense: a holder of Nphies:03 gets the undispense page opened on the authorization, escaped', () => {
    expect(finishLink(row({ linkKind: 'undispense' }), holding('Nphies:03'))).toEqual({ to: '/nphies/undispense?authId=AUTH%207' })
  })

  it('undispense without Nphies:03: the hint names the authorization to pass to Nphies support', () => {
    expect(finishLink(row({ linkKind: 'undispense' }), holding('InsuranceReferralSupport:03', 'NphiesUndispense:03'))).toEqual({ hint: 'undispense', value: 'AUTH 7' })
  })

  it('referral: a holder of InsuranceReferralSupport:03 gets the episode’s case, escaped', () => {
    expect(finishLink(row({ linkKind: 'referral', episodeNumber: 'REF 292' }), holding('InsuranceReferralSupport:03'))).toEqual({ to: '/insurance/referrals/REF%20292' })
  })

  it('referral without the grant: the hint carries the episode number, even for a Nphies holder', () => {
    expect(finishLink(row({ linkKind: 'referral', episodeNumber: 'REF-292' }), holding('Nphies:03', 'InsuranceReferralSupport:06'))).toEqual({ hint: 'referral', value: 'REF-292' })
  })

  it('none draws nothing, whatever the grants', () => {
    expect(finishLink(row({ linkKind: 'none' }), holding('Nphies:03', 'InsuranceReferralSupport:03'))).toBeNull()
  })

  it('a link with nothing to open draws nothing: no authorization, no episode', () => {
    expect(finishLink(row({ linkKind: 'undispense', authorizationId: ' ' }), holding('Nphies:03'))).toBeNull()
    expect(finishLink(row({ linkKind: 'referral', episodeNumber: null }), holding('InsuranceReferralSupport:03'))).toBeNull()
  })

  it('fails closed: a pending or failed permissions answer gives the hint, never the link', () => {
    for (const p of [permissionsFromQuery({ isPending: true, isError: false, data: undefined }), permissionsFromQuery({ isPending: false, isError: true, data: undefined })]) {
      expect(finishLink(row({ linkKind: 'undispense' }), p)).toEqual({ hint: 'undispense', value: 'AUTH 7' })
    }
  })
})
