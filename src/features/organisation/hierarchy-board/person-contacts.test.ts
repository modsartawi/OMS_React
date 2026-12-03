import { describe, expect, it } from 'vitest'
import type { OrgBoardPosition } from '@/core/organisation/board'
import { buildTree } from './board-tree'
import { storedEmail } from './dialog-ctx'
import { editContacts } from './dialog-form'

// Review of spec 4456 finding 4: `People/Edit` overwrites email and mobile (null and blank both clear them), and the
// People read carries neither. An edit must not send blanks for what the user never touched: it resends the stored
// email the board holds, else the Ua employee's (the source Add took them from), and the Ua phone for the mobile.

const ua = { employeeNumber: 'E1', displayName: 'Sami', email: 'ua@x.com', phone: '0500', isActive: true, inRecord: true }

describe('PersonEdit_NeverClearsWhatTheUserDidNotTouch', () => {
  it('an untouched email resends the stored one; the mobile the Ua phone', () => {
    expect(editContacts({ email: null, mobile: null }, 'stored@x.com', ua)).toEqual({ email: 'stored@x.com', mobile: '0500' })
  })

  it('with no stored email the Ua email is resent', () => {
    expect(editContacts({ email: null, mobile: null }, null, ua)).toEqual({ email: 'ua@x.com', mobile: '0500' })
  })

  it('what the user typed wins, even blank (a deliberate clear), and is trimmed', () => {
    expect(editContacts({ email: ' new@x.com ', mobile: '' }, 'stored@x.com', ua)).toEqual({ email: 'new@x.com', mobile: '' })
  })

  it('nothing known and nothing typed sends blank (the hint says so)', () => {
    expect(editContacts({ email: null, mobile: null }, null, null)).toEqual({ email: '', mobile: '' })
  })
})

const person = (personId: string, email: string) => ({ personId, employeeNumber: personId, nameEn: personId, nameAr: '', email })
const position = (p: Partial<OrgBoardPosition> & { positionId: string }): OrgBoardPosition => ({
  parentPositionId: null,
  levelCode: 'OPS_DIRECTOR',
  levelRank: 1,
  nameEn: p.positionId,
  nameAr: '',
  holder: null,
  vacant: true,
  acting: null,
  storeCount: 0,
  stores: [],
  deputies: [],
  yours: false,
  ...p,
})

describe('the stored email the board carries for a person', () => {
  const roots = buildTree([
    position({ positionId: 'A', holder: person('P1', 'p1@x.com'), vacant: false }),
    position({
      positionId: 'B',
      parentPositionId: 'A',
      levelCode: 'OPS_DISTRICT',
      levelRank: 2,
      deputies: [{ coverId: 'C', deputy: person('P2', 'p2@x.com'), allStores: true, storeCodes: [], fromDate: '2026-11-01', toDate: '2026-12-01' }],
    }),
  ])

  it('a holder or a deputy is found; someone off the board is null', () => {
    expect(storedEmail(roots, 'P1')).toBe('p1@x.com')
    expect(storedEmail(roots, 'P2')).toBe('p2@x.com')
    expect(storedEmail(roots, 'P9')).toBeNull()
  })
})
