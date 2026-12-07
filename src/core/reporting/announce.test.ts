import { afterEach, describe, expect, it, vi } from 'vitest'
import i18next from 'i18next'
import en from '@/locales/en/my-reports.json'
import { notify } from '@/core/services/notify'
import { stripIsolates } from '@/core/util/bidi'
import { announceFinished } from './announce'
import { job } from './test-fixtures'

// Ticket 4831: a run the shell saw finish raises a toast with Open; a finished report joins the unopened count.

afterEach(() => vi.restoreAllMocks())

const i18n = i18next.createInstance()
void i18n.init({ lng: 'en', ns: ['my-reports'], resources: { en: { 'my-reports': en } }, interpolation: { escapeValue: false }, initAsync: false })
const t = i18n.getFixedT('en', 'my-reports')

describe('a finished run', () => {
  it('raises a toast with Open, and its Open goes to the viewer (a report) or the list (an export)', () => {
    const toast = vi.spyOn(notify, 'withAction').mockImplementation(() => {})
    const open = vi.fn()
    const before = [
      job({ jobId: 'R1', status: 'Running', title: 'POS-SAP compare' }),
      job({ jobId: 'X1', kind: 'Export', reportKey: 'Deposits', title: 'Deposits', status: 'Waiting' }),
      job({ jobId: 'R2', status: 'Waiting' }),
    ]
    const after = [
      job({ jobId: 'R1', title: 'POS-SAP compare' }),
      job({ jobId: 'X1', kind: 'Export', reportKey: 'Deposits', title: 'Deposits' }),
      job({ jobId: 'R2', status: 'Failed' }),
    ]

    const unopened = announceFinished(before, after, t, open)

    expect(unopened).toEqual(['R1', 'X1'])
    expect(toast.mock.calls.map((c) => [c[0], stripIsolates(c[1])])).toEqual([
      ['success', 'POS-SAP compare is ready'],
      ['success', 'Deposits is ready'],
      ['error', 'Audit: Cash & Bank failed'],
    ])
    expect(toast.mock.calls[0][3].label).toBe('Open')
    toast.mock.calls[0][3].onClick()
    toast.mock.calls[1][3].onClick()
    toast.mock.calls[2][3].onClick()
    expect(open.mock.calls).toEqual([['/reporting/runs/R1'], ['/reporting/runs'], ['/reporting/runs']])
  })

  it('nothing on the first read, nor when nothing changed', () => {
    const toast = vi.spyOn(notify, 'withAction').mockImplementation(() => {})
    expect(announceFinished(undefined, [job()], t, vi.fn())).toEqual([])
    expect(announceFinished([job()], [job()], t, vi.fn())).toEqual([])
    expect(toast).not.toHaveBeenCalled()
  })

  it('a Display the page already showed in place raises nothing and stays opened (4832)', () => {
    const toast = vi.spyOn(notify, 'withAction').mockImplementation(() => {})
    const before = [job({ jobId: 'D1', status: 'Running', startedAs: 'Display' }), job({ jobId: 'R1', status: 'Running' })]
    const after = [job({ jobId: 'D1', startedAs: 'Display' }), job({ jobId: 'R1' })]

    expect(announceFinished(before, after, t, vi.fn(), ['D1'])).toEqual(['R1'])
    expect(toast).toHaveBeenCalledTimes(1)
  })
})
