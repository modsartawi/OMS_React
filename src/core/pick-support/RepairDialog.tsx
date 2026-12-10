import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CheckCircle2, RefreshCw, TriangleAlert } from 'lucide-react'
import type { PickSupportRepairResult } from '@/core/models/pick-support'
import { lookupQueries } from '@/core/services/lookups'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { copyText } from '@/core/util/copy-text'
import { formatPair, fsi } from '@/core/util/bidi'
import { pickSupportApi, pickSupportKeys } from './api'
import { Code, PickSupportFailureBanner, Serial, Stamp, TD, TH, Val } from './bits'
import { FIX_REASON_MAX, FIX_REFERENCE_MAX, canConfirmFix } from './fix'
import { TellTheStore } from './FixDialog'
import {
  moveStoreOptions,
  repairBody,
  repairOutcome,
  repairUnits,
  type RepairDocument,
  type RepairId,
  type RepairOutcome,
  type RepairUnit,
} from './repair'
import { readSwapFields, readSwapPaste, showSeparators, type SwapReading } from './swap-paste'
import { readWaiverPaste, type WaiverReading } from './waiver-paste'

/** The document the dialog repairs, with what it shows of it. */
export interface RepairTarget extends RepairDocument {
  sourceKey: string
  storeCode: string
}

/**
 * **A named repair** (spec 5019, ADR 0159; oms 1074 Unvoid, oms 1076 Swap serial) — the one dialog every repair of the
 * menu opens. Its contract is every repair's:
 * - a **reason** and a **complaint reference**, both required (Confirm stays off until both carry text — `PICK-00225`);
 * - **one send**: disabled while in flight and held by a ref, which a double click cannot slip past;
 * - **refused**: the server's `PICK-` code beside its sentence, the input kept; a refusal saying the document moved on
 *   (`repair.ts` `staleCodes`) offers Refresh instead of a second press;
 * - **done**: state before → after, the revision, what the repair did, and the store's words (EN beside AR, copyable);
 *   only Close. Every Pick support read is refreshed as it closes.
 *
 * A repair's own input sits between the document facts and the reason: none for Unvoid and Reopen, the unit and the
 * replacement box for Swap serial (`SwapInput`), the unit, the box that left and the serial's sales for the waiver
 * (`WaiverInput`, oms 1079), the unit for Remove unit (oms 1082), the new store for Move (`MoveInput`, oms 1083).
 */
export default function RepairDialog({
  repair,
  target,
  unit: initialUnit,
  onClose,
  onRepaired,
}: {
  repair: RepairId
  target: RepairTarget
  /** A unit-scoped repair: the unit to preselect (the row it was opened from); else the first it may act on. */
  unit?: RepairUnit
  onClose: () => void
  /** Told once a repair stood, so a host whose own load it changed reads it again. */
  onRepaired?: () => void
}) {
  const { t } = useTranslation('pick-support')
  const queryClient = useQueryClient()
  const reasonId = useId()
  const referenceId = useId()
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [answer, setAnswer] = useState<{ outcome: RepairOutcome; error: unknown } | null>(null)
  const inFlight = useRef(false)

  // A unit-scoped repair's unit: among those it may act on (the waiver's: a serial, no waiver yet).
  const units = repairUnits(repair, target)
  const [unitKey, setUnitKey] = useState(() =>
    keyOf(initialUnit && units.some((u) => keyOf(u) === keyOf(initialUnit)) ? initialUnit : units[0]),
  )
  const unit = units.find((u) => keyOf(u) === unitKey) ?? units[0]
  const [swap, setSwap] = useState<SwapDraft>({ mode: 'paste', paste: '', gtin: '', batchLot: '', serialNumber: '', expiryDate: '' })
  const reading = useMemo<SwapReading | null>(() => {
    if (repair !== 'swapSerial') return null
    const ctx = { unitGtin: unit?.gtin ?? '', now: new Date() }
    return swap.mode === 'paste' ? readSwapPaste(swap.paste, ctx) : readSwapFields(swap, ctx)
  }, [repair, swap, unit])

  // The waiver's input: the box that left, read against the unit.
  const [waiverPaste, setWaiverPaste] = useState('')
  const waiverReading = useMemo<WaiverReading | null>(
    () => (repair === 'waiveSerial' && unit ? readWaiverPaste(waiverPaste, unit, new Date()) : null),
    [repair, waiverPaste, unit],
  )

  // The move's input: the new store.
  const [toStore, setToStore] = useState('')

  const send = useMutation({
    mutationFn: (): Promise<PickSupportRepairResult> => {
      const body = repairBody(reason, reference)
      if (repair === 'unvoid') return pickSupportApi.unvoid(target.documentNo, body)
      if (repair === 'reopen') return pickSupportApi.reopen(target.documentNo, body)
      if (repair === 'moveStore') return pickSupportApi.moveStore(target.documentNo, { ...body, toStore: toStore.trim() })
      if (!unit) throw new Error('unreachable: Confirm is off without a unit')
      if (repair === 'removeUnit') return pickSupportApi.removeUnit(target.documentNo, unit.lineNumber, unit.pickIndex, body)
      if (repair === 'waiveSerial') {
        if (waiverReading?.kind !== 'ok') throw new Error('unreachable: Confirm is off without the box that left')
        return pickSupportApi.waiveSerial(target.documentNo, {
          ...body,
          lineNumber: unit.lineNumber,
          pickIndex: unit.pickIndex,
          scannedText: waiverReading.scannedText,
        })
      }
      if (reading?.kind !== 'ok') throw new Error('unreachable: Confirm is off without a readable box')
      return pickSupportApi.swapSerial(target.documentNo, unit.lineNumber, unit.pickIndex, { ...body, ...reading.send })
    },
    onSuccess: (result) => {
      setAnswer({ outcome: repairOutcome(repair, { result }, ''), error: null })
      onRepaired?.()
    },
    onError: (error) => setAnswer({ outcome: repairOutcome(repair, { error }, t('repair.failed')), error }),
    onSettled: () => {
      inFlight.current = false
    },
  })

  const pending = send.isPending
  const outcome = answer?.outcome ?? null
  const done = outcome?.kind === 'done' ? outcome.result : null
  const blocked = outcome !== null && (outcome.kind === 'denied' || (outcome.kind === 'refused' && !outcome.canResend))
  const inputReady =
    repair === 'swapSerial'
      ? reading?.kind === 'ok' && unit !== undefined
      : repair === 'waiveSerial'
        ? waiverReading?.kind === 'ok' && unit !== undefined
        : repair === 'removeUnit'
          ? unit !== undefined
          : repair === 'moveStore'
            ? toStore.trim() !== ''
            : true
  const ready = canConfirmFix(reason, reference) && inputReady && !pending && !blocked && done === null

  const confirm = () => {
    if (!ready || inFlight.current) return
    inFlight.current = true
    setAnswer(null)
    send.mutate()
  }
  const close = () => {
    if (done) void queryClient.invalidateQueries({ queryKey: pickSupportKeys.all })
    onClose()
  }
  const dismiss = () => {
    if (!pending) close()
  }
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: pickSupportKeys.all })
    onClose()
  }
  // An input change after a refusal of the input is a new attempt: the refusal no longer describes it.
  const edit = (apply: () => void) => {
    apply()
    if (outcome?.kind === 'refused' && outcome.canResend) setAnswer(null)
  }

  const content = useRef<HTMLDivElement>(null)
  async function copy(text: string) {
    const result = await copyText(text, { container: content.current?.closest('dialog') })
    if (result === 'copied') notify.success(t('repair.copied'))
    else notify.error(t('repair.copyFailed'), t('copy.failedDetail'))
  }

  const footer = done ? (
    <Button variant="secondary" onClick={close} data-ps-repair-close="">
      {t('repair.close')}
    </Button>
  ) : (
    <>
      <Button variant="text" onClick={dismiss} disabled={pending} data-ps-repair-cancel="">
        {t('repair.cancel')}
      </Button>
      {outcome?.kind === 'refused' && outcome.offerRefresh && (
        <Button variant="outlined" onClick={refresh} data-ps-repair-refresh="">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          {t('repair.refresh')}
        </Button>
      )}
      <Button onClick={confirm} disabled={!ready} data-ps-repair-confirm="">
        {pending ? t('repair.sending') : t('repair.confirm')}
      </Button>
    </>
  )

  return (
    <Modal open onClose={dismiss} dismissable={!pending} title={t(`repair.${repair}.title`)} width="56rem" footer={footer}>
      <div
        ref={content}
        className="flex flex-col gap-3 text-sm"
        data-ps-repair-dialog={repair}
        data-ps-repair-state={done ? 'done' : (outcome?.kind ?? 'form')}
      >
        <DocumentFacts target={target} />

        {done ? (
          <Done repair={repair} result={done} onCopy={copy} />
        ) : (
          <>
            <p className="text-muted-foreground" data-ps-repair-what="">
              {t(`repair.${repair}.what`)}
            </p>

            {repair === 'swapSerial' && (
              <SwapInput
                units={units}
                unitKey={unit ? keyOf(unit) : ''}
                onUnit={(k) => edit(() => setUnitKey(k))}
                draft={swap}
                onDraft={(d) => edit(() => setSwap(d))}
                reading={reading}
                disabled={pending}
              />
            )}

            {repair === 'waiveSerial' && (
              <WaiverInput
                units={units}
                unitKey={unit ? keyOf(unit) : ''}
                onUnit={(k) => edit(() => setUnitKey(k))}
                unit={unit}
                paste={waiverPaste}
                onPaste={(v) => edit(() => setWaiverPaste(v))}
                reading={waiverReading}
                disabled={pending}
              />
            )}

            {repair === 'removeUnit' && (
              <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-3" data-ps-remove="">
                <UnitPicker
                  label={t('repair.removeWhich')}
                  units={units}
                  unitKey={unit ? keyOf(unit) : ''}
                  onUnit={(k) => edit(() => setUnitKey(k))}
                  disabled={pending}
                  name="remove"
                />
              </section>
            )}

            {repair === 'moveStore' && (
              <MoveInput currentStore={target.storeCode} toStore={toStore} onStore={(v) => edit(() => setToStore(v))} disabled={pending} />
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor={reasonId} className="text-xs font-medium text-muted-foreground">
                {t('repair.reason')}
              </label>
              <Textarea
                id={reasonId}
                value={reason}
                onChange={(e) => edit(() => setReason(e.target.value))}
                maxLength={FIX_REASON_MAX}
                disabled={pending}
                required
                dir="auto"
                rows={3}
                className="w-full"
                data-ps-repair-reason=""
              />
              <span className="text-xs text-muted-foreground">{t('repair.reasonHint')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={referenceId} className="text-xs font-medium text-muted-foreground">
                {t('repair.reference')}
              </label>
              <Input
                id={referenceId}
                type="text"
                value={reference}
                onChange={(e) => edit(() => setReference(e.target.value))}
                maxLength={FIX_REFERENCE_MAX}
                disabled={pending}
                required
                dir="auto"
                className="w-full max-w-sm"
                data-ps-repair-reference=""
              />
            </div>

            {answer && answer.outcome.kind !== 'done' && (
              <div data-ps-repair-error={answer.outcome.kind === 'refused' ? (answer.outcome.code ?? '') : 'denied'}>
                <PickSupportFailureBanner error={answer.error} title={t('repair.failedTitle')} fallback={t('repair.failed')} denied={t('repair.denied')} />
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

const keyOf = (u: RepairUnit | undefined) => (u ? `${u.lineNumber}/${u.pickIndex}` : '')

function DocumentFacts({ target }: { target: RepairTarget }) {
  const { t } = useTranslation('pick-support')
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1" data-ps-repair-document={target.documentNo}>
      <Fact label={t('repair.document')}>
        <Val value={target.documentNo} />
      </Fact>
      <Fact label={t('repair.source')}>
        <Val value={formatPair(target.sourceType, target.sourceKey)} />
      </Fact>
      <Fact label={t('repair.store')}>
        <Val value={target.storeCode} />
      </Fact>
      <Fact label={t('repair.state')}>
        <Code>{target.state}</Code>
      </Fact>
      {target.voidReason.trim() !== '' && (
        <Fact label={t('repair.voidReason')}>
          <Code>{target.voidReason}</Code>
        </Fact>
      )}
    </dl>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** A native unit select (a string-only sink: each label isolated once), shared by the unit-scoped repairs. */
function UnitPicker({
  label,
  units,
  unitKey,
  onUnit,
  disabled,
  name,
}: {
  label: string
  units: RepairUnit[]
  unitKey: string
  onUnit: (key: string) => void
  disabled: boolean
  name: string
}) {
  const { t } = useTranslation('pick-support')
  const id = useId()
  const serialOf = (u: RepairUnit) =>
    u.serialWithheld ? t('swap.restricted') : u.serialNumber.trim() !== '' ? fsi(u.serialNumber) : t('swap.noSerial')
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <Select id={id} value={unitKey} onChange={(e) => onUnit(e.target.value)} disabled={disabled} className="w-full max-w-md" data-ps-unit-pick={name}>
        {units.map((u) => (
          <option key={keyOf(u)} value={keyOf(u)}>
            {fsi(t('swap.unitOption', { line: fsi(String(u.lineNumber)), index: fsi(String(u.pickIndex)), serial: serialOf(u) }))}
          </option>
        ))}
      </Select>
    </div>
  )
}

/**
 * The waiver's input (oms 1079 over BackOffice 5023): which unit, the box that left — pasted, read and checked against
 * the unit (`waiver-paste.ts`) — and the serial's sales, so the agent sees the conflicting sale before granting. Without
 * the serial grant the unit's serial is withheld: nothing can be looked up here, and the server's own reading of the
 * sale is shown once the waiver stands.
 */
function WaiverInput({
  units,
  unitKey,
  onUnit,
  unit,
  paste,
  onPaste,
  reading,
  disabled,
}: {
  units: RepairUnit[]
  unitKey: string
  onUnit: (key: string) => void
  unit: RepairUnit | undefined
  paste: string
  onPaste: (v: string) => void
  reading: WaiverReading | null
  disabled: boolean
}) {
  const { t } = useTranslation('pick-support')
  const pasteId = useId()
  const notes = reading?.kind === 'invalid' ? reading.problems : []
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-3" data-ps-waiver="">
      <UnitPicker label={t('waiver.unit')} units={units} unitKey={unitKey} onUnit={onUnit} disabled={disabled} name="waiver" />
      {unit && <ConflictSales unit={unit} />}
      <div className="flex flex-col gap-1">
        <label htmlFor={pasteId} className="text-xs font-medium text-muted-foreground">
          {t('waiver.paste')}
        </label>
        {/* An <input> keeps U+001D on paste (only line breaks are stripped); the value is sent as typed. */}
        <Input
          id={pasteId}
          type="text"
          value={paste}
          onChange={(e) => onPaste(e.target.value)}
          disabled={disabled}
          dir="ltr"
          spellCheck={false}
          autoComplete="off"
          className="w-full font-mono"
          data-ps-waiver-paste=""
        />
        <span className="text-xs text-muted-foreground">{t('waiver.pasteHint')}</span>
      </div>
      {reading && reading.kind !== 'empty' && (
        <div className="flex flex-col gap-2" data-ps-waiver-reading={reading.kind}>
          <p className="text-xs">
            <span className="text-muted-foreground">{t('swap.pasted')}: </span>
            <bdi dir="ltr" className="font-mono break-all" data-ps-waiver-shown="">
              {showSeparators(paste.trim())}
            </bdi>
          </p>
          <table className="text-xs">
            <thead>
              <tr>
                <th className={TH} />
                <th className={TH}>{t('swap.gtin')}</th>
                <th className={TH}>{t('swap.serial')}</th>
                <th className={TH}>{t('swap.lot')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={`${TD} text-muted-foreground`}>{t('waiver.asRead')}</td>
                <td className={TD}>
                  <Val value={reading.box.gtin} />
                </td>
                <td className={TD}>
                  <Val value={reading.box.serialNumber} />
                </td>
                <td className={TD} data-ps-waiver-lot="">
                  <Val value={reading.box.batchLot} />
                </td>
              </tr>
            </tbody>
          </table>
          {notes.map((n) => (
            <p key={n} className="flex items-center gap-1.5 text-xs text-danger-800" data-ps-waiver-problem={n}>
              <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {t(n === 'otherGtin' || n === 'otherSerial' ? `waiver.problem.${n}` : `swap.problem.${n}`)}
            </p>
          ))}
          {reading.kind === 'ok' && (
            <p className="text-xs text-muted-foreground" data-ps-waiver-sends="">
              {t('waiver.sends')}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/** The unit's serial's sales (BackOffice 5025's serial life): the conflicting sale, as the agent sees it before granting. */
function ConflictSales({ unit }: { unit: RepairUnit }) {
  const { t } = useTranslation('pick-support')
  const serial = unit.serialNumber.trim()
  const lookable = !unit.serialWithheld && serial !== ''
  const life = useQuery({
    queryKey: pickSupportKeys.serialLife(unit.gtin, serial),
    queryFn: () => pickSupportApi.serialLife(unit.gtin, serial),
    enabled: lookable,
    retry: false,
  })
  const data = life.data && !life.isError ? life.data : null
  const restricted = !lookable || data?.serialWithheld === true
  return (
    <div className="flex flex-col gap-1" data-ps-waiver-sales={restricted ? 'restricted' : (data?.sales.length ?? 'pending')}>
      <h4 className="text-xs font-semibold">{t('waiver.conflictTitle')}</h4>
      {restricted ? (
        <p className="text-xs text-muted-foreground">{t('waiver.conflictRestricted')}</p>
      ) : life.isPending ? (
        <p className="text-xs text-muted-foreground">{t('waiver.conflictLooking')}</p>
      ) : life.isError || !data ? (
        <p className="text-xs text-attention-800">{t('waiver.conflictFailed')}</p>
      ) : data.sales.length === 0 ? (
        <p className="text-xs text-attention-800" data-ps-waiver-no-sale="">
          {t('waiver.conflictNone')}
        </p>
      ) : (
        <>
          <table className="text-xs">
            <thead>
              <tr>
                <th className={TH}>{t('waiver.kind')}</th>
                <th className={TH}>{t('waiver.store')}</th>
                <th className={TH}>{t('waiver.till')}</th>
                <th className={TH}>{t('waiver.transaction')}</th>
                <th className={TH}>{t('waiver.lot')}</th>
                <th className={TH}>{t('waiver.at')}</th>
              </tr>
            </thead>
            <tbody>
              {data.sales.map((s, i) => (
                <tr key={i} data-ps-waiver-sale={s.kind}>
                  <td className={TD}>
                    <Code>{s.kind}</Code>
                  </td>
                  <td className={TD}>
                    <Val value={s.storeCode} />
                  </td>
                  <td className={TD}>
                    <Val value={s.till} />
                  </td>
                  <td className={TD}>
                    <Val value={s.receiptNumber || s.transactionId} />
                  </td>
                  <td className={TD}>
                    <Val value={s.lot} />
                  </td>
                  <td className={TD}>
                    <Stamp value={s.at} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            {t('waiver.net')}: <Val value={data.netBalance} />
          </p>
        </>
      )}
    </div>
  )
}

/** The move's input (oms 1083 over BackOffice 5031): the new store, any open store but the pick's own. */
function MoveInput({
  currentStore,
  toStore,
  onStore,
  disabled,
}: {
  currentStore: string
  toStore: string
  onStore: (v: string) => void
  disabled: boolean
}) {
  const { t } = useTranslation('pick-support')
  const id = useId()
  const stores = useQuery(lookupQueries.storeDetails())
  const options = moveStoreOptions(stores.data, currentStore)
  return (
    <section className="flex flex-col gap-1 rounded-lg border border-border/60 bg-card p-3" data-ps-move="">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {t('repair.toStore')}
      </label>
      <Select id={id} value={toStore} onChange={(e) => onStore(e.target.value)} disabled={disabled} className="w-full max-w-sm" data-ps-move-store="">
        <option value="" />
        {options.map((o) => (
          <option key={o.storeCode} value={o.storeCode}>
            {fsi(o.city ? formatPair(o.storeCode, o.city) : o.storeCode)}
          </option>
        ))}
      </Select>
      {stores.isPending ? (
        <p className="text-xs text-muted-foreground" data-ps-move-stores="pending">
          {t('repair.storesLoading')}
        </p>
      ) : stores.isError ? (
        <p className="text-xs text-attention-800" data-ps-move-stores="failed">
          {t('repair.storesFailed')}
        </p>
      ) : null}
    </section>
  )
}

interface SwapDraft {
  mode: 'paste' | 'fields'
  paste: string
  gtin: string
  batchLot: string
  serialNumber: string
  expiryDate: string
}

/** Swap serial's input: which unit, and the replacement box — a pasted scan, previewed as read, or the four fields. */
function SwapInput({
  units,
  unitKey,
  onUnit,
  draft,
  onDraft,
  reading,
  disabled,
}: {
  units: RepairUnit[]
  unitKey: string
  onUnit: (key: string) => void
  draft: SwapDraft
  onDraft: (d: SwapDraft) => void
  reading: SwapReading | null
  disabled: boolean
}) {
  const { t } = useTranslation('pick-support')
  const pasteId = useId()
  const unitId = useId()
  const serialOf = (u: RepairUnit) =>
    u.serialWithheld ? t('swap.restricted') : u.serialNumber.trim() !== '' ? fsi(u.serialNumber) : t('swap.noSerial')
  const field = (name: 'gtin' | 'batchLot' | 'serialNumber' | 'expiryDate', label: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Input
        type="text"
        value={draft[name]}
        onChange={(e) => onDraft({ ...draft, [name]: e.target.value })}
        disabled={disabled}
        dir="ltr"
        className="w-full font-mono"
        data-ps-swap-field={name}
      />
    </label>
  )
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-3" data-ps-swap="">
      <div className="flex flex-col gap-1">
        <label htmlFor={unitId} className="text-xs font-medium text-muted-foreground">
          {t('swap.unit')}
        </label>
        <Select id={unitId} value={unitKey} onChange={(e) => onUnit(e.target.value)} disabled={disabled} className="w-full max-w-md" data-ps-swap-unit="">
          {units.map((u) => (
            <option key={keyOf(u)} value={keyOf(u)}>
              {/* A native option is a string-only sink: the whole label isolated once (bidi rule). */}
              {fsi(t('swap.unitOption', { line: fsi(String(u.lineNumber)), index: fsi(String(u.pickIndex)), serial: serialOf(u) }))}
            </option>
          ))}
        </Select>
      </div>

      <div role="group" aria-label={t('swap.modeLabel')} className="flex gap-1">
        {(['paste', 'fields'] as const).map((mode) => (
          <Chip
            key={mode}
            on={draft.mode === mode}
            disabled={disabled}
            onClick={() => onDraft({ ...draft, mode })}
            data-ps-swap-mode={mode}
          >
            {t(mode === 'paste' ? 'swap.modePaste' : 'swap.modeFields')}
          </Chip>
        ))}
      </div>

      {draft.mode === 'paste' ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={pasteId} className="text-xs font-medium text-muted-foreground">
            {t('swap.paste')}
          </label>
          {/* An <input> keeps U+001D on paste (only line breaks are stripped); the value is sent as typed. */}
          <Input
            id={pasteId}
            type="text"
            value={draft.paste}
            onChange={(e) => onDraft({ ...draft, paste: e.target.value })}
            disabled={disabled}
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            className="w-full font-mono"
            data-ps-swap-paste=""
          />
          <span className="text-xs text-muted-foreground">{t('swap.pasteHint')}</span>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {field('gtin', t('swap.gtin'))}
          {field('expiryDate', t('swap.expiry'))}
          {field('batchLot', t('swap.lot'))}
          {field('serialNumber', t('swap.serial'))}
        </div>
      )}

      {reading && reading.kind !== 'empty' && <SwapPreview reading={reading} pasted={draft.mode === 'paste' ? draft.paste : null} />}
    </section>
  )
}

/** The box as read, the separators made visible, and every problem (refusing) or warning (not refusing). */
function SwapPreview({ reading, pasted }: { reading: Exclude<SwapReading, { kind: 'empty' }>; pasted: string | null }) {
  const { t } = useTranslation('pick-support')
  const box = reading.box
  const notes = reading.kind === 'invalid' ? reading.problems : reading.warnings
  return (
    <div className="flex flex-col gap-2" data-ps-swap-reading={reading.kind}>
      {pasted !== null && (
        <p className="text-xs">
          <span className="text-muted-foreground">{t('swap.pasted')}: </span>
          <bdi dir="ltr" className="font-mono break-all" data-ps-swap-shown="">
            {showSeparators(pasted.trim())}
          </bdi>
        </p>
      )}
      <table className="text-xs">
        <thead>
          <tr>
            <th className={TH} />
            <th className={TH}>{t('swap.gtin')}</th>
            <th className={TH}>{t('swap.serial')}</th>
            <th className={TH}>{t('swap.lot')}</th>
            <th className={TH}>{t('swap.expiry')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`${TD} text-muted-foreground`}>{t('swap.asRead')}</td>
            <td className={TD}>
              <Val value={box.gtin} />
            </td>
            <td className={TD} data-ps-swap-read-serial="">
              <Val value={box.serialNumber} />
            </td>
            <td className={TD}>
              <Val value={box.batchLot} />
            </td>
            <td className={TD}>
              <Val value={box.expiry} />
            </td>
          </tr>
        </tbody>
      </table>
      {notes.map((n) => (
        <p
          key={n}
          className={'flex items-center gap-1.5 text-xs ' + (reading.kind === 'invalid' ? 'text-danger-800' : 'text-attention-800')}
          data-ps-swap-problem={n}
        >
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t(`swap.problem.${n}`)}
        </p>
      ))}
      {reading.kind === 'ok' && (
        <p className="text-xs text-muted-foreground" data-ps-swap-sends={reading.send.scannedText !== '' ? 'scan' : 'fields'}>
          {t(reading.send.scannedText !== '' ? 'swap.sendsScan' : 'swap.sendsFields')}
        </p>
      )}
    </div>
  )
}

/** The repair stood: state before → after, the revision, what it did, and the store's words. */
function Done({ repair, result, onCopy }: { repair: RepairId; result: PickSupportRepairResult; onCopy: (text: string) => void }) {
  const { t } = useTranslation('pick-support')
  const swap = result.swap
  return (
    <>
      <p className="flex items-center gap-2 font-medium text-success-800" role="status" data-ps-repair-done="">
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        {t('repair.done')}
      </p>
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <Fact label={t('repair.stateChange')}>
          <span className="inline-flex items-center gap-1.5" data-ps-repair-state-change={`${result.stateBefore}>${result.state}`}>
            <Code>{result.stateBefore}</Code>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
            <Code>{result.state}</Code>
          </span>
        </Fact>
        <Fact label={t('repair.revision')}>
          <Val value={result.revision} />
        </Fact>
      </dl>
      {repair === 'unvoid' && (
        <p data-ps-repair-holds={result.delivered ? 'delivered' : result.holdsTaken}>
          {result.delivered ? t('repair.delivered') : t('repair.holdsTaken', { count: result.holdsTaken })}
        </p>
      )}
      {result.waiver && <WaiverGranted waiver={result.waiver} />}
      {repair === 'moveStore' && (result.toStore ?? '') !== '' && (
        <p data-ps-repair-moved={result.newDocumentNo ?? ''}>
          {t('repair.moved', { store: fsi(result.toStore ?? ''), documentNo: fsi(result.newDocumentNo || t('dash')) })}
        </p>
      )}
      {swap && (
        <>
          <table className="text-xs" data-ps-repair-swap="">
            <thead>
              <tr>
                <th className={TH}>{t('swap.box')}</th>
                <th className={TH}>{t('swap.gtin')}</th>
                <th className={TH}>{t('swap.serial')}</th>
                <th className={TH}>{t('swap.lot')}</th>
                <th className={TH}>{t('swap.expiry')}</th>
              </tr>
            </thead>
            <tbody>
              {[
                [t('swap.before'), swap.gtinBefore, swap.serialBefore, swap.batchLotBefore, swap.expiryDateBefore],
                [t('swap.after'), swap.gtin, swap.serialNumber, swap.batchLot, swap.expiryDate],
              ].map(([label, ...cells]) => (
                <tr key={label}>
                  <td className={TD}>{label}</td>
                  {cells.map((c, i) => (
                    <td key={i} className={TD}>
                      <Val value={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p data-ps-repair-hold-moved={swap.holdMoved ? 'yes' : 'no'}>{t(swap.holdMoved ? 'repair.holdMoved' : 'repair.holdNotMoved')}</p>
        </>
      )}
      <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-ps-tell="">
        <h3 className="text-sm font-semibold">{t('repair.tellTheStore')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <TellTheStore lang="en" label={t('lang.en')} text={result.tellTheStoreEn} copyLabel={t('repair.copyEn')} onCopy={onCopy} />
          <TellTheStore lang="ar" label={t('lang.ar')} text={result.tellTheStoreAr} copyLabel={t('repair.copyAr')} onCopy={onCopy} />
        </div>
      </section>
    </>
  )
}

/** The waiver as granted: this box beside the earlier sale the server read (BackOffice 5023). */
function WaiverGranted({ waiver }: { waiver: NonNullable<PickSupportRepairResult['waiver']> }) {
  const { t } = useTranslation('pick-support')
  return (
    <section className="flex flex-col gap-2" data-ps-repair-waiver={`${waiver.lineNumber}/${waiver.pickIndex}`}>
      <p className="text-sm font-medium">
        {t('repair.waivedUnit', { line: fsi(String(waiver.lineNumber)), index: fsi(String(waiver.pickIndex)) })}
      </p>
      <table className="text-xs">
        <thead>
          <tr>
            <th className={TH} />
            <th className={TH}>{t('swap.gtin')}</th>
            <th className={TH}>{t('swap.serial')}</th>
            <th className={TH}>{t('waiver.lot')}</th>
            <th className={TH}>{t('waiver.store')}</th>
            <th className={TH}>{t('waiver.till')}</th>
            <th className={TH}>{t('waiver.transaction')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={TD}>{t('waiver.thisBox')}</td>
            <td className={TD}>
              <Val value={waiver.gtin} />
            </td>
            <td className={TD}>
              <Serial unit={waiver} />
            </td>
            <td className={TD}>
              <Val value={waiver.batchLot} />
            </td>
            <td className={TD} colSpan={3} />
          </tr>
          <tr data-ps-repair-waiver-conflict={`${waiver.conflictStore}/${waiver.conflictMachine}/${waiver.conflictTrx}`}>
            <td className={TD}>{t('waiver.earlierSale')}</td>
            <td className={TD}>
              <Val value={waiver.gtin} />
            </td>
            <td className={TD}>
              <Serial unit={waiver} />
            </td>
            <td className={TD}>
              <Val value={waiver.conflictLot} />
            </td>
            <td className={TD}>
              <Val value={waiver.conflictStore} />
            </td>
            <td className={TD}>
              <Val value={waiver.conflictMachine} />
            </td>
            <td className={TD}>
              <Val value={waiver.conflictTrx} />
            </td>
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        {t('waiver.waivedBy')}: <bdi>{waiver.waivedBy}</bdi> · <Stamp value={waiver.waivedAt} />
      </p>
    </section>
  )
}
