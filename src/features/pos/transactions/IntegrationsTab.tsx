import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import type { ConsoleAnswer } from './wire'
import { matchRuleText } from './words'
import { Card, Empty, Mono, Td, Th, stamp } from './parts'

export const outcomeSev = (outcome: string): Severity => (outcome === 'SUCCEEDED' ? 'ok' : outcome === 'FAILED' ? 'bad' : outcome ? 'go' : 'mute')

/** Seconds from a store stamp to HQ's arrival (applied, else received). Both are local wall clock (`no-utc-time`). */
const lagSeconds = (stampedAt: string, arrivedAt: string) => Math.round((new Date(arrivedAt).getTime() - new Date(stampedAt).getTime()) / 1000)

/**
 * The Integrations tab (ticket 1014; BackOffice spec 4695, door 4698 `integrations`; the prototype's `IntegrationsTab`):
 * the integration attempts (`PosIntegrationAttempt`: RSD, card, loyalty, ZATCA, OMS callbacks …), each with the rule that
 * matched it to this transaction (by TransactionId or by receipt no. — the table has no foreign key); the recall registry;
 * and when each of its entities reached HQ (`PosSyncInbox`), with the lag. Codes (integration, operation, outcome, status)
 * are the till's vocabulary and are shown as sent.
 *
 * The attempts list is a card list, not a grid: nine columns do not fit the centre column without sideways scroll.
 */
export default function IntegrationsTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const { attempts, recalls, syncInbox } = c.integrations
  const sorted = [...attempts].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Card title={t('integrations.attempts', { n: attempts.length })}>
        {sorted.length ? (
          <ol className="flex flex-col divide-y divide-border/50 text-[0.8125rem]" data-attempts={sorted.length}>
            {sorted.map((a) => (
              <li key={a.attemptId} className={'flex min-w-0 flex-col gap-0.5 py-1.5 ' + (a.outcome === 'FAILED' ? 'bg-danger-050/50' : '')} data-attempt={a.outcome}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Mono className="text-muted-foreground">{stamp(a.startedAt).slice(5)}</Mono>
                  <Mono className="font-medium">{`${a.integration} · ${a.operation}`}</Mono>
                  {a.attemptNo > 1 && <StatusBadge sev="mute">{t('integrations.try', { n: a.attemptNo })}</StatusBadge>}
                  <StatusBadge sev={outcomeSev(a.outcome)}>{a.outcome}</StatusBadge>
                  {a.httpStatus !== null && <Mono className="text-xs text-muted-foreground">{`HTTP ${a.httpStatus}`}</Mono>}
                  {a.errorCode && <Mono className="text-xs text-danger-800">{a.errorCode}</Mono>}
                </div>
                {a.message && (
                  <div className="truncate text-xs text-muted-foreground" title={a.message}>
                    <bdi>{a.message}</bdi>
                  </div>
                )}
                <div className="text-[11px] text-muted-foreground">
                  {t('integrations.reference')} <Mono className="text-[11px]">{a.transactionReference}</Mono> · <span data-matched-by={a.matchedBy}>{matchRuleText(t, a.matchedBy)}</span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>{t('integrations.noAttempt')}</Empty>
        )}
      </Card>

      <Card title={t('integrations.recalls', { n: recalls.length })}>
        {recalls.length ? (
          <table className="w-full table-fixed text-[0.8125rem]">
            <colgroup>
              <col className="w-40" />
              <col className="w-20" />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr>
                <Th>{t('integrations.recalled')}</Th>
                <Th>{t('integrations.register')}</Th>
                <Th>{t('integrations.operator')}</Th>
                <Th>{t('integrations.purpose')}</Th>
              </tr>
            </thead>
            <tbody>
              {recalls.map((r) => (
                <tr key={r.recallId}>
                  <Td>
                    <Ltr>{stamp(r.recalledAt)}</Ltr>
                  </Td>
                  <Td>
                    <Ltr>{r.registerId}</Ltr>
                  </Td>
                  <Td className="truncate">
                    <bdi>{r.operatorName || r.operatorId}</bdi>
                  </Td>
                  <Td className="truncate">
                    <Mono>{r.purpose}</Mono>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{t('integrations.neverRecalled')}</Empty>
        )}
      </Card>

      <Card title={t('integrations.arrival')}>
        {syncInbox.length ? (
          <table className="w-full table-fixed text-[0.8125rem]" data-arrivals={syncInbox.length}>
            <colgroup>
              <col />
              <col className="w-10" />
              <col className="w-20" />
              <col className="w-20" />
              <col className="w-16" />
              <col className="w-24" />
            </colgroup>
            <thead>
              <tr>
                <Th>{t('integrations.entity')}</Th>
                <Th end>{t('integrations.version')}</Th>
                <Th>{t('integrations.stamped')}</Th>
                <Th>{t('integrations.received')}</Th>
                <Th end>{t('integrations.lag')}</Th>
                <Th>{t('integrations.status')}</Th>
              </tr>
            </thead>
            <tbody>
              {syncInbox.map((r) => {
                const lag = lagSeconds(r.stampedAt, r.appliedAt ?? r.receivedAt)
                return (
                  <tr key={`${r.entityType}-${r.version}`}>
                    <Td className="truncate">
                      <Mono>{r.entityType}</Mono>
                    </Td>
                    <Td end>
                      <Ltr>{r.version}</Ltr>
                    </Td>
                    <Td>
                      <Ltr>{stamp(r.stampedAt).slice(11)}</Ltr>
                    </Td>
                    <Td>
                      <span title={stamp(r.receivedAt)}>
                        <Ltr>{stamp(r.receivedAt).slice(11)}</Ltr>
                      </span>
                    </Td>
                    <Td end>
                      <span className={lag > 60 ? 'text-attention-800' : ''}>
                        <Ltr>{Number.isFinite(lag) ? t('integrations.lagSeconds', { n: lag }) : ''}</Ltr>
                      </span>
                    </Td>
                    <Td>
                      <StatusBadge sev={r.status === 'APPLIED' ? 'ok' : r.status === 'ERROR' ? 'bad' : 'warn'}>{r.status}</StatusBadge>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <Empty>{t('integrations.noArrival')}</Empty>
        )}
      </Card>
    </div>
  )
}
