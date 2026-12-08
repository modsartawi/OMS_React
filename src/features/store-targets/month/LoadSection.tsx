import { useId, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileUp, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { refusalProblems } from '@/core/store-targets/month'
import { minuteOf } from '@/core/store-targets/requests'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { SM_KEY, SM_KEYS, smApi } from './api'
import { Failed, ProblemList, Spinner, useSm } from './parts'

/**
 * The month's workbook (BackOffice 4975): the owner picks the file and loads it into the month's draft (replacing any). A
 * refused file leaves the draft as it was and lists every bad row with its reason.
 */
export function LoadSection({ month }: { month: string }) {
  const { t } = useSm()
  const inputId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const queryClient = useQueryClient()
  const load = useMutation({
    // The month travels with the request: a month picked meanwhile never receives this month's draft.
    mutationFn: (v: { month: string; file: File }) => smApi.load(v.month, v.file),
    onSuccess: (draft, { month }) => {
      notify.success(t('load.done', { rows: fsi(String(draft.rowsLoaded)), month: fsi(month) }))
      setFile(null)
      if (input.current) input.current.value = ''
      queryClient.setQueryData(SM_KEYS.draft(month), draft)
      void queryClient.invalidateQueries({ queryKey: [...SM_KEY, 'month', month] })
    },
  })
  const problems = refusalProblems(load.error)
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sm-load="">
      <h2 className="text-sm font-semibold">{t('load.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('load.hint')}</p>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
          {t('load.file')}
        </label>
        <input
          id={inputId}
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="min-w-0 max-w-full text-sm"
          onChange={(e) => {
            load.reset()
            setFile(e.target.files?.[0] ?? null)
          }}
          data-sm-file=""
        />
        <Button onClick={() => file && !load.isPending && load.mutate({ month, file })} disabled={!file || load.isPending} data-sm-load-send="">
          {load.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileUp className="h-3.5 w-3.5" aria-hidden />}
          {t('load.send')}
        </Button>
      </div>
      {load.isError && (
        <div className="flex min-w-0 flex-col gap-2" data-sm-refused="">
          <ErrorBanner className="p-2.5" title={problems.length > 0 ? t('load.refusedTitle', { n: fsi(String(problems.length)) }) : t('load.failedTitle')} message={apiErrorMessage(load.error, t('failed'))} />
          <ProblemList problems={problems} />
        </div>
      )}
    </section>
  )
}

/** The month's draft as loaded: the file, its rows, how many loads, who and when; or that the month has none. */
export function DraftSummary({ month }: { month: string }) {
  const { t } = useSm()
  const draft = useQuery({ queryKey: SM_KEYS.draft(month), queryFn: () => smApi.draft(month), retry: false })
  if (draft.isError) return <Failed error={draft.error} />
  if (draft.data === undefined) return <Spinner />
  if (draft.data === null)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm text-muted-foreground" data-sm-no-draft="">
        {t('draft.none', { month: fsi(month) })}
      </p>
    )
  const d = draft.data
  return (
    <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm" data-sm-draft={d.rowsLoaded}>
      <span className="font-semibold">{t('draft.title')}</span>
      <bdi className="min-w-0 break-all">{d.fileName}</bdi>
      <span>{t('draft.rows', { n: fsi(String(d.rowsLoaded)) })}</span>
      <span className="text-xs text-muted-foreground">{t('draft.loads', { n: fsi(String(d.loads)), user: fsi(d.loadedBy) })}</span>
      <span className="text-xs text-muted-foreground">
        <Ltr>{minuteOf(d.loadedTime)}</Ltr>
      </span>
    </p>
  )
}
