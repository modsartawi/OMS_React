import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ExternalLink } from 'lucide-react'
import { ApiError } from '@/core/api'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { canAnswerCancellation } from './access'
import { IC_KEYS, icApi } from './api'
import { Age, Amounts, Day, Failed, IcFrame, IcOff, Loading, NS, Payer, useIc, WaitBadge } from './parts'
import { icRequestHref } from './paths'
import { reasonLabel, requestReasonLabel } from './rules'
import type { IcRequest, IcTeamFilter } from './wire'

/**
 * Insurance invoice cancellation — the insurance team's list (oms 1060, BackOffice 4962): every store's waiting requests,
 * oldest first as the server sends them, filtered by payer, reason, store and overdue, with the waiting and overdue counts
 * (always whole over the payer, reason and store filters). Each card says how long it has waited and, past its due day,
 * that it is OVERDUE in words; it opens the request, where the team answers. Behind `InsuranceCancellation:02`.
 */
export default function TeamListPage() {
  const { t } = useIc()
  return (
    <IcFrame wide>
      <ScreenGate can={canAnswerCancellation} ns={NS} keyPrefix="teamAccess" t={(k) => t(k)} title={t('team.title')} subtitle={t('team.subtitle')}>
        <TeamList />
      </ScreenGate>
    </IcFrame>
  )
}

const NO_FILTER: IcTeamFilter = { payer: '', reason: '', store: '', overdue: false }

function TeamList() {
  const { t, lang } = useIc()
  const [filter, setFilter] = useState<IcTeamFilter>(NO_FILTER)
  const [storeText, setStoreText] = useState('')
  const list = useQuery({ queryKey: IC_KEYS.team(filter), queryFn: () => icApi.team(filter), retry: false })
  const reasons = useQuery({ queryKey: IC_KEYS.reasons('REQUEST'), queryFn: () => icApi.reasons('REQUEST'), retry: false, staleTime: 3_600_000 })
  const set = (patch: Partial<IcTeamFilter>) => setFilter((f) => ({ ...f, ...patch }))
  if (list.error instanceof ApiError && list.error.statusCode === 404) return <IcOff />
  const payers = list.data?.payers ?? []
  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-team-list="">
      <div className="flex min-w-0 flex-wrap items-end gap-3">
        <Field label={t('team.payer')} className="min-w-0 max-w-full">
          <Select value={filter.payer} onChange={(e) => set({ payer: e.target.value })} className="max-w-full" data-ic-filter="payer">
            <option value="">{t('team.anyPayer')}</option>
            {payers.map((p) => (
              <option key={p.code} value={p.code}>
                {t('team.payerOption', { name: fsi(p.name || p.code), n: fsi(String(p.waiting)) })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('team.reason')} className="min-w-0 max-w-full">
          <Select value={filter.reason} onChange={(e) => set({ reason: e.target.value })} className="max-w-full" data-ic-filter="reason">
            <option value="">{t('team.anyReason')}</option>
            {(reasons.data ?? []).map((r) => (
              <option key={r.code} value={r.code}>
                {fsi(reasonLabel(r, lang))}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('team.store')} className="min-w-0">
          <Input
            value={storeText}
            onChange={(e) => setStoreText(e.target.value)}
            onBlur={() => set({ store: storeText.trim().toUpperCase() })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') set({ store: storeText.trim().toUpperCase() })
            }}
            dir="ltr"
            maxLength={30}
            className="w-28"
            data-ic-filter="store"
          />
        </Field>
        <Chip on={filter.overdue} onClick={() => set({ overdue: !filter.overdue })} data-ic-filter="overdue">
          {t('team.onlyOverdue')}
        </Chip>
      </div>
      {list.isError && <Failed error={list.error} />}
      {!list.data && !list.isError && <Loading />}
      {list.data && (
        <>
          <p className="flex flex-wrap gap-x-3 text-sm">
            <span data-ic-count-waiting={list.data.waiting}>{t('team.waiting', { n: fsi(String(list.data.waiting)) })}</span>
            <span className={list.data.overdue > 0 ? 'font-semibold text-danger-800' : 'text-muted-foreground'} data-ic-count-overdue={list.data.overdue}>
              {t('team.overdue', { n: fsi(String(list.data.overdue)) })}
            </span>
          </p>
          {list.data.requests.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-ic-empty="">
              {t('team.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {list.data.requests.map((r) => (
                <TeamCard key={r.requestId} request={r} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function TeamCard({ request: r }: { request: IcRequest }) {
  const { t, lang } = useIc()
  return (
    <li className={'flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 ' + (r.overdue ? 'border-danger-border' : 'border-border')} data-ic-request={r.requestId}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <WaitBadge request={r} />
        <span className="text-xs text-muted-foreground">
          {t('store.waitingFor')} <Age hours={r.ageHours} />
        </span>
        <span className="text-sm font-medium">
          <Ltr>{r.store}</Ltr>
        </span>
        <Payer code={r.payerCode} name={r.payerName} />
        <span className="ms-auto">
          <Link
            to={icRequestHref(r.requestId, lang)}
            className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline"
            data-ic-open={r.requestId}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            {t('team.open')}
          </Link>
        </span>
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="min-w-0 break-words">
          <span className="text-xs text-muted-foreground">{t('request.invoice')} </span>
          <Ltr>{r.trxNumber}</Ltr>
        </span>
        <span className="text-xs text-muted-foreground">
          <Day stamp={r.invoiceDay} />
        </span>
        <Amounts r={r} />
      </div>
      <span className="min-w-0 break-words text-sm">
        <span className="text-xs text-muted-foreground">{t('request.reason')}: </span>
        <bdi>{requestReasonLabel(r, lang)}</bdi>
        {r.note && (
          <>
            {' '}
            <span className="text-xs text-muted-foreground">
              <bdi>{r.note}</bdi>
            </span>
          </>
        )}
      </span>
    </li>
  )
}
