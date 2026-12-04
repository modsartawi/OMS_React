import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import {
  BLOCK_ITEM_SCOPES,
  BLOCK_KINDS,
  BLOCK_STORE_SCOPES,
  type BlockItemScope,
  type BlockKind,
  type BlockStoreScope,
  type DpChangeRequest,
} from '@/core/models/demand-planning-blocks'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import { usePermissions } from '@/core/permissions'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canProposeMasters } from './access'
import {
  BLOCK_TABS,
  BLOCKS_PAGE,
  blocksQuery,
  draftErrors,
  EMPTY_DRAFT,
  proposalOf,
  ruleRows,
  waitingRows,
  type BlocksAsk,
  type DraftField,
  type RuleDraft,
  type RuleRow,
} from './blocks'
import { BLOCKS_KEY, blocksApi, UPLIFTS_TOP } from './blocks-api'
import DpGrid, { num } from './DpGrid'
import { today } from './runs'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * Demand planning — blocks and uplifts (oms 1031, BackOffice 4727 / 4728 / 4730): what may not be ordered and what is
 * ordered more of, each with a place, a period and a reason. Tabs: in force (with the rules waiting approval), ending this
 * week, and the blocks with no end older than 90 days (paged by the server: the imported ones are millions). The form
 * proposes a new block or uplift as a change request; nothing is in force until another person approves it.
 *
 * No "ended" tab: the server has no route for rules that have ended. The request page (oms 1033) is not built, so a
 * request is named by its number, not linked.
 *
 * Behind `DemandPlanning:03`; the form on `DemandPlanningMasters:01` (the one permissions answer).
 */
export default function BlocksPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('blocks.title')} subtitle={t('blocks.subtitle')}>
      <Blocks />
    </ScreenGate>
  )
}

function Blocks() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = blocksQuery(params.toString())
  const day = today()
  const go = (next: Partial<BlocksAsk>) => {
    const merged = { ...ask, page: 1, ...next }
    const p = new URLSearchParams()
    if (merged.tab !== 'inForce') p.set('tab', merged.tab)
    if (merged.kind !== 'Block') p.set('kind', merged.kind)
    if (merged.page > 1) p.set('page', String(merged.page))
    if (merged.store) p.set('store', merged.store)
    if (merged.item) p.set('item', merged.item)
    setParams(p)
  }

  const permissions = usePermissions()
  const canPropose = canProposeMasters(permissions)
  const [formOpen, setFormOpen] = useState(false)
  const [sent, setSent] = useState<DpChangeRequest | null>(null)

  const pagedList = ask.tab !== 'inForce' || ask.kind === 'Block'
  const list = useQuery({
    queryKey: [...BLOCKS_KEY, ask.tab, ask.kind, day, ask.page, ask.store, ask.item],
    queryFn: async () => {
      if (ask.tab === 'review') return blocksApi.review(day, ask.page, BLOCKS_PAGE)
      if (ask.tab === 'ending') return blocksApi.ending(day, ask.page, BLOCKS_PAGE)
      if (ask.kind === 'Block') return blocksApi.blocks(day, ask.store, ask.item, ask.page, BLOCKS_PAGE)
      const rules = await blocksApi.uplifts(day, UPLIFTS_TOP)
      return { total: rules.length, page: 1, pageSize: rules.length, rules }
    },
    retry: false,
  })
  // A waiting request's rules are on no list of the server's: read off the waiting requests (404 = change requests off).
  const waiting = useQuery({ queryKey: [...BLOCKS_KEY, 'waiting'], queryFn: blocksApi.waiting, retry: false, enabled: ask.tab === 'inForce' })

  const rows = useMemo<RuleRow[]>(() => {
    const listed = ruleRows(list.data?.rules ?? [], day)
    if (ask.tab !== 'inForce') return listed
    const pending = waitingRows(waiting.data ?? []).filter((r) => r.kind === ask.kind)
    return [...pending, ...listed]
  }, [list.data, waiting.data, ask.tab, ask.kind, day])

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-blocks="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label={t('blocks.tabsLabel')} className="flex flex-wrap gap-2">
          {BLOCK_TABS.map((tab) => (
            <Chip key={tab} variant="tab" on={ask.tab === tab} onClick={() => go({ tab })} data-dp-blocks-tab={tab}>
              {t(`blocks.tab.${tab}`)}
            </Chip>
          ))}
        </div>
        {canPropose && !formOpen && (
          <Button onClick={() => setFormOpen(true)} data-dp-blocks-new="">
            {t('blocks.form.open')}
          </Button>
        )}
      </div>
      {permissions.settled && !canPropose && (
        <p className="text-xs text-muted-foreground" data-dp-blocks-no-grant="">
          {t('blocks.form.noGrant')}
        </p>
      )}
      {canPropose && formOpen && (
        <ProposeForm
          day={day}
          onCancel={() => setFormOpen(false)}
          onSent={(request) => {
            setSent(request)
            setFormOpen(false)
            go({ tab: 'inForce', kind: request.changeKind === 'Uplift' ? 'Uplift' : 'Block', store: '', item: '' })
          }}
        />
      )}
      {sent && (
        <div className="rounded-lg border border-border bg-card p-3 text-sm" role="status" data-dp-blocks-sent={sent.requestId}>
          <p>{t('blocks.form.sent', { id: fsi(sent.requestId) })}</p>
          {(sent.approver === 'lead' || sent.approver === 'category') && (
            <p className="text-xs text-muted-foreground">{t(`blocks.form.approver.${sent.approver}`, { stores: fsi(String(sent.storesInScope)) })}</p>
          )}
        </div>
      )}

      <p className="text-sm text-muted-foreground">{t(`blocks.hint.${ask.tab}`)}</p>
      {ask.tab === 'inForce' && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex gap-2" data-dp-blocks-kinds="">
            {BLOCK_KINDS.map((kind) => (
              <Chip key={kind} on={ask.kind === kind} onClick={() => go({ kind, store: '', item: '' })} data-dp-blocks-kind={kind}>
                {t(`blocks.kinds.${kind}`)}
              </Chip>
            ))}
          </div>
          {ask.kind === 'Block' && <BlockFilter store={ask.store} item={ask.item} onApply={(store, item) => go({ store, item })} />}
        </div>
      )}
      {ask.tab === 'inForce' && rows.some((r) => r.state === 'waiting') && (
        <p className="text-xs text-muted-foreground">{t('blocks.waitingNote')}</p>
      )}

      {list.isPending && <p className="text-sm text-muted-foreground">{t('blocks.loading')}</p>}
      {switchedOff(list.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-blocks-off="">
          {t('blocks.off')}
        </p>
      ) : (
        list.isError && <ErrorBanner className="p-2.5" title={t('blocks.failedTitle')} message={apiErrorMessage(list.error, t('blocks.failed'))} />
      )}
      {list.data && (
        <>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('blocks.empty')}</p>
          ) : (
            <RulesGrid rows={rows} />
          )}
          {!pagedList && list.data.total >= UPLIFTS_TOP && (
            <p className="text-xs text-muted-foreground">{t('blocks.capped', { top: fsi(String(UPLIFTS_TOP)) })}</p>
          )}
          {pagedList && list.data.total > BLOCKS_PAGE && (
            <GridPager page={ask.page} pageSize={BLOCKS_PAGE} totalMatches={list.data.total} busy={list.isFetching} onPage={(page) => go({ page })} />
          )}
        </>
      )}
    </div>
  )
}

function BlockFilter({ store, item, onApply }: { store: string; item: string; onApply: (store: string, item: string) => void }) {
  const { t } = useTranslation(NS)
  const [typed, setTyped] = useState({ store, item })
  const [typedFor, setTypedFor] = useState(`${store}|${item}`)
  if (typedFor !== `${store}|${item}`) {
    setTypedFor(`${store}|${item}`)
    setTyped({ store, item })
  }
  const apply = (e: FormEvent) => {
    e.preventDefault()
    onApply(typed.store.trim().toUpperCase(), typed.item.trim())
  }
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={apply} data-dp-blocks-filter="">
      <Field label={t('blocks.filter.store')} className="w-28">
        <Input value={typed.store} onChange={(e) => setTyped({ ...typed, store: e.target.value })} />
      </Field>
      <Field label={t('blocks.filter.item')} className="w-36">
        <Input value={typed.item} onChange={(e) => setTyped({ ...typed, item: e.target.value })} inputMode="numeric" />
      </Field>
      <Button type="submit" variant="secondary" className="mb-0.5">
        {t('blocks.filter.apply')}
      </Button>
      {(store || item) && (
        <Button variant="ghost" className="mb-0.5" onClick={() => onApply('', '')}>
          {t('blocks.filter.clear')}
        </Button>
      )}
    </form>
  )
}

function stateLabel(t: (key: string, o?: Record<string, unknown>) => string, r: RuleRow): string {
  if (r.state !== 'ending') return t(`blocks.state.${r.state}`)
  if (r.days === 0) return t('blocks.state.endsToday')
  if (r.days === 1) return t('blocks.state.endsTomorrow')
  return t('blocks.state.ending', { days: r.days })
}

function RulesGrid({ rows }: { rows: RuleRow[] }) {
  const { t } = useTranslation(NS)
  const columns = useMemo<ColDef<RuleRow>[]>(
    () => [
      { colId: 'kind', headerName: t('blocks.col.kind'), width: 90, valueGetter: (p) => (p.data ? t(`blocks.kind.${p.data.kind}`, { defaultValue: p.data.kind }) : '') },
      {
        colId: 'what',
        headerName: t('blocks.col.what'),
        width: 160,
        valueGetter: (p) => (p.data ? t(`why.itemScope.${p.data.itemScope}`, { key: p.data.itemKey, defaultValue: p.data.itemScope }) : ''),
      },
      {
        colId: 'where',
        headerName: t('blocks.col.where'),
        width: 180,
        valueGetter: (p) => (p.data ? t(`why.storeScope.${p.data.storeScope}`, { key: p.data.storeKey, defaultValue: p.data.storeScope }) : ''),
      },
      { colId: 'from', headerName: t('blocks.col.from'), width: 115, valueGetter: (p) => (p.data ? p.data.from || t('blocks.value.always') : '') },
      { colId: 'to', headerName: t('blocks.col.to'), width: 115, valueGetter: (p) => (p.data ? p.data.to || t('blocks.value.noEnd') : '') },
      {
        colId: 'raise',
        headerName: t('blocks.col.raise'),
        width: 90,
        type: 'numericColumn',
        valueGetter: (p) => (p.data?.raise != null ? t('blocks.value.percent', { value: num(p.data.raise, 2) }) : ''),
      },
      {
        colId: 'reason',
        headerName: t('blocks.col.reason'),
        flex: 1,
        minWidth: 180,
        valueGetter: (p) => p.data?.reason ?? '',
        tooltipValueGetter: (p) => (p.data ? `${p.data.reason}\n${t(`blocks.origin.${p.data.origin}`, { defaultValue: p.data.origin })}` : ''),
      },
      {
        colId: 'state',
        headerName: t('blocks.col.state'),
        width: 150,
        valueGetter: (p) => (p.data ? stateLabel(t, p.data) : ''),
        cellRenderer: (p: { data?: RuleRow; value?: string }) =>
          p.data ? (
            <span data-dp-blocks-state={p.data.state}>
              <StatusBadge sev={p.data.state === 'waiting' ? 'warn' : p.data.state === 'review' ? 'bad' : p.data.state === 'ending' ? 'go' : 'ok'}>
                {p.value}
              </StatusBadge>
            </span>
          ) : null,
      },
      {
        colId: 'request',
        headerName: t('blocks.col.request'),
        width: 170,
        valueGetter: (p) => (p.data?.requestId ? t('blocks.request', { id: p.data.requestId }) : ''),
      },
    ],
    [t],
  )
  return <DpGrid rows={rows} columns={columns} rowId={(r) => `${r.state}|${r.requestId}|${r.id}`} marker={{ 'data-dp-blocks-grid': '' }} />
}

function ProposeForm({ day, onCancel, onSent }: { day: string; onCancel: () => void; onSent: (request: DpChangeRequest) => void }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<RuleDraft>({ ...EMPTY_DRAFT, from: day })
  const [tried, setTried] = useState(false)
  const errors = draftErrors(draft)
  const error = (f: DraftField) => (tried && errors.includes(f) ? t(`blocks.form.error.${f}`) : undefined)
  const set = (next: Partial<RuleDraft>) => setDraft((d) => ({ ...d, ...next }))
  const propose = useMutation({
    mutationFn: () => blocksApi.propose(proposalOf(draft)),
    onSuccess: async (request) => {
      await queryClient.invalidateQueries({ queryKey: [...BLOCKS_KEY, 'waiting'] })
      onSent(request)
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (errors.length === 0) propose.mutate()
  }
  return (
    <form className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3" onSubmit={submit} noValidate data-dp-blocks-form="">
      <h3 className="text-sm font-semibold">{t('blocks.form.title')}</h3>
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('blocks.form.kind')} className="w-32">
          <Select value={draft.kind} onChange={(e) => set({ kind: e.target.value as BlockKind })} data-dp-blocks-form-kind="">
            {BLOCK_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`blocks.kind.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('blocks.form.what')} className="w-40">
          <Select value={draft.itemScope} onChange={(e) => set({ itemScope: e.target.value as BlockItemScope })}>
            {BLOCK_ITEM_SCOPES.map((s) => (
              <option key={s} value={s}>
                {t(`blocks.itemScope.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('blocks.form.whatKey')} className="w-48" error={error('itemKey')}>
          <Input value={draft.itemKey} onChange={(e) => set({ itemKey: e.target.value })} data-dp-blocks-form-item="" />
        </Field>
        <Field label={t('blocks.form.where')} className="w-44">
          <Select value={draft.storeScope} onChange={(e) => set({ storeScope: e.target.value as BlockStoreScope })}>
            {BLOCK_STORE_SCOPES.map((s) => (
              <option key={s} value={s}>
                {t(`blocks.storeScope.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        {draft.storeScope !== 'all' && (
          <Field label={t('blocks.form.whereKey')} className="w-48" error={error('storeKey')}>
            <Input value={draft.storeKey} onChange={(e) => set({ storeKey: e.target.value })} data-dp-blocks-form-store="" />
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('blocks.form.from')} className="w-44" error={error('from')}>
          <Input type="date" value={draft.from} onChange={(e) => set({ from: e.target.value })} />
        </Field>
        <Field
          label={t('blocks.form.to')}
          className="w-56"
          hint={draft.kind === 'Uplift' ? t('blocks.form.toHintUplift') : t('blocks.form.toHintBlock')}
          error={error('to')}
        >
          <Input type="date" value={draft.to} onChange={(e) => set({ to: e.target.value })} data-dp-blocks-form-to="" />
        </Field>
        {draft.kind === 'Uplift' && (
          <Field label={t('blocks.form.percent')} className="w-28" error={error('percent')}>
            <Input value={draft.percent} onChange={(e) => set({ percent: e.target.value })} inputMode="decimal" data-dp-blocks-form-percent="" />
          </Field>
        )}
        <Field label={t('blocks.form.reason')} className="min-w-64 flex-1" error={error('reason')}>
          <Textarea rows={2} maxLength={400} value={draft.reason} onChange={(e) => set({ reason: e.target.value })} data-dp-blocks-form-reason="" />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">{t('blocks.form.nothingInForce')}</p>
      {propose.isError && <ErrorBanner className="p-2.5" title={t('blocks.form.failedTitle')} message={apiErrorMessage(propose.error, t('blocks.form.failed'))} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={propose.isPending} data-dp-blocks-form-submit="">
          {propose.isPending ? t('blocks.form.sending') : t('blocks.form.submit')}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t('blocks.form.cancel')}
        </Button>
      </div>
    </form>
  )
}
