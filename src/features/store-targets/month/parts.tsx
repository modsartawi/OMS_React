import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ArrowRight, Loader2 } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import type { StMonthAccess, StProblem } from '@/core/models/store-target-months'
import { useStLang } from '@/core/store-targets/lang'
import { amountText, changeText } from '@/core/store-targets/month'
import { stMonthOf } from '@/core/store-targets/routes'
import StLangFrame from '@/core/store-targets/StLangFrame'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { SM_KEYS, smApi } from './api'

export const NS = 'store-target-months'

/** The page's language and translator (`?lang=`), fixed to this namespace. */
export const useSm = () => useStLang(NS)

/** The page's root in its language. A store user's page is narrower: it is read at a till. */
export function SmFrame({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <StLangFrame ns={NS} className={narrow ? 'max-w-xl' : 'max-w-6xl'}>
      {children}
    </StLangFrame>
  )
}

export const Spinner = () => {
  const { t } = useSm()
  return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
}

export function Failed({ error }: { error: unknown }) {
  const { t } = useSm()
  return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(error, t('failed'))} />
}

/** The reader's month access before a page's body: `gate` is what to show instead (switched off, failed, loading). */
export function useMonthAccessGate(): { gate: ReactNode; access: StMonthAccess | undefined } {
  const { t } = useSm()
  const access = useQuery({ queryKey: SM_KEYS.access, queryFn: smApi.reach, retry: false, staleTime: 60_000 })
  if (access.error instanceof ApiError && access.error.statusCode === 404)
    return {
      gate: (
        <p className="rounded-md border border-border p-2.5 text-sm" data-sm-off="">
          {t('off')}
        </p>
      ),
      access: undefined,
    }
  if (access.isError) return { gate: <Failed error={access.error} />, access: undefined }
  if (!access.data) return { gate: <Spinner />, access: undefined }
  return { gate: null, access: access.data }
}

/** The month the page reads (`?month=yyyy-MM`, else this month) and its picker, kept in the URL; `drop`: params a new month voids. */
export function useMonthParam(drop: readonly string[] = []): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams()
  const month = stMonthOf(params.get('month'))
  const set = (next: string) => {
    if (!/^\d{4}-\d{2}$/.test(next) || next === month) return
    const q = new URLSearchParams(params)
    q.set('month', next)
    for (const key of drop) q.delete(key)
    setParams(q, { replace: true })
  }
  return [month, set]
}

export function MonthPicker({ month, onMonth }: { month: string; onMonth: (month: string) => void }) {
  const { t } = useSm()
  return (
    <Field label={t('month.pick')} className="min-w-0">
      <Input type="month" value={month} onChange={(e) => onMonth(e.target.value)} dir="ltr" className="w-44 max-w-full" data-sm-month={month} />
    </Field>
  )
}

/** A figure's words (`TSAmount` → "Total sales target"), its column name when the page does not know it. */
export function useFigureName() {
  const { t } = useSm()
  return (column: string) => t(`figure.${column}`, { defaultValue: column })
}

/** A figure at its currency's decimals, isolated left to right. */
export function Amount({ value, currency, decimals, signed = false }: { value: number | null | undefined; currency: string; decimals?: number; signed?: boolean }) {
  const text = signed ? changeText(value, currency, decimals) : amountText(value, currency, decimals)
  return (
    <Ltr>
      <span className="tabular-nums" data-sm-amount={text}>
        {text}
      </span>
    </Ltr>
  )
}

/**
 * Every problem of a refusal, by row: the row, the column, the reason in the server's words. Row 0 is the file itself (or the
 * header row's headings). Drawn as a list, not a table, so it wraps on any width.
 */
export function ProblemList({ problems, rowWord = true }: { problems: StProblem[]; rowWord?: boolean }) {
  const { t } = useSm()
  if (problems.length === 0) return null
  return (
    <ol className="flex min-w-0 flex-col gap-1 text-sm" data-sm-problems={problems.length}>
      {problems.map((p, i) => (
        <li key={i} className="flex min-w-0 flex-wrap items-baseline gap-x-2" data-sm-problem-row={p.row}>
          {rowWord && (
            <span className="shrink-0 text-xs font-medium text-muted-foreground">
              {p.row > 0 ? t('problems.row', { row: fsi(String(p.row)) }) : t('problems.file')}
            </span>
          )}
          {p.column && (
            <span className="shrink-0 font-mono text-xs">
              <Ltr>{p.column}</Ltr>
            </span>
          )}
          <span className="min-w-0 break-words">
            <bdi>{p.message}</bdi>
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Before → after, the arrow pointing the reading way (left under Arabic). */
export function FromTo({ before, after, currency }: { before: number | null | undefined; after: number | null | undefined; currency: string }) {
  const { t } = useSm()
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-sm-from-to="">
      <Amount value={before} currency={currency} />
      <ArrowRight className="h-3 w-3 shrink-0 rtl:-scale-x-100" aria-label={t('correction.to')} />
      <Amount value={after} currency={currency} />
    </span>
  )
}
