import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import type { StMonthAccess } from '@/core/models/store-target-months'
import { canOpenStoreTargetRequests } from '@/core/store-targets/access'
import Chip from '@/core/ui/Chip'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { SM_KEYS, smApi } from './api'
import { CorrectionCard } from './CorrectionCard'
import { Amount, Failed, MonthPicker, NS, SmFrame, Spinner, useMonthAccessGate, useMonthParam, useSm } from './parts'

/**
 * Store targets — a month's corrections by area (oms 1063, BackOffice 4977): each area's corrections with before and after
 * and its change in the total (superseded ones listed, not counted), as far as the reader reaches (an area manager their
 * stores; the owner and view-all every store); for them, the chain's total as published and as it stands. `?month=&area=`.
 * No currency is sent per correction: an amount draws at three decimals only where it carries a third (open point).
 */
export default function CorrectionsPage() {
  const { t } = useSm()
  return (
    <SmFrame>
      <ScreenGate can={canOpenStoreTargetRequests} ns={NS} t={(k) => t(k)} title={t('corrections.title')} subtitle={t('corrections.subtitle')}>
        <Body />
      </ScreenGate>
    </SmFrame>
  )
}

function Body() {
  const { gate, access } = useMonthAccessGate()
  if (gate || !access) return gate
  return <Corrections access={access} />
}

function Corrections({ access }: { access: StMonthAccess }) {
  const { t } = useSm()
  const [month, setMonth] = useMonthParam()
  const [params, setParams] = useSearchParams()
  const area = params.get('area') ?? ''
  const pickArea = (next: string) => {
    const q = new URLSearchParams(params)
    if (next) q.set('area', next)
    else q.delete('area')
    setParams(q, { replace: true })
  }
  const all = useQuery({ queryKey: SM_KEYS.corrections(month, ''), queryFn: () => smApi.corrections(month, ''), retry: false })
  const areas = all.data?.areas ?? []
  const shown = area ? areas.filter((a) => a.area === area) : areas
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sm-corrections-page={month}>
      <MonthPicker month={month} onMonth={setMonth} />
      {(access.canMaintain || access.canViewAll) && <Totals month={month} />}
      {all.isError && <Failed error={all.error} />}
      {!all.data && !all.isError && <Spinner />}
      {all.data && (
        <>
          <p className="text-sm" data-sm-corrections-count={all.data.corrections}>
            {t('corrections.count', { n: fsi(String(all.data.corrections)) })} <Amount value={all.data.change} currency="" signed />
          </p>
          {areas.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('corrections.pickArea')}>
              <Chip on={!area} onClick={() => pickArea('')} data-sm-area-chip="">
                {t('corrections.allAreas')}
              </Chip>
              {areas.map((a) => (
                <Chip key={a.area} on={area === a.area} onClick={() => pickArea(a.area)} data-sm-area-chip={a.area}>
                  {a.area ? fsi(a.area) : t('corrections.noArea')}
                </Chip>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sm-corrections-empty="">
              {t('corrections.empty')}
            </p>
          ) : (
            shown.map((a) => (
              <section key={a.area} className="flex min-w-0 flex-col gap-1.5" data-sm-area={a.area}>
                <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm font-semibold">
                  <bdi>{a.area || t('corrections.noArea')}</bdi>
                  <span className="text-xs font-normal text-muted-foreground">{t('corrections.areaCount', { n: fsi(String(a.corrections.length)) })}</span>
                  <Amount value={a.change} currency="" signed />
                </h2>
                <ul className="flex min-w-0 flex-col gap-1.5">
                  {a.corrections.map((c) => (
                    <CorrectionCard key={c.correctionId} c={c} currency="" linkStore={access.canMaintain || access.canViewAll} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  )
}

/** The chain's total of the month as published and as it stands (the owner's and view-all's read). */
function Totals({ month }: { month: string }) {
  const { t } = useSm()
  const totals = useQuery({ queryKey: SM_KEYS.totals(month), queryFn: () => smApi.totals(month), retry: false })
  if (totals.isError) return <Failed error={totals.error} />
  if (!totals.data) return <Spinner />
  const x = totals.data
  return (
    <dl className="flex min-w-0 flex-wrap gap-x-6 gap-y-1 rounded-md border border-border p-2.5 text-sm" data-sm-totals="">
      <div>
        <dt className="text-xs text-muted-foreground">{t('totals.published')}</dt>
        <dd>
          <Amount value={x.published} currency="" />
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">{t('totals.now')}</dt>
        <dd>
          <Amount value={x.now} currency="" />
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">{t('totals.change')}</dt>
        <dd>
          <Amount value={x.change} currency="" signed />
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">{t('totals.stores')}</dt>
        <dd>{t('totals.storesValue', { n: fsi(String(x.stores)), corrected: fsi(String(x.storesCorrected)) })}</dd>
      </div>
      {x.tableTotal !== null && (
        <div>
          <dt className="text-xs text-muted-foreground">{t('totals.table')}</dt>
          <dd>
            <Amount value={x.tableTotal} currency="" />
          </dd>
        </div>
      )}
    </dl>
  )
}
