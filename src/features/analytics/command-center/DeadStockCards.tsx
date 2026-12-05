import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import { canViewDeadStock, deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { deadStockHref, deadStockReturnsHref, deadStockSellsNowhereHref } from '@/core/demand-planning-routes'
import { CC_SUPPLY_NO_CATEGORY } from '@/core/models/command-center'
import { RETURN_STATES } from '@/core/models/demand-planning-dead-stock'
import { usePermissions } from '@/core/permissions'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { ccCategorySellsNowhereQuery, ccStoreDeadStockQuery } from './dead-stock-api'
import { count, sar, sarChange } from './format'
import type { CcT } from './lang'

/**
 * What the command center shows of the stock that no longer sells (oms 1052, BackOffice spec 4802; routes 4809, 4810):
 *
 * - `StoreDeadStockCard` on the store profile: the pharmacy's dead-stock value, its lines, the change over four weeks,
 *   what is open (transfers, a return) and a link to the pharmacy's list.
 * - `CategorySellsNowhereCard` on the category profile: the category's items that no pharmacy sells, how much of it
 *   nobody has marked, and a link to the list narrowed to the category.
 *
 * Each has its own route beside the profile's. While that route is absent (a bare 404: the part is switched off) the
 * card is not drawn at all; nothing is drawn while it is read either. The links go to demand planning only for a reader
 * holding the dead stock's view grant; for others the figures stand alone. The figures are the server's.
 */

const LINK = 'text-primary underline-offset-2 hover:underline'
const DEAD_NS = 'demand-planning-dead-stock'
const STATES: readonly string[] = RETURN_STATES

function Card({ marker, title, children }: { marker: Record<string, string>; title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" {...marker}>
      <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      {children}
    </section>
  )
}

/** One figure: its words, and its value isolated once. */
function Figure({ label, value, marker }: { label: string; value: string; marker: Record<string, string> }) {
  return (
    <div className="flex items-baseline justify-between gap-2" {...marker}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums text-foreground">
        <Ltr>{value}</Ltr>
      </dd>
    </div>
  )
}

/** The store profile's card. Nothing while its route is absent. */
export function StoreDeadStockCard({ store, t }: { store: string; t: CcT }) {
  const may = canViewDeadStock(usePermissions())
  const query = useQuery(ccStoreDeadStockQuery(store))
  if (query.isPending || (query.isError && deadStockAbsent(query.error))) return null
  const marker = { 'data-cc-dead-stock': 'store' }
  if (query.isError)
    return (
      <Card marker={marker} title={t('deadStock.storeTitle')}>
        <p className="text-xs text-muted-foreground">{apiErrorMessage(query.error, t('deadStock.failed'))}</p>
      </Card>
    )
  const card = query.data
  const day = (card.day ?? '').slice(0, 10)
  if (!day)
    return (
      <Card marker={marker} title={t('deadStock.storeTitle')}>
        <p className="text-sm text-muted-foreground" data-cc-dead-stock-empty>
          {t('deadStock.noList')}
        </p>
      </Card>
    )
  const ret = card.openReturn
  return (
    <Card marker={marker} title={t('deadStock.storeTitle')}>
      <p className="text-xs text-muted-foreground">{t('deadStock.asOf', { day: fsi(day) })}</p>
      <dl className="flex flex-col gap-1 text-sm">
        <Figure label={t('deadStock.value')} value={sar(card.value, t)} marker={{ 'data-cc-dead-stock-figure': 'value' }} />
        {/* Unknown (null: the ledger is off, or holds no night four weeks before) is left out, never written as 0. */}
        {typeof card.change4w === 'number' && (
          <Figure label={t('deadStock.change4w')} value={sarChange(card.change4w, t)} marker={{ 'data-cc-dead-stock-figure': 'change4w' }} />
        )}
        <Figure label={t('deadStock.lines')} value={count(card.lines)} marker={{ 'data-cc-dead-stock-figure': 'lines' }} />
      </dl>
      {card.openTransfers.trips > 0 && (
        <p className="break-words text-sm" data-cc-dead-stock-transfers="">
          {t('deadStock.transfersOpen', {
            trips: fsi(count(card.openTransfers.trips)),
            rows: fsi(count(card.openTransfers.rows)),
            value: fsi(sar(card.openTransfers.value, t)),
          })}
        </p>
      )}
      {ret && (
        <p className="flex flex-wrap items-baseline gap-x-2 break-words text-sm" data-cc-dead-stock-return={ret.returnId}>
          <span>{t('deadStock.returnOpen', { rows: fsi(count(ret.rows)), value: fsi(sar(ret.value, t)) })}</span>
          {/* The state in the dead stock's own words, in the page's language; never the raw code. */}
          <span className="font-medium">{t(`${DEAD_NS}:state.${STATES.includes(ret.state) ? ret.state : 'unknown'}`)}</span>
          {may && (
            <Link to={deadStockReturnsHref({ return: ret.returnId })} className={LINK} data-cc-dead-stock-return-link="">
              {t('deadStock.openReturn')}
            </Link>
          )}
        </p>
      )}
      {may && (
        <Link to={deadStockHref({ store: card.store || store })} className={LINK} data-cc-dead-stock-link="">
          {t('deadStock.openList')}
        </Link>
      )}
    </Card>
  )
}

/**
 * The list narrowed to the profile's category. The list's own filter cannot name "no category" (`(unclassified)` is the
 * profile's word, and an empty filter means every category), so an unclassified top level opens the list of the
 * categories nobody manages, where such items are, and an unclassified second level opens its top level.
 */
export function sellsNowhereListHref(category: string, classB: string): string {
  if (!category || category === CC_SUPPLY_NO_CATEGORY) return deadStockSellsNowhereHref({ manager: 'none' })
  return deadStockSellsNowhereHref({ manager: 'all', topCategory: category, classB: classB === CC_SUPPLY_NO_CATEGORY ? '' : classB })
}

/** The category profile's block. Nothing while its route is absent. */
export function CategorySellsNowhereCard({ category, classB, t }: { category: string; classB: string; t: CcT }) {
  const may = canViewDeadStock(usePermissions())
  const query = useQuery(ccCategorySellsNowhereQuery(category, classB))
  if (query.isPending || (query.isError && deadStockAbsent(query.error))) return null
  const marker = { 'data-cc-sells-nowhere': '' }
  const title = t('deadStock.sellsNowhere.title')
  if (query.isError)
    return (
      <Card marker={marker} title={title}>
        <p className="text-xs text-muted-foreground">{apiErrorMessage(query.error, t('deadStock.sellsNowhere.failed'))}</p>
      </Card>
    )
  const block = query.data
  const day = (block.day ?? '').slice(0, 10)
  if (!day || !block.listed)
    return (
      <Card marker={marker} title={title}>
        <p className="text-sm text-muted-foreground" data-cc-sells-nowhere-empty>
          {t(day ? 'deadStock.sellsNowhere.notListed' : 'deadStock.sellsNowhere.noList')}
        </p>
      </Card>
    )
  const figure = (name: 'items' | 'units' | 'value' | 'unmarked' | 'unmarkedValue', value: string) => (
    <Figure label={t(`deadStock.sellsNowhere.${name}`)} value={value} marker={{ 'data-cc-sells-nowhere-figure': name }} />
  )
  return (
    <Card marker={marker} title={title}>
      <p className="text-xs text-muted-foreground">
        {t('deadStock.sellsNowhere.note')} {t('deadStock.sellsNowhere.asOf', { day: fsi(day) })}
      </p>
      <dl className="flex flex-col gap-1 text-sm">
        {figure('items', count(block.items))}
        {figure('units', count(block.units))}
        {figure('value', sar(block.value, t))}
        {figure('unmarked', count(block.unmarked))}
        {figure('unmarkedValue', sar(block.unmarkedValue, t))}
      </dl>
      {may && (
        <Link to={sellsNowhereListHref(category, classB)} className={LINK} data-cc-sells-nowhere-link="">
          {t('deadStock.sellsNowhere.openList')}
        </Link>
      )}
    </Card>
  )
}
