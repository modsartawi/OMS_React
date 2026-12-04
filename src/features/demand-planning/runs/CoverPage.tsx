import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColDef } from 'ag-grid-community'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpRule, DpWhySetting, DpWhyView } from '@/core/models/demand-planning-why'
import { ROUND_TYPES, RULE_KINDS } from '@/core/models/demand-planning-why'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canProposeMasters } from './access'
import DpGrid, { num } from './DpGrid'
import MasterChangeResult, { useOpenRequest } from './MasterChange'
import RequestLink from './RequestLink'
import { MASTERS_KEY, mastersApi } from './masters-api'
import {
  checkSetting,
  coverHref,
  coverQuery,
  coverRows,
  outranks,
  rankOf,
  RULES_FILTERS,
  RULES_PAGE,
  rulesListError,
  rulesListQuery,
  rulesListRows,
  rulesListSearch,
  rulesParams,
  scopeChoices,
  settingProposal,
  type RulesFilter,
  type RulesListAsk,
  type RulesListRow,
  type ScopeChoice,
  type SettingChange,
  type SettingRefusal,
} from './cover'
import { localDay, periodOf } from './item-lists'
import { switchedOff } from './supply'
import { WHY_KEY, whyApi } from './why-api'

const NS = 'demand-planning-runs'

/**
 * Demand planning — cover settings (oms 1032, BackOffice 4726, 4730). Two parts:
 * - the rules by place: a store's, a cluster's, a category's or an item's own rules (`GET Masters/Rules`, filter mode), each
 *   with its scope and rank, most specific first, its period, state and change request;
 * - for one store and item, the cover days, minimum cover, lead time, safety days, pack and rounding in force
 *   (`GET Masters/Why`), each with the rule that set it, and a new value proposed at a place of the reader's choosing (the
 *   store or its cluster or warehouse or all stores; the item or its category or supplier or all items), as a change request
 *   that then opens. The page says whether the new rule would outrank the one in force.
 *
 * Behind `DemandPlanning:03`; the change on `DemandPlanningMasters:01`.
 */
export default function CoverPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('cover.title')} subtitle={t('cover.subtitle')}>
      <Cover />
    </ScreenGate>
  )
}

function Cover() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = coverQuery(params.toString())
  const asked = ask.store !== '' && ask.item !== ''
  const [typed, setTyped] = useState(ask)
  const [typedFor, setTypedFor] = useState(params.toString())
  if (typedFor !== params.toString()) {
    setTypedFor(params.toString())
    setTyped(ask)
  }
  const answer = useQuery({
    queryKey: [...WHY_KEY, ask.store, ask.item, ask.day],
    queryFn: () => whyApi.why(ask.store, ask.item, ask.day),
    enabled: asked,
    retry: false,
  })
  const show = (e: FormEvent) => {
    e.preventDefault()
    const next = { store: typed.store.trim().toUpperCase(), item: typed.item.trim(), day: typed.day }
    setParams(new URLSearchParams(coverHref(next).split('?')[1] ?? ''))
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-cover="">
      <RulesList />
      <h3 className="text-sm font-semibold">{t('cover.one.title')}</h3>
      <form className="flex flex-wrap items-end gap-3" onSubmit={show}>
        <Field label={t('cover.store')} className="w-32">
          <Input value={typed.store} onChange={(e) => setTyped({ ...typed, store: e.target.value })} data-dp-cover-store="" />
        </Field>
        <Field label={t('cover.item')} className="w-48">
          <Input value={typed.item} onChange={(e) => setTyped({ ...typed, item: e.target.value })} inputMode="numeric" data-dp-cover-item="" />
        </Field>
        <Field label={t('cover.day')} className="w-44">
          <Input type="date" value={typed.day} onChange={(e) => setTyped({ ...typed, day: e.target.value })} data-dp-cover-day="" />
        </Field>
        <Button type="submit" className="mb-0.5" disabled={typed.store.trim() === '' || typed.item.trim() === ''} data-dp-cover-show="">
          {t('cover.show')}
        </Button>
      </form>
      {!asked && <p className="text-sm text-muted-foreground">{t('cover.ask')}</p>}
      {asked && answer.isPending && <p className="text-sm text-muted-foreground">{t('cover.loading')}</p>}
      {switchedOff(answer.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-cover-off="">
          {t('cover.off')}
        </p>
      ) : (
        answer.isError && <ErrorBanner className="p-2.5" title={t('cover.failedTitle')} message={apiErrorMessage(answer.error, t('cover.failed'))} />
      )}
      {answer.data && <Settings view={answer.data} />}
    </div>
  )
}

/** The rules by place: filtered by a store, a cluster, a category or an item, most specific first (`Masters/Rules`). */
function RulesList() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = rulesListQuery(params.toString())
  const day = params.get('day') ?? ''
  const [typed, setTyped] = useState(ask)
  const [typedFor, setTypedFor] = useState(params.toString())
  const [tried, setTried] = useState(false)
  if (typedFor !== params.toString()) {
    setTypedFor(params.toString())
    setTyped(ask)
  }
  const asked = rulesListError(ask) === null
  const list = useQuery({
    queryKey: [...MASTERS_KEY, 'rules', ask.by, ask.key, ask.kind, ask.page, day],
    queryFn: () => mastersApi.rules(rulesParams(ask, day, RULES_PAGE)),
    enabled: asked,
    retry: false,
  })
  const go = (next: RulesListAsk) => setParams(new URLSearchParams(rulesListSearch(next, params.toString())))
  const apply = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (rulesListError(typed) === null) go({ ...typed, page: 1 })
  }
  const typedError = tried ? rulesListError(typed) : null
  const rows = useMemo(() => rulesListRows(list.data?.rules ?? []), [list.data])
  return (
    <section className="flex flex-col gap-2" data-dp-cover-rules="">
      <h3 className="text-sm font-semibold">{t('cover.list.title')}</h3>
      <form className="flex flex-wrap items-end gap-3" onSubmit={apply} noValidate>
        <Field label={t('cover.list.by')} className="w-36">
          <Select value={typed.by} onChange={(e) => setTyped({ ...typed, by: e.target.value as RulesFilter })} data-dp-cover-rules-by="">
            {RULES_FILTERS.map((f) => (
              <option key={f} value={f}>
                {t(`cover.list.filter.${f}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('cover.list.key')} className="w-36" error={typedError ? t(`cover.list.error.${typedError}`) : undefined}>
          <Input value={typed.key} onChange={(e) => setTyped({ ...typed, key: e.target.value })} data-dp-cover-rules-key="" />
        </Field>
        <Field label={t('cover.list.kind')} className="w-52">
          <Select value={typed.kind} onChange={(e) => setTyped({ ...typed, kind: e.target.value })} data-dp-cover-rules-kind="">
            <option value="">{t('cover.list.allKinds')}</option>
            {RULE_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`why.kind.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" className="mb-0.5" data-dp-cover-rules-show="">
          {t('cover.show')}
        </Button>
      </form>
      {!asked && <p className="text-sm text-muted-foreground">{t('cover.list.ask')}</p>}
      {asked && list.isPending && <p className="text-sm text-muted-foreground">{t('cover.loading')}</p>}
      {switchedOff(list.error) ? (
        <p className="text-sm text-muted-foreground">{t('cover.off')}</p>
      ) : (
        list.isError && <ErrorBanner className="p-2.5" title={t('cover.failedTitle')} message={apiErrorMessage(list.error, t('cover.failed'))} />
      )}
      {list.data &&
        (rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('cover.list.empty')}</p>
        ) : (
          <>
            <RulesGrid rows={rows} />
            <p className="text-xs text-muted-foreground">{t('why.settings.order')}</p>
            {list.data.total > RULES_PAGE && (
              <GridPager page={ask.page} pageSize={RULES_PAGE} totalMatches={list.data.total} busy={list.isFetching} onPage={(page) => go({ ...ask, page })} />
            )}
          </>
        ))}
    </section>
  )
}

const RULE_STATE_SEV = { inForce: 'ok', waiting: 'warn', later: 'go' } as const

function RulesGrid({ rows }: { rows: RulesListRow[] }) {
  const { t } = useTranslation(NS)
  const columns = useMemo<ColDef<RulesListRow>[]>(
    () => [
      { colId: 'kind', headerName: t('cover.col.setting'), width: 170, valueGetter: (p) => (p.data ? t(`why.kind.${p.data.kind}`, { defaultValue: p.data.kind }) : '') },
      {
        colId: 'value',
        headerName: t('cover.col.value'),
        width: 130,
        valueGetter: (p) => {
          if (!p.data) return ''
          const name = ROUND_TYPES[p.data.value]
          return (p.data.kind === 'Rounding' || p.data.kind === 'ZeroStockRounding') && name ? t(`why.rounding.${name}`) : num(p.data.value, 3)
        },
      },
      {
        colId: 'where',
        headerName: t('cover.list.col.where'),
        width: 170,
        valueGetter: (p) => (p.data ? t(`why.storeScope.${p.data.storeScope}`, { key: p.data.storeKey, defaultValue: p.data.storeScope }) : ''),
      },
      {
        colId: 'what',
        headerName: t('cover.list.col.what'),
        width: 160,
        valueGetter: (p) => (p.data ? t(`why.itemScope.${p.data.itemScope}`, { key: p.data.itemKey, defaultValue: p.data.itemScope }) : ''),
      },
      { field: 'rank', headerName: t('cover.col.rank'), width: 80, type: 'numericColumn' },
      { colId: 'from', headerName: t('cover.col.since'), width: 115, valueGetter: (p) => (p.data ? p.data.from || t('why.settings.always') : '') },
      { colId: 'to', headerName: t('cover.list.col.to'), width: 115, valueGetter: (p) => (p.data ? p.data.to || t('itemLists.noEnd') : '') },
      {
        colId: 'state',
        headerName: t('cover.list.col.state'),
        width: 150,
        valueGetter: (p) => (p.data ? t(`cover.list.state.${p.data.state}`) : ''),
        cellRenderer: (p: { data?: RulesListRow; value?: string }) =>
          p.data ? (
            <span data-dp-cover-rule-state={p.data.state}>
              <StatusBadge sev={RULE_STATE_SEV[p.data.state]}>{p.value}</StatusBadge>
            </span>
          ) : null,
      },
      {
        colId: 'reason',
        headerName: t('cover.list.col.reason'),
        flex: 1,
        minWidth: 160,
        valueGetter: (p) => (p.data ? p.data.reason || t(`why.origin.${p.data.origin}`, { defaultValue: p.data.origin }) : ''),
      },
      {
        colId: 'request',
        headerName: t('cover.col.request'),
        width: 150,
        valueGetter: (p) => p.data?.requestId ?? '',
        cellRenderer: (p: { data?: RulesListRow }) => (p.data ? p.data.requestId ? <RequestLink id={p.data.requestId} /> : t('itemLists.imported') : null),
      },
    ],
    [t],
  )
  return <DpGrid rows={rows} columns={columns} rowId={(r) => r.id} marker={{ 'data-dp-cover-rules-grid': '' }} />
}

function Settings({ view }: { view: DpWhyView }) {
  const { t } = useTranslation(NS)
  const can = usePermissions()
  const propose = canProposeMasters(can)
  const [changing, setChanging] = useState<DpWhySetting | null>(null)
  const unknown = t('why.place.unknown')
  return (
    <>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm" data-dp-cover-place="">
        {(
          [
            ['category', view.category],
            ['supplier', view.supplier],
            ['cluster', view.cluster !== null ? String(view.cluster) : ''],
            ['warehouses', view.warehouses.join(', ')],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex gap-1.5">
            <dt className="text-muted-foreground">{t(`why.place.${k}`)}</dt>
            <dd className="font-medium">{v ? <Ltr>{v}</Ltr> : unknown}</dd>
          </div>
        ))}
      </dl>
      <section className="rounded-lg border border-border bg-card p-3" data-dp-cover-settings="">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                {(['setting', 'value', 'setBy', 'rank', 'since', 'request'] as const).map((c) => (
                  <th key={c} className="pb-1 pe-3 text-start font-medium">
                    {t(`cover.col.${c}`)}
                  </th>
                ))}
                {propose && <th />}
              </tr>
            </thead>
            <tbody>
              {coverRows(view).map((row) => (
                <tr key={row.kind} className="border-t border-border align-top" data-dp-cover-setting={row.kind}>
                  <td className="py-1 pe-3">{t(`why.kind.${row.kind}`, { defaultValue: row.kind })}</td>
                  <td className="py-1 pe-3 tabular-nums">
                    {row.value === null ? <span className="text-muted-foreground">{t('why.settings.none')}</span> : <Value kind={row.kind} value={row.value} />}
                  </td>
                  <td className="py-1 pe-3">{row.rule && <ScopeText rule={row.rule} />}</td>
                  <td className="py-1 pe-3 tabular-nums" data-dp-cover-rank={row.rule?.rank ?? ''}>
                    {row.rule && <Ltr>{String(row.rule.rank)}</Ltr>}
                  </td>
                  <td className="py-1 pe-3">{row.rule && <Period rule={row.rule} />}</td>
                  <td className="py-1 pe-3">
                    {row.rule && (row.rule.requestId ? <RequestLink id={row.rule.requestId} /> : t('itemLists.imported'))}
                  </td>
                  {propose && (
                    <td className="py-1 text-end">
                      <Button variant="outlined" onClick={() => setChanging(row)} data-dp-cover-change={row.kind}>
                        {t('cover.change.button')}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t('why.settings.order')}</p>
        {!propose && <p className="mt-1 text-xs text-muted-foreground">{t('masterChange.noGrant')}</p>}
      </section>
      {changing && <ChangeDialog view={view} setting={changing} onClose={() => setChanging(null)} />}
    </>
  )
}

function Value({ kind, value }: { kind: string; value: number }) {
  const { t } = useTranslation(NS)
  const name = ROUND_TYPES[value]
  return kind === 'Rounding' && name ? <>{t(`why.rounding.${name}`)}</> : <Ltr>{num(value, 3)}</Ltr>
}

function ScopeText({ rule }: { rule: DpRule }) {
  const { t } = useTranslation(NS)
  return (
    <span data-dp-cover-rule={rule.ruleId}>
      <bdi>{t(`why.storeScope.${rule.storeScope}`, { key: fsi(rule.storeKey), defaultValue: rule.storeScope })}</bdi> ·{' '}
      <bdi>{t(`why.itemScope.${rule.itemScope}`, { key: fsi(rule.itemKey), defaultValue: rule.itemScope })}</bdi>
    </span>
  )
}

function Period({ rule }: { rule: DpRule }) {
  const { t } = useTranslation(NS)
  const p = periodOf(rule)
  return (
    <div>
      {p.from === 'always' ? t('why.settings.always') : <Ltr>{p.from}</Ltr>}
      {p.to && <div className="text-xs text-muted-foreground">{t('why.settings.until', { day: fsi(p.to) })}</div>}
    </div>
  )
}

const choiceKey = (c: ScopeChoice) => `${c.scope}:${c.key}`

function ChangeDialog({ view, setting, onClose }: { view: DpWhyView; setting: DpWhySetting; onClose: () => void }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const choices = scopeChoices(view)
  const current = setting.rule
  // The form opens at the place of the rule in force (a change of that rule), else at the store and item.
  const at = (list: ScopeChoice[], scope: string | undefined, key: string | undefined) =>
    list.find((c) => c.scope === scope && c.key.toUpperCase() === (key ?? '').toUpperCase()) ?? list[0]
  const [store, setStore] = useState(at(choices.store, current?.storeScope, current?.storeKey))
  const [item, setItem] = useState(at(choices.item, current?.itemScope, current?.itemKey))
  const [value, setValue] = useState(setting.value === null ? '' : String(setting.value))
  const [from, setFrom] = useState(localDay(new Date()))
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [refused, setRefused] = useState<SettingRefusal | null>(null)
  const openRequest = useOpenRequest()
  const propose = useMutation({
    mutationFn: () => mastersApi.propose(settingProposal(change, current)),
    onSuccess: async (request) => {
      await client.invalidateQueries({ queryKey: [...MASTERS_KEY] })
      openRequest(request)
    },
  })
  const change: SettingChange = {
    kind: setting.kind,
    scope: { storeScope: store.scope, storeKey: store.key, itemScope: item.scope, itemKey: item.key },
    value,
    from,
    to,
    reason,
  }
  const rank = rankOf(store.scope, item.scope)
  const wins = outranks(change.scope, from, current) === 'wins'
  const submit = () => {
    const why = checkSetting(change, current)
    setRefused(why)
    if (!why) propose.mutate()
  }
  const kindName = t(`why.kind.${setting.kind}`, { defaultValue: setting.kind })
  return (
    <Modal
      open
      onClose={onClose}
      width="36rem"
      title={t('cover.change.title', { setting: kindName })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('itemLists.end.close')}
          </Button>
          {!propose.data && (
            <Button onClick={submit} disabled={propose.isPending} data-dp-cover-propose="">
              {t('masterChange.submit')}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3" data-dp-cover-dialog={setting.kind}>
        <div className="flex flex-wrap gap-3">
          <Field label={t('cover.change.storeScope')} className="min-w-44 flex-1">
            <Select
              value={choiceKey(store)}
              onChange={(e) => setStore(choices.store.find((c) => choiceKey(c) === e.target.value) ?? choices.store[0])}
              data-dp-cover-store-scope=""
            >
              {choices.store.map((c) => (
                <option key={choiceKey(c)} value={choiceKey(c)}>
                  {t(`why.storeScope.${c.scope}`, { key: fsi(c.key) })}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('cover.change.itemScope')} className="min-w-44 flex-1">
            <Select
              value={choiceKey(item)}
              onChange={(e) => setItem(choices.item.find((c) => choiceKey(c) === e.target.value) ?? choices.item[0])}
              data-dp-cover-item-scope=""
            >
              {choices.item.map((c) => (
                <option key={choiceKey(c)} value={choiceKey(c)}>
                  {t(`why.itemScope.${c.scope}`, { key: fsi(c.key) })}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="text-xs text-muted-foreground" data-dp-cover-outranks={wins ? 'wins' : 'loses'}>
          {t('cover.change.rank', { rank })}{' '}
          {wins ? t('cover.change.wins') : t('cover.change.loses', { rank: current?.rank ?? '' })}
        </p>
        <div className="flex flex-wrap gap-3">
          <Field label={t('cover.change.value')} className="w-40">
            {setting.kind === 'Rounding' ? (
              <Select value={value} onChange={(e) => setValue(e.target.value)} data-dp-cover-value="">
                {ROUND_TYPES.map((r, i) => (
                  <option key={r} value={String(i)}>
                    {t(`why.rounding.${r}`)}
                  </option>
                ))}
              </Select>
            ) : (
              <Input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" data-dp-cover-value="" />
            )}
          </Field>
          <Field label={t('itemLists.change.from')} className="w-40">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} data-dp-cover-from="" />
          </Field>
          <Field label={t('itemLists.change.to')} hint={t('itemLists.change.toHint')} className="w-40">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} data-dp-cover-to="" />
          </Field>
        </div>
        <Field label={t('itemLists.change.reason')}>
          <Textarea rows={2} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} data-dp-cover-reason="" />
        </Field>
        {refused && (
          <p className="text-sm text-danger-800" data-dp-cover-refused={refused}>
            {t(`cover.change.refusal.${refused}`)}
          </p>
        )}
        <MasterChangeResult error={propose.error} />
      </div>
    </Modal>
  )
}
