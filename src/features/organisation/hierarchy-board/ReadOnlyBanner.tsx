import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'

/**
 * Under the toolbar (ticket 1001). A manager (something on the board is theirs) or a viewer sees the board read-only;
 * the editor looking at another day is told changes take that day by default.
 */
export default function ReadOnlyBanner({ readOnly, hasYours, futureDay }: { readOnly: boolean; hasYours: boolean; futureDay: string | null }) {
  const { t } = useTranslation('hierarchy-board')
  if (!readOnly && !futureDay) return null
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${readOnly ? 'border-attention-border bg-attention-050 text-attention-800' : 'border-post-border bg-post-050 text-post-800'}`}
      data-board-banner={readOnly ? (hasYours ? 'manager' : 'viewer') : 'as-of'}
    >
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {readOnly ? (
          hasYours ? (
            t('banner.manager')
          ) : (
            t('banner.viewer')
          )
        ) : (
          <>
            {t('banner.asOf')} <Ltr>{futureDay}</Ltr>
          </>
        )}
      </span>
    </div>
  )
}
