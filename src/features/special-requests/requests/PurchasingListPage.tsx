import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Ban, CalendarClock, Loader2, Search, Tag } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import type { SrAccess, SrPurchasingItem, SrReason } from '@/core/models/special-requests'
import { usePermissions } from '@/core/permissions'
import { canAnswerSpecialRequestsPurchasing, canListSpecialRequestsPurchasing } from '@/core/special-requests/access'
import { expectBlock, purchasingRefuseBlock } from '@/core/special-requests/lists'
import { dayOf } from '@/core/special-requests/requests'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { formatPair, fsi } from '@/core/util/bidi'
import { SR_KEYS, srApi, srListsApi } from './api'
import { ITEM_QUERY_MIN } from './form'
import { Block, OpenRequest, RefuseFields, useListsSettled, WaitBadge } from './lists-parts'
import { Customer, LineItem, LineState, NS, RefusalBanner, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

/**
 * Special requests — purchasing's list (oms 1048, BackOffice spec 4780 / 4784, 4787): every store's lines waiting for stock,
 * oldest request first, each with what its warehouse has on open purchase orders (and how much of it is past due) and the
 * next delivery day. Purchasing sets the day it EXPECTS the item (an expectation the store reads as such, never a promise),
 * gives a described line its item number (found with the item search, or typed), or refuses the line with a reason of the
 * server's list — never without one. Behind `SpecialRequestsPurchasing:03`; answering `:02`. Cards: no sideways scroll.
 */
export default function PurchasingListPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate
        can={canListSpecialRequestsPurchasing}
        ns={NS}
        keyPrefix="purchasingAccess"
        t={(k) => t(k)}
        title={t('purchasing.title')}
        subtitle={t('purchasing.subtitle')}
      >
        <PurchasingList />
      </ScreenGate>
    </SrFrame>
  )
}

function PurchasingList() {
  const { t } = useSr()
  const { access, off } = useSrAccess()
  const mayAnswer = canAnswerSpecialRequestsPurchasing(usePermissions())
  const list = useQuery({ queryKey: SR_KEYS.purchasing, queryFn: srListsApi.purchasing, retry: false, enabled: !off })
  const reasons = useQuery({ queryKey: SR_KEYS.purchasingReasons, queryFn: srListsApi.purchasingReasons, retry: false, staleTime: 3_600_000, enabled: mayAnswer && !off })
  const listOff = list.error instanceof ApiError && list.error.statusCode === 404
  if (off || listOff) return <SrOff />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-purchasing-list="">
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!list.data && !list.isError && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('purchasing.count', { n: fsi(String(list.data.length)) })}</p>
          {list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sr-empty="">
              {t('purchasing.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {list.data.map((item) => (
                <PurchasingCard key={item.line.lineId} item={item} access={access.data} reasons={reasons.data ?? []} mayAnswer={mayAnswer} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function PurchasingCard({ item, access, reasons, mayAnswer }: { item: SrPurchasingItem; access: SrAccess | undefined; reasons: SrReason[]; mayAnswer: boolean }) {
  const { t } = useSr()
  const { request: r, line: l } = item
  const next = dayOf(item.nextExpected)
  return (
    <li className={'flex min-w-0 flex-col gap-2 rounded-lg border p-3 ' + (item.overdue ? 'border-danger-border' : 'border-border')} data-sr-line={l.lineId}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <WaitBadge wait={item} />
        <span className="text-xs">
          <StorePair request={r} />
        </span>
        <span className="text-xs text-muted-foreground">{t('lists.waitingSince', { date: fsi(dayOf(item.waitingSince)) })}</span>
        <span className="ms-auto">
          <OpenRequest requestId={r.requestId} />
        </span>
      </div>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 text-sm">
        <span className="min-w-0 break-words">
          <LineItem line={l} /> <span className="text-xs text-muted-foreground">{t('line.qty', { qty: fsi(String(l.qty)) })}</span>
        </span>
        <LineState line={l} request={r} />
      </div>
      <dl className="flex min-w-0 flex-wrap gap-x-5 gap-y-1 text-xs" data-sr-inbound="">
        {l.warehouse && (
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t('purchasing.warehouse')}</dt>
            <dd>
              <Ltr>{l.storageLocation ? formatPair(l.warehouse, l.storageLocation) : l.warehouse}</Ltr>
            </dd>
          </div>
        )}
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{t('purchasing.openQty')}</dt>
          <dd data-sr-open-qty={item.openQty}>
            <Ltr>{String(item.openQty)}</Ltr>
          </dd>
        </div>
        {item.overdueQty > 0 && (
          <div className="flex gap-1" data-sr-overdue-qty={item.overdueQty}>
            <dt className="text-muted-foreground">{t('purchasing.overdueQty')}</dt>
            <dd>
              <Ltr>{String(item.overdueQty)}</Ltr>
            </dd>
          </div>
        )}
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{t('purchasing.nextExpected')}</dt>
          <dd>{next ? <Ltr>{next}</Ltr> : t('purchasing.noOrder')}</dd>
        </div>
      </dl>
      <Customer request={r} access={access} />
      {mayAnswer && <PurchasingAnswer item={item} reasons={reasons} />}
    </li>
  )
}

type Mode = 'expect' | 'code' | 'refuse'

/** Purchasing's answer to one line: an expected day, a described line's item, or a refusal with its reason. */
function PurchasingAnswer({ item, reasons }: { item: SrPurchasingItem; reasons: SrReason[] }) {
  const { t } = useSr()
  const l = item.line
  const described = !l.item && l.stateReason === 'Described'
  const [mode, setMode] = useState<Mode | null>(null)
  const [day, setDay] = useState(dayOf(l.expectedOn))
  const [code, setCode] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const settled = useListsSettled()
  const send = useMutation({
    mutationFn: () =>
      mode === 'expect' ? srListsApi.expect(l.lineId, day) : mode === 'code' ? srListsApi.code(l.lineId, code.trim()) : srListsApi.refuseLine(l.lineId, reason, note.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t(`purchasing.sent.${mode}`))
      setMode(null)
      settled(next)
    },
  })
  const block =
    mode === 'expect' ? expectBlock(day, new Date()) : mode === 'code' ? (code.trim() === '' ? 'item' : null) : mode === 'refuse' ? purchasingRefuseBlock(reason, note, reasons) : null
  const pick = (m: Mode) => {
    setMode(m)
    send.reset()
  }
  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-2" data-sr-purchasing-answer={l.lineId}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={mode === 'expect' ? 'primary' : 'outlined'} onClick={() => pick('expect')} data-sr-mode="expect">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden />
          {t('purchasing.expect')}
        </Button>
        {described && (
          <Button variant={mode === 'code' ? 'primary' : 'outlined'} onClick={() => pick('code')} data-sr-mode="code">
            <Tag className="h-3.5 w-3.5" aria-hidden />
            {t('purchasing.code')}
          </Button>
        )}
        <Button variant={mode === 'refuse' ? 'danger' : 'danger-outlined'} onClick={() => pick('refuse')} data-sr-mode="refuse">
          <Ban className="h-3.5 w-3.5" aria-hidden />
          {t('purchasing.refuse')}
        </Button>
      </div>
      {mode === 'expect' && (
        <Field label={t('purchasing.expectedOn')} hint={t('purchasing.expectHint')} className="min-w-0">
          <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} dir="ltr" className="w-fit max-w-full" data-sr-expect-day="" />
        </Field>
      )}
      {mode === 'code' && <CodeFields code={code} onCode={setCode} />}
      {mode === 'refuse' && <RefuseFields reasons={reasons} reason={reason} note={note} onReason={setReason} onNote={setNote} marker={l.lineId} />}
      {send.isError && <RefusalBanner error={send.error} titleKey="lists.refusedTitle" />}
      {mode && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Block block={block} prefix="lists.block" />
          <Button
            variant={mode === 'refuse' ? 'danger' : 'primary'}
            onClick={() => {
              if (sending.current || block) return
              sending.current = true
              send.mutate()
            }}
            disabled={block !== null || send.isPending}
            data-sr-answer-send={mode}
          >
            {send.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {t(`purchasing.send.${mode}`)}
          </Button>
        </div>
      )}
    </div>
  )
}

/** A described line's item: typed, or found with the item search (number, barcode or words) and picked. */
function CodeFields({ code, onCode }: { code: string; onCode: (item: string) => void }) {
  const { t } = useSr()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const found = useQuery({ queryKey: SR_KEYS.items(q), queryFn: () => srApi.items(q), enabled: q.length >= ITEM_QUERY_MIN, retry: false })
  const search = () => setQ(text.trim())
  return (
    <div className="flex min-w-0 flex-col gap-2" data-sr-code="">
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <Field label={t('purchasing.itemNumber')} className="min-w-0">
          <Input value={code} onChange={(e) => onCode(e.target.value)} maxLength={30} dir="ltr" className="w-full max-w-xs" data-sr-code-item="" />
        </Field>
        <Field label={t('raise.search')} hint={t('raise.searchHint')} className="min-w-0 flex-1 basis-56">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') search()
            }}
            dir="auto"
            className="w-full"
            data-sr-item-q=""
          />
        </Field>
        <Button variant="secondary" onClick={search} disabled={text.trim().length < ITEM_QUERY_MIN} data-sr-item-go="">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('raise.searchButton')}
        </Button>
      </div>
      {found.isFetching && <span className="text-xs text-muted-foreground">{t('raise.searching')}</span>}
      {found.isError && <ErrorBanner className="p-2.5" message={apiErrorMessage(found.error, t('purchasing.searchFailed'))} />}
      {found.data && found.data.rows.length === 0 && <p className="text-xs text-muted-foreground">{t('purchasing.noHit')}</p>}
      {found.data && found.data.rows.length > 0 && (
        <ul className="flex min-w-0 flex-col divide-y divide-border/60 rounded-md border border-border text-sm" data-sr-item-hits="">
          {found.data.rows.map((hit) => (
            <li key={hit.materialNumber} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="min-w-0 break-words">
                <Ltr>{hit.materialNumber}</Ltr> <bdi>{hit.description}</bdi>
                {hit.blocked && <span className="ms-2 text-xs text-danger-800">{t('raise.blocked')}</span>}
              </span>
              <Button variant="outlined" onClick={() => onCode(hit.materialNumber)} data-sr-item-pick={hit.materialNumber}>
                {t('purchasing.pick')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
