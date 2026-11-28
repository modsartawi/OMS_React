import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'
import { TD, TH } from '@/core/ui/sheet-table'
import { previewRows } from './preview-table'
import type { OrgPreview } from './wire'

/**
 * "What OMS will show" (ticket 1002): Store | Column | Now | After from the server's preview — Now struck through in
 * danger, After bold in success, an empty value "(blank)", "…and N more" over the cap, and the writer's exceptions.
 * Column names are the OMS `StoreArea` columns as the server names them (machine values).
 */
export default function PreviewTable({ preview }: { preview: OrgPreview }) {
  const { t } = useTranslation('hierarchy-board')
  const { rows, more, exceptions } = previewRows(preview)
  const cell = (v: string | null) => (v === null ? <span className="text-muted-foreground italic">{t('dialog.preview.blank')}</span> : <bdi>{v}</bdi>)
  return (
    <section className="flex flex-col gap-1" data-preview-table>
      <h3 className="text-xs font-semibold text-muted-foreground">{t('dialog.preview.title')}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground" data-preview-none>
          {t('dialog.preview.none')}
        </p>
      ) : (
        <div className="max-h-64 overflow-auto rounded-md border border-border">
          <table className="w-full text-xs">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                {(['store', 'column', 'now', 'after'] as const).map((c) => (
                  <th key={c} className={TH}>
                    {t(`dialog.preview.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.storeCode}:${r.column}`} className="border-b border-border/60" data-preview-row={`${r.storeCode}:${r.column}`}>
                  <td className={`${TD} font-mono`}>
                    <Ltr>{r.storeCode}</Ltr>
                  </td>
                  <td className={TD}>
                    <Ltr>{r.column}</Ltr>
                  </td>
                  <td data-preview-before="" className={`${TD} line-through text-danger-800`}>
                    {cell(r.before)}
                  </td>
                  <td data-preview-after="" className={`${TD} font-semibold text-success-800`}>
                    {cell(r.after)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {more > 0 && (
        <p className="text-xs text-muted-foreground" data-preview-more>
          {t('dialog.preview.more')} <Ltr>{more}</Ltr>
        </p>
      )}
      {exceptions.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground" data-preview-exceptions>
          {exceptions.map((e) => (
            <li key={e.storeCode}>
              <Ltr>{e.storeCode}</Ltr> <bdi>{e.exception}</bdi>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
