import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'
import type { ConsoleAnswer } from './wire'
import { Amount, Card, Empty, Facts, Mono, Td, Th, stamp } from './parts'

/**
 * The Insurance tab (ticket 1014; BackOffice spec 4695, door 4698 `insurance` + `deductibleGroups` + each line's split; the
 * prototype's `InsuranceTab`). Shown only on an insured transaction (`./layout`). The claim; who pays (the patient at the
 * till, the payer later); the deductible groups, calculated against applied (a cap shows as applied below calculated);
 * and each line's patient and payer share.
 *
 * The Nphies undispense state and its link are a connected document (ticket 1015, door 4699), not drawn here.
 */
export default function InsuranceTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const i = c.insurance
  if (!i) return <Empty>{t('insurance.none')}</Empty>
  const h = c.header
  const cur = h.currency
  const pair = (a: number, b: number) => <Ltr>{`${a.toFixed(2)} + ${b.toFixed(2)}`}</Ltr>
  const patientPays = h.deductibleAmount + h.deductibleVat + h.uncoveredAmount + h.uncoveredVat
  return (
    <div className="flex min-w-0 flex-col gap-3" data-insurance={i.payerCode}>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-3">
        <Card title={t('insurance.claim')}>
          <Facts
            cols={2}
            rows={[
              [t('insurance.payer'), <bdi key="p">{`${i.payerCode} · ${i.payerName}`}</bdi>],
              [t('insurance.typeAction'), <Mono key="t">{`${i.insuranceType} · ${i.actionType}`}</Mono>],
              [t('insurance.approval'), i.referenceNumber ? <Mono key="a">{i.referenceNumber}</Mono> : null],
              [t('insurance.authorization'), i.authorizationId ? <Mono key="au">{i.authorizationId}</Mono> : null],
              [t('insurance.approvedAt'), i.approvedAt ? <Ltr key="at">{stamp(i.approvedAt)}</Ltr> : null],
              [t('insurance.eligibility'), i.eligibilityReference ? <Mono key="e">{i.eligibilityReference}</Mono> : null],
              [t('insurance.patient'), <bdi key="pn">{i.patientName}</bdi>],
              [t('insurance.patientId'), i.patientId ? <Mono key="pid">{i.patientId}</Mono> : null],
              [t('insurance.memberCard'), i.memberCardNumber ? <Mono key="mc">{i.memberCardNumber}</Mono> : null],
              [t('insurance.policy'), <Mono key="pol">{`${i.policyNumber} · ${i.policyClass}`}</Mono>],
              [t('insurance.prescriber'), i.prescriberName ? <bdi key="dr">{`${i.prescriberName} (${i.prescriberLicense})`}</bdi> : null],
              [t('insurance.facility'), i.facility ? <bdi key="f">{i.facility}</bdi> : null],
            ]}
          />
        </Card>
        <Card title={t('insurance.whoPays')}>
          <Facts
            cols={2}
            rows={[
              [t('insurance.invoiceTotal'), <Amount key="g" v={h.grandTotal} currency={cur} strong />],
              [t('insurance.patientPays'), <Amount key="pp" v={patientPays} currency={cur} strong />],
              [t('insurance.deductible'), pair(h.deductibleAmount, h.deductibleVat)],
              [t('insurance.uncovered'), pair(h.uncoveredAmount, h.uncoveredVat)],
              [t('insurance.receivable'), pair(h.receivableAmount, h.receivableVat)],
              [t('insurance.maxPayer'), h.maxPayerShareTotal ? <Amount key="m" v={h.maxPayerShareTotal} currency={cur} /> : null],
            ]}
          />
        </Card>
      </div>

      <Card title={t('insurance.groups')}>
        {c.deductibleGroups.length ? (
          <table className="w-full table-fixed text-[0.8125rem]" data-deductible-groups={c.deductibleGroups.length}>
            <colgroup>
              <col className="w-14" />
              <col />
              <col className="w-14" />
              <col className="w-20" />
              <col className="w-24" />
              <col className="w-24" />
              <col className="w-20" />
            </colgroup>
            <thead>
              <tr>
                <Th>{t('insurance.group')}</Th>
                <Th>{t('insurance.rule')}</Th>
                <Th end>{t('insurance.rate')}</Th>
                <Th end>{t('insurance.cap')}</Th>
                <Th end>{t('insurance.calculated')}</Th>
                <Th end>{t('insurance.applied')}</Th>
                <Th end>{t('insurance.vat')}</Th>
              </tr>
            </thead>
            <tbody>
              {c.deductibleGroups.map((g) => (
                <tr key={g.groupCode} data-group={g.groupCode} data-capped={g.applied < g.calculated ? 'yes' : 'no'}>
                  <Td>
                    <Mono>{g.groupCode}</Mono>
                  </Td>
                  <Td className="truncate">
                    <bdi title={g.description}>{g.description}</bdi>
                  </Td>
                  <Td end>
                    <Ltr>{`${g.rate} %`}</Ltr>
                  </Td>
                  <Td end>{g.maxAmount ? <Amount v={g.maxAmount} currency={cur} /> : t('insurance.noCap')}</Td>
                  <Td end>
                    <Amount v={g.calculated} currency={cur} />
                  </Td>
                  <Td end>
                    <span className={g.applied < g.calculated ? 'text-attention-800' : ''}>
                      <Amount v={g.applied} currency={cur} strong />
                    </span>
                  </Td>
                  <Td end>
                    <Amount v={g.vat} currency={cur} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{t('insurance.noGroups')}</Empty>
        )}
      </Card>

      <Card title={t('insurance.perLine')}>
        <table className="w-full table-fixed text-[0.8125rem]" data-insurance-lines="">
          <colgroup>
            <col className="w-8" />
            <col />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-20" />
          </colgroup>
          <thead>
            <tr>
              <Th>#</Th>
              <Th>{t('insurance.item')}</Th>
              <Th end>{t('insurance.net')}</Th>
              <Th end>{t('insurance.patientShare')}</Th>
              <Th end>{t('insurance.payerShare')}</Th>
              <Th end>{t('insurance.uncoveredShort')}</Th>
              <Th end>{t('insurance.vat')}</Th>
            </tr>
          </thead>
          <tbody>
            {c.lines.map((l) => (
              <tr key={l.lineNumber}>
                <Td>
                  <Ltr>{l.lineNumber}</Ltr>
                </Td>
                <Td className="truncate">
                  <bdi title={l.description}>{l.description}</bdi>
                  <span className="block truncate text-xs text-muted-foreground">
                    <Mono className="text-xs">{l.deductibleGroup ?? ''}</Mono>
                    {!l.deductibleGroup && l.uncoveredAmount > 0 ? t('insurance.notCovered') : ''}
                  </span>
                </Td>
                <Td end>
                  <Amount v={l.netValue} currency={cur} />
                </Td>
                <Td end>
                  <Amount v={l.deductibleAmount} currency={cur} strong />
                </Td>
                <Td end>
                  <Amount v={l.receivableAmount} currency={cur} strong />
                </Td>
                <Td end>
                  <Amount v={l.uncoveredAmount} currency={cur} />
                </Td>
                <Td end>
                  <Amount v={l.taxValue} currency={cur} />
                </Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td />
              <Td>{t('insurance.total')}</Td>
              <Td end>
                <Amount v={h.netValue} currency={cur} />
              </Td>
              <Td end>
                <Amount v={h.deductibleAmount} currency={cur} />
              </Td>
              <Td end>
                <Amount v={h.receivableAmount} currency={cur} />
              </Td>
              <Td end>
                <Amount v={h.uncoveredAmount} currency={cur} />
              </Td>
              <Td end>
                <Amount v={h.taxValue} currency={cur} />
              </Td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  )
}
