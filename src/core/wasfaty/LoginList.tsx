import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { FileSpreadsheet, Loader2, Plus, Search } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { WasfatyLoginList } from '@/core/models/wasfaty-login'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import { showsPager } from '@/core/ui/pager'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { emptiedPageTarget } from './login'

/** One column of a login list: its header is `t('col.<key>')`; `cell` isolates its own value (`Ltr` / `<bdi>`). */
export interface LoginListColumn<T> {
  key: string
  cell: (row: T) => ReactNode
}

/**
 * The list a Wasfaty login page opens on (oms 1084, BackOffice 5062): a filter box, **New**, **Export to Excel**, the
 * paged rows with a password-set badge, and the pager. A row (and its code, a real link for the keyboard) opens that
 * login's form at `hrefOf(row)`. 🔑 A row carries no password — only `passwordSet`. Copy is the page's (`ns`, keys
 * `list.*` and `col.*`); `testId` prefixes every hook a test or drive reads.
 *
 * The delete (1085) and upload (1086) tickets add their actions beside New / Export (`actions`).
 */
export default function LoginList<T>({
  ns,
  testId,
  filter,
  list,
  columns,
  codeOf,
  hrefOf,
  passwordSetOf,
  onFilter,
  onPage,
  onNew,
  onExport,
  exporting,
  actions,
}: {
  ns: string
  testId: string
  filter: string
  list: UseQueryResult<WasfatyLoginList<T>>
  columns: readonly LoginListColumn<T>[]
  codeOf: (row: T) => string
  hrefOf: (row: T) => string
  passwordSetOf: (row: T) => boolean
  onFilter: (filter: string) => void
  onPage: (page: number) => void
  onNew: () => void
  onExport: () => void
  exporting: boolean
  actions?: ReactNode
}) {
  const { t } = useTranslation(ns)
  const navigate = useNavigate()
  const data = list.data
  // Review of spec 5059: while a new filter or page is asked, the last answer's rows still show (keepPreviousData) — they
  // dim, and Export (already the NEW filter's) waits for the answer it would export.
  const stale = list.isPlaceholderData
  // An emptied page (its last row deleted) steps back to the last page that has rows (ticket 149's clamp).
  const emptiedTo = data !== undefined && !stale ? emptiedPageTarget(data) : null
  useEffect(() => {
    if (emptiedTo !== null) onPage(emptiedTo)
  }, [emptiedTo, onPage])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-login-state="list">
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-lg border border-border/60 bg-card p-3">
        <FilterBox ns={ns} testId={testId} filter={filter} onFilter={onFilter} busy={list.isFetching} />
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <Button variant="secondary" onClick={onExport} disabled={exporting || stale || (data?.totalCount ?? 0) === 0} data-testid={`${testId}-export`}>
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />}
            {t('list.export')}
          </Button>
          <Button variant="primary" onClick={onNew} data-testid={`${testId}-new`}>
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('list.new')}
          </Button>
        </div>
      </div>

      {list.status === 'error' ? (
        <ErrorBanner title={t('list.failedTitle')} message={apiErrorMessage(list.error, t('list.failedFallback'))} className="p-3" />
      ) : list.status === 'pending' || data === undefined ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('list.reading')}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <span className="text-xs text-muted-foreground" data-testid={`${testId}-count`} data-count={data.totalCount}>
            {data.totalCount === 0 ? t('list.none') : t('list.count', { count: data.totalCount, n: fsi(formatFigure(data.totalCount)) })}
          </span>
          {data.rows.length > 0 && (
            <div
              className={`min-h-0 flex-1 overflow-auto rounded-lg border border-border/60 transition-opacity ${stale ? 'opacity-60' : ''}`}
              data-testid={`${testId}-table`}
              data-stale={stale ? 'true' : undefined}
              aria-busy={stale || undefined}
            >
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} scope="col" className="px-3 py-2 text-start font-medium">
                        {t(`col.${c.key}`)}
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-2 text-start font-medium">
                      {t('col.passwordSet')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => {
                    const href = hrefOf(row)
                    const set = passwordSetOf(row)
                    return (
                      <tr
                        key={codeOf(row)}
                        data-code={codeOf(row)}
                        onClick={() => void navigate(href)}
                        className="cursor-pointer border-t border-border/60 hover:bg-accent"
                      >
                        {columns.map((c, i) => (
                          <td key={c.key} className="px-3 py-1.5">
                            {i === 0 ? (
                              <Link to={href} className="font-mono font-medium underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
                                {c.cell(row)}
                              </Link>
                            ) : (
                              c.cell(row)
                            )}
                          </td>
                        ))}
                        <td className="px-3 py-1.5">
                          <span data-password-set={set ? 'true' : 'false'}>
                            <StatusBadge sev={set ? 'ok' : 'warn'}>{set ? t('list.passwordSet') : t('list.passwordNotSet')}</StatusBadge>
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {showsPager(data.totalCount, data.pageSize) && (
            <GridPager page={data.page} pageSize={data.pageSize} totalMatches={data.totalCount} busy={list.isFetching} onPage={onPage} />
          )}
        </div>
      )}
    </div>
  )
}

function FilterBox({ ns, testId, filter, onFilter, busy }: { ns: string; testId: string; filter: string; onFilter: (f: string) => void; busy: boolean }) {
  const { t } = useTranslation(ns)
  const [draft, setDraft] = useState(filter)
  // A change from outside (Back, a pasted link) shows in the box.
  useEffect(() => setDraft(filter), [filter])

  function submit(e: FormEvent) {
    e.preventDefault()
    onFilter(draft.trim())
  }

  return (
    <form role="search" aria-label={t('list.filterLabel')} onSubmit={submit} className="flex flex-wrap items-end gap-2" data-testid={`${testId}-filter`}>
      <Field label={t('list.filterBox')} hint={t('list.filterHint')} className="w-80">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} type="search" data-testid={`${testId}-filter-box`} />
      </Field>
      <Button type="submit" variant="secondary" disabled={busy} data-testid={`${testId}-filter-submit`}>
        <Search className="h-3.5 w-3.5" aria-hidden />
        {t('list.filterSubmit')}
      </Button>
    </form>
  )
}
