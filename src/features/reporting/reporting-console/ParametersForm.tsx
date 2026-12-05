import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Lock } from 'lucide-react'
import Field, { FIELD_LABEL } from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import type { ReportDefinition, ReportParameterSchema } from './api'
import { codeList, isForced, textIn, type FormProblem, type FormState, type Lang } from './console-model'

/**
 * The **Parameters** card's body, generated from the report's schema (spec 4822 "The form", ticket 4830): every editable
 * parameter in declared order — a date range, a flag, a choice, a pasted code list ("(all)" when empty) — then the
 * constants read-only under "Fixed in this report", then the caller's waiting count. A flag the report forces is drawn
 * checked, disabled, with a lock and the report's reason; the request door enforces the same (4837).
 */
export default function ParametersForm({
  definition,
  form,
  onChange,
  problems = [],
  footer,
}: {
  definition: ReportDefinition
  form: FormState
  onChange: (next: FormState) => void
  problems?: FormProblem[]
  footer?: ReactNode
}) {
  const { t, i18n } = useTranslation('reporting-console')
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en'
  const editable = definition.parameters.filter((p) => p.kind !== 'constant')
  const constants = definition.parameters.filter((p) => p.kind === 'constant')
  const problemOf = (key: string) => problems.find((p) => p.key === key)

  const draw = (p: ReportParameterSchema) => {
    const label = textIn(p.label, lang)
    const problem = problemOf(p.key)
    const error = problem ? t(`form.problem.${problem.problem}`, { days: p.maxDays }) : undefined
    switch (p.kind) {
      case 'dateRange': {
        const range = form.dates[p.key] ?? { from: '', to: '' }
        const set = (side: 'from' | 'to', value: string) =>
          onChange({ ...form, dates: { ...form.dates, [p.key]: { ...range, [side]: value } } })
        return (
          <div key={p.key} data-param={p.key} data-kind="dateRange" className="flex flex-col gap-1">
            <span className={FIELD_LABEL}>
              {label}
              {p.maxDays > 0 && <span className="ms-1 font-normal">{t('form.maxDays', { days: p.maxDays })}</span>}
            </span>
            <div className="flex flex-wrap gap-2">
              <Field label={t('form.from')} className="w-40" invalid={!!problem}>
                <Input type="date" dir="ltr" value={range.from} onChange={(e) => set('from', e.target.value)} />
              </Field>
              <Field label={t('form.to')} className="w-40" error={error}>
                <Input type="date" dir="ltr" value={range.to} onChange={(e) => set('to', e.target.value)} />
              </Field>
            </div>
          </div>
        )
      }
      case 'codeList': {
        const count = codeList(form.lists[p.key]).length
        return (
          <div key={p.key} data-param={p.key} data-kind="codeList" className="flex flex-col gap-1">
            <Field
              label={
                <>
                  {label}{' '}
                  <span className="font-normal" data-list-count={count === 0 ? 'all' : count}>
                    {count === 0 ? t('form.all') : t('form.codes', { count })}
                  </span>
                </>
              }
              hint={t('form.pasteHint')}
            >
              <Textarea
                rows={3}
                dir="ltr"
                className="w-full font-mono"
                value={form.lists[p.key] ?? ''}
                onChange={(e) => onChange({ ...form, lists: { ...form.lists, [p.key]: e.target.value } })}
              />
            </Field>
          </div>
        )
      }
      case 'flag': {
        const forced = isForced(p, form)
        return (
          <div key={p.key} data-param={p.key} data-kind="flag" data-forced={forced ? 'true' : undefined} className="flex flex-col gap-1">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={forced || form.flags[p.key] === true}
                disabled={forced}
                className="mt-0.5"
                onChange={(e) => onChange({ ...form, flags: { ...form.flags, [p.key]: e.target.checked } })}
              />
              <span className="flex flex-col">
                {label}
                {forced && (
                  <span data-lock className="mt-0.5 flex items-center gap-1 text-xs text-attention-800">
                    <Lock className="size-3 shrink-0" aria-hidden />
                    <span>
                      {t('form.forced')} <bdi>{textIn(p.forcedReason, lang)}</bdi>
                    </span>
                  </span>
                )}
              </span>
            </label>
          </div>
        )
      }
      case 'choice':
        return (
          <div key={p.key} data-param={p.key} data-kind="choice" className="flex flex-col gap-1">
            <Field label={label} error={error} className="w-60">
              <Select
                value={form.choices[p.key] ?? ''}
                onChange={(e) => onChange({ ...form, choices: { ...form.choices, [p.key]: e.target.value } })}
              >
                <option value="" disabled={p.required}>
                  {p.required ? t('form.choose') : t('form.all')}
                </option>
                {p.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{editable.map(draw)}</div>
      {constants.length > 0 && (
        <section data-constants className="rounded-md border border-border/60 bg-muted/30 p-3 text-xs">
          <h3 className="mb-2 font-medium text-muted-foreground">{t('form.fixed')}</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {constants.map((c) => (
              <div key={c.key} className="contents">
                <dt className="text-muted-foreground">{textIn(c.label, lang)}</dt>
                <dd>
                  <bdi>{c.value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <p data-waiting className="text-xs text-muted-foreground">
        {t('form.waiting', { count: definition.waitingCount, max: definition.maxWaiting })}
      </p>
      {footer}
    </div>
  )
}
