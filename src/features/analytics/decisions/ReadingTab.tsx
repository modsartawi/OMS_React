import type { FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { DECISION_FAMILIES, DECISION_KINDS, type DecisionReading, type DecisionRow } from '@/core/models/business-decisions'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { formatDateTime, formatDay } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import Answer from './Answer'
import { decisionsApi, decisionsKeys } from './api'
import { FILTER_KEYS, figureLines, nameIn, NS, readingQuery } from './decisions'
import { NotMeasurableReason, ResultCell } from './ResultCell'

type ReadingKind = 'mine' | 'team'

/**
 * Mine and Team (oms 1057, BackOffice spec 4922, ticket 4932): every decision over every kind, newest first as the server
 * orders them, each with its reason, the figures at that moment, proposed against applied, and the result. Team adds the
 * person and the person filter. There is NO sort control and NO total per person, on purpose: a person is a filter, never a
 * ranking. The filters ride in the URL.
 */
export default function ReadingTab({ tab }: { tab: ReadingKind }) {
  const [params] = useSearchParams()
  const query = readingQuery(params, tab)
  const read = useQuery({
    queryKey: decisionsKeys.reading(tab, query),
    queryFn: () => (tab === 'team' ? decisionsApi.team(query) : decisionsApi.own(query)),
    retry: false,
  })
  return (
    <div className="flex flex-col gap-3" data-decisions-reading={tab}>
      <Filters tab={tab} />
      <Answer query={read}>{(data) => <Reading tab={tab} data={data} />}</Answer>
    </div>
  )
}

function Filters({ tab }: { tab: ReadingKind }) {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams({ tab })
    for (const key of FILTER_KEYS) {
      const value = String(form.get(key) ?? '').trim()
      if (value) next.set(key, value)
    }
    setParams(next, { replace: true })
  }
  const value = (key: string) => params.get(key) ?? ''
  // Keyed on the URL so Clear (and Back) puts the fields back to what the URL says.
  return (
    <form key={params.toString()} onSubmit={apply} className="flex flex-wrap items-end gap-2" aria-label={t('filters.label')}>
      <Field label={t('filters.kind')} className="w-48">
        <Select name="kind" defaultValue={value('kind')} data-filter="kind">
          <option value="">{t('filters.anyKind')}</option>
          {DECISION_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`kind.${k}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('filters.family')} className="w-52">
        <Select name="family" defaultValue={value('family')} data-filter="family">
          <option value="">{t('filters.anyFamily')}</option>
          {DECISION_FAMILIES.map((f) => (
            <option key={f} value={f}>
              {t(`family.${f}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('filters.category')} className="w-32">
        <Input name="category" defaultValue={value('category')} data-filter="category" />
      </Field>
      <Field label={t('filters.reason')} className="w-32">
        <Input name="reason" defaultValue={value('reason')} data-filter="reason" />
      </Field>
      {tab === 'team' && (
        <Field label={t('filters.person')} className="w-40">
          <Input name="person" defaultValue={value('person')} data-filter="person" />
        </Field>
      )}
      <Field label={t('filters.from')} className="w-40">
        <Input type="date" name="from" defaultValue={value('from')} data-filter="from" />
      </Field>
      <Field label={t('filters.to')} className="w-40">
        <Input type="date" name="to" defaultValue={value('to')} data-filter="to" />
      </Field>
      <Button type="submit">{t('filters.apply')}</Button>
      <Button type="button" variant="secondary" onClick={() => setParams(new URLSearchParams({ tab }), { replace: true })}>
        {t('filters.clear')}
      </Button>
    </form>
  )
}

const OUTCOME_SEVERITY: Record<string, Severity> = { waiting: 'go', applied: 'ok', 'not-changed': 'warn', 'not-applied': 'mute' }

function Reading({ tab, data }: { tab: ReadingKind; data: DecisionReading }) {
  const { t } = useTranslation(NS)
  const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
  return (
    <>
      <p className="text-sm text-muted-foreground" data-reading-period="">
        {t('readingList.period', { from: fsi(formatDay(data.from)), to: fsi(formatDay(data.to)) })}{' '}
        {t('readingList.kindsRead', { kinds: data.kinds.map((k) => t(`kind.${k}`, { defaultValue: k })).join(t('readingList.listSeparator')) })}
      </p>
      {tab === 'team' && <p className="text-xs text-muted-foreground">{t('readingList.noRanking')}</p>}
      {data.truncated && <p className="text-xs text-warn-800">{t('readingList.truncated')}</p>}
      {data.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t(`readingList.empty.${tab}`)}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-sm" data-decisions-table={tab}>
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>{t('columns.at')}</th>
                {tab === 'team' && <th className={th}>{t('columns.person')}</th>}
                <th className={th}>{t('columns.subject')}</th>
                <th className={th}>{t('columns.decision')}</th>
                <th className={th}>{t('columns.figures')}</th>
                <th className={th}>{t('columns.outcome')}</th>
                <th className={th}>{t('columns.result')}</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <DecisionLine key={`${row.kind}:${row.eventId}`} row={row} team={tab === 'team'} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function DecisionLine({ row, team }: { row: DecisionRow; team: boolean }) {
  const { t, i18n } = useTranslation(NS)
  const td = 'px-2 py-2 align-top'
  const reason = nameIn(i18n.language, row.reasonEn, row.reasonAr)
  return (
    <tr className="border-t border-border/60" data-decision-row={row.eventId} data-decision-kind={row.kind}>
      <td className={td + ' whitespace-nowrap text-xs tabular-nums'}>
        <Ltr>{formatDateTime(row.at)}</Ltr>
      </td>
      {team && (
        <td className={td + ' text-xs'} data-decision-person="">
          <bdi>{row.byName || row.by}</bdi>
        </td>
      )}
      <td className={td}>
        <div className="text-xs text-muted-foreground">{t(`kind.${row.kind}`, { defaultValue: row.kind })}</div>
        <div className="font-mono text-xs font-medium">
          <Ltr>{row.subject}</Ltr>
        </div>
        {row.subjectName && <bdi className="block">{row.subjectName}</bdi>}
        {row.subjectDetail && (
          <div className="text-xs text-muted-foreground">
            <Ltr>{row.subjectDetail}</Ltr>
          </div>
        )}
        {(row.categoryName || row.category) && (
          <div className="text-xs text-muted-foreground">
            {t('readingList.category')} <bdi>{row.categoryName || row.category}</bdi>
          </div>
        )}
      </td>
      <td className={td}>
        <div className="font-medium">{t(`action.${row.action}`, { defaultValue: row.action })}</div>
        {(reason || row.reason) && <div>{reason ? <bdi>{reason}</bdi> : <Ltr>{row.reason}</Ltr>}</div>}
        {row.family && <div className="text-xs text-muted-foreground">{t(`family.${row.family}`, { defaultValue: row.family })}</div>}
        {row.note && (
          <div className="max-w-md whitespace-pre-wrap break-words text-xs text-muted-foreground" dir="auto" data-decision-note="">
            {row.note}
          </div>
        )}
      </td>
      <td className={td + ' text-xs'}>
        {figureLines(row.figures).map((f) => (
          <div key={f.key} className="flex gap-1">
            <span className="text-muted-foreground">{f.known ? t(`figure.${f.key}`) : <Ltr>{f.key}</Ltr>}</span>
            <span className="tabular-nums">
              <Ltr>{formatFigure(f.value)}</Ltr>
            </span>
          </div>
        ))}
      </td>
      <td className={td + ' text-xs'}>
        {row.outcome ? (
          <>
            <div>
              {t('outcome.proposed')}{' '}
              <span className="tabular-nums">
                <Ltr>{formatFigure(row.outcome.proposed)}</Ltr>
              </span>
            </div>
            <div>
              {t('outcome.applied')}{' '}
              {row.outcome.applied === null ? (
                <span className="text-muted-foreground">{t('outcome.notYet')}</span>
              ) : (
                <span className="tabular-nums">
                  <Ltr>{formatFigure(row.outcome.applied)}</Ltr>
                </span>
              )}
            </div>
            {row.outcome.changed === true && <div className="text-muted-foreground">{t('outcome.differs')}</div>}
            <StatusBadge sev={OUTCOME_SEVERITY[row.outcome.state] ?? 'mute'}>
              {t(`outcome.state.${row.outcome.state}`, { defaultValue: row.outcome.state })}
            </StatusBadge>
          </>
        ) : (
          <span className="text-muted-foreground">{t('outcome.none')}</span>
        )}
      </td>
      <td className={td + ' text-xs'}>
        {row.result ? <ResultCell result={row.result} /> : <span className="text-muted-foreground">{t('result.none')}</span>}
        {row.result?.state === 'not-measurable' && row.result.reason && <NotMeasurableReason code={row.result.reason} />}
      </td>
    </tr>
  )
}
