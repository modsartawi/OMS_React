/**
 * Ticket 1012 (BackOffice spec 4649) — the grid's date is the day the invoice was OPENED: the day the search's range
 * filters on (`PosTransactionHeader.OpenedAt`), so a row never shows a day outside the range it was found by.
 */
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ICellRendererParams } from 'ag-grid-community'
import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/insurance-invoices.json'
import { localeAt } from '@/core/test/locale'
import { buildInvoiceColumns } from './columns'
import type { GridRow } from './grid-rows'
import { readPage } from './wire'

const t = ((key: string) => key) as unknown as TFunction

describe('the date column', () => {
  it('shows the opened day, with the opened time in its tooltip, even when the invoice completed on a later day', () => {
    const invoice = { ...readPage({ rows: [{}] }).rows[0], openedAt: '2026-11-03T09:15:00', completedAt: '2026-11-05T10:20:00' }
    const data: GridRow = { kind: 'invoice', id: 'S1', invoice, expandable: false, expanded: false }
    const date = buildInvoiceColumns(t, () => {}, () => null).find((c) => c.colId === 'date')!
    const html = renderToStaticMarkup(date.cellRenderer({ data } as ICellRendererParams<GridRow>) as ReactElement)
    expect(html).toContain('2026-11-03')
    expect(html).toContain('09:15')
    expect(html).not.toContain('2026-11-05')
  })

  it('is headed as the opened date', () => {
    expect(localeAt(en, 'col.date')).toBe('Opened')
  })
})
