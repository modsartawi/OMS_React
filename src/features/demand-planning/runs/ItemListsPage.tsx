import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useSearchParams } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpProposal } from '@/core/models/demand-planning-changes'
import type { DpListException, DpListItem, DpMasterRule } from '@/core/models/demand-planning-masters'
import { LIST_SOURCES } from '@/core/models/demand-planning-masters'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canProposeMasters } from './access'
import DpGrid from './DpGrid'
import MasterChangeResult, { useOpenRequest } from './MasterChange'
import RequestLink from './RequestLink'
import { MASTERS_KEY, mastersApi } from './masters-api'
import {
  checkListChange,
  endProposal,
  itemListsHref,
  itemListsQuery,
  listProposal,
  localDay,
  periodOf,
  type ListChange,
  type ListKnown,
  type ListPlace,
} from './item-lists'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * Demand planning — item lists (oms 1032, BackOffice 4729, 4730): a store's list — the matrix plus the exceptions added
 * and less those removed — each item saying where it comes from and, when an exception decides, the rule; or a cluster's
 * exceptions. An item is added or removed for a store or a cluster with a period and a reason, and an exception ended, each
 * as a change request: nothing is in force until it is approved. A change that would change nothing (adding an item
 * already in the list) is refused here, before it is sent.
 *
 * Behind `DemandPlanning:03`; the forms on `DemandPlanningMasters:01`.
 */
export default function ItemListsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('itemLists.title')} subtitle={t('itemLists.subtitle')}>
      <ItemLists />
    </ScreenGate>
  )
}

function ItemLists() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = itemListsQuery(params.toString())
  const asked = ask.place.key !== ''
  const [typed, setTyped] = useState(ask)
  const [typedFor, setTypedFor] = useState(params.toString())
  if (typedFor !== params.toString()) {
    setTypedFor(params.toString())
    setTyped(ask)
  }
  const isStore = ask.place.scope === 'store'
  const list = useQuery({
    queryKey: [...MASTERS_KEY, 'list', ask.place.key, ask.day],
    queryFn: () => mastersApi.itemList(ask.place.key, ask.day),
    enabled: asked && isStore,
    retry: false,
  })
  const exceptions = useQuery({
    queryKey: [...MASTERS_KEY, 'exceptions', ask.place.scope, ask.place.key, ask.day],
    queryFn: () => mastersApi.exceptions(ask.place, ask.day),
    enabled: asked,
    retry: false,
  })
  const show = (e: FormEvent) => {
    e.preventDefault()
    const next = { place: { scope: typed.place.scope, key: typed.place.key.trim().toUpperCase() }, day: typed.day }
    setParams(new URLSearchParams(itemListsHref(next).split('?')[1] ?? ''))
  }
  const error = list.error ?? exceptions.error
  const known: ListKnown | null =
    exceptions.data && (!isStore || list.data) ? { list: isStore ? (list.data?.items ?? []) : null, exceptions: exceptions.data.exceptions } : null

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-item-lists="">
      <form className="flex flex-wrap items-end gap-3" onSubmit={show}>
        <Field label={t('itemLists.scope')} className="w-32">
          <Select
            value={typed.place.scope}
            onChange={(e) => setTyped({ ...typed, place: { ...typed.place, scope: e.target.value as ListPlace['scope'] } })}
            data-dp-lists-scope=""
          >
            <option value="store">{t('itemLists.scopes.store')}</option>
            <option value="cluster">{t('itemLists.scopes.cluster')}</option>
          </Select>
        </Field>
        <Field label={t(`itemLists.key.${typed.place.scope}`)} className="w-32">
          <Input value={typed.place.key} onChange={(e) => setTyped({ ...typed, place: { ...typed.place, key: e.target.value } })} data-dp-lists-key="" />
        </Field>
        <Field label={t('itemLists.day')} className="w-44">
          <Input type="date" value={typed.day} onChange={(e) => setTyped({ ...typed, day: e.target.value })} data-dp-lists-day="" />
        </Field>
        <Button type="submit" className="mb-0.5" disabled={typed.place.key.trim() === ''} data-dp-lists-show="">
          {t('itemLists.show')}
        </Button>
      </form>
      {!asked && <p className="text-sm text-muted-foreground">{t('itemLists.ask')}</p>}
      {asked && (list.isLoading || exceptions.isLoading) && <p className="text-sm text-muted-foreground">{t('itemLists.loading')}</p>}
      {switchedOff(error) ? (
        <p className="text-sm text-muted-foreground" data-dp-lists-off="">
          {t('itemLists.off')}
        </p>
      ) : (
        error && <ErrorBanner className="p-2.5" title={t('itemLists.failedTitle')} message={apiErrorMessage(error, t('itemLists.failed'))} />
      )}
      {known && <ChangeForm place={ask.place} known={known} />}
      {isStore && list.data && <StoreList items={list.data.items} counts={list.data} />}
      {!isStore && exceptions.data && <p className="text-sm text-muted-foreground">{t('itemLists.clusterNote')}</p>}
      {exceptions.data && <Exceptions rows={exceptions.data.exceptions} place={ask.place} />}
    </div>
  )
}

/** Opens a change request, then its page (the masters' reads are stale after it). */
function usePropose() {
  const client = useQueryClient()
  const openRequest = useOpenRequest()
  return useMutation({
    mutationFn: (proposal: DpProposal) => mastersApi.propose(proposal),
    onSuccess: async (request) => {
      await client.invalidateQueries({ queryKey: MASTERS_KEY })
      openRequest(request)
    },
  })
}

function ChangeForm({ place, known }: { place: ListPlace; known: ListKnown }) {
  const { t } = useTranslation(NS)
  const can = usePermissions()
  const empty = (): ListChange => ({ place, action: 'add', item: '', from: localDay(new Date()), to: '', reason: '' })
  const [change, setChange] = useState<ListChange>(empty)
  const [placeFor, setPlaceFor] = useState(`${place.scope}:${place.key}`)
  const [refused, setRefused] = useState<string | null>(null)
  const propose = usePropose()
  if (placeFor !== `${place.scope}:${place.key}`) {
    setPlaceFor(`${place.scope}:${place.key}`)
    setChange(empty())
    setRefused(null)
    propose.reset()
  }
  if (!canProposeMasters(can)) return <p className="text-xs text-muted-foreground">{t('masterChange.noGrant')}</p>

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const why = checkListChange({ ...change, place }, known)
    setRefused(why)
    if (why) return
    propose.mutate(listProposal({ ...change, place }))
  }
  return (
    <section className="rounded-lg border border-border bg-card p-3" data-dp-lists-change="">
      <h3 className="mb-2 text-sm font-semibold">
        {t(`itemLists.change.title.${place.scope}`, { key: fsi(place.key) })}
      </h3>
      <form className="flex flex-wrap items-start gap-3" onSubmit={submit}>
        <Field label={t('itemLists.change.action')} className="w-40">
          <Select value={change.action} onChange={(e) => setChange({ ...change, action: e.target.value as ListChange['action'] })} data-dp-lists-action="">
            <option value="add">{t('itemLists.change.add')}</option>
            <option value="remove">{t('itemLists.change.remove')}</option>
          </Select>
        </Field>
        <Field label={t('itemLists.change.item')} className="w-36">
          <Input value={change.item} onChange={(e) => setChange({ ...change, item: e.target.value })} inputMode="numeric" data-dp-lists-item="" />
        </Field>
        <Field label={t('itemLists.change.from')} className="w-40">
          <Input type="date" value={change.from} onChange={(e) => setChange({ ...change, from: e.target.value })} data-dp-lists-from="" />
        </Field>
        <Field label={t('itemLists.change.to')} hint={t('itemLists.change.toHint')} className="w-40">
          <Input type="date" value={change.to} onChange={(e) => setChange({ ...change, to: e.target.value })} data-dp-lists-to="" />
        </Field>
        <Field label={t('itemLists.change.reason')} className="min-w-60 flex-1">
          <Textarea rows={2} maxLength={400} value={change.reason} onChange={(e) => setChange({ ...change, reason: e.target.value })} data-dp-lists-reason="" />
        </Field>
        <Button type="submit" className="mt-5" disabled={propose.isPending} data-dp-lists-propose="">
          {t('masterChange.submit')}
        </Button>
      </form>
      {refused && (
        <p className="mt-2 text-sm text-danger-800" data-dp-lists-refused={refused}>
          {t(`itemLists.change.refusal.${refused}`)}
        </p>
      )}
      <div className="mt-2">
        <MasterChangeResult error={propose.error} />
      </div>
    </section>
  )
}

/**
 * A list exception's rule: its place, period, reason and request. Mounted as a cell renderer, so no `fsi` (bidi.md): each value
 * is isolated through a `<Trans>` slot (`<v>` = `Ltr`), the reason in `<bdi>`.
 */
function RuleCell({ rule }: { rule: DpMasterRule }) {
  const { t } = useTranslation(NS)
  const period = periodOf(rule)
  const slot = { v: <Ltr /> }
  return (
    <span data-dp-list-rule={rule.ruleId}>
      <bdi>
        <Trans t={t} i18nKey={`itemLists.storeScope.${rule.storeScope}`} values={{ key: rule.storeKey }} components={slot} defaults={rule.storeScope} />
      </bdi>
      {' · '}
      {period.from === 'always' ? t('itemLists.always') : <Trans t={t} i18nKey="itemLists.from" values={{ day: period.from }} components={slot} />}
      {' · '}
      {period.to === '' ? t('itemLists.noEnd') : <Trans t={t} i18nKey="itemLists.until" values={{ day: period.to }} components={slot} />}
      {rule.reason && (
        <>
          {' · '}
          <bdi>{rule.reason}</bdi>
        </>
      )}
      {' · '}
      {rule.requestId ? (
        <RequestLink id={rule.requestId}>
          <Trans t={t} i18nKey="itemLists.request" values={{ id: rule.requestId }} components={slot} />
        </RequestLink>
      ) : (
        t('itemLists.imported')
      )}
    </span>
  )
}

const SOURCE_SEV = { matrix: 'mute', added: 'ok', removed: 'warn' } as const

function SourceBadge({ source }: { source: string }) {
  const { t } = useTranslation(NS)
  return (
    <span data-dp-list-source={source}>
      <StatusBadge sev={SOURCE_SEV[source as keyof typeof SOURCE_SEV] ?? 'mute'}>{t(`itemLists.source.${source}`, { defaultValue: source })}</StatusBadge>
    </span>
  )
}

function StoreList({ items, counts }: { items: DpListItem[]; counts: { inList: number; matrix: number; added: number; removed: number } }) {
  const { t } = useTranslation(NS)
  const [source, setSource] = useState('')
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const s = search.trim().toUpperCase()
    return items.filter((i) => (source === '' || i.source === source) && (s === '' || i.item.toUpperCase().includes(s)))
  }, [items, source, search])
  const columns = useMemo<ColDef<DpListItem>[]>(
    () => [
      { field: 'item', headerName: t('itemLists.col.item'), width: 110 },
      { field: 'category', headerName: t('itemLists.col.category'), width: 110 },
      { field: 'grade', headerName: t('itemLists.col.grade'), width: 80, type: 'numericColumn' },
      { field: 'cluster', headerName: t('itemLists.col.cluster'), width: 85, type: 'numericColumn' },
      {
        field: 'source',
        headerName: t('itemLists.col.source'),
        width: 120,
        cellRenderer: (p: { data?: DpListItem }) => (p.data ? <SourceBadge source={p.data.source} /> : null),
      },
      {
        colId: 'rule',
        headerName: t('itemLists.col.rule'),
        flex: 1,
        minWidth: 260,
        cellRenderer: (p: { data?: DpListItem }) => (p.data?.exception ? <RuleCell rule={p.data.exception} /> : null),
      },
    ],
    [t],
  )
  return (
    <section className="flex flex-col gap-2" data-dp-store-list="">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium" data-dp-list-in={counts.inList}>
          {t('itemLists.inList', { count: counts.inList })}
        </span>
        <Chip on={source === ''} onClick={() => setSource('')} data-dp-list-filter="">
          {t('itemLists.all', { count: counts.matrix + counts.added + counts.removed })}
        </Chip>
        {LIST_SOURCES.map((s) => (
          <Chip key={s} on={source === s} onClick={() => setSource(s)} data-dp-list-filter={s}>
            {t(`itemLists.count.${s}`, { count: counts[s] })}
          </Chip>
        ))}
        <Field label={t('itemLists.search')} hideLabel className="w-40">
          <Input value={search} placeholder={t('itemLists.search')} onChange={(e) => setSearch(e.target.value)} data-dp-list-search="" />
        </Field>
      </div>
      <DpGrid rows={rows} columns={columns} rowId={(r) => r.item} marker={{ 'data-dp-list-grid': '' }} />
    </section>
  )
}

function Exceptions({ rows, place }: { rows: DpListException[]; place: ListPlace }) {
  const { t } = useTranslation(NS)
  const can = usePermissions()
  const [ending, setEnding] = useState<DpMasterRule | null>(null)
  const columns = useMemo<ColDef<DpListException>[]>(
    () => [
      { colId: 'item', headerName: t('itemLists.col.item'), width: 110, valueGetter: (p) => p.data?.rule.itemKey ?? '' },
      {
        colId: 'source',
        headerName: t('itemLists.col.source'),
        width: 120,
        cellRenderer: (p: { data?: DpListException }) => (p.data ? <SourceBadge source={p.data.added ? 'added' : 'removed'} /> : null),
      },
      {
        colId: 'state',
        headerName: t('itemLists.col.state'),
        width: 120,
        valueGetter: (p) => (p.data ? t(p.data.inForce ? 'itemLists.state.inForce' : 'itemLists.state.later') : ''),
      },
      {
        colId: 'rule',
        headerName: t('itemLists.col.rule'),
        flex: 1,
        minWidth: 260,
        cellRenderer: (p: { data?: DpListException }) => (p.data ? <RuleCell rule={p.data.rule} /> : null),
      },
      ...(canProposeMasters(can)
        ? [
            {
              colId: 'end',
              headerName: '',
              width: 90,
              cellRenderer: (p: { data?: DpListException }) =>
                p.data ? (
                  <Button variant="outlined" onClick={() => setEnding(p.data!.rule)} data-dp-exception-end={p.data.rule.ruleId}>
                    {t('itemLists.end.button')}
                  </Button>
                ) : null,
            } as ColDef<DpListException>,
          ]
        : []),
    ],
    [t, can],
  )
  return (
    <section className="flex flex-col gap-2" data-dp-exceptions="">
      <h3 className="text-sm font-semibold">{t(`itemLists.exceptions.${place.scope}`, { key: fsi(place.key) })}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('itemLists.exceptions.none')}</p>
      ) : (
        <DpGrid rows={rows} columns={columns} rowId={(r) => r.rule.ruleId} height="h-[18rem]" marker={{ 'data-dp-exception-grid': '' }} />
      )}
      {ending && <EndDialog rule={ending} onClose={() => setEnding(null)} />}
    </section>
  )
}

function EndDialog({ rule, onClose }: { rule: DpMasterRule; onClose: () => void }) {
  const { t } = useTranslation(NS)
  const [day, setDay] = useState(localDay(new Date()))
  const [reason, setReason] = useState('')
  const [refused, setRefused] = useState<'day' | 'reason' | null>(null)
  const propose = usePropose()
  const submit = () => {
    const why = day === '' ? 'day' : reason.trim() === '' ? 'reason' : null
    setRefused(why)
    if (!why) propose.mutate(endProposal(rule, day, reason))
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={t('itemLists.end.title', { item: fsi(rule.itemKey) })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('itemLists.end.close')}
          </Button>
          {!propose.data && (
            <Button onClick={submit} disabled={propose.isPending} data-dp-end-propose="">
              {t('masterChange.submit')}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm">
          <RuleCell rule={rule} />
        </p>
        <Field label={t('itemLists.end.day')}>
          <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} data-dp-end-day="" />
        </Field>
        <Field label={t('itemLists.change.reason')}>
          <Textarea rows={2} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} data-dp-end-reason="" />
        </Field>
        {refused && <p className="text-sm text-danger-800">{t(`itemLists.end.refusal.${refused}`)}</p>}
        <MasterChangeResult error={propose.error} />
      </div>
    </Modal>
  )
}
