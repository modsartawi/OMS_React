import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Loader2, RotateCcw } from 'lucide-react'

import { apiErrorMessage } from '@/core/api'
import type { CareConnectCase } from '@/core/models/care-connect-support'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { TD, TH } from '@/core/ui/sheet-table'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatParts, fsi } from '@/core/util/bidi'
import { sentenceIn } from '@/core/util/bilingual'
import { formatDateTime } from '@/core/util/date-format'
import { formatMoney, formatNumber } from '@/core/util/number-format'
import { canViewCareConnect } from './access'
import { careConnectApi, caseKey } from './api'
import { CARE_CONNECT_PATH, documentNoOf, familyPath, orderPagePath, outcomesPath } from './paths'
import { caseLang, documentRows, guardSection, lineRows, moneySection, outcomeSev, refusalText, type CaseLang, type LineRow } from './sections'
import { outcomeText, reasonSev, reasonText, statusSev, statusText } from './words'

/**
 * **A Bupa Care Connect order** (ticket 4569; BackOffice spec 4563, door 4568 `GET CareConnectSupport/Case/{documentNo}`):
 * the header (ERX, member id, masked mobile, store, placed, status) with links out to the order page, the line-outcomes
 * report and the document family; then what Bupa sent beside what was dispensed (a line that differs is highlighted),
 * the guard findings, the money and the documents. Read-only: no action is offered here (spec 4563 Out of Scope).
 *
 * The View grant (`canViewCareConnect`). The gate hides; the door refuses.
 */
export default function CareConnectCasePage() {
  const { t } = useTranslation('care-connect')
  const { documentNo: param } = useParams()
  const documentNo = documentNoOf(param)
  return (
    <ScreenGate can={canViewCareConnect} ns="care-connect" title={t('title')} subtitle={t('subtitle')}>
      {documentNo === null ? <CaseNotFound /> : <CaseBody key={documentNo} documentNo={documentNo} />}
    </ScreenGate>
  )
}

function BackToList() {
  const { t } = useTranslation('care-connect')
  return (
    <Link to={CARE_CONNECT_PATH} className="inline-flex items-center gap-1 self-start text-sm text-primary underline-offset-2 hover:underline" data-testid="care-connect-case-back">
      <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
      {t('case.back')}
    </Link>
  )
}

/** An address that names no order: said at once, and no door is asked. */
function CaseNotFound() {
  const { t } = useTranslation('care-connect')
  return (
    <div className="flex flex-col gap-3" data-testid="care-connect-case-not-found">
      <BackToList />
      <ErrorBanner title={t('case.failed')} message={t('case.badNumber')} className="p-3" />
    </div>
  )
}

function CaseBody({ documentNo }: { documentNo: string }) {
  const { t, i18n } = useTranslation('care-connect')
  const lang = caseLang(i18n.language)
  const read = useQuery({ queryKey: caseKey(documentNo), queryFn: () => careConnectApi.case(documentNo), retry: false })
  const order = read.data

  if (!order && read.isError)
    return (
      <div className="flex flex-col gap-3">
        <BackToList />
        <ErrorBanner title={t('case.failed')} message={sentenceIn(apiErrorMessage(read.error, t('case.notFound', { documentNo: fsi(documentNo) })), lang, '/')} className="p-3" />
      </div>
    )
  if (!order)
    return (
      <div className="flex flex-col gap-3">
        <BackToList />
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('case.reading')}
        </p>
      </div>
    )

  return (
    <div className="flex flex-col gap-3" data-testid="care-connect-case" data-order={order.documentNo} data-status={order.status}>
      <BackToList />
      {read.isError && (
        <ErrorBanner title={t('case.failed')} message={sentenceIn(apiErrorMessage(read.error, t('case.failed')), lang, '/')} className="p-2">
          <Button variant="outlined" className="mt-2" onClick={() => void read.refetch()} disabled={read.isFetching}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('case.readAgain')}
          </Button>
        </ErrorBanner>
      )}
      <CaseHeader order={order} />
      <LinesSection order={order} lang={lang} />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <GuardsSection order={order} lang={lang} />
        <MoneySection order={order} lang={lang} />
      </div>
      <DocumentsSection order={order} lang={lang} />
    </div>
  )
}

function Section({ title, aside, testId, children }: { title: string; aside?: ReactNode; testId: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-testid={testId}>
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {title}
        {aside}
      </h2>
      {children}
    </section>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

/** A cell whose free text wraps (the sheet cell never does). */
const TDW = 'px-2 py-1.5 align-top'

const LINK = 'text-sm text-primary underline-offset-2 hover:underline'

function CaseHeader({ order }: { order: CareConnectCase }) {
  const { t } = useTranslation('care-connect')
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-3" data-testid="care-connect-case-header">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{t('case.title', { documentNo: fsi(order.documentNo) })}</h2>
        {order.reasons.map((r) => (
          <StatusBadge key={r} sev={reasonSev(r)}>
            {reasonText(t, r, order.agingDays)}
          </StatusBadge>
        ))}
      </div>
      <dl className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
        <Fact label={t('case.erx')}>
          <Ltr>{order.erxOrderNo}</Ltr>
        </Fact>
        <Fact label={t('case.member')}>
          <Ltr>{order.memberId}</Ltr>
        </Fact>
        <Fact label={t('case.mobile')}>
          <Ltr>{order.mobile}</Ltr>
        </Fact>
        <Fact label={t('case.store')}>
          <Ltr>{order.storeCode}</Ltr>
        </Fact>
        <Fact label={t('case.placed')}>
          <Ltr>{formatDateTime(order.placedAt)}</Ltr>
        </Fact>
        <Fact label={t('case.status')}>
          <StatusBadge sev={statusSev(order.status)}>{statusText(t, order.status)}</StatusBadge>
        </Fact>
        {order.bupaReference && (
          <Fact label={t('case.bupaReference')}>
            <Ltr>{order.bupaReference}</Ltr>
          </Fact>
        )}
        {order.approvalNo && (
          <Fact label={t('case.approvalNo')}>
            <Ltr>{order.approvalNo}</Ltr>
          </Fact>
        )}
      </dl>
      <nav aria-label={t('case.links')} className="flex flex-wrap items-center gap-x-4 gap-y-1" data-testid="care-connect-case-links">
        <Link to={orderPagePath(order.documentNo)} className={LINK} data-testid="care-connect-open-order">
          {t('case.openOrder')}
        </Link>
        <Link to={outcomesPath(order)} className={LINK} data-testid="care-connect-open-outcomes">
          {t('case.openOutcomes')}
        </Link>
        <Link to={familyPath(order.documentNo)} className={LINK} data-testid="care-connect-open-family">
          {t('case.openFamily')}
        </Link>
      </nav>
    </div>
  )
}

/** A quantity and its unit, as one isolated value. */
const qtyText = (quantity: number, uom: string) => formatParts([formatNumber(quantity), uom].filter(Boolean))

function LinesSection({ order, lang }: { order: CareConnectCase; lang: CaseLang }) {
  const { t } = useTranslation('care-connect')
  const rows = lineRows(order.lines, lang)
  return (
    <Section title={t('case.lines.title')} testId="care-connect-lines">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('case.lines.none')}</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={`${TH} text-end`}>{t('case.lines.line')}</th>
                <th className={TH}>{t('case.lines.sent')}</th>
                <th className={TH}>{t('case.lines.dispensed')}</th>
                <th className={TH}>{t('case.lines.ourSfda')}</th>
                <th className={TH}>{t('case.lines.outcome')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <LineTableRow key={row.lineNumber} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

const DIFF_CELL = 'font-semibold text-attention-800'

function LineTableRow({ row }: { row: LineRow }) {
  const { t } = useTranslation('care-connect')
  return (
    <tr
      className={`border-t border-border/60 ${row.differs ? 'bg-attention-050' : ''}`}
      title={row.differs ? t('case.lines.differs') : undefined}
      data-testid="care-connect-line"
      data-line={row.lineNumber}
      data-differs={row.differs}
    >
      <td className={`${TD} text-end tabular-nums`}>
        <Ltr>{row.lineNumber}</Ltr>
      </td>
      <td className={TDW}>
        <span className="flex flex-col">
          {row.sent.text && <bdi>{row.sent.text}</bdi>}
          <span className="text-xs text-muted-foreground">
            <Ltr>{formatParts([row.sent.material, row.sent.sfdaCode].filter(Boolean))}</Ltr>
          </span>
          <span className={row.quantityDiffers ? DIFF_CELL : ''}>
            <Ltr>{qtyText(row.sent.quantity, row.sent.uom)}</Ltr>
          </span>
        </span>
      </td>
      <td className={TDW}>
        {row.dispensed ? (
          <span className="flex flex-col">
            <span className={row.itemDiffers ? DIFF_CELL : ''}>
              <bdi>{row.dispensed.name}</bdi>
            </span>
            <span className={`text-xs ${row.itemDiffers ? DIFF_CELL : 'text-muted-foreground'}`}>
              <Ltr>{row.dispensed.material}</Ltr>
            </span>
            <span className={row.quantityDiffers ? DIFF_CELL : ''}>
              <Ltr>{qtyText(row.dispensed.quantity, row.dispensed.uom)}</Ltr>
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">{row.voided ? t('case.lines.voided') : t('case.lines.nothing')}</span>
        )}
      </td>
      <td className={TD}>{row.ourSfdaCode && <Ltr>{row.ourSfdaCode}</Ltr>}</td>
      <td className={TDW}>
        <span className="flex flex-col items-start gap-1">
          <StatusBadge sev={outcomeSev(row.outcome)}>{outcomeText(t, row.outcome)}</StatusBadge>
          {row.unresolvedReason && <span className="text-xs text-muted-foreground">{t('case.lines.unresolvedReason', { reason: fsi(row.unresolvedReason) })}</span>}
        </span>
      </td>
    </tr>
  )
}

function GuardsSection({ order, lang }: { order: CareConnectCase; lang: CaseLang }) {
  const { t } = useTranslation('care-connect')
  const section = guardSection(order.guards, lang)
  const guards = order.guards
  return (
    <Section
      title={t('case.guards.title')}
      testId="care-connect-guards"
      aside={section.blocksInvoicing ? <StatusBadge sev="bad">{t('case.guards.blocks')}</StatusBadge> : undefined}
    >
      {guards.checkedAt && <p className="text-xs text-muted-foreground">{t('case.guards.checkedAt', { at: fsi(formatDateTime(guards.checkedAt)) })}</p>}
      {guards.failure && <ErrorBanner message={t('case.guards.failure', { failure: fsi(guards.failure) })} className="p-2" />}
      {section.kind === 'unknown' ? (
        <div className="flex flex-col gap-1" data-testid="care-connect-guards-unknown" data-code={section.refusal.code}>
          <p className="text-sm font-medium text-attention-800">{t('case.guards.unknown')}</p>
          <ErrorBanner message={refusalText(section.refusal, lang)} className="p-2" />
        </div>
      ) : section.kind === 'empty' ? (
        <p className="text-sm text-muted-foreground" data-testid="care-connect-guards-empty" data-why={section.why}>
          {t(`case.guards.empty.${section.why}`)}
        </p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('case.guards.severityRule')}</th>
                <th className={`${TH} text-end`}>{t('case.guards.line')}</th>
                <th className={TH}>{t('case.guards.finding')}</th>
                <th className={TH}>{t('case.guards.effect')}</th>
              </tr>
            </thead>
            <tbody>
              {section.rows.map((f, i) => (
                <tr key={`${f.lineNumber}-${f.ruleId}-${i}`} className="border-t border-border/60" data-testid="care-connect-finding" data-severity={f.severity} data-blocks={f.blocksInvoicing}>
                  <td className={TD}>
                    <span className="flex flex-col items-start gap-1">
                      <StatusBadge sev={f.tone}>
                        <Ltr>{f.severity}</Ltr>
                      </StatusBadge>
                      <span className="text-xs">
                        <Ltr>{f.ruleId}</Ltr>
                      </span>
                    </span>
                  </td>
                  <td className={`${TD} text-end tabular-nums`}>
                    <Ltr>{f.lineNumber}</Ltr>
                  </td>
                  <td className={TDW}>
                    <bdi>{f.text}</bdi>
                  </td>
                  <td className={`${TDW} text-xs`}>
                    <span className="flex flex-col gap-0.5">
                      <span className={f.blocksInvoicing ? 'font-semibold text-danger-800' : ''}>{f.blocksInvoicing ? t('case.guards.blocks') : t('case.guards.notBlocking')}</span>
                      {!f.lineLive && <span className="text-muted-foreground">{t('case.guards.lineGone')}</span>}
                      {f.exceptionId && <span>{t('case.guards.exception', { id: fsi(f.exceptionId) })}</span>}
                      {f.decision ? (
                        <span>
                          {t('case.guards.answered', { user: fsi(f.decision.user), outcome: fsi(f.decision.outcome || f.decision.outcomeCode) })}
                          {f.decision.note && (
                            <>
                              {' '}
                              <bdi>{f.decision.note}</bdi>
                            </>
                          )}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t('case.guards.unanswered')}</span>
                      )}
                    </span>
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

function MoneySection({ order, lang }: { order: CareConnectCase; lang: CaseLang }) {
  const { t } = useTranslation('care-connect')
  const section = moneySection(order.money)
  if (section.kind === 'unavailable')
    return (
      <Section title={t('case.money.title')} testId="care-connect-money">
        <ErrorBanner title={t('case.money.unavailable')} message={section.refusal ? refusalText(section.refusal, lang) : t('case.money.unavailable')} className="p-2" />
      </Section>
    )
  const verdict = section.agrees ? (
    <StatusBadge sev="ok">{t('case.money.agrees')}</StatusBadge>
  ) : section.rows.some((r) => r.differs) ? (
    <StatusBadge sev="warn">{t('case.money.differs')}</StatusBadge>
  ) : (
    <StatusBadge sev="mute">{t('case.money.notPriced')}</StatusBadge>
  )
  return (
    <Section title={t('case.money.title')} testId="care-connect-money" aside={verdict}>
      {section.engineRefusal && <ErrorBanner title={t('case.money.engineRefused')} message={refusalText(section.engineRefusal, lang)} className="p-2" />}
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className={TH}>{t('case.money.figure')}</th>
            <th className={`${TH} text-end`}>{t('case.money.stored')}</th>
            <th className={`${TH} text-end`}>{t('case.money.priced')}</th>
          </tr>
        </thead>
        <tbody>
          {section.rows.map((r) => (
            <tr key={r.key} className={`border-t border-border/60 ${r.differs ? 'bg-attention-050' : ''}`} data-testid="care-connect-money-row" data-figure={r.key} data-differs={r.differs} data-compared={r.compared}>
              <td className={TD}>{t(`case.money.name.${r.key}`)}</td>
              <td className={`${TD} text-end tabular-nums`}>
                <Ltr>{formatMoney(r.stored)}</Ltr>
              </td>
              <td className={`${TD} text-end tabular-nums ${r.differs ? DIFF_CELL : ''}`} title={r.compared ? undefined : t('case.money.notComparedHint')}>
                <span className="inline-flex items-center justify-end gap-1.5">
                  {!r.compared && (
                    <span className="text-xs font-normal text-muted-foreground" data-testid="care-connect-money-not-compared">
                      {t('case.money.notCompared')}
                    </span>
                  )}
                  <Ltr>{formatMoney(r.priced)}</Ltr>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {section.headerConditions.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold text-muted-foreground">{t('case.money.header.title')}</h3>
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('case.money.header.type')}</th>
                <th className={`${TH} text-end`}>{t('case.money.header.money')}</th>
              </tr>
            </thead>
            <tbody>
              {section.headerConditions.map((c, i) => (
                <tr key={`${c.conditionType}-${i}`} className="border-t border-border/60">
                  <td className={TDW}>
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <Ltr>{c.conditionType}</Ltr>
                      {c.description && <bdi className="text-muted-foreground">{c.description}</bdi>}
                      {c.isStatistical && <StatusBadge sev="mute">{t('case.money.header.statistical')}</StatusBadge>}
                    </span>
                  </td>
                  <td className={`${TD} text-end tabular-nums`}>
                    <Ltr>{formatMoney(c.money)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {section.moneySource && <p className="text-xs text-muted-foreground">{t('case.money.source', { source: fsi(section.moneySource) })}</p>}
    </Section>
  )
}

function DocumentsSection({ order, lang }: { order: CareConnectCase; lang: CaseLang }) {
  const { t } = useTranslation('care-connect')
  const rows = documentRows(order.documents)
  return (
    <Section title={t('case.documents.title')} testId="care-connect-documents">
      {order.documentsUnavailable ? (
        <div data-testid="care-connect-documents-unavailable" data-code={order.documentsUnavailable.code}>
          <ErrorBanner title={t('case.documents.unavailable')} message={refusalText(order.documentsUnavailable, lang)} className="p-2" />
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('case.documents.none')}</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('case.documents.kindCol')}</th>
                <th className={TH}>{t('case.documents.number')}</th>
                <th className={TH}>{t('case.documents.type')}</th>
                <th className={TH}>{t('case.documents.state')}</th>
                <th className={TH}>{t('case.documents.store')}</th>
                <th className={TH}>{t('case.documents.at')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={`${d.category}-${d.no}`} className="border-t border-border/60" data-testid="care-connect-document" data-kind={d.kind}>
                  <td className={TD}>{t(`case.documents.kind.${d.kind}`)}</td>
                  <td className={TD}>
                    <span className="flex flex-col">
                      {d.href ? (
                        <Link to={d.href} className={LINK}>
                          <Ltr>{d.no}</Ltr>
                        </Link>
                      ) : (
                        <Ltr>{d.no}</Ltr>
                      )}
                      {d.tillInvoiceNo && <span className="text-xs text-muted-foreground">{t('case.documents.tillInvoice', { no: fsi(d.tillInvoiceNo) })}</span>}
                    </span>
                  </td>
                  <td className={TD}>
                    <bdi>{d.typeDescription}</bdi>
                  </td>
                  <td className={TD}>
                    <bdi>{d.statusDescription}</bdi>
                  </td>
                  <td className={TD}>
                    <Ltr>{d.storeCode}</Ltr>
                  </td>
                  <td className={TD}>
                    <Ltr>{formatDateTime(d.entryTime)}</Ltr>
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
