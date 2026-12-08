import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useSearchParams } from 'react-router'
import { PencilLine } from 'lucide-react'
import { ST_AMOUNT_COLUMNS, ST_CURRENCY_COLUMN, type StMonthAccess, type StStoreMonth } from '@/core/models/store-target-months'
import { canOpenStoreTargetMonth } from '@/core/store-targets/access'
import { minuteOf } from '@/core/store-targets/requests'
import { ST_CORRECTION_PATH } from '@/core/store-targets/routes'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { SM_KEYS, smApi } from './api'
import { CorrectionCard } from './CorrectionCard'
import { CorrectionForm } from './CorrectionForm'
import { Amount, Failed, MonthPicker, NS, SmFrame, Spinner, useFigureName, useMonthAccessGate, useMonthParam, useSm } from './parts'

/**
 * Store targets — a store's month (oms 1063, BackOffice 4977): what it holds now, every version written (the row found, the
 * publish, each correction) with who and when, its corrections with before and after, and — for the target owner — "correct"
 * with a reason. Mounted twice: `/store-targets/store?month=&store=` reads it; `/store-targets/correct?store=&month=&request=`
 * (web 1064's "Answer with a correction") opens the correction at once, answering the request.
 */
export default function StoreMonthPage() {
  const { t } = useSm()
  return (
    <SmFrame>
      <ScreenGate can={canOpenStoreTargetMonth} ns={NS} t={(k) => t(k)} title={t('store.title')} subtitle={t('store.subtitle')}>
        <Body />
      </ScreenGate>
    </SmFrame>
  )
}

function Body() {
  const { gate, access } = useMonthAccessGate()
  if (gate || !access) return gate
  return <StoreMonth access={access} />
}

function StoreMonth({ access }: { access: StMonthAccess }) {
  const { t } = useSm()
  const [params, setParams] = useSearchParams()
  // The change request a correction answers is one store's one month: another month or store drops it.
  const [month, setMonth] = useMonthParam(['request'])
  const store = (params.get('store') ?? '').trim().toUpperCase()
  const [typed, setTyped] = useState(store)
  const open = () => {
    const next = typed.trim().toUpperCase()
    if (!next) return
    const q = new URLSearchParams(params)
    if (next !== store) q.delete('request')
    q.set('store', next)
    setParams(q, { replace: true })
  }
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sm-store-page={store}>
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <MonthPicker month={month} onMonth={setMonth} />
        <Field label={t('store.pick')} className="min-w-0">
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && open()}
            dir="ltr"
            className="w-36 max-w-full font-mono"
            data-sm-store-input=""
          />
        </Field>
        <Button variant="secondary" onClick={open} disabled={!typed.trim()} data-sm-store-open="">
          {t('store.open')}
        </Button>
      </div>
      {store ? (
        <StoreBody key={`${month}:${store}`} month={month} store={store} access={access} />
      ) : (
        <p className="text-sm text-muted-foreground" data-sm-no-store="">
          {t('store.none')}
        </p>
      )}
    </div>
  )
}

const KIND_SEV: Record<string, Severity> = { FOUND: 'mute', PUBLISH: 'go', CORRECT: 'warn' }

function StoreBody({ month, store, access }: { month: string; store: string; access: StMonthAccess }) {
  const { t } = useSm()
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const requestId = (params.get('request') ?? '').trim()
  const [correcting, setCorrecting] = useState(pathname === ST_CORRECTION_PATH || !!requestId)
  const one = useQuery({ queryKey: SM_KEYS.store(month, store), queryFn: () => smApi.storeMonth(month, store), retry: false })
  if (one.isError) return <Failed error={one.error} />
  if (!one.data) return <Spinner />
  const s = one.data
  const currency = typeof s.current[ST_CURRENCY_COLUMN] === 'string' ? (s.current[ST_CURRENCY_COLUMN] as string) : ''
  const hasTarget = Object.keys(s.current).length > 0
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sm-store={s.storeCode}>
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm">
        <span className="font-mono font-semibold">
          <Ltr>{s.storeCode}</Ltr>
        </span>
        {s.area && <span>{t('store.area', { area: fsi(s.area) })}</span>}
        {currency && <span className="text-xs text-muted-foreground">{t('store.currency', { currency: fsi(currency) })}</span>}
      </p>
      {hasTarget ? <Figures s={s} currency={currency} /> : <p className="text-sm text-muted-foreground" data-sm-no-target="">{t('store.noTarget')}</p>}
      {access.canMaintain &&
        hasTarget &&
        (!access.canPublish ? (
          <p className="rounded-md border border-border p-2.5 text-sm" data-sm-compare-only="">
            {t('correct.compareOnly')}
          </p>
        ) : correcting ? (
          <CorrectionForm month={month} store={s.storeCode} current={s.current} currency={currency} requestId={requestId} />
        ) : (
          <div>
            <Button onClick={() => setCorrecting(true)} data-sm-correct-open="">
              <PencilLine className="h-3.5 w-3.5" aria-hidden />
              {t('correct.open')}
            </Button>
          </div>
        ))}
      <section className="flex min-w-0 flex-col gap-2" data-sm-store-corrections={s.corrections.length}>
        <h2 className="text-sm font-semibold">{t('store.corrections')}</h2>
        {s.corrections.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('store.noCorrections')}</p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-1.5">
            {s.corrections.map((c) => (
              <CorrectionCard key={c.correctionId} c={c} currency={currency} showStore={false} />
            ))}
          </ul>
        )}
      </section>
      <section className="flex min-w-0 flex-col gap-2" data-sm-versions={s.versions.length}>
        <h2 className="text-sm font-semibold">{t('store.versions')}</h2>
        {s.versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('store.noVersions')}</p>
        ) : (
          <ol className="flex min-w-0 flex-col gap-1 border-s border-border ps-3">
            {[...s.versions]
              .sort((a, b) => b.version - a.version)
              .map((v) => (
                <li key={v.version} className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm" data-sm-version={v.version} data-sm-version-kind={v.kind}>
                  <span className="font-medium">{t('store.version', { v: fsi(String(v.version)) })}</span>
                  <StatusBadge sev={KIND_SEV[v.kind] ?? 'mute'}>{t(`kind.${v.kind}`, { defaultValue: v.kind })}</StatusBadge>
                  <Amount value={typeof v.values.TSAmount === 'number' ? v.values.TSAmount : null} currency={currency} />
                  <span className="text-xs text-muted-foreground">{t('store.by', { user: fsi(v.writtenBy) })}</span>
                  <span className="text-xs text-muted-foreground">
                    <Ltr>{minuteOf(v.writtenTime)}</Ltr>
                  </span>
                </li>
              ))}
          </ol>
        )}
      </section>
    </div>
  )
}

/** The figures the store holds now, each in its words, at its currency's decimals. */
function Figures({ s, currency }: { s: StStoreMonth; currency: string }) {
  const { t } = useSm()
  const figureName = useFigureName()
  const held = ST_AMOUNT_COLUMNS.filter((c) => typeof s.current[c] === 'number')
  return (
    <section className="flex min-w-0 flex-col gap-1.5" data-sm-current={held.length}>
      <h2 className="text-sm font-semibold">{t('store.now')}</h2>
      <dl className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-4 gap-y-1 text-sm">
        {held.map((c) => (
          <div key={c} className="flex min-w-0 flex-col" data-sm-now={c}>
            <dt className="text-xs text-muted-foreground">{figureName(c)}</dt>
            <dd>
              <Amount value={s.current[c] as number} currency={currency} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
