import { Link } from 'react-router'
import type { StCorrection } from '@/core/models/store-target-months'
import { minuteOf, requestReasonName } from '@/core/store-targets/requests'
import { stRequestHref, stStoreMonthHref } from '@/core/store-targets/routes'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { Amount, FromTo, useFigureName, useSm } from './parts'

/**
 * One correction: the store, before and after (each figure it changed and the total), the reason and its note, the change
 * request it answered, who and when; a later publish that wrote the store again marks it superseded. Wraps on any width.
 */
export function CorrectionCard({
  c,
  currency,
  showStore = true,
  linkStore = true,
}: {
  c: StCorrection
  currency: string
  showStore?: boolean
  /** The store opens its month: only for a reader who may open it (the owner, view all). */
  linkStore?: boolean
}) {
  const { t, lang } = useSm()
  const figureName = useFigureName()
  return (
    <li className="flex min-w-0 flex-col gap-1 rounded-md border border-border p-2.5 text-sm" data-sm-correction={c.correctionId}>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        {showStore && !linkStore && (
          <span className="font-mono" data-sm-correction-store={c.storeCode}>
            <Ltr>{c.storeCode}</Ltr>
          </span>
        )}
        {showStore && linkStore && (
          <Link to={stStoreMonthHref({ store: c.storeCode, month: c.month }, lang)} className="font-mono text-primary hover:underline">
            <Ltr>{c.storeCode}</Ltr>
          </Link>
        )}
        <span>
          <span className="text-xs text-muted-foreground">{t('correction.total')} </span>
          <FromTo before={c.totalBefore} after={c.totalAfter} currency={currency} />
          <span className="ms-2 text-xs" data-sm-change="">
            <Amount value={c.change} currency={currency} signed />
          </span>
        </span>
        {c.superseded && <StatusBadge sev="mute">{t('correction.superseded')}</StatusBadge>}
        <span className="text-xs text-muted-foreground">
          {t('correction.version', { v: fsi(String(c.version)), before: fsi(String(c.beforeVersion)) })}
        </span>
      </div>
      {c.changes.length > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-x-4 gap-y-0.5 text-xs" data-sm-changes={c.changes.length}>
          {c.changes.map((f) => (
            <li key={f.column} className="min-w-0">
              <span className="text-muted-foreground">{figureName(f.column)} </span>
              <FromTo before={f.before} after={f.after} currency={currency} />
            </li>
          ))}
        </ul>
      )}
      <p className="min-w-0 break-words">
        <span className="text-xs text-muted-foreground">{t('correction.reason')} </span>
        <bdi>{requestReasonName({ reasonNameEn: c.reasonNameEn, reasonNameAr: c.reasonNameAr, reasonCode: c.reason }, lang)}</bdi>
        {c.note && (
          <>
            {' · '}
            <bdi>{c.note}</bdi>
          </>
        )}
      </p>
      <p className="flex min-w-0 flex-wrap gap-x-3 text-xs text-muted-foreground">
        <span>{t('correction.by', { user: fsi(c.correctedBy) })}</span>
        <Ltr>{minuteOf(c.correctedTime)}</Ltr>
        {c.requestId && (
          <Link to={stRequestHref(c.requestId, lang)} className="text-primary hover:underline" data-sm-correction-request={c.requestId}>
            {t('correction.answered')}
          </Link>
        )}
        {c.warnings.length > 0 && <span>{t('correction.warnings', { codes: fsi(c.warnings.join(', ')) })}</span>}
      </p>
    </li>
  )
}
