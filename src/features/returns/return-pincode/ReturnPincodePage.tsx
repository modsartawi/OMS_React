import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Loader2 } from 'lucide-react'

import type { PincodeType, ReturnPincodeInvoice } from '@/core/models/return-pincode'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { canIssueAfterTime, canViewReturnPincode } from './access'
import { checkKey, invoiceKey, RETURN_PINCODE_KEY, returnPincodeApi } from './api'
import { ageDays, canLoad, checkRequest, effectivePincodeType, pincodeTypeChoices, sendCommit } from './form'
import { doorRefusal, verdictLabel } from './labels'

/**
 * **Return pincode** (BackOffice ticket 4541, spec 4536 D9-D10; doors BackOffice 4540 `ReturnPincodeWeb/*`): store code +
 * invoice number, then Load shows the invoice's facts (doc type, sale time, age against the return window, NewPos-sold)
 * and the server's Check verdict at once. The agent picks within / after time (after only with `ReturnPincode:AFTERTIME`),
 * confirms the mobile prefilled from the member, and presses Send. Nothing is sent before Send; Send re-runs the whole
 * verdict on the server, and a refusal there is shown verbatim. A sent code is shown too, for
 * the agent to read out by phone when the SMS does not arrive (owner, 2026-11-29). The server decides: this page only shows and hides.
 */
export default function ReturnPincodePage() {
  const { t } = useTranslation('return-pincode')
  return (
    <ScreenGate can={canViewReturnPincode} ns="return-pincode" title={t('title')} subtitle={t('subtitle')}>
      <ReturnPincodeBody />
    </ScreenGate>
  )
}

/** A refusal: the page's own sentence as the title, the server's message verbatim under it. */
function RefusalBanner({ title, detail }: { title: string; detail: string | null }) {
  return <ErrorBanner title={title} message={detail ?? ''} className="p-3" />
}

/** A door's failure (Load, Check or Send). */
function DoorRefusal({ err }: { err: unknown }) {
  const { t } = useTranslation('return-pincode')
  const { key, detail } = doorRefusal(err)
  return <RefusalBanner title={t(key)} detail={detail} />
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  )
}

function ReturnPincodeBody() {
  const { t } = useTranslation('return-pincode')
  const permissions = usePermissions()
  const canAfterTime = canIssueAfterTime(permissions)

  const [storeCode, setStoreCode] = useState('')
  const [trxNumber, setTrxNumber] = useState('')
  // What Load asked for: the invoice read follows it, never the half-typed fields.
  const [asked, setAsked] = useState<{ storeCode: string; trxNumber: string } | null>(null)

  const invoice = useQuery({
    queryKey: asked ? invoiceKey(asked.storeCode, asked.trxNumber) : [...RETURN_PINCODE_KEY, 'invoice', 'none'],
    queryFn: () => returnPincodeApi.invoice(asked!.storeCode, asked!.trxNumber),
    enabled: asked !== null,
    retry: false,
    staleTime: 0,
  })
  const loaded: ReturnPincodeInvoice | null = asked && invoice.isSuccess ? invoice.data : null

  // The agent's own choice; null = the loaded invoice's default (derived, so Load fires exactly one Check).
  const [chosenType, setChosenType] = useState<PincodeType | null>(null)
  const pincodeType = loaded ? effectivePincodeType(loaded, chosenType, canAfterTime) : 'I'
  const [mobile, setMobile] = useState('')

  // A freshly loaded invoice resets the mobile to the member's.
  useEffect(() => {
    if (!loaded) return
    setMobile(loaded.memberMobile)
  }, [loaded])

  // The verdict follows the loaded invoice and the effective type (an after-time request is judged on the grant too).
  const request = checkRequest(loaded, chosenType, canAfterTime)
  const check = useQuery({
    queryKey: request ? checkKey(request) : [...RETURN_PINCODE_KEY, 'check', 'none'],
    queryFn: () => returnPincodeApi.check(request!),
    enabled: request !== null,
    retry: false,
    staleTime: 0,
  })

  const send = useMutation({ mutationFn: returnPincodeApi.generate })
  const commit = sendCommit({ invoice: loaded, mobile, pincodeType, canAfterTime, pending: send.isPending })

  function load(e: FormEvent) {
    e.preventDefault()
    if (!canLoad(storeCode, trxNumber)) return
    send.reset()
    setChosenType(null)
    const next = { storeCode: storeCode.trim(), trxNumber: trxNumber.trim() }
    if (asked && asked.storeCode === next.storeCode && asked.trxNumber === next.trxNumber) void invoice.refetch()
    else setAsked(next)
  }

  function press(e: FormEvent) {
    e.preventDefault()
    if (commit.body) send.mutate(commit.body)
  }

  function again() {
    send.reset()
    setChosenType(null)
    setAsked(null)
    setTrxNumber('')
  }

  const verdict = check.isSuccess ? verdictLabel(check.data) : null

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {/* 1 · Store + invoice number, then Load. */}
      <form
        onSubmit={load}
        aria-label={t('load.label')}
        className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
        data-testid="pincode-load"
      >
        <Field label={t('load.store')} className="w-28">
          <Input value={storeCode} onChange={(e) => setStoreCode(e.target.value)} dir="ltr" autoComplete="off" data-testid="pincode-store" />
        </Field>
        <Field label={t('load.trx')} className="w-56">
          <Input value={trxNumber} onChange={(e) => setTrxNumber(e.target.value)} dir="ltr" autoComplete="off" data-testid="pincode-trx" />
        </Field>
        <Button type="submit" variant="primary" disabled={!canLoad(storeCode, trxNumber) || invoice.isFetching} data-testid="pincode-load-action">
          {t('load.action')}
        </Button>
      </form>

      {asked && invoice.isFetching && (
        <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('load.loading')}
        </div>
      )}
      {asked && invoice.isError && !invoice.isFetching && <DoorRefusal err={invoice.error} />}

      {loaded && (
        <>
          {/* 1 · The invoice's facts. */}
          <section aria-label={t('invoice.label')} className="rounded-lg border border-border/60 bg-card p-3" data-testid="pincode-invoice">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label={t('invoice.documentType')}>
                <Ltr>{loaded.refDocumentType ? formatPair(loaded.documentType, loaded.refDocumentType) : loaded.documentType}</Ltr>
              </Fact>
              <Fact label={t('invoice.soldAt')}>
                <Ltr>{formatDateTime(loaded.soldAt)}</Ltr>
              </Fact>
              <Fact label={t('invoice.soldOn')}>{loaded.isNewPos ? t('invoice.newPos') : t('invoice.legacyPos')}</Fact>
              <Fact label={t('invoice.memberMobile')}>
                {loaded.memberMobile ? <Ltr>{loaded.memberMobile}</Ltr> : <span className="text-muted-foreground">{t('invoice.noMobile')}</span>}
              </Fact>
              <div className="col-span-2 sm:col-span-4">
                <Fact label={t('invoice.age')}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span data-testid="pincode-age">
                      {t('invoice.window', {
                        days: fsi(String(ageDays(loaded.hoursSinceSale))),
                        window: fsi(String(ageDays(loaded.returnWindowHours))),
                      })}
                    </span>
                    <StatusBadge sev={loaded.isWithinReturnWindow ? 'ok' : 'warn'}>
                      {loaded.isWithinReturnWindow ? t('invoice.within') : t('invoice.outside')}
                    </StatusBadge>
                  </span>
                </Fact>
              </div>
            </dl>
          </section>

          {/* 2 · The server's verdict, at once (a preview only: Send re-runs it). */}
          <section aria-label={t('verdict.label')} aria-live="polite" data-testid="pincode-verdict">
            {check.isFetching ? (
              <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {t('verdict.checking')}
              </div>
            ) : check.isError ? (
              <DoorRefusal err={check.error} />
            ) : verdict?.sev === 'ok' ? (
              <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-3" data-verdict="allowed">
                <CheckCircle2 className="h-4 w-4 text-success-800" aria-hidden />
                <StatusBadge sev="ok">{t(verdict.key)}</StatusBadge>
              </div>
            ) : verdict ? (
              <RefusalBanner title={t(verdict.key)} detail={verdict.detail} />
            ) : null}
          </section>

          {send.isSuccess ? (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 bg-card p-3" data-testid="pincode-sent">
              <CheckCircle2 className="h-4 w-4 text-success-800" aria-hidden />
              <span className="text-sm">{t('send.sent', { mobile: fsi(send.data.mobile) })}</span>
              {/* The minted code, as WPF shows it: an SMS can fail to arrive, and the agent then reads it to the pharmacist. */}
              <span className="flex items-baseline gap-2">
                <span className="text-xs font-medium text-muted-foreground">{t('send.pincode')}</span>
                <Ltr>
                  <span className="font-mono text-lg font-semibold tracking-widest" data-testid="pincode-code">
                    {send.data.pincode}
                  </span>
                </Ltr>
              </span>
              <span className="w-full text-xs text-muted-foreground">{t('send.pincodeHint')}</span>
              <Button type="button" variant="secondary" onClick={again}>
                {t('send.again')}
              </Button>
            </div>
          ) : (
            /* 3 + 4 · Within / after time, the mobile, Send. */
            <form
              onSubmit={press}
              aria-label={t('send.label')}
              className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
              data-testid="pincode-send"
            >
              <Field label={t('type.label')} className="w-40">
                <Select
                  value={pincodeType}
                  onChange={(e) => {
                    // A Send refusal belongs to the type it was sent with: a new choice clears it.
                    send.reset()
                    setChosenType(e.target.value as PincodeType)
                  }}
                  data-testid="pincode-type"
                >
                  {pincodeTypeChoices(canAfterTime).map((c) => (
                    <option key={c} value={c}>
                      {t(`type.${c}`)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('send.mobile')} hint={t('send.mobileHint')} className="w-60">
                <Input
                  value={mobile}
                  onChange={(e) => {
                    // A Send refusal belongs to the mobile it was sent with: editing it clears the refusal.
                    send.reset()
                    setMobile(e.target.value)
                  }}
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="off"
                  data-testid="pincode-mobile"
                />
              </Field>
              <Button type="submit" variant="primary" disabled={!commit.canSend} data-testid="pincode-send-action">
                {send.isPending ? t('send.sending') : t('send.action')}
              </Button>
            </form>
          )}
          {send.isError && <DoorRefusal err={send.error} />}
        </>
      )}
    </div>
  )
}
