import type { FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import type { UsageLine, UsageReport, UsageSubject } from '@/core/models/business-decisions'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import Answer from './Answer'
import { decisionsApi, decisionsKeys } from './api'
import { nameIn, NS } from './decisions'

const DAY = /^\d{4}-\d{2}-\d{2}$/
const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
const td = 'px-2 py-1.5 align-top'

/** The usage period the URL names (`from`/`to`, `yyyy-MM-dd`); none = the server's last 90 days. */
const usageQuery = (params: URLSearchParams): { from?: string; to?: string } => {
  const query: { from?: string; to?: string } = {}
  for (const key of ['from', 'to'] as const) {
    const value = params.get(key)?.trim()
    if (value && DAY.test(value)) query[key] = value
  }
  return query
}

/**
 * Usage (oms 1057, BackOffice spec 4922, ticket 4934): how each role uses the system — uses and people by role and page,
 * the assistant's tools, the pages and tools nobody used, and the period it covers. By role only: never a person. The
 * assistant's part covers at most the days its record keeps (180), said beside the period.
 */
export default function UsageTab() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const query = usageQuery(params)
  const read = useQuery({ queryKey: decisionsKeys.usage(query), queryFn: () => decisionsApi.usage(query), retry: false })
  const pick = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams({ tab: 'usage' })
    for (const key of ['from', 'to']) {
      const value = String(form.get(key) ?? '').trim()
      if (value) next.set(key, value)
    }
    setParams(next, { replace: true })
  }
  return (
    <div className="flex flex-col gap-3" data-decisions-usage="">
      <form key={params.toString()} onSubmit={pick} className="flex flex-wrap items-end gap-2" aria-label={t('usage.pick')}>
        <Field label={t('filters.from')} className="w-40">
          <Input type="date" name="from" defaultValue={query.from ?? ''} data-filter="from" />
        </Field>
        <Field label={t('filters.to')} className="w-40">
          <Input type="date" name="to" defaultValue={query.to ?? ''} data-filter="to" />
        </Field>
        <Button type="submit">{t('filters.apply')}</Button>
      </form>
      <Answer query={read}>{(data) => <Usage data={data} />}</Answer>
    </div>
  )
}

function Usage({ data }: { data: UsageReport }) {
  const { t, i18n } = useTranslation(NS)
  // The assistant part may be absent (an older server, or its record switched off): draw the rest without it.
  const assistant = data.assistant ?? null
  const days = assistant?.limitDays || 180
  return (
    <>
      <div className="flex flex-col gap-1 text-sm" data-usage-period="">
        <p>{t('usage.period', { from: fsi(formatDay(data.from)), to: fsi(formatDay(data.to)) })}</p>
        {assistant && (
          <p className="text-muted-foreground" data-usage-assistant="">
            {t('usage.assistantPeriod', { from: fsi(formatDay(assistant.from)), to: fsi(formatDay(assistant.to)), days: fsi(formatFigure(days)) })}
            {assistant.limited && <> {t('usage.assistantLimited', { days: fsi(formatFigure(days)) })}</>}
          </p>
        )}
        <p className="text-xs text-muted-foreground">{t('usage.byRoleOnly', { min: fsi(formatFigure(data.minPeople)) })}</p>
      </div>
      {data.roles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('usage.empty')}</p>
      ) : (
        data.roles.map((role) => (
          <section key={role.role} className="flex flex-col gap-2 rounded-lg border border-border/60 p-3" data-usage-role={role.role}>
            <h3 className="text-sm font-semibold">
              {role.role === 'OTHER' ? t('usage.otherRole') : <bdi>{nameIn(i18n.language, role.nameEn, role.nameAr)}</bdi>}{' '}
              <span className="font-normal text-muted-foreground">{t('usage.people', { n: fsi(formatFigure(role.people)) })}</span>
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              <Lines title={t('usage.pages')} lines={role.pages} page />
              <Lines title={t('usage.tools')} lines={role.tools} />
            </div>
          </section>
        ))
      )}
      <div className="grid gap-3 md:grid-cols-2" data-usage-unused="">
        <Unused title={t('usage.unusedPages')} empty={t('usage.noUnusedPages')} subjects={data.unused.pages} page />
        <Unused title={t('usage.unusedTools')} empty={t('usage.noUnusedTools')} subjects={data.unused.tools} />
      </div>
    </>
  )
}

/** A page's name: the server's, or the two pages it names by key. A tool is named by its code. */
function useSubjectName() {
  const { t, i18n } = useTranslation(NS)
  return (s: UsageSubject, page: boolean) => {
    if (page && s.key === 'personal-views') return t('usage.personalViews')
    if (page && s.key === 'command-center') return t('usage.commandCenter')
    return nameIn(i18n.language, s.nameEn, s.nameAr) || s.key
  }
}

function Lines({ title, lines, page = false }: { title: string; lines: UsageLine[]; page?: boolean }) {
  const { t } = useTranslation(NS)
  const name = useSubjectName()
  return (
    <div>
      <h4 className="pb-1 text-xs font-medium text-muted-foreground">{title}</h4>
      {lines.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('usage.none')}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={th}>{page ? t('usage.columns.page') : t('usage.columns.tool')}</th>
              <th className={th}>{t('usage.columns.people')}</th>
              <th className={th}>{t('usage.columns.uses')}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.key} className="border-t border-border/60">
                <td className={td}>{page ? <bdi>{name(l, true)}</bdi> : <Ltr>{name(l, false)}</Ltr>}</td>
                <td className={td + ' tabular-nums'}>
                  <Ltr>{formatFigure(l.people)}</Ltr>
                </td>
                <td className={td + ' tabular-nums'}>
                  <Ltr>{formatFigure(l.uses)}</Ltr>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Unused({ title, empty, subjects, page = false }: { title: string; empty: string; subjects: UsageSubject[]; page?: boolean }) {
  const name = useSubjectName()
  return (
    <div className="rounded-lg border border-border/60 p-3">
      <h3 className="pb-1 text-sm font-semibold">{title}</h3>
      {subjects.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 text-sm">
          {subjects.map((s) => (
            <li key={s.key}>{page ? <bdi>{name(s, true)}</bdi> : <Ltr>{name(s, false)}</Ltr>}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
