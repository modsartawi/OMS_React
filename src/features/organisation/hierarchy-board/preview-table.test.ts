import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import PreviewTable from './PreviewTable'
import { PREVIEW_CAP, previewRows } from './preview-table'
import { drawBoard } from './test-render'
import type { OrgPreview, OrgPreviewColumn } from './wire'

// Ticket 1002 Proof: every dialog shows "what OMS will show" from the server's `…/Preview` door (`OrgPreview`), not a
// client guess: only the changed cells, Store | Column | Now | After, an empty value as "(blank)", capped at 40 rows
// with "…and N more", "No OMS column changes" when nothing changes, and the writer's exceptions named.

const col = (column: string, before: string, after: string, changed = before !== after): OrgPreviewColumn => ({ column, before, after, changed })

const FIXTURE: OrgPreview = {
  effectiveDate: '2026-12-01T00:00:00',
  planned: true,
  writtenOn: '2026-12-01T00:00:00',
  warnings: [],
  stores: [
    {
      storeCode: 'P101',
      shape: 'Placed',
      exception: null,
      columns: [col('AreaManager', 'Huda Karim', 'Lina Saleh'), col('SeniorArea', 'Riyadh East', 'Riyadh East'), col('Deputy', '', 'Sami Nasser')],
    },
    { storeCode: 'P102', shape: 'Closed', exception: 'Closed store: the writer leaves it as it is.', columns: [col('AreaManager', 'Huda Karim', 'Huda Karim')] },
  ],
}

describe('Dialog_ShowsTheServersPreview', () => {
  it('lists only the changed cells, store by store, an empty value as null (drawn "(blank)")', () => {
    const t = previewRows(FIXTURE)
    expect(t.rows).toEqual([
      { storeCode: 'P101', column: 'AreaManager', before: 'Huda Karim', after: 'Lina Saleh' },
      { storeCode: 'P101', column: 'Deputy', before: null, after: 'Sami Nasser' },
    ])
    expect(t.more).toBe(0)
    expect(t.exceptions).toEqual([{ storeCode: 'P102', exception: 'Closed store: the writer leaves it as it is.' }])
  })

  it('trusts the server\'s changed flag rather than comparing the values itself', () => {
    const p: OrgPreview = { ...FIXTURE, stores: [{ storeCode: 'P1', shape: 'Placed', exception: null, columns: [col('X', 'a', 'a', true), col('Y', 'a', 'b', false)] }] }
    expect(previewRows(p).rows.map((r) => r.column)).toEqual(['X'])
  })

  it('caps the table at 40 rows and counts the rest', () => {
    const many: OrgPreview = {
      ...FIXTURE,
      stores: Array.from({ length: 45 }, (_, i) => ({ storeCode: `S${i}`, shape: 'Placed', exception: null, columns: [col('AreaManager', 'A', 'B')] })),
    }
    const t = previewRows(many)
    expect(PREVIEW_CAP).toBe(40)
    expect(t.rows).toHaveLength(40)
    expect(t.rows[39].storeCode).toBe('S39')
    expect(t.more).toBe(5)
  })

  it('draws the table: headers, the before struck through in danger, the after in success, "(blank)", the exception', () => {
    const html = drawBoard(createElement(PreviewTable, { preview: FIXTURE }))
    for (const h of ['Store', 'Column', 'Now', 'After']) expect(html).toContain(`>${h}<`)
    expect(html).toMatch(/<td[^>]*data-preview-before[^>]*class="[^"]*line-through[^"]*text-danger-800/)
    expect(html).toMatch(/<td[^>]*data-preview-after[^>]*class="[^"]*text-success-800/)
    expect(html).toContain('(blank)')
    expect(html).toContain('Lina Saleh')
    expect(html).not.toContain('Riyadh East') // unchanged
    expect(html).toContain('Closed store: the writer leaves it as it is.')
    expect(html).toContain('data-preview-row="P101:AreaManager"')
  })

  it('draws "…and N more" over the cap, and "No OMS column changes" when nothing changes', () => {
    const many: OrgPreview = {
      ...FIXTURE,
      stores: Array.from({ length: 43 }, (_, i) => ({ storeCode: `S${i}`, shape: 'Placed', exception: null, columns: [col('AreaManager', 'A', 'B')] })),
    }
    expect(drawBoard(createElement(PreviewTable, { preview: many }))).toMatch(/data-preview-more[^>]*>[^<]*<bdi[^>]*>3<\/bdi>/)
    const none = drawBoard(createElement(PreviewTable, { preview: { ...FIXTURE, stores: [] } }))
    expect(none).toContain('No OMS column changes.')
    expect(none).not.toContain('<table')
  })

  it('draws in Arabic too (no raw keys)', () => {
    const html = drawBoard(createElement(PreviewTable, { preview: FIXTURE }), 'ar')
    expect(html).not.toMatch(/dialog\.preview\./)
  })
})
