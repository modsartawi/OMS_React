import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { X } from 'lucide-react'
import type { ErxDrug, WasfatyErxRow } from '@/core/models/wasfaty-inquiry'
import Ltr from '@/core/ui/Ltr'
import { lookupHref } from '@/core/wasfaty/lookup'
import { WASFATY_ERXS_PATH } from '@/core/wasfaty/routes'
import { formatMoney } from '@/core/util/number-format'

/**
 * One erx's drill-down (oms 1066), read from the model embedded in the look-up's answer — as WPF does; nothing is asked
 * again. The patient, the encounter, the diagnoses, and each prescribed drug with its **trade alternatives** (the mapped
 * brands, computed by the server). Read-only.
 */
export default function ErxDetail({ row, reference }: { row: WasfatyErxRow; reference: string }) {
  const { t } = useTranslation('wasfaty-erxs')
  const model = row.model
  return (
    <section className="rounded-lg border border-border/60 bg-card p-4" data-erx-detail={row.id} aria-label={t('detail.title')}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold">
          {t('detail.title')} <Ltr>{row.erxId || String(row.id)}</Ltr>
        </h2>
        <Link to={lookupHref(WASFATY_ERXS_PATH, { ref: reference, open: null })} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" data-close-detail>
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('detail.close')}
        </Link>
      </header>
      {!model ? (
        <p className="text-sm text-muted-foreground" data-no-model>
          {t('detail.noModel')}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Block title={t('detail.patient')} section="patient">
            <Fact label={t('detail.fullName')} free={model.patient.fullName} />
            <Fact label={t('detail.gender')} value={model.patient.gender} />
            <Fact label={t('detail.age')} value={model.patient.age ? String(model.patient.age) : ''} />
            <Fact label={t('detail.dateOfBirth')} value={model.patient.dateOfBirth} />
            <Fact label={t('detail.nationalId')} value={model.patient.nationalIdNumber} />
            <Fact label={t('detail.memberId')} value={model.patient.memberId} />
            <Fact label={t('detail.contact')} value={model.patient.contactNumber} />
          </Block>
          <Block title={t('detail.encounter')} section="encounter">
            <Fact label={t('detail.facility')} value={model.encounter.facilityId} />
            <Fact label={t('detail.encounterType')} free={model.encounter.type} />
            <Fact label={t('detail.clinician')} value={model.clinician} />
            <Fact label={t('detail.payer')} value={model.payerId} />
            <Fact label={t('detail.transactionDate')} value={model.transactionDate} />
            <Fact label={t('detail.allergies')} value={model.encounter.allergyCodes.join(', ')} />
            {model.encounter.vitalSigns.map((v, i) => (
              <Fact key={i} label={v.type} value={[v.value, v.valueType].filter(Boolean).join(' ')} />
            ))}
            <Fact label={t('detail.comments')} free={model.comments} />
          </Block>
          <Block title={t('detail.diagnoses')} section="diagnoses">
            {model.diagnoses.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('detail.none')}</p>
            ) : (
              <ul className="space-y-1">
                {model.diagnoses.map((d, i) => (
                  <li key={i} className="text-xs" data-diagnosis={d.code}>
                    <Ltr>{d.code}</Ltr> <bdi>{d.description}</bdi> <span className="text-muted-foreground">({<bdi>{d.type}</bdi>})</span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <div className="lg:col-span-3" data-section="drugs">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('detail.drugs')}</h3>
            {model.drugs.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('detail.none')}</p>
            ) : (
              <ul className="space-y-3">
                {model.drugs.map((drug) => (
                  <Drug key={drug.id} drug={drug} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function Drug({ drug }: { drug: ErxDrug }) {
  const { t } = useTranslation('wasfaty-erxs')
  return (
    <li className="rounded-md border border-border/60 p-3" data-drug={drug.id}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
        <span className="text-sm font-medium">
          <bdi>{drug.genericName}</bdi>
        </span>
        <span className="text-muted-foreground">
          <Ltr>{drug.code}</Ltr>
        </span>
        <span>
          {t('detail.quantity')} <Ltr>{String(drug.quantity)}</Ltr>
        </span>
        <span>
          {t('detail.duration')} <Ltr>{String(drug.duration)}</Ltr>
        </span>
        <span>
          {t('detail.refills')} <Ltr>{String(drug.refills)}</Ltr>
        </span>
        {drug.route && (
          <span>
            {t('detail.route')} <bdi>{drug.route}</bdi>
          </span>
        )}
        {drug.prn && <span className="font-medium">{t('detail.prn')}</span>}
      </div>
      {(drug.instructions || drug.arabicInstructions) && (
        <p className="mt-1 text-xs text-muted-foreground">
          <bdi>{drug.instructions}</bdi>
          {drug.arabicInstructions && (
            <>
              {' '}
              <bdi>{drug.arabicInstructions}</bdi>
            </>
          )}
        </p>
      )}
      <div className="mt-2">
        <h4 className="text-xs font-semibold">{t('detail.tradeAlternatives')}</h4>
        {drug.tradeAlternatives.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('detail.noTradeAlternatives')}</p>
        ) : (
          <table className="mt-1 w-full text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-start font-medium">{t('detail.itemNumber')}</th>
                <th className="text-start font-medium">{t('detail.tradeName')}</th>
                <th className="text-start font-medium">{t('detail.description')}</th>
                <th className="text-start font-medium">{t('detail.company')}</th>
                <th className="text-end font-medium">{t('detail.price')}</th>
              </tr>
            </thead>
            <tbody>
              {drug.tradeAlternatives.map((b, i) => (
                <tr key={`${b.itemNumber}-${i}`} data-trade={b.itemNumber}>
                  <td>
                    <Ltr>{b.itemNumber}</Ltr>
                  </td>
                  <td>
                    <bdi>{b.tradeName}</bdi>
                  </td>
                  <td>
                    <bdi>{b.description}</bdi>
                  </td>
                  <td>
                    <bdi>{b.company}</bdi>
                  </td>
                  <td className="text-end">
                    <Ltr>{formatMoney(b.price)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </li>
  )
}

function Block({ title, section, children }: { title: string; section: string; children: ReactNode }) {
  return (
    <div data-section={section}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">{children}</dl>
    </div>
  )
}

/** One fact: `value` is a machine value (isolated LTR), `free` is free text (isolated, its own direction). */
function Fact({ label, value, free }: { label: string; value?: string; free?: string }) {
  const shown = value ?? free ?? ''
  if (!shown) return null
  return (
    <>
      <dt className="text-muted-foreground">
        <bdi>{label}</bdi>
      </dt>
      <dd>{value !== undefined ? <Ltr>{value}</Ltr> : <bdi>{free}</bdi>}</dd>
    </>
  )
}
