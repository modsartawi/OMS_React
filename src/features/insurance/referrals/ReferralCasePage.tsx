import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Loader2, RotateCcw, Send, Undo2, UserCheck } from 'lucide-react'

import { apiErrorMessage } from '@/core/api'
import type { ReferralCase, ReferralCaseInvoice, ReferralTimelineRow } from '@/core/models/insurance-referral-support'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { SEVERITY_BADGE } from '@/core/ui/severity'
import { TD, TH } from '@/core/ui/sheet-table'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatParts, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure, formatMoney } from '@/core/util/number-format'
import { canActOnReferrals, canViewReferrals } from './access'
import { sentenceIn } from './acts'
import { caseKey, referralsApi } from './api'
import { caseBanners, type Banner, type BannerButtonKind } from './banner'
import { episodeNumberOf, REFERRALS_PATH } from './paths'
import ReferralActDialog, { ReadAgainButton, type ActKind } from './ReferralActDialogs'
import { actReasonText, hqStateSev, hqStateText, localStamp, rowActionText, rowStatusSev, rowStatusText, statusSev, statusText, storeStateSev, storeStateText } from './words'

/**
 * **A Tawuniya referral** (ticket 4567; BackOffice spec 4563, door 4565 `GET InsuranceReferralSupport/Case/{episodeNumber}`):
 * the header (episode, member id, policy, eligibility check, store, status); **the banner** the server's `allowedAction`
 * chose for each invoice (`./banner`), with its act; what Tawuniya holds now (read live when the case opened, with the
 * read time); the invoices with the selling store's live state, the number as text to copy (no OMS page opens a till invoice); and our timeline,
 * support acts included.
 *
 * The View grant opens the page (`canViewReferrals`); the acts need Act (`canActOnReferrals`) — without it each act's
 * button is shown disabled with "needs the Act grant". The gate hides; every door refuses.
 */
export default function ReferralCasePage() {
  const { t } = useTranslation('insurance-referrals')
  const { episodeNumber: param } = useParams()
  const episodeNumber = episodeNumberOf(param)
  return (
    <ScreenGate can={canViewReferrals} ns="insurance-referrals" title={t('title')} subtitle={t('subtitle')}>
      {episodeNumber === null ? <CaseNotFound /> : <CaseBody key={episodeNumber} episodeNumber={episodeNumber} />}
    </ScreenGate>
  )
}

function BackToList() {
  const { t } = useTranslation('insurance-referrals')
  return (
    <Link to={REFERRALS_PATH} className="inline-flex items-center gap-1 self-start text-sm text-primary underline-offset-2 hover:underline" data-testid="referral-case-back">
      <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
      {t('case.back')}
    </Link>
  )
}

/** An address that names no episode: said at once, and no door is asked. */
function CaseNotFound() {
  const { t } = useTranslation('insurance-referrals')
  return (
    <div className="flex flex-col gap-3" data-testid="referral-case-not-found">
      <BackToList />
      <ErrorBanner title={t('case.failed')} message={t('case.badNumber')} className="p-3" />
    </div>
  )
}

type Lang = 'en' | 'ar'

function CaseBody({ episodeNumber }: { episodeNumber: string }) {
  const { t, i18n } = useTranslation('insurance-referrals')
  const lang: Lang = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  const canAct = canActOnReferrals(usePermissions())
  const read = useQuery({ queryKey: caseKey(episodeNumber), queryFn: () => referralsApi.case(episodeNumber), retry: false })
  const [open, setOpen] = useState<{ kind: ActKind; trxNumber: string } | null>(null)
  const referral = read.data

  if (!referral && read.isError)
    return (
      <div className="flex flex-col gap-3">
        <BackToList />
        <ErrorBanner title={t('case.failed')} message={sentenceIn(apiErrorMessage(read.error, t('case.notFound', { episode: fsi(episodeNumber) })), lang)} className="p-3" />
      </div>
    )
  if (!referral)
    return (
      <div className="flex flex-col gap-3">
        <BackToList />
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('case.reading')}
        </p>
      </div>
    )

  const readAt = localStamp(read.dataUpdatedAt)
  const dialogInvoice = open ? referral.invoices.find((i) => i.trxNumber === open.trxNumber) : undefined

  return (
    <div className="flex flex-col gap-3" data-testid="referral-case" data-episode={referral.episodeNumber} data-status={referral.status}>
      <BackToList />
      {read.isError && (
        <ErrorBanner title={t('case.failed')} message={sentenceIn(apiErrorMessage(read.error, t('case.failed')), lang)} className="p-2">
          <Button variant="outlined" className="mt-2" onClick={() => void read.refetch()} disabled={read.isFetching}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('case.readAgain')}
          </Button>
        </ErrorBanner>
      )}
      <CaseHeader referral={referral} />
      <div className="flex flex-col gap-2" data-testid="referral-banners">
        {caseBanners(referral.invoices, canAct).map((b) => (
          <CaseBanner
            key={`${b.action}-${b.trxNumber}`}
            banner={b}
            invoice={referral.invoices.find((i) => i.trxNumber === b.trxNumber)}
            lang={lang}
            reading={read.isFetching}
            onReadAgain={() => void read.refetch()}
            onAct={(kind) => setOpen({ kind, trxNumber: b.trxNumber })}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <LiveSection referral={referral} readAt={readAt} lang={lang} />
        <InvoicesSection referral={referral} />
      </div>
      <TimelineSection rows={referral.timeline} />
      {open && dialogInvoice && <ReferralActDialog kind={open.kind} invoice={dialogInvoice} onClose={() => setOpen(null)} />}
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

function CaseHeader({ referral }: { referral: ReferralCase }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-3" data-testid="referral-case-header">
      <h2 className="text-base font-semibold">{t('case.title', { episode: fsi(referral.episodeNumber) })}</h2>
      <dl className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
        <Fact label={t('case.member')}>
          <Ltr>{referral.memberId}</Ltr>
        </Fact>
        <Fact label={t('case.policy')}>{referral.policyNumber ? <Ltr>{referral.policyNumber}</Ltr> : <span className="text-muted-foreground">{t('case.notRead')}</span>}</Fact>
        <Fact label={t('case.eligibility')}>
          <Ltr>{formatParts(referral.eligibilityIds)}</Ltr>
        </Fact>
        <Fact label={t('case.store')}>
          <Ltr>{formatParts(referral.storeCodes)}</Ltr>
        </Fact>
        <Fact label={t('case.status')}>
          <StatusBadge sev={statusSev(referral.status)}>{statusText(t, referral.status)}</StatusBadge>
        </Fact>
      </dl>
    </div>
  )
}

const BUTTON_ICON: Record<Exclude<BannerButtonKind, 'readAgain'>, ReactNode> = {
  giveBack: <Undo2 className="h-3.5 w-3.5" aria-hidden />,
  settle: <UserCheck className="h-3.5 w-3.5" aria-hidden />,
  resend: <Send className="h-3.5 w-3.5" aria-hidden />,
}

/** The banner the server's allowed action chose: what support may do with one invoice, and why. */
function CaseBanner({
  banner,
  invoice,
  lang,
  reading,
  onReadAgain,
  onAct,
}: {
  banner: Banner
  invoice: ReferralCaseInvoice | undefined
  lang: Lang
  reading: boolean
  onReadAgain: () => void
  onAct: (kind: ActKind) => void
}) {
  const { t } = useTranslation('insurance-referrals')
  const vars = { trx: fsi(banner.trxNumber), store: fsi(banner.storeCode) }
  const button = banner.button
  const why = button?.why ? t(`banner.why.${button.why}`) : undefined
  return (
    <div
      className={`flex flex-wrap items-start gap-3 rounded-lg border border-border/60 px-3 py-2 ${SEVERITY_BADGE[banner.tone]}`}
      role="status"
      data-testid="referral-banner"
      data-action={banner.action}
      data-trx={banner.trxNumber}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-sm">{t(`banner.${banner.action}.title`, vars)}</b>
        <span className="text-xs">{t(`banner.${banner.action}.hint`, vars)}</span>
        {invoice?.allowedActionMessage && banner.action === 'unknown' && <bdi className="text-xs">{sentenceIn(invoice.allowedActionMessage, lang)}</bdi>}
      </div>
      {button?.kind === 'readAgain' ? (
        <ReadAgainButton busy={reading} onClick={onReadAgain} />
      ) : button ? (
        <span className="flex flex-col items-end gap-0.5">
          <Button
            variant="primary"
            aria-disabled={!button.enabled}
            title={why}
            onClick={() => button.enabled && onAct(button.kind as ActKind)}
            data-testid="referral-banner-button"
            data-kind={button.kind}
            data-enabled={button.enabled}
          >
            {BUTTON_ICON[button.kind]}
            {t(`banner.button.${button.kind}`)}
          </Button>
          {why && (
            <span className="text-xs" data-testid="referral-banner-why">
              {why}
            </span>
          )}
        </span>
      ) : null}
    </div>
  )
}

function LiveSection({ referral, readAt, lang }: { referral: ReferralCase; readAt: string; lang: Lang }) {
  const { t } = useTranslation('insurance-referrals')
  const episode = referral.episode
  return (
    <Section
      title={t('case.live.title')}
      testId="referral-live"
      aside={<span className="text-xs font-normal text-muted-foreground">{t('case.live.readAt', { at: fsi(formatDateTime(readAt)) })}</span>}
    >
      {!episode.isRead ? (
        <ErrorBanner title={t('case.live.failed')} message={episode.readError ? sentenceIn(episode.readError, lang) : t('case.live.failed')} className="p-2" />
      ) : (
        <>
          {(episode.status || episode.providerName) && (
            <p className="text-xs text-muted-foreground">
              {t('case.live.episodeStatus', { status: fsi(episode.status), provider: fsi(episode.providerName) })}
            </p>
          )}
          {episode.medications.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('case.live.none')}</p>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className={TH}>{t('case.live.medication')}</th>
                    <th className={`${TH} text-end`}>{t('case.live.approved')}</th>
                    <th className={`${TH} text-end`}>{t('case.live.remaining')}</th>
                    <th className={`${TH} text-end`}>{t('case.live.ours')}</th>
                    <th className={`${TH} text-end`}>{t('case.live.elsewhere')}</th>
                    <th className={`${TH} text-end`}>{t('case.live.ourRecords')}</th>
                  </tr>
                </thead>
                <tbody>
                  {episode.medications.map((m) => (
                    <tr key={m.serviceId} className="border-t border-border/60" data-testid="referral-live-medication" data-service={m.serviceId}>
                      <td className={TDW}>
                        <span className="flex flex-col">
                          <bdi>{m.description}</bdi>
                          <span className="text-xs text-muted-foreground">
                            <Ltr>{formatParts([m.serviceId, m.sbsCode, m.status].filter(Boolean))}</Ltr>
                          </span>
                        </span>
                      </td>
                      {[m.approved, m.remaining, m.dispensedByUs, m.dispensedElsewhere, m.ourRecordsOutstanding].map((n, i) => (
                        <td key={i} className={`${TD} text-end tabular-nums`}>
                          <Ltr>{formatFigure(n)}</Ltr>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {episode.rejected.length > 0 && (
            <div className="flex flex-col gap-1" data-testid="referral-live-rejected">
              <h3 className="text-xs font-semibold text-muted-foreground">{t('case.live.rejected')}</h3>
              <ul className="text-sm">
                {episode.rejected.map((r) => (
                  <li key={r.serviceId} className="flex flex-wrap gap-2">
                    <bdi>{r.description}</bdi>
                    <span className="text-muted-foreground">
                      <bdi>{r.rejectionReason}</bdi>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Section>
  )
}

function InvoicesSection({ referral }: { referral: ReferralCase }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <Section title={t('case.invoices.title')} testId="referral-invoices">
      {referral.invoices.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('case.invoices.none')}</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('case.invoices.invoice')}</th>
                <th className={TH}>{t('case.invoices.storeRead')}</th>
                <th className={TH}>{t('case.invoices.atHq')}</th>
                <th className={`${TH} text-end`}>{t('case.invoices.amount')}</th>
                <th className={`${TH} text-end`}>{t('case.invoices.patientShare')}</th>
                <th className={TH}>{t('case.invoices.creditNotes')}</th>
              </tr>
            </thead>
            <tbody>
              {referral.invoices.map((inv) => (
                <tr key={`${inv.storeCode}-${inv.trxNumber}`} className="border-t border-border/60" data-testid="referral-invoice" data-trx={inv.trxNumber} data-store-state={inv.storeState}>
                  <td className={TDW}>
                    <span className="flex flex-col">
                      {inv.trxNumber ? (
                        // Plain text to copy, never a link: the case answer names no OMS document for the invoice, and a store
                        // till invoice has none, so /oms/document/{trx} would land on "not found" (spec 4563 code review).
                        <span className="select-all whitespace-nowrap font-medium" data-testid="referral-invoice-number">
                          <Ltr>{inv.trxNumber}</Ltr>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t('case.invoices.noInvoice')}</span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {t('case.invoices.storeAndStatus', { store: fsi(inv.storeCode), status: fsi(statusText(t, inv.status)) })}
                      </span>
                    </span>
                  </td>
                  <td className={TDW}>
                    <span className="flex flex-col items-start gap-0.5">
                      <StatusBadge sev={storeStateSev(inv.storeState)}>{storeStateText(t, inv.storeState)}</StatusBadge>
                      {inv.storeRead && (inv.storeRead.source || inv.storeRead.storeStatus) && (
                        <span className="text-xs text-muted-foreground">
                          <Ltr>{formatParts([inv.storeRead.source, inv.storeRead.storeStatus].filter(Boolean))}</Ltr>
                        </span>
                      )}
                    </span>
                  </td>
                  <td className={TD}>
                    <StatusBadge sev={hqStateSev(inv.hqInvoiceState)}>{hqStateText(t, inv.hqInvoiceState)}</StatusBadge>
                  </td>
                  <td className={`${TD} text-end tabular-nums`}>
                    <Ltr>{formatMoney(inv.amount)}</Ltr>
                  </td>
                  <td className={`${TD} text-end tabular-nums`}>
                    <Ltr>{formatMoney(inv.patientShare)}</Ltr>
                  </td>
                  <td className={TD}>
                    <Ltr>{formatParts(inv.creditNotes)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('case.invoices.note')}</p>
    </Section>
  )
}

function TimelineSection({ rows }: { rows: ReferralTimelineRow[] }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <Section title={t('case.timeline.title')} testId="referral-timeline">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('case.timeline.none')}</p>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('case.timeline.at')}</th>
                <th className={TH}>{t('case.timeline.action')}</th>
                <th className={TH}>{t('case.timeline.medication')}</th>
                <th className={TH}>{t('case.timeline.where')}</th>
                <th className={TH}>{t('case.timeline.detail')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <TimelineRow key={`${r.dispenseId}-${i}`} row={r} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

function TimelineRow({ row }: { row: ReferralTimelineRow }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <tr className={`border-t border-border/60 ${row.isSupportAct ? 'bg-primary-050' : ''}`} data-testid="referral-timeline-row" data-action={row.action} data-status={row.status} data-support={row.isSupportAct}>
      <td className={TD}>
        <Ltr>{formatDateTime(row.at)}</Ltr>
      </td>
      <td className={TDW}>
        <span className="flex flex-col items-start gap-0.5">
          <b className="text-xs">{rowActionText(t, row.action)}</b>
          <StatusBadge sev={rowStatusSev(row.status)}>{rowStatusText(t, row.status)}</StatusBadge>
        </span>
      </td>
      <td className={TD}>
        <span title={t('case.timeline.attempt', { id: fsi(row.attemptId) })}>
          {t('list.medication', { item: fsi(row.itemNumber || row.serviceId), qty: fsi(formatFigure(row.quantity)) })}
        </span>
      </td>
      <td className={TDW}>
        <span className="flex flex-col text-xs">
          <Ltr>{formatParts([row.storeCode, row.trxNumber].filter(Boolean))}</Ltr>
          {row.refundTrxNumber && <span>{t('case.timeline.refund', { no: fsi(row.refundTrxNumber) })}</span>}
          {row.staffId && <span>{t('case.timeline.staff', { staff: fsi(row.staffId) })}</span>}
        </span>
      </td>
      <td className={`${TDW} text-xs`}>
        <span className="flex flex-col gap-0.5">
          {row.isSupportAct && (
            <span data-testid="referral-timeline-act">
              <StatusBadge sev="go">{t('case.timeline.supportAct')}</StatusBadge>{' '}
              {t('case.timeline.actBy', { user: fsi(row.actedBy), reason: fsi(actReasonText(t, row.actReason) || row.actReason) })}
              {row.actReference && (
                <>
                  {' '}
                  <bdi>{row.actReference}</bdi>
                </>
              )}
            </span>
          )}
          {row.failureReason && <bdi className="text-danger-800">{row.failureReason}</bdi>}
          {row.guardCheckId && <span className="text-muted-foreground">{t('case.timeline.guardCheck', { id: fsi(row.guardCheckId) })}</span>}
          {row.guardDecisionId && <span className="text-muted-foreground">{t('case.timeline.guardDecision', { id: fsi(row.guardDecisionId) })}</span>}
          {row.isGuardUnchecked && <span className="text-muted-foreground">{t('case.timeline.guardUnchecked')}</span>}
          {row.eligibilityId && <span className="text-muted-foreground">{t('case.timeline.eligibility', { id: fsi(row.eligibilityId) })}</span>}
        </span>
      </td>
    </tr>
  )
}
