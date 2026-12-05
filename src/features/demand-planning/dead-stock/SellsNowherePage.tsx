import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Loader2 } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { canMarkDeadStock, canViewDeadStock, deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { DEAD_ROUTES, known, type SellsNowhereItem, type SellsNowhereList } from '@/core/models/demand-planning-dead-stock'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { saveBlob } from '@/core/util/download-file'
import ReasonNoteDialog from './ReasonNoteDialog'
import SaleWords from './SaleWords'
import { DEAD_STOCK_KEY, deadStockApi, deadStockKeys } from './api'
import { dayOf, money, qty, saleWords, timeOf } from './dead-stock'
import { useOneAtATime } from './one-at-a-time'
import { usePatchParams } from './params'
import {
  MANAGER_ALL,
  MANAGER_NONE,
  MARK_FILTERS,
  NO_CATEGORY,
  SELLS_NOWHERE_PAGE,
  holderKey,
  markBlock,
  markFailure,
  markKey,
  mayMark,
  noteMax,
  sellsNowhereFilter,
  sellsNowhereTarget,
  whoMarked,
  withItem,
  type SellsNowhereFilter,
} from './sells-nowhere'

const NS = 'demand-planning-dead-stock'

/** The workbook's name when the server sends none. */
const fileName = (list: Pick<SellsNowhereList, 'manager' | 'day'>): string => `Sells nowhere ${list.manager} ${dayOf(list.day)}.xlsx`

/**
 * Demand planning — the items that sell nowhere (oms 1052, BackOffice spec 4802 ticket 4809): the items no store has
 * sold for 90 days or more, one list for each category manager, the largest value first, with the manager's mark (mark it
 * down, return it to the supplier, write it off, keep it), the note that goes with it, and who made it. An item opens to
 * the stores and warehouses holding it; the list downloads as the server's workbook.
 *
 * Routes: `SellsNowhere`, its `Export` and `{item}/Holders` behind `DemandPlanningDeadStock:01`; `{item}/Mark` behind
 * `:06`, and only on a row the SERVER says this reader may mark (`canMark`: the category is theirs or nobody's). All
 * absent (a bare 404) while the part is off. A mark records a decision: it changes no price and moves no stock.
 */
export default function SellsNowherePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewDeadStock} ns={NS} title={t('sellsNowhere.title')} subtitle={t('sellsNowhere.subtitle')}>
      <SellsNowhere />
    </ScreenGate>
  )
}

function SellsNowhere() {
  const { t } = useTranslation(NS)
  const [params, set] = usePatchParams()
  const target = sellsNowhereTarget(params)
  const filter = sellsNowhereFilter(target)
  const canMark = canMarkDeadStock(usePermissions())
  const queryClient = useQueryClient()
  const [marking, setMarking] = useState<SellsNowhereItem | null>(null)

  const list = useQuery({
    queryKey: deadStockKeys.sellsNowhere({ ...filter, page: target.page }),
    queryFn: () => deadStockApi.sellsNowhere({ ...filter, page: target.page, pageSize: SELLS_NOWHERE_PAGE }),
    retry: false,
    placeholderData: keepPreviousData,
  })
  // The file is of the list shown: its filters as the address holds them when the button is pressed.
  const exported = useMutation({
    mutationFn: (v: { filter: SellsNowhereFilter; name: string }) =>
      deadStockApi.exportSellsNowhere(v.filter).then((file) => ({ file, name: v.name })),
    retry: false,
    onSuccess: ({ file, name }) => saveBlob(file.filename || name, file.blob),
    onError: (err) => toast.error(apiErrorMessage(err, t('sellsNowhere.exportFailed'))),
  })

  const { once, settled } = useOneAtATime()
  const mark = useMutation({
    mutationFn: (v: { item: SellsNowhereItem; mark: string; note: string }) =>
      deadStockApi.mark(v.item.item, { mark: v.mark, note: v.note }),
    retry: false,
    onSettled: settled,
    onSuccess: (row, sent) => {
      setMarking(null)
      // The row the server answered takes its place; the totals, the other pages and the stores' lists are read again.
      // No row (the night made a new list current meanwhile): the mark is saved all the same, and the read shows it.
      const lists = { queryKey: [...deadStockKeys.sellsNowhereAll(), 'list'] }
      queryClient.setQueriesData<SellsNowhereList>(lists, (l) => (l ? withItem(l, row) : l))
      void queryClient.invalidateQueries({ queryKey: DEAD_STOCK_KEY })
      toast.success(t('sellsNowhere.saved', { item: fsi(row?.item ?? sent.item.item), mark: t(`mark.${markKey(row?.mark ?? sent.mark)}`) }))
    },
    onError: (err) => {
      const why = markFailure(err)
      // A mark or a note the server refuses is fixed in the dialog; anything else closes it and the list is read again.
      if (why === 'mark' || why === 'note') {
        toast.error(apiErrorMessage(err, t('sellsNowhere.failure.failed')))
        return
      }
      if (why === 'other') {
        toast.error(apiErrorMessage(err, t('sellsNowhere.failure.failed')))
        return
      }
      setMarking(null)
      toast.error(t(`sellsNowhere.failure.${why}`))
      void queryClient.invalidateQueries({ queryKey: DEAD_STOCK_KEY })
    },
  })

  if (deadStockAbsent(list.error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-sn-off="">
        {t('sellsNowhere.off')}
      </p>
    )
  if (list.isError) {
    const message = apiErrorMessage(list.error, t('sellsNowhere.failed'))
    return <ErrorBanner className="p-2.5" title={t('sellsNowhere.failedTitle')} message={message} />
  }
  if (!list.data) return <p className="text-sm text-muted-foreground">{t('sellsNowhere.loading')}</p>

  const data = list.data
  const max = noteMax(data)
  // The manager the address names is always among the choices, also one with nothing on the list today.
  const managers = data.managers.filter((m) => m.userId)
  const someone = target.manager && target.manager !== MANAGER_NONE && target.manager !== MANAGER_ALL
  const named = someone && !managers.some((m) => m.userId === target.manager)
  const categoryNamed = target.category && !data.categories.some((c) => c.category === target.category)
  // The profile's key for "no category" is said in words.
  const categoryWords = (key: string) => (key === NO_CATEGORY ? t('sellsNowhere.unclassified') : key)

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-sn="">
      <div className="flex flex-col gap-1 text-xs text-muted-foreground" data-dp-sn-top="">
        {data.day ? (
          <p>
            <Trans t={t} i18nKey="sellsNowhere.night" values={{ day: dayOf(data.day) }} components={{ d: <Ltr /> }} />
          </p>
        ) : (
          <p className="text-foreground" data-dp-sn-none="">
            {t('sellsNowhere.none')}
          </p>
        )}
        {data.day && !data.listed && (
          <p className="text-foreground" data-dp-sn-not-listed="">
            {t('sellsNowhere.notListed')}
          </p>
        )}
        {data.day && data.listed && !data.warehouseStockRead && (
          <p className="text-foreground" data-dp-sn-no-warehouse="">
            {t('sellsNowhere.warehouseUnknown')}
          </p>
        )}
        <p>{t('sellsNowhere.markNote')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('sellsNowhere.manager')}>
          <Select
            value={target.manager}
            onChange={(e) => set({ manager: e.target.value, category: '', item: '', page: '' })}
            className="w-64 max-w-full"
            data-dp-sn-manager=""
          >
            <option value="">{t('sellsNowhere.mine')}</option>
            {named && <option value={target.manager}>{fsi(data.managerName || target.manager)}</option>}
            {managers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {t('sellsNowhere.managerOption', { name: fsi(m.name || m.userId), items: fsi(qty(m.items)) })}
              </option>
            ))}
            <option value={MANAGER_NONE}>{t('sellsNowhere.nobody')}</option>
            <option value={MANAGER_ALL}>{t('sellsNowhere.everyone')}</option>
          </Select>
        </Field>
        <Field label={t('sellsNowhere.category')}>
          <Select
            value={target.category}
            onChange={(e) => set({ category: e.target.value, item: '', page: '' })}
            className="w-64 max-w-full"
            data-dp-sn-category=""
          >
            <option value="">{t('sellsNowhere.allCategories')}</option>
            {categoryNamed && <option value={target.category}>{fsi(target.category)}</option>}
            {data.categories.map((c) => (
              <option key={c.category} value={c.category}>
                {t('sellsNowhere.categoryOption', { name: fsi(formatPair(c.category, c.categoryName)), items: fsi(qty(c.items)) })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('sellsNowhere.markFilter')}>
          <Select
            value={target.mark}
            onChange={(e) => set({ mark: e.target.value, item: '', page: '' })}
            className="w-52 max-w-full"
            data-dp-sn-mark-filter=""
          >
            <option value="">{t('sellsNowhere.markFilterOption.all')}</option>
            {MARK_FILTERS.map((m) => (
              <option key={m} value={m}>
                {m === 'unmarked' || m === 'marked' ? t(`sellsNowhere.markFilterOption.${m}`) : t(`mark.${m}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          variant="secondary"
          className="mb-0.5"
          onClick={() => exported.mutate({ filter, name: fileName(data) })}
          disabled={!data.day || exported.isPending}
          data-dp-sn-export=""
        >
          {exported.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Download className="h-3.5 w-3.5" aria-hidden />
          )}
          {exported.isPending ? t('sellsNowhere.exporting') : t('sellsNowhere.export')}
        </Button>
      </div>

      {(target.topCategory || target.classB) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" data-dp-sn-narrowed="">
          <span>
            <Trans
              t={t}
              i18nKey={target.classB ? 'sellsNowhere.narrowedB' : 'sellsNowhere.narrowed'}
              values={{ category: categoryWords(target.topCategory), classB: categoryWords(target.classB) }}
              components={{ c: <bdi />, b: <bdi /> }}
            />
          </span>
          <Button variant="outlined" onClick={() => set({ topCategory: '', classB: '', item: '', page: '' })} data-dp-sn-clear="">
            {t('sellsNowhere.clear')}
          </Button>
        </p>
      )}

      <div className="flex flex-col gap-0.5 text-xs">
        <p data-dp-sn-total="">
          <Trans
            t={t}
            i18nKey="sellsNowhere.total"
            values={{ items: qty(data.total.items), units: qty(data.total.units), value: money(data.total.value) }}
            components={{ i: <Ltr />, u: <Ltr />, v: <Ltr /> }}
          />
        </p>
        {data.total.items > 0 && (
          <p className="text-muted-foreground" data-dp-sn-unmarked="">
            <Trans
              t={t}
              i18nKey="sellsNowhere.unmarked"
              values={{ items: qty(data.total.unmarked), value: money(data.total.unmarkedValue) }}
              components={{ i: <Ltr />, v: <Ltr /> }}
            />
          </p>
        )}
      </div>

      {data.items.length === 0 ? (
        data.day &&
        data.listed && (
          <p className="text-sm text-muted-foreground" data-dp-sn-empty="">
            {t('sellsNowhere.empty')}
          </p>
        )
      ) : (
        // Four columns of fixed share, long words broken: the table never scrolls sideways.
        <table className="w-full table-fixed text-xs" data-dp-sn-items="">
          <colgroup>
            <col className="w-[30%]" />
            <col className="w-[22%]" />
            <col className="w-[16%]" />
            <col />
          </colgroup>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-1.5 pe-3 text-start font-medium">
                {t('sellsNowhere.col.item')}
              </th>
              <th scope="col" className="py-1.5 pe-3 text-start font-medium">
                {t('sellsNowhere.col.stock')}
              </th>
              <th scope="col" className="break-words py-1.5 pe-3 text-start font-medium">
                {t('sellsNowhere.col.sale')}
              </th>
              <th scope="col" className="py-1.5 text-start font-medium">
                {t('sellsNowhere.col.mark')}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <ItemRows
                key={item.item}
                item={item}
                warehouseStockRead={data.warehouseStockRead}
                mayMark={mayMark(item, canMark)}
                open={target.item === item.item}
                onHolders={() => set({ item: target.item === item.item ? '' : item.item })}
                onMark={() => setMarking(item)}
              />
            ))}
          </tbody>
        </table>
      )}
      {data.total.items > data.pageSize && (
        <GridPager
          page={data.page}
          pageSize={data.pageSize}
          totalMatches={data.total.items}
          busy={list.isFetching}
          onPage={(page) => set({ page: page > 1 ? String(page) : '', item: '' })}
        />
      )}

      <MarkDialog
        item={marking}
        marks={data.marks}
        max={max}
        busy={mark.isPending}
        onClose={() => !mark.isPending && setMarking(null)}
        onSave={(code, note) => marking && once(() => mark.mutate({ item: marking, mark: code, note }))}
      />
    </div>
  )
}

/** One item, and under it (when opened) the stores and warehouses holding it. */
function ItemRows({
  item,
  warehouseStockRead,
  mayMark: may,
  open,
  onHolders,
  onMark,
}: {
  item: SellsNowhereItem
  warehouseStockRead: boolean
  mayMark: boolean
  open: boolean
  onHolders: () => void
  onMark: () => void
}) {
  const { t } = useTranslation(NS)
  const mark = markKey(item.mark)
  const who = whoMarked(item)
  return (
    <>
      <tr className={`align-top ${open ? '' : 'border-b border-border/50'}`} data-dp-sn-item={item.item}>
        <td className="break-words py-1.5 pe-3">
          <div>
            <Ltr>{item.item}</Ltr> <bdi>{item.itemName}</bdi>
          </div>
          <div className="text-muted-foreground">
            <bdi>{item.categoryName || item.category}</bdi>
            {item.supplierName && (
              <>
                {' · '}
                <bdi>{item.supplierName}</bdi>
              </>
            )}
          </div>
          <div className="text-muted-foreground">
            {item.manager ? (
              <Trans
                t={t}
                i18nKey="sellsNowhere.row.manager"
                values={{ manager: item.managerName || item.manager }}
                components={{ m: <bdi /> }}
              />
            ) : (
              t('sellsNowhere.row.noManager')
            )}
          </div>
          {item.isDiscontinued && (
            <div className="mt-0.5" data-dp-sn-discontinued="">
              <StatusBadge sev="mute">{t('sellsNowhere.row.discontinued')}</StatusBadge>
            </div>
          )}
        </td>
        <td className="break-words py-1.5 pe-3">
          <div>
            <Trans t={t} i18nKey="sellsNowhere.row.units" values={{ units: qty(item.units) }} components={{ u: <Ltr /> }} />{' '}
            <Trans t={t} i18nKey="sellsNowhere.row.stores" values={{ stores: qty(item.stores) }} components={{ n: <Ltr /> }} />
          </div>
          <div>
            {item.isCostMissing ? (
              t('sellsNowhere.row.noCost')
            ) : (
              <Trans t={t} i18nKey="sellsNowhere.row.value" values={{ value: money(item.value) }} components={{ v: <Ltr /> }} />
            )}
          </div>
          {warehouseStockRead && item.warehouses !== null && item.warehouseUnits !== null && (
            <div className="text-muted-foreground" data-dp-sn-warehouses="">
              {item.warehouses > 0 ? (
                <Trans
                  t={t}
                  i18nKey="sellsNowhere.row.warehouses"
                  values={{ units: qty(item.warehouseUnits), warehouses: qty(item.warehouses) }}
                  components={{ u: <Ltr />, n: <Ltr /> }}
                />
              ) : (
                t('sellsNowhere.row.noWarehouse')
              )}
            </div>
          )}
        </td>
        <td className="break-words py-1.5 pe-3">
          <div>
            <SaleWords of={item} base="sellsNowhere.row.sale" />
          </div>
          {saleWords(item).key === 'days' && item.lastSaleOn && (
            <div className="text-muted-foreground">
              <Trans t={t} i18nKey="sellsNowhere.row.sale.on" values={{ day: dayOf(item.lastSaleOn) }} components={{ d: <Ltr /> }} />
            </div>
          )}
        </td>
        <td className="break-words py-1.5">
          <div className="flex flex-col items-start gap-1">
            <span data-dp-sn-mark={mark}>
              <StatusBadge sev={mark === 'none' ? 'warn' : 'ok'}>{t(`mark.${mark}`)}</StatusBadge>
            </span>
            {item.mark && item.markNote && (
              <p data-dp-sn-mark-note="">
                <bdi>{item.markNote}</bdi>
              </p>
            )}
            {item.mark && who && (
              <p className="text-muted-foreground" data-dp-sn-marked-by="">
                <Trans
                  t={t}
                  i18nKey="sellsNowhere.row.markedBy"
                  values={{ who, at: timeOf(item.markedAt) }}
                  components={{ w: <bdi />, a: <Ltr /> }}
                />
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {may && (
                <Button variant="outlined" onClick={onMark} data-dp-sn-mark-open="">
                  {t(item.mark ? 'sellsNowhere.row.remark' : 'sellsNowhere.row.mark')}
                </Button>
              )}
              <Button variant="outlined" onClick={onHolders} aria-expanded={open} data-dp-sn-holders-open="">
                {t(open ? 'sellsNowhere.row.hideHolders' : 'sellsNowhere.row.holders')}
              </Button>
            </div>
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-border/50">
          <td colSpan={4} className="pb-3">
            <Holders item={item.item} />
          </td>
        </tr>
      )}
    </>
  )
}

/** The stores (the largest value first), then the warehouses holding the item: the server's order. */
function Holders({ item }: { item: string }) {
  const { t } = useTranslation(NS)
  const holders = useQuery({ queryKey: deadStockKeys.holders(item), queryFn: () => deadStockApi.holders(item), retry: false })
  if (holders.isError)
    return <p className="text-xs text-muted-foreground">{apiErrorMessage(holders.error, t('sellsNowhere.holders.failed'))}</p>
  if (!holders.data) return <p className="text-xs text-muted-foreground">{t('sellsNowhere.holders.loading')}</p>
  const data = holders.data
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border/60 bg-muted/30 p-3">
      <h4 className="text-xs font-semibold">
        <Trans t={t} i18nKey="sellsNowhere.holders.title" values={{ item: data.item || item }} components={{ i: <Ltr /> }} />
      </h4>
      {data.restricted && <p className="text-xs text-muted-foreground">{t('sellsNowhere.holders.restricted')}</p>}
      {data.holders.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('sellsNowhere.holders.empty')}</p>
      ) : (
        <table className="w-full table-fixed text-xs" data-dp-sn-holders={item}>
          <colgroup>
            <col />
            <col className="w-[12%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-1 pe-2 text-start font-medium">
                {t('sellsNowhere.holders.col.holder')}
              </th>
              <th scope="col" className="py-1 pe-2 text-end font-medium">
                {t('sellsNowhere.holders.col.units')}
              </th>
              <th scope="col" className="break-words py-1 pe-2 text-end font-medium">
                {t('sellsNowhere.holders.col.value')}
              </th>
              <th scope="col" className="break-words py-1 pe-2 text-start font-medium">
                {t('sellsNowhere.holders.col.sale')}
              </th>
              <th scope="col" className="py-1 text-start font-medium">
                {t('sellsNowhere.holders.col.route')}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.holders.map((h) => (
              <tr
                key={`${h.kind}|${h.code}`}
                className="border-b border-border/40 align-top last:border-0"
                data-dp-sn-holder={holderKey(h.kind)}
              >
                <td className="break-words py-1 pe-2">
                  {t(`sellsNowhere.holders.kind.${holderKey(h.kind)}`)} <Ltr>{h.code}</Ltr> <bdi>{h.name}</bdi>
                  {h.region && (
                    <span className="text-muted-foreground">
                      {' · '}
                      <bdi>{h.region}</bdi>
                    </span>
                  )}
                </td>
                <td className="py-1 pe-2 text-end tabular-nums">
                  <Ltr>{qty(h.units)}</Ltr>
                </td>
                <td className="break-words py-1 pe-2 text-end tabular-nums">
                  <Ltr>{money(h.value)}</Ltr>
                </td>
                <td className="break-words py-1 pe-2">{h.kind === 'store' && <SaleWords of={h} base="sellsNowhere.holders.sale" />}</td>
                <td className="break-words py-1">{h.route ? t(`sellsNowhere.holders.route.${known(DEAD_ROUTES, h.route)}`) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/** Mark an item: a mark from the server's list and a note, always (the note says why). */
function MarkDialog({
  item,
  marks,
  max,
  busy,
  onClose,
  onSave,
}: {
  item: SellsNowhereItem | null
  marks: readonly string[]
  max: number
  busy: boolean
  onClose: () => void
  onSave: (mark: string, note: string) => void
}) {
  const { t } = useTranslation(NS)
  const width = { max: fsi(String(max)) }
  return (
    <ReasonNoteDialog
      open={!!item}
      busy={busy}
      words={{
        title: t('sellsNowhere.dialog.title', { item: fsi(item?.item ?? '') }),
        pick: t('sellsNowhere.dialog.mark'),
        placeholder: t('sellsNowhere.dialog.pick'),
        note: t('sellsNowhere.dialog.note'),
        noteHint: t('sellsNowhere.dialog.noteHint', width),
        cancel: t('sellsNowhere.dialog.cancel'),
        confirm: t('sellsNowhere.dialog.save'),
        errors: {
          mark: t('sellsNowhere.dialog.block.mark'),
          note: t('sellsNowhere.dialog.block.note'),
          noteTooLong: t('sellsNowhere.dialog.block.noteTooLong', width),
        },
      }}
      intro={
        item && (
          <p className="break-words text-sm">
            <Ltr>{item.item}</Ltr> <bdi>{item.itemName}</bdi>
          </p>
        )
      }
      // A change of mark starts from the current one; the note is always written anew.
      initial={item && marks.includes(item.mark) ? item.mark : ''}
      options={marks.map((m) => ({ value: m, label: t(`mark.${markKey(m)}`) }))}
      noteMax={max}
      block={(mark, note) => markBlock({ mark, note }, marks, max)}
      markers={{ choice: 'data-dp-sn-mark-pick', note: 'data-dp-sn-mark-note-input', confirm: 'data-dp-sn-mark-save' }}
      onClose={onClose}
      onConfirm={onSave}
    />
  )
}
