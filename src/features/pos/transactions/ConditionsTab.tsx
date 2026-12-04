import { useTranslation } from 'react-i18next'
import { conditionGroups } from './lines'
import type { ConsoleAnswer } from './wire'
import { AddsUp, ConditionTable } from './ConditionTable'
import { Amount, Card, Empty } from './parts'

/**
 * The Conditions tab (ticket 1013; the prototype's `ConditionsTab`): every pricing condition, grouped by line, the header's
 * line 0 first with the reminder that its money is its rate (BackOffice rule `header-condition-money`).
 */
export default function ConditionsTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const currency = c.header.currency
  const groups = conditionGroups(c)
  if (groups.every((g) => g.conditions.length === 0)) return <Empty>{t('conditions.none')}</Empty>
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {groups.map((g) => (
        <Card
          key={g.lineNumber}
          title={
            g.line ? (
              <>
                {t('conditions.lineGroup', { line: g.lineNumber })} · <bdi>{g.line.description}</bdi>
              </>
            ) : (
              t('conditions.headerGroup')
            )
          }
          aside={g.line && <Amount v={g.line.grandTotal} currency={currency} strong />}
        >
          {g.line === null && <p className="rounded-md bg-attention-050 px-2 py-1 text-xs text-attention-800">{t('conditions.headerNote')}</p>}
          {g.conditions.length ? <ConditionTable rows={g.conditions} currency={currency} /> : <Empty>{t('conditions.none')}</Empty>}
          {g.line && <AddsUp line={{ ...g.line, conditions: g.conditions }} currency={currency} />}
        </Card>
      ))}
    </div>
  )
}
