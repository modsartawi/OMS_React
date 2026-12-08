import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { History } from 'lucide-react'
import type { StMonthAccess } from '@/core/models/store-target-months'
import { canOpenStoreTargetMonth } from '@/core/store-targets/access'
import { currencyOfRows } from '@/core/store-targets/month'
import { stCorrectionsHref } from '@/core/store-targets/routes'
import ScreenGate from '@/core/ui/ScreenGate'
import { buttonClass } from '@/core/ui/control-classes'
import { SM_KEYS, smApi } from './api'
import { ChecksSection } from './ChecksSection'
import { CompareSection } from './CompareSection'
import { DraftSummary, LoadSection } from './LoadSection'
import { MonthPicker, NS, SmFrame, useMonthAccessGate, useMonthParam, useSm } from './parts'
import { PublishSection } from './PublishSection'

/**
 * Store targets — the month (oms 1063, BackOffice spec 4974 / 4975-4977): the target owner loads the month's workbook (a
 * refused file lists its rows), reads its checks and accepts each with a note, compares it with the tills' target table and
 * last month (store by store and in total, only-different as a filter), and publishes it — or, while the server's publish
 * switch is off, reads "compare only". A reader of every store's targets reads it all. `?month=yyyy-MM`.
 */
export default function MonthPage() {
  const { t } = useSm()
  return (
    <SmFrame>
      <ScreenGate can={canOpenStoreTargetMonth} ns={NS} t={(k) => t(k)} title={t('month.title')} subtitle={t('month.subtitle')}>
        <Body />
      </ScreenGate>
    </SmFrame>
  )
}

function Body() {
  const { gate, access } = useMonthAccessGate()
  if (gate || !access) return gate
  return <Month access={access} />
}

function Month({ access }: { access: StMonthAccess }) {
  const { t, lang } = useSm()
  const [month, setMonth] = useMonthParam()
  const draft = useQuery({ queryKey: SM_KEYS.draft(month), queryFn: () => smApi.draft(month), retry: false })
  const currencies = useMemo(() => currencyOfRows(draft.data?.rows ?? []), [draft.data])
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sm-month-page={month}>
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <MonthPicker month={month} onMonth={setMonth} />
        <Link to={stCorrectionsHref({ month }, lang)} className={buttonClass('secondary', 'ms-auto')} data-sm-corrections-link="">
          <History className="h-3.5 w-3.5" aria-hidden />
          {t('month.corrections')}
        </Link>
      </div>
      {/* Keyed by the month: a refusal, a tick, a note or a publish's answer never carries to another month. */}
      <div key={month} className="flex min-w-0 flex-col gap-3">
        {access.canMaintain && <LoadSection month={month} />}
        <DraftSummary month={month} />
        {draft.data && (
          <>
            <ChecksSection month={month} canAccept={access.canMaintain} />
            <CompareSection month={month} currencies={currencies} />
          </>
        )}
        <PublishSection month={month} access={access} hasDraft={draft.isError ? false : draft.data === undefined ? undefined : !!draft.data} />
      </div>
    </div>
  )
}
