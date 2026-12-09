import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Loader2 } from 'lucide-react'
import {
  PICK_SUPPORT_HISTORY_SOURCES,
  type PickSupportHoldLedger,
  type PickSupportSerialLifeDocument,
  type PickSupportSerialLifeSale,
  type PickSupportTillAttempt,
} from '@/core/models/pick-support'
import { pickSupportApi, pickSupportKeys } from '@/core/pick-support/api'
import { Code, EnAr, PickSupportFailureBanner, Section, Serial, SerialsRestrictedNote, Stamp, StampBy, TD, TH, Text, Val } from '@/core/pick-support/bits'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { formatPair } from '@/core/util/bidi'
import { holdUnitFlag, serialLifeView, type CaseSerial, type HoldUnitFlag } from './case-view'

/**
 * The case strip's three history tabs (spec 5019, BackOffice 5025; oms 1071): **Serial** (a serial's life),
 * **Attempts** (a picking document's till transactions) and **Holds** (its hold ledger). Read-only, behind the
 * console's own `PickSupport:03`. Every serial cell reads the server's `serialWithheld` (ticket 540).
 */

function Loading({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {text}
    </div>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}

/** A warning line: the NewPos mirror was not read, or two lots share a serial. */
function Warn({ children, name }: { children: ReactNode; name: string }) {
  return (
    <p className="flex items-center gap-1.5 text-sm font-medium text-warning-800" data-ps-warn={name}>
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}

/** Where a row was read, in words; an unlisted source as its code. */
function Origin({ source }: { source: string }) {
  const { t } = useTranslation('pick-support')
  return (PICK_SUPPORT_HISTORY_SOURCES as readonly string[]).includes(source) ? <>{t(`origin.${source}`)}</> : <Code>{source}</Code>
}

function YesNo({ value }: { value: boolean }) {
  const { t } = useTranslation('pick-support')
  return <>{value ? t('case.yes') : t('case.no')}</>
}

/** The subjects this case already names, one click each. */
function FromCase({ children }: { children: ReactNode }) {
  const { t } = useTranslation('pick-support')
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-ps-from-case="">
      <span className="text-xs text-muted-foreground">{t('case.fromCase')}</span>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Serial
// ---------------------------------------------------------------------------

export function SerialLifeTab({
  gtin,
  serial,
  candidates,
  serialsRestricted,
  onAsk,
}: {
  gtin: string
  serial: string
  candidates: CaseSerial[]
  serialsRestricted: boolean
  onAsk: (gtin: string, serial: string) => void
}) {
  const { t } = useTranslation('pick-support')
  const [draftGtin, setDraftGtin] = useState(gtin)
  const [draftSerial, setDraftSerial] = useState(serial)
  useEffect(() => setDraftGtin(gtin), [gtin])
  useEffect(() => setDraftSerial(serial), [serial])

  const life = useQuery({
    queryKey: pickSupportKeys.serialLife(gtin, serial),
    queryFn: () => pickSupportApi.serialLife(gtin, serial),
    enabled: serial !== '',
    retry: false,
  })
  const view = life.data && !life.isError ? serialLifeView(life.data) : null

  return (
    <div className="flex flex-col gap-3" data-ps-case-panel="serial">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (draftSerial.trim()) onAsk(draftGtin.trim(), draftSerial.trim())
        }}
      >
        <Field label={t('serialLife.gtin')}>
          <Input type="text" className="w-44 font-mono" value={draftGtin} onChange={(e) => setDraftGtin(e.target.value)} data-ps-life-gtin="" />
        </Field>
        <Field label={t('serialLife.serial')}>
          <Input type="text" className="w-56 font-mono" value={draftSerial} onChange={(e) => setDraftSerial(e.target.value)} data-ps-life-serial="" />
        </Field>
        <Button type="submit" disabled={draftSerial.trim() === '' || life.isFetching} data-ps-life-find="">
          {t('serialLife.submit')}
        </Button>
      </form>
      {serialsRestricted && <SerialsRestrictedNote />}
      {candidates.length > 0 && (
        <FromCase>
          {candidates.map((c) => (
            <Chip
              key={`${c.gtin}|${c.serial}`}
              on={c.gtin === gtin && c.serial === serial}
              onClick={() => onAsk(c.gtin, c.serial)}
              data-ps-life-pick={c.serial}
            >
              <Ltr>{formatPair(c.gtin, c.serial)}</Ltr>
            </Chip>
          ))}
        </FromCase>
      )}

      {serial === '' && <Hint>{t('serialLife.needSerial')}</Hint>}
      {serial !== '' && life.isPending && <Loading text={t('serialLife.looking')} />}
      {life.isError && <PickSupportFailureBanner error={life.error} title={t('serialLife.failedTitle')} fallback={t('serialLife.failed')} />}
      {view?.kind === 'withheld' && (
        <p className="text-sm text-muted-foreground" data-ps-life-withheld="">
          {t('serialLife.withheld')}
        </p>
      )}
      {view?.kind === 'noMatch' && <EnAr en={view.messageEn} ar={view.messageAr} name="lifeNoMatch" />}
      {view?.kind === 'life' && (
        <>
          <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-ps-life={view.serialNumber}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-5">
              <Fact label={t('serialLife.gtin')}>
                <Val value={view.gtin} />
              </Fact>
              <Fact label={t('serialLife.serial')}>
                <Val value={view.serialNumber} />
              </Fact>
              <Fact label={t('serialLife.lots')}>
                <span className="flex flex-wrap gap-1" data-ps-life-lots={view.lots.length}>
                  {view.lots.length === 0 ? <Val value="" /> : view.lots.map((l) => <Code key={l}>{l}</Code>)}
                </span>
              </Fact>
              <Fact label={t('serialLife.netBalance')}>
                <span className="flex items-center gap-2" data-ps-life-gone={view.gone ? '' : undefined}>
                  <Val value={view.netBalance} />
                  <StatusBadge sev={view.gone ? 'bad' : 'ok'}>{view.gone ? t('serialLife.gone') : t('serialLife.notGone')}</StatusBadge>
                </span>
              </Fact>
              <Fact label={t('serialLife.newPosNet')}>
                <Val value={view.newPosNet} />
              </Fact>
            </dl>
            {view.lotConflict && <Warn name="lotConflict">{t('serialLife.lotConflict')}</Warn>}
            {view.newPosUnavailable && <Warn name="newPosUnavailable">{t('case.newPosUnavailable')}</Warn>}
          </section>
          <LifeDocuments documents={view.documents} />
          <LifeSales sales={view.sales} />
        </>
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function LifeDocuments({ documents }: { documents: PickSupportSerialLifeDocument[] }) {
  const { t } = useTranslation('pick-support')
  return (
    <Section name="lifeDocuments" title={t('serialLife.documentsTitle')}>
      {documents.length === 0 ? (
        <Hint>{t('serialLife.documentsEmpty')}</Hint>
      ) : (
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th className={TH}>{t('approvals.document')}</th>
                <th className={TH}>{t('approvals.source')}</th>
                <th className={TH}>{t('approvals.store')}</th>
                <th className={TH}>{t('approvals.state')}</th>
                <th className={TH}>{t('approvals.voidReason')}</th>
                <th className={TH}>{t('approvals.consumedByTrx')}</th>
                <th className={TH}>{t('serialLife.line')}</th>
                <th className={TH}>{t('serialLife.item')}</th>
                <th className={TH}>{t('serialLife.lot')}</th>
                <th className={TH}>{t('serialLife.pickedAt')}</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => (
                <tr key={`${d.documentNo}-${d.lineNumber}-${d.pickIndex}`} className="border-t border-border/40" data-ps-life-document={d.documentNo}>
                  <td className={TD}>
                    <Val value={d.documentNo} />
                  </td>
                  <td className={TD}>
                    <Val value={formatPair(d.sourceType, d.sourceKey)} />
                  </td>
                  <td className={TD}>
                    <Val value={d.storeCode} />
                  </td>
                  <td className={TD}>
                    <Code>{d.state}</Code>
                  </td>
                  <td className={TD}>
                    <Code>{d.voidReason}</Code>
                  </td>
                  <td className={TD}>
                    <Val value={d.consumedByTrx} />
                  </td>
                  <td className={TD}>
                    <Val value={formatPair(d.lineNumber, d.pickIndex)} />
                  </td>
                  <td className={TD}>
                    <Val value={d.itemNumber} />
                  </td>
                  <td className={TD}>
                    <Val value={d.batchLot} />
                  </td>
                  <td className={TD}>
                    <Stamp value={d.pickedAt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

function LifeSales({ sales }: { sales: PickSupportSerialLifeSale[] }) {
  const { t } = useTranslation('pick-support')
  return (
    <Section name="lifeSales" title={t('serialLife.salesTitle')}>
      {sales.length === 0 ? (
        <Hint>{t('serialLife.salesEmpty')}</Hint>
      ) : (
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th className={TH}>{t('serialLife.at')}</th>
                <th className={TH}>{t('serialLife.origin')}</th>
                <th className={TH}>{t('serialLife.kind')}</th>
                <th className={TH}>{t('approvals.store')}</th>
                <th className={TH}>{t('serialLife.till')}</th>
                <th className={TH}>{t('serialLife.transaction')}</th>
                <th className={TH}>{t('serialLife.receipt')}</th>
                <th className={TH}>{t('serialLife.item')}</th>
                <th className={TH}>{t('serialLife.lot')}</th>
                <th className={TH}>{t('serialLife.status')}</th>
                <th className={TH}>{t('serialLife.completed')}</th>
                <th className={TH}>{t('serialLife.share')}</th>
                <th className={TH}>{t('serialLife.pickDocument')}</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s, i) => (
                <tr key={`${s.source}-${s.transactionId}-${s.lineNumber}-${i}`} className="border-t border-border/40" data-ps-life-sale={s.kind}>
                  <td className={TD}>
                    <Stamp value={s.at} />
                  </td>
                  <td className={TD}>
                    <Origin source={s.source} />
                  </td>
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
                    <Val value={s.transactionId} />
                  </td>
                  <td className={TD}>
                    <Val value={s.receiptNumber} />
                  </td>
                  <td className={TD}>
                    <Val value={s.itemNumber} />
                  </td>
                  <td className={TD}>
                    <Val value={s.lot} />
                  </td>
                  <td className={TD}>
                    <Code>{s.status}</Code>
                  </td>
                  <td className={TD}>
                    <YesNo value={s.completed} />
                  </td>
                  <td className={TD}>
                    <Val value={s.share} />
                  </td>
                  <td className={TD}>
                    <Val value={s.pickDocumentNumber} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Attempts and Holds: both read one picking document
// ---------------------------------------------------------------------------

/** The document picker both document tabs share: typed, or one of the case's. */
function DocumentPicker({ doc, candidates, onAsk }: { doc: string; candidates: string[]; onAsk: (doc: string) => void }) {
  const { t } = useTranslation('pick-support')
  const [draft, setDraft] = useState(doc)
  useEffect(() => setDraft(doc), [doc])
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) onAsk(draft.trim())
        }}
      >
        <Field label={t('attempts.document')}>
          <Input type="text" className="w-56 font-mono" value={draft} onChange={(e) => setDraft(e.target.value)} data-ps-case-doc="" />
        </Field>
        <Button type="submit" disabled={draft.trim() === ''} data-ps-case-doc-read="">
          {t('attempts.submit')}
        </Button>
      </form>
      {candidates.length > 0 && (
        <FromCase>
          {candidates.map((d) => (
            <Chip key={d} on={d === doc} onClick={() => onAsk(d)} data-ps-case-doc-pick={d}>
              <Ltr>{d}</Ltr>
            </Chip>
          ))}
        </FromCase>
      )}
      {doc === '' && <Hint>{t('attempts.needDoc')}</Hint>}
    </>
  )
}

export function AttemptsTab({ doc, candidates, onAsk }: { doc: string; candidates: string[]; onAsk: (doc: string) => void }) {
  const { t } = useTranslation('pick-support')
  const read = useQuery({
    queryKey: pickSupportKeys.attempts(doc),
    queryFn: () => pickSupportApi.attempts(doc),
    enabled: doc !== '',
    retry: false,
  })
  const data = read.data && !read.isError ? read.data : null
  return (
    <div className="flex flex-col gap-3" data-ps-case-panel="attempts">
      <DocumentPicker doc={doc} candidates={candidates} onAsk={onAsk} />
      {doc !== '' && read.isPending && <Loading text={t('attempts.looking')} />}
      {read.isError && <PickSupportFailureBanner error={read.error} title={t('attempts.failedTitle')} fallback={t('attempts.failed')} />}
      {data && (
        <Section
          name="attempts"
          title={t('attempts.title')}
          end={
            <span className="text-xs text-muted-foreground" data-ps-attempts-total={data.total}>
              {t('attempts.total')} <Ltr>{data.total}</Ltr>
            </span>
          }
        >
          {data.newPosUnavailable && <Warn name="newPosUnavailable">{t('case.newPosUnavailable')}</Warn>}
          {data.attempts.length === 0 ? (
            <Hint>{t('attempts.empty')}</Hint>
          ) : (
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead>
                  <tr>
                    <th className={TH}>{t('attempts.source')}</th>
                    <th className={TH}>{t('attempts.transaction')}</th>
                    <th className={TH}>{t('attempts.receipt')}</th>
                    <th className={TH}>{t('attempts.store')}</th>
                    <th className={TH}>{t('attempts.register')}</th>
                    <th className={TH}>{t('attempts.operator')}</th>
                    <th className={TH}>{t('attempts.status')}</th>
                    <th className={TH}>{t('attempts.state')}</th>
                    <th className={TH}>{t('attempts.isReturn')}</th>
                    <th className={TH}>{t('attempts.revision')}</th>
                    <th className={TH}>{t('attempts.opened')}</th>
                    <th className={TH}>{t('attempts.completed')}</th>
                    <th className={TH}>{t('attempts.units')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attempts.map((a, i) => (
                    <AttemptRow key={`${a.source}-${a.transactionId}-${i}`} attempt={a} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}
    </div>
  )
}

function AttemptRow({ attempt: a }: { attempt: PickSupportTillAttempt }) {
  const { t } = useTranslation('pick-support')
  return (
    <tr className="border-t border-border/40" data-ps-attempt={a.transactionId}>
      <td className={TD}>
        <Origin source={a.source} />
      </td>
      <td className={TD}>
        <Val value={a.transactionId} />
      </td>
      <td className={TD}>
        <Val value={a.receiptNumber} />
      </td>
      <td className={TD}>
        <Val value={a.storeCode} />
      </td>
      <td className={TD}>
        <Val value={a.registerId} />
      </td>
      <td className={TD}>
        <Val value={a.operatorId} />
      </td>
      <td className={TD}>
        <Code>{a.status}</Code>
      </td>
      <td className={TD}>
        <Code>{a.state}</Code>
      </td>
      <td className={TD}>
        <YesNo value={a.isReturn} />
      </td>
      <td className={TD}>
        {/* A legacy invoice records no revision: the dash, never 0. */}
        <Val value={a.revision} />
      </td>
      <td className={TD}>
        <Stamp value={a.openedAt} />
      </td>
      <td className={TD}>
        <Stamp value={a.completedAt} />
      </td>
      <td className={TD}>
        {a.units.length === 0 ? (
          <Val value="" />
        ) : (
          <table className="text-xs">
            <thead>
              <tr>
                <th className={TH}>{t('attempts.line')}</th>
                <th className={TH}>{t('attempts.documentLine')}</th>
                <th className={TH}>{t('attempts.gtin')}</th>
                <th className={TH}>{t('attempts.serial')}</th>
                <th className={TH}>{t('attempts.lot')}</th>
              </tr>
            </thead>
            <tbody>
              {a.units.map((u, i) => (
                <tr key={`${u.lineNumber}-${u.pickIndex}-${i}`}>
                  <td className={TD}>
                    <Val value={formatPair(u.lineNumber, u.pickIndex)} />
                  </td>
                  <td className={TD}>
                    <Val value={formatPair(u.pickDocumentLine, u.pickDocumentIndex)} />
                  </td>
                  <td className={TD}>
                    <Val value={u.gtin} />
                  </td>
                  <td className={TD} data-ps-serial="">
                    <Serial unit={u} />
                  </td>
                  <td className={TD}>
                    <Val value={u.lot} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </td>
    </tr>
  )
}

const FLAG_SEV: Record<HoldUnitFlag, Severity> = { stale: 'bad', held: 'go', free: 'mute' }

export function HoldsTab({
  doc,
  candidates,
  serialsRestricted,
  onAsk,
}: {
  doc: string
  candidates: string[]
  serialsRestricted: boolean
  onAsk: (doc: string) => void
}) {
  const { t } = useTranslation('pick-support')
  const read = useQuery({
    queryKey: pickSupportKeys.holdLedger(doc),
    queryFn: () => pickSupportApi.holdLedger(doc),
    enabled: doc !== '',
    retry: false,
  })
  const data = read.data && !read.isError ? read.data : null
  return (
    <div className="flex flex-col gap-3" data-ps-case-panel="holds">
      <DocumentPicker doc={doc} candidates={candidates} onAsk={onAsk} />
      {doc !== '' && read.isPending && <Loading text={t('holdLedger.looking')} />}
      {read.isError && <PickSupportFailureBanner error={read.error} title={t('holdLedger.failedTitle')} fallback={t('holdLedger.failed')} />}
      {data && <HoldLedger ledger={data} serialsRestricted={serialsRestricted} />}
    </div>
  )
}

function HoldLedger({ ledger, serialsRestricted }: { ledger: PickSupportHoldLedger; serialsRestricted: boolean }) {
  const { t } = useTranslation('pick-support')
  return (
    <>
      <section className="rounded-lg border border-border/60 bg-card p-3" data-ps-ledger={ledger.documentNo}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
          <Fact label={t('holdLedger.document')}>
            <Val value={ledger.documentNo} />
          </Fact>
          <Fact label={t('holdLedger.source')}>
            <Val value={formatPair(ledger.sourceType, ledger.sourceKey)} />
          </Fact>
          <Fact label={t('holdLedger.store')}>
            <Val value={ledger.storeCode} />
          </Fact>
          <Fact label={t('holdLedger.state')}>
            <Code>{ledger.state}</Code>
          </Fact>
          <Fact label={t('holdLedger.voidReason')}>
            <Code>{ledger.voidReason}</Code>
          </Fact>
        </dl>
      </section>
      <Section name="ledgerUnits" title={t('holdLedger.unitsTitle')}>
        {serialsRestricted && <SerialsRestrictedNote />}
        {ledger.units.length === 0 ? (
          <Hint>{t('holdLedger.unitsEmpty')}</Hint>
        ) : (
          <div className="flex flex-col gap-3">
            {ledger.units.map((u, i) => {
              const flag = holdUnitFlag(u)
              return (
                <div key={`${u.lineNumber}-${u.pickIndex}-${i}`} className="rounded border border-border/40 p-2" data-ps-ledger-unit={flag}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span>
                      {t('holdLedger.line')} <Val value={formatPair(u.lineNumber, u.pickIndex)} />
                    </span>
                    <span>
                      {t('holdLedger.item')} <Val value={u.itemNumber} />
                    </span>
                    <span>
                      {t('holdLedger.gtin')} <Val value={u.gtin} />
                    </span>
                    <span data-ps-serial="">
                      {t('holdLedger.serial')} <Serial unit={u} />
                    </span>
                    <span>
                      {t('holdLedger.lot')} <Val value={u.batchLot} />
                    </span>
                    <span>
                      {t('holdLedger.onDocument')} <YesNo value={u.onDocument} />
                    </span>
                    <span>
                      {t('holdLedger.held')} <Val value={u.held} />
                    </span>
                    <StatusBadge sev={FLAG_SEV[flag]}>{t(`holdLedger.flag.${flag}`)}</StatusBadge>
                  </div>
                  {u.rows.length > 0 && (
                    <div className="mt-1 overflow-x-auto">
                      <table className="text-xs">
                        <thead>
                          <tr>
                            <th className={TH}>{t('holdLedger.at')}</th>
                            <th className={TH}>{t('holdLedger.kind')}</th>
                            <th className={TH}>{t('holdLedger.quantity')}</th>
                            <th className={TH}>{t('holdLedger.store')}</th>
                            <th className={TH}>{t('holdLedger.batch')}</th>
                            <th className={TH}>{t('holdLedger.takeId')}</th>
                            <th className={TH}>{t('holdLedger.sold')}</th>
                            <th className={TH}>{t('holdLedger.reason')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {u.rows.map((r, j) => (
                            <tr key={j} className="border-t border-border/40" data-ps-ledger-row={r.kind}>
                              <td className={TD}>
                                <Stamp value={r.at} />
                              </td>
                              <td className={TD}>
                                <Code>{r.kind}</Code>
                              </td>
                              <td className={TD}>
                                <Val value={r.quantity} />
                              </td>
                              <td className={TD}>
                                <Val value={r.storeCode} />
                              </td>
                              <td className={TD}>
                                <Val value={r.batch} />
                              </td>
                              <td className={TD}>
                                <Val value={r.takeId} />
                              </td>
                              <td className={TD}>
                                <Val value={formatPair(r.soldStore, r.soldTrx)} />
                              </td>
                              <td className={TD}>
                                <Text value={r.reason} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Section>
      <Section name="ledgerDeliveries" title={t('holdLedger.deliveriesTitle')}>
        {ledger.deliveries.length === 0 ? (
          <Hint>{t('holdLedger.deliveriesEmpty')}</Hint>
        ) : (
          <div className="flex flex-col gap-3">
            {ledger.deliveries.map((d) => (
              <div key={d.deliveryNo} className="rounded border border-border/40 p-2" data-ps-ledger-delivery={d.deliveryNo}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span>
                    {t('holdLedger.delivery')} <Val value={d.deliveryNo} />
                  </span>
                  <span>
                    {t('holdLedger.status')} <Code>{d.deliveryStatus}</Code>
                  </span>
                  <span>
                    {t('holdLedger.closeStatus')} <Code>{d.closeStatus}</Code>
                  </span>
                  <span>
                    {t('holdLedger.outForDelivery')} <Stamp value={d.outForDeliveryAt} />
                  </span>
                  <span>
                    {t('holdLedger.delivered')} <Stamp value={d.deliveredAt} />
                  </span>
                </div>
                {d.steps.length > 0 && (
                  <table className="mt-1 text-xs">
                    <thead>
                      <tr>
                        <th className={TH}>{t('holdLedger.at')}</th>
                        <th className={TH}>{t('holdLedger.action')}</th>
                        <th className={TH}>{t('holdLedger.store')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.steps.map((s, j) => (
                        <tr key={j} className="border-t border-border/40">
                          <td className={TD}>
                            <StampBy at={s.at} by={s.by} />
                          </td>
                          <td className={TD}>
                            <Code>{s.actionType}</Code>
                          </td>
                          <td className={TD}>
                            <Val value={s.storeCode} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  )
}
