import { useQuery } from '@tanstack/react-query'
import { ST_AMOUNT_COLUMNS, ST_CATEGORY_COLUMNS, ST_PAYMENT_COLUMNS, ST_TOTAL_COLUMN, type StMine } from '@/core/models/store-target-months'
import { canReadOwnStoreTarget } from '@/core/store-targets/access'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { SM_KEYS, smApi } from './api'
import { Amount, Failed, MonthPicker, NS, SmFrame, Spinner, useFigureName, useMonthAccessGate, useMonthParam, useSm } from './parts'

/**
 * Store targets — my store's target (oms 1063, BackOffice 4977 `Mine`): the target the tills hold for the reader's own
 * stores this month, and its parts (cash, insurance and Nupco; the six categories; the rest). Read at a till: one column of
 * cards, no table, nothing wider than the screen. `?month=`.
 */
export default function MyTargetPage() {
  const { t } = useSm()
  return (
    <SmFrame narrow>
      <ScreenGate can={canReadOwnStoreTarget} ns={NS} t={(k) => t(k)} title={t('mine.title')} subtitle={t('mine.subtitle')}>
        <Body />
      </ScreenGate>
    </SmFrame>
  )
}

function Body() {
  const { gate } = useMonthAccessGate()
  if (gate) return gate
  return <Mine />
}

function Mine() {
  const { t } = useSm()
  const [month, setMonth] = useMonthParam()
  const mine = useQuery({ queryKey: SM_KEYS.mine(month), queryFn: () => smApi.mine(month), retry: false })
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3" data-sm-mine={month}>
      <MonthPicker month={month} onMonth={setMonth} />
      {mine.isError && <Failed error={mine.error} />}
      {!mine.data && !mine.isError && <Spinner />}
      {mine.data &&
        (mine.data.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-sm-mine-none="">
            {t('mine.noStore')}
          </p>
        ) : (
          mine.data.map((m) => <StoreTarget key={m.storeCode} m={m} />)
        ))}
    </div>
  )
}

const OTHER = new Set<string>([ST_TOTAL_COLUMN, ...ST_PAYMENT_COLUMNS, ...ST_CATEGORY_COLUMNS])

function StoreTarget({ m }: { m: StMine }) {
  const { t } = useSm()
  const currency = m.currency ?? ''
  const rest = Object.fromEntries(ST_AMOUNT_COLUMNS.filter((c) => !OTHER.has(c) && c in m.amounts).map((c) => [c, m.amounts[c]]))
  return (
    <section className="flex w-full min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sm-mine-store={m.storeCode}>
      <h2 className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold">
        <span className="font-mono">
          <Ltr>{m.storeCode}</Ltr>
        </span>
        <span className="text-xs font-normal text-muted-foreground">
          <Ltr>{m.month}</Ltr>
        </span>
      </h2>
      {!m.hasTarget ? (
        <p className="text-sm text-muted-foreground" data-sm-mine-no-target="">
          {t('mine.noTarget')}
        </p>
      ) : (
        <>
          <div className="flex min-w-0 flex-col" data-sm-mine-total="">
            <span className="text-xs text-muted-foreground">{t('mine.total')}</span>
            <span className="break-all text-2xl font-semibold">
              {m.total === null ? t('mine.noTotal') : <Amount value={m.total} currency={currency} />}
            </span>
          </div>
          <Parts title={t('mine.payments')} figures={m.payments} currency={currency} k="payments" />
          <Parts title={t('mine.categories')} figures={m.categories} currency={currency} k="categories" />
          <Parts title={t('mine.other')} figures={rest} currency={currency} k="other" />
        </>
      )}
    </section>
  )
}

/** One group of parts: each figure on its own line, its words wrapping, its amount never cut. */
function Parts({ title, figures, currency, k }: { title: string; figures: Record<string, number>; currency: string; k: string }) {
  const figureName = useFigureName()
  const columns = ST_AMOUNT_COLUMNS.filter((c) => c in figures)
  if (columns.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-1" data-sm-mine-parts={k}>
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <dl className="flex min-w-0 flex-col gap-0.5 text-sm">
        {columns.map((c) => (
          <div key={c} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3" data-sm-mine-figure={c}>
            <dt className="min-w-0 break-words">{figureName(c)}</dt>
            <dd className="shrink-0">
              <Amount value={figures[c]} currency={currency} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
