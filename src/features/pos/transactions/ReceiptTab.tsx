import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import Ltr from '@/core/ui/Ltr'
import type { ConsoleAnswer } from './wire'
import { formatAmount } from './words'
import { Card, Empty, Mono, Td, stamp } from './parts'

/** The ZATCA simplified-invoice QR is a base64 TLV: tag, length, value. A malformed value decodes to nothing, never throws. */
function decodeTlv(b64: string): string[] {
  try {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
    const out: string[] = []
    for (let i = 0; i + 1 < bytes.length; ) {
      const len = bytes[i + 1]
      out.push(new TextDecoder().decode(bytes.slice(i + 2, i + 2 + len)))
      i += 2 + len
    }
    return out
  } catch {
    return []
  }
}

const QR_FIELDS = ['seller', 'vatNumber', 'timestamp', 'total', 'vatTotal'] as const

/**
 * The Receipt tab (ticket 1014; BackOffice spec 4695, door 4698 `receipt` + `reprints`; the prototype's `ReceiptTab`): a
 * preview built from the receipt fields, the lines and the tenders — not the till's printout, which HQ does not hold —
 * with the ZATCA number and QR; the print history (the original, then each copy: when, who, copy number), rebuilt by the
 * door from the reprint events because `PosReceipt` keeps only the last; and what the QR decodes to.
 *
 * The paper is bilingual as printed: its titles are drawn in English and Arabic whatever the screen's language.
 */
export default function ReceiptTab({ c }: { c: ConsoleAnswer }) {
  const { t, i18n } = useTranslation('pos-transactions')
  const ar = i18n.getFixedT('ar', 'pos-transactions')
  const en = i18n.getFixedT('en', 'pos-transactions')
  const r = c.receipt
  if (!r) return <Empty>{t('receipt.none')}</Empty>
  const h = c.header
  const cur = h.currency
  const m = (v: number) => formatAmount(v, cur)
  const title = h.isReturn ? 'receipt.creditNote' : 'receipt.taxInvoice'
  const patientPays = h.deductibleAmount + h.deductibleVat + h.uncoveredAmount + h.uncoveredVat
  const tlv = decodeTlv(r.zatcaQrBase64)
  const row = (label: string, value: string, strong = false) => (
    <div className={'flex justify-between gap-2' + (strong ? ' text-sm font-bold' : '')}>
      <span>{label}</span>
      <Ltr>{value}</Ltr>
    </div>
  )
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-4">
      <div className="relative w-[320px] shrink-0 rounded-md border border-border bg-card p-4 font-mono text-[11.5px] leading-snug shadow-sm" data-receipt={r.invoiceNumber} dir="ltr">
        {h.reprintCount > 0 && (
          <span className="absolute -top-2.5 end-3 rotate-3 rounded border-2 border-danger bg-card px-1.5 text-[10px] font-bold text-danger-800">{en('receipt.copyStamp', { n: h.reprintCount })}</span>
        )}
        <div className="text-center">
          <div className="font-sans text-sm font-semibold">
            <bdi>{r.storeName}</bdi>
          </div>
          {r.storeNameAr && (
            <div className="font-sans text-sm" dir="rtl" lang="ar">
              {r.storeNameAr}
            </div>
          )}
          <div>
            {en('receipt.vatNo')} <Ltr>{r.vatNumber}</Ltr>
          </div>
          <div className="mt-1 font-sans font-semibold">
            {en(title)} ·{' '}
            <span dir="rtl" lang="ar">
              {ar(title)}
            </span>
          </div>
        </div>
        <div className="my-2 border-t border-dashed border-border" />
        {row(en('receipt.invoice'), r.invoiceNumber)}
        {row(en('receipt.receipt'), h.receiptNumber)}
        {row(en('receipt.date'), stamp(r.printedAt))}
        <div className="flex justify-between gap-2">
          <span>{en('receipt.cashier')}</span>
          <bdi>{r.operatorName}</bdi>
        </div>
        <div className="my-2 border-t border-dashed border-border" />
        {c.lines
          .filter((l) => !l.isVoided)
          .map((l) => {
            const disc = l.salesDiscount + l.promotionDiscount + l.promotionCouponDiscount
            return (
              <div key={l.lineNumber} className="mb-1.5">
                <div className="font-sans">
                  <bdi>{l.description}</bdi>
                </div>
                {l.descriptionAr && (
                  <div className="font-sans text-muted-foreground" dir="rtl" lang="ar">
                    {l.descriptionAr}
                  </div>
                )}
                {row(`${l.quantity} × ${m(l.unitPrice)}`, m(l.grossValue))}
                {disc > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>{l.promotionCouponCode ? en('receipt.coupon', { code: l.promotionCouponCode }) : en('receipt.discount')}</span>
                    <Ltr>{`-${m(disc)}`}</Ltr>
                  </div>
                )}
              </div>
            )
          })}
        <div className="my-2 border-t border-dashed border-border" />
        {row(en('receipt.totalExVat'), m(h.netValue))}
        {row(en('receipt.vat'), m(h.taxValue))}
        {row(`${en(h.isReturn ? 'receipt.refund' : 'receipt.total')} ${cur}`, m(h.grandTotal), true)}
        {h.isDeductibleApplicable && (
          <>
            {row(en('receipt.insurance', { payer: c.insurance?.payerCode ?? '' }), `-${m(h.grandTotal - patientPays)}`)}
            {row(en('receipt.patientPays'), m(patientPays), true)}
          </>
        )}
        <div className="my-2 border-t border-dashed border-border" />
        {c.tenders.map((x) => (
          <div key={x.tenderNumber}>{row(`${x.tenderType}${x.cardNumber ? ` ${x.cardNumber.slice(-4)}` : ''}`, m(x.amount))}</div>
        ))}
        {h.totalChange > 0 && row(en('receipt.change'), m(h.totalChange))}
        {r.zatcaQrBase64 && (
          <div className="mt-3 flex flex-col items-center gap-1">
            <div className="rounded bg-card p-1">
              <QRCode value={r.zatcaQrBase64} size={112} level="M" />
            </div>
            {r.sequentialNumber !== null && <span>{en('receipt.icv', { n: r.sequentialNumber })}</span>}
          </div>
        )}
      </div>

      <div className="flex min-w-72 flex-1 flex-col gap-3">
        <Card title={t('receipt.history')}>
          <ol className="flex flex-col divide-y divide-border/50 text-[0.8125rem]" data-print-history={c.reprints.length + 1}>
            <li className="flex min-w-0 flex-col py-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{t('receipt.original')}</span>
                <Mono className="text-xs text-muted-foreground">{stamp(r.printedAt)}</Mono>
              </span>
              <bdi className="truncate text-xs text-muted-foreground">{r.operatorName}</bdi>
            </li>
            {c.reprints.map((p) => (
              <li key={p.eventId || `${p.copyNumber}-${p.at}`} className="flex min-w-0 flex-col py-1" data-reprint={p.copyNumber}>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{t('receipt.copyN', { n: p.copyNumber })}</span>
                  <Mono className="text-xs text-muted-foreground">{stamp(p.at)}</Mono>
                </span>
                <bdi className="truncate text-xs text-muted-foreground">
                  {p.operatorName || p.operatorId}
                  {p.registerId && <Mono className="text-xs">{` · ${p.registerId}`}</Mono>}
                </bdi>
                {(p.reasonCode || p.details) && (
                  <span className="text-xs break-words">
                    {p.reasonCode && <Mono className="text-xs">{p.reasonCode}</Mono>} {p.details && <bdi className="text-muted-foreground">{p.details}</bdi>}
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">{t('receipt.historyNote')}</p>
        </Card>
        {tlv.length > 0 && (
          <Card title={t('receipt.qr')}>
            <table className="w-full table-fixed text-[0.8125rem]">
              <colgroup>
                <col className="w-36" />
                <col />
              </colgroup>
              <tbody>
                {QR_FIELDS.map((k, i) => (
                  <tr key={k}>
                    <Td className="text-muted-foreground">{`${i + 1} · ${t(`receipt.qrField.${k}`)}`}</Td>
                    <Td className="truncate">
                      <Mono>{tlv[i] ?? ''}</Mono>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground">{t('receipt.base64')}</summary>
              <code className="block break-all" dir="ltr">
                {r.zatcaQrBase64}
              </code>
            </details>
          </Card>
        )}
      </div>
    </div>
  )
}
