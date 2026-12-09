import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronRight, Clock, Folder, FolderOpen, Home, Play, Star, Table2, Zap } from 'lucide-react'
import { REPORT_JOBS_KEY, reportJobsApi } from '@/core/reporting/api'
import { addressValuesKey } from '@/core/reporting/report-address'
import type { GridProps } from '@/core/reporting/ResultViewer'
import { useUnopenedRuns } from '@/core/reporting/unopened'
import { apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import IconButton from '@/core/ui/IconButton'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { canOpenReportingConsole } from './access'
import {
  REPORT_CATALOGUE_KEY,
  reportCatalogueApi,
  reportDefinitionKey,
  reportingConsoleApi,
  type CatalogueReport,
  type ReportCatalogue,
  type ReportDefinition,
  type ReportMode,
  type ReportRun,
  type ReportRunStatus,
} from './api'
import {
  buildTree,
  emptyForm,
  findFolder,
  formFromAddress,
  formProblems,
  pastedRowsRefusal,
  type PastedRowsRefusal,
  runParameters,
  searchReports,
  textIn,
  type FolderNode,
  type FormState,
  type Lang,
} from './console-model'
import { DEFAULT_DISPLAY_WAIT_SECONDS, waitForDisplay } from './display-wait'
import ParametersForm from './ParametersForm'
import { DisplayPanel, ParametersLine, type DisplayState } from './ReportDisplay'

const NS = 'reporting-console'

export const STATUS_SEV: Record<ReportRunStatus, Severity> = {
  Waiting: 'mute',
  Running: 'go',
  Done: 'ok',
  Failed: 'bad',
  Cancelled: 'mute',
}

/**
 * **Reporting console** (BackOffice spec 4822, ticket 4830) at `/reporting/console` — the "Explorer" layout (prototype
 * 4821 variant D): on the left a search box and the folder tree with counts; on the right the home (favourites, recent
 * runs, folder tiles), a folder (subfolders + report rows with their mode and "you ran …"), a report (breadcrumb, title,
 * mode, favourite star, the generated **Parameters** card, Run in background — and Display for a Quick report, whose
 * result is drawn in place (ticket 4832) — then "your runs of this report") or the
 * search results. Where the user is lives in the URL (`?folder=`, `?report=`, `?q=`), so Back works.
 *
 * Every report is invisible until its run grant is held: the catalogue door lists only runnable reports and only the
 * folders holding one. The gate in front reads the menu leaf's own predicate; an answer with no report says so.
 */
export default function ReportingConsolePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenReportingConsole} ns={NS} title={t('page.title')} subtitle={t('page.subtitle')}>
      <ConsoleBody />
    </ScreenGate>
  )
}

function useLang(): Lang {
  const { i18n } = useTranslation(NS)
  return i18n.language === 'ar' ? 'ar' : 'en'
}

export function ConsoleBody() {
  const { t } = useTranslation(NS)
  const catalogue = useQuery({ queryKey: REPORT_CATALOGUE_KEY, queryFn: () => reportCatalogueApi.catalogue() })

  if (catalogue.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('page.loading')}
      </p>
    )
  if (catalogue.isError) return <ErrorBanner message={apiErrorMessage(catalogue.error, t('page.loadFailed'))} className="p-3" />
  const answer = catalogue.data
  if (!answer.enabled)
    return (
      <p className="text-sm text-muted-foreground" data-console-off="">
        {t('page.off')}
      </p>
    )
  if (answer.reports.length === 0)
    return (
      <div className="mx-auto mt-8 max-w-md rounded-lg border border-border/60 bg-card p-6 text-center" data-console-none="">
        <div className="text-base font-semibold tracking-tight">{t('page.none')}</div>
        <p className="mt-2 text-sm text-muted-foreground">{t('page.noneHint')}</p>
      </div>
    )
  return <Explorer catalogue={answer} />
}

function Explorer({ catalogue }: { catalogue: ReportCatalogue }) {
  const { t } = useTranslation(NS)
  const lang = useLang()
  const [params, setParams] = useSearchParams()
  const tree = useMemo(() => buildTree(catalogue), [catalogue])
  const query = params.get('q') ?? ''
  const folderId = params.get('folder')
  const reportKey = params.get('report')
  const report = reportKey ? catalogue.reports.find((r) => r.key === reportKey) : undefined
  const node = findFolder(tree, folderId)

  const setQuery = (q: string) => setParams(q ? { q } : {}, { replace: true })

  return (
    <div className="flex min-h-0 flex-1 gap-4" data-reporting-console="">
      <nav className="flex w-64 shrink-0 flex-col gap-2 border-e border-border/60 pe-3" aria-label={t('nav.tree')}>
        <Input
          type="search"
          wrapperClassName="w-full"
          placeholder={t('nav.search')}
          aria-label={t('nav.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Link
          to="?"
          className={`flex items-center gap-1.5 rounded px-1 py-1 text-xs ${!folderId && !reportKey && !query ? 'font-semibold text-primary' : 'hover:bg-muted'}`}
        >
          <Home className="size-3.5" aria-hidden />
          {t('nav.home')}
        </Link>
        <div className="min-h-0 flex-1 overflow-auto" data-folder-tree="">
          <Tree nodes={tree} selected={report?.folderId ?? folderId ?? undefined} />
        </div>
      </nav>
      <div className="min-w-0 flex-1 overflow-auto pb-12">
        {query.trim() ? (
          <SearchResults catalogue={catalogue} query={query} lang={lang} />
        ) : report ? (
          // Keyed on the address's values too (4918): a new drill-down into the same report opens a freshly filled form.
          <ReportPane key={`${report.key}?${addressValuesKey(params)}`} report={report} />
        ) : node ? (
          <FolderView node={node} lang={lang} />
        ) : (
          <HomeView catalogue={catalogue} tree={tree} lang={lang} />
        )}
      </div>
    </div>
  )
}

// ================================================ the tree ================================================

function Tree({ nodes, selected, depth = 0 }: { nodes: FolderNode[]; selected?: string; depth?: number }) {
  return (
    <ul className="flex flex-col">
      {nodes.map((n) => (
        <TreeNode key={n.folder.folderId} node={n} selected={selected} depth={depth} />
      ))}
    </ul>
  )
}

function holds(node: FolderNode, folderId?: string): boolean {
  return !!folderId && (node.folder.folderId === folderId || node.children.some((c) => holds(c, folderId)))
}

function TreeNode({ node, selected, depth }: { node: FolderNode; selected?: string; depth: number }) {
  const { t } = useTranslation(NS)
  const [open, setOpen] = useState(holds(node, selected))
  const on = node.folder.folderId === selected
  return (
    <li data-tree-folder={node.folder.folderId}>
      <div className="flex items-center gap-0.5" style={{ paddingInlineStart: depth * 14 }}>
        {node.children.length > 0 ? (
          <IconButton size="compact" label={open ? t('nav.collapse') : t('nav.expand')} onClick={() => setOpen(!open)}>
            {open ? <ChevronDown className="size-3" aria-hidden /> : <ChevronRight className="size-3 rtl:rotate-180" aria-hidden />}
          </IconButton>
        ) : (
          <span className="w-5" />
        )}
        <Link
          to={`?folder=${encodeURIComponent(node.folder.folderId)}`}
          onClick={() => setOpen(true)}
          className={`flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-1 text-xs ${on ? 'bg-primary/15 font-semibold text-primary' : 'hover:bg-muted'}`}
        >
          {open || on ? (
            <FolderOpen className="size-3.5 shrink-0 text-attention-700" aria-hidden />
          ) : (
            <Folder className="size-3.5 shrink-0 text-attention-700" aria-hidden />
          )}
          <bdi className="flex-1 truncate">{node.folder.name}</bdi>
          <span className="text-[10px] text-muted-foreground" data-folder-count={node.count}>
            {node.count}
          </span>
        </Link>
      </div>
      {open && node.children.length > 0 && <Tree nodes={node.children} selected={selected} depth={depth + 1} />}
    </li>
  )
}

// ================================================ shared pieces ================================================

function ModeBadge({ mode }: { mode: ReportMode }) {
  const { t } = useTranslation(NS)
  return mode === 'Quick' ? (
    <span className="inline-flex items-center gap-1 rounded bg-success-100 px-1.5 py-0.5 text-[10px] font-medium text-success-800" data-mode="Quick">
      <Zap className="size-3" aria-hidden /> {t('mode.Quick')}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground" data-mode="Heavy">
      <Clock className="size-3" aria-hidden /> {t('mode.Heavy')}
    </span>
  )
}

const reportLink = (key: string) => `?report=${encodeURIComponent(key)}`

function ReportRows({ reports, lang, paths }: { reports: CatalogueReport[]; lang: Lang; paths?: Map<string, string> }) {
  const { t } = useTranslation(NS)
  return (
    <ul className="overflow-hidden rounded-lg border border-border/60 bg-card">
      {reports.map((r) => (
        <li key={r.key} className="border-t border-border/60 first:border-t-0" data-report-row={r.key}>
          <Link to={reportLink(r.key)} className="flex items-start gap-3 px-3 py-2 text-start hover:bg-muted/40">
            <Table2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-medium">
                <bdi>{textIn(r.title, lang)}</bdi>
                {r.favourite && <Star className="size-3 fill-attention-500 text-attention-500" aria-hidden />}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                <bdi>{textIn(r.purpose, lang)}</bdi>
              </div>
              {paths && (
                <div className="text-[11px] text-muted-foreground">
                  <bdi>{(paths.get(r.key) ?? '').replaceAll('/', ' › ')}</bdi>
                </div>
              )}
            </div>
            <ModeBadge mode={r.mode} />
            <span className="w-40 shrink-0 text-end text-[11px] text-muted-foreground" data-you-ran={r.lastRun ? '' : undefined}>
              {r.lastRun ? t('report.youRan', { when: fsi(formatDateTime(r.lastRun.addedTime)) }) : ''}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function RunRows({ runs, lang, showTitle }: { runs: ReportRun[]; lang: Lang; showTitle?: boolean }) {
  const { t } = useTranslation(NS)
  return (
    <ul className="flex flex-col">
      {runs.map((run) => (
        <li key={run.jobId} className="flex items-center gap-3 border-t border-border/60 py-1.5 text-xs first:border-t-0" data-run={run.jobId}>
          <span className="font-mono text-muted-foreground">
            <Ltr>{run.jobNumber}</Ltr>
          </span>
          {showTitle ? (
            <Link to={reportLink(run.reportKey)} className="flex-1 truncate hover:underline">
              <bdi>{textIn(run.title, lang)}</bdi>
            </Link>
          ) : (
            <span className="flex-1 truncate text-muted-foreground">
              <Ltr>{formatDateTime(run.addedTime)}</Ltr>
            </span>
          )}
          {run.status === 'Done' && <span className="text-muted-foreground">{t('report.rows', { count: run.rowCount })}</span>}
          <StatusBadge sev={STATUS_SEV[run.status] ?? 'mute'}>{t(`status.${run.status}`)}</StatusBadge>
        </li>
      ))}
    </ul>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>
}

// ================================================ home / folder / search ================================================

function HomeView({ catalogue, tree, lang }: { catalogue: ReportCatalogue; tree: FolderNode[]; lang: Lang }) {
  const { t } = useTranslation(NS)
  const favourites = catalogue.favourites
    .map((key) => catalogue.reports.find((r) => r.key === key))
    .filter((r): r is CatalogueReport => !!r)
  return (
    <div className="flex flex-col gap-5" data-console-home="">
      <p className="text-sm text-muted-foreground">
        {t('home.summary', { count: catalogue.reports.length, folders: tree.length })}
      </p>
      <section data-favourites="">
        <SectionTitle>{t('home.favourites')}</SectionTitle>
        {favourites.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('home.noFavourites')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {favourites.map((r) => (
              <Link
                key={r.key}
                to={reportLink(r.key)}
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-sm hover:border-primary"
              >
                <Star className="size-3.5 fill-attention-500 text-attention-500" aria-hidden />
                <bdi>{textIn(r.title, lang)}</bdi>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section data-recent-runs="">
        <SectionTitle>{t('home.recent')}</SectionTitle>
        {catalogue.recentRuns.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('home.noRecent')}</p>
        ) : (
          <div className="rounded-lg border border-border/60 bg-card px-3 py-1">
            <RunRows runs={catalogue.recentRuns} lang={lang} showTitle />
          </div>
        )}
      </section>
      <section>
        <SectionTitle>{t('home.folders')}</SectionTitle>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
          {tree.map((n) => (
            <FolderTile key={n.folder.folderId} node={n} />
          ))}
        </div>
      </section>
    </div>
  )
}

function FolderTile({ node }: { node: FolderNode }) {
  const { t } = useTranslation(NS)
  return (
    <Link
      to={`?folder=${encodeURIComponent(node.folder.folderId)}`}
      className="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-3 text-start hover:border-primary"
      data-folder-tile={node.folder.folderId}
    >
      <Folder className="size-6 shrink-0 text-attention-700" aria-hidden />
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">
          <bdi>{node.folder.name}</bdi>
        </div>
        <div className="text-[11px] text-muted-foreground">
          {t('home.reports', { count: node.count })}
          {node.children.length > 0 && <> · {t('home.subfolders', { count: node.children.length })}</>}
        </div>
      </div>
    </Link>
  )
}

function Crumbs({ path, title }: { path: { folderId: string; name: string }[]; title?: string }) {
  const { t } = useTranslation(NS)
  return (
    <nav className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label={t('report.crumbRoot')} data-crumbs="">
      <Link to="?" className="hover:text-foreground">
        {t('report.crumbRoot')}
      </Link>
      {path.map((p) => (
        <span key={p.folderId} className="flex items-center gap-1">
          <ChevronRight className="size-3 rtl:rotate-180" aria-hidden />
          <Link to={`?folder=${encodeURIComponent(p.folderId)}`} className="hover:text-foreground">
            <bdi>{p.name}</bdi>
          </Link>
        </span>
      ))}
      {title && (
        <span className="flex items-center gap-1">
          <ChevronRight className="size-3 rtl:rotate-180" aria-hidden />
          <bdi className="font-medium text-foreground">{title}</bdi>
        </span>
      )}
    </nav>
  )
}

function crumbsOf(node: FolderNode, tree: FolderNode[]): { folderId: string; name: string }[] {
  const parent = node.folder.parentFolderId ? findFolder(tree, node.folder.parentFolderId) : undefined
  return [...(parent ? [{ folderId: parent.folder.folderId, name: parent.folder.name }] : []), { folderId: node.folder.folderId, name: node.folder.name }]
}

function FolderView({ node, lang }: { node: FolderNode; lang: Lang }) {
  const { t } = useTranslation(NS)
  const qc = useQueryClient()
  const catalogue = qc.getQueryData<ReportCatalogue>(REPORT_CATALOGUE_KEY)
  const tree = catalogue ? buildTree(catalogue) : [node]
  return (
    <div className="flex flex-col gap-3" data-folder-view={node.folder.folderId}>
      <Crumbs path={crumbsOf(node, tree)} />
      <h2 className="text-lg font-semibold tracking-tight">
        <bdi>{node.folder.name}</bdi>
      </h2>
      {node.children.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
          {node.children.map((c) => (
            <FolderTile key={c.folder.folderId} node={c} />
          ))}
        </div>
      )}
      {node.reports.length > 0 && <ReportRows reports={node.reports} lang={lang} />}
      {node.children.length === 0 && node.reports.length === 0 && <p className="text-xs text-muted-foreground">{t('page.none')}</p>}
    </div>
  )
}

function SearchResults({ catalogue, query, lang }: { catalogue: ReportCatalogue; query: string; lang: Lang }) {
  const { t } = useTranslation(NS)
  const hits = searchReports(catalogue, query, lang)
  const paths = new Map(hits.map((h) => [h.report.key, h.path]))
  return (
    <div className="flex flex-col gap-3" data-search-results={hits.length}>
      <h2 className="text-lg font-semibold tracking-tight">{t('search.results', { count: hits.length, q: fsi(query.trim()) })}</h2>
      {hits.length > 0 && <ReportRows reports={hits.map((h) => h.report)} lang={lang} paths={paths} />}
    </div>
  )
}

// ================================================ the report ================================================

function ReportPane({ report }: { report: CatalogueReport }) {
  const { t } = useTranslation(NS)
  const lang = useLang()
  const [params] = useSearchParams()
  const definition = useQuery({
    queryKey: reportDefinitionKey(report.key),
    queryFn: () => reportingConsoleApi.definition(report.key),
  })
  if (definition.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('page.loading')}
      </p>
    )
  if (definition.isError) return <ErrorBanner message={apiErrorMessage(definition.error, t('report.loadFailed'))} className="p-3" />
  return <ReportForm definition={definition.data} lang={lang} address={params} />
}

export function ReportForm({
  definition,
  lang,
  address,
  initialDisplay,
  Grid,
}: {
  definition: ReportDefinition
  lang: Lang
  /** BackOffice 4918: the console's address; the parameter values it carries fill the form, which is NOT run. */
  address?: URLSearchParams
  /** Test-only: start in a Display state (markup tests cannot click). */
  initialDisplay?: DisplayState
  /** The result grid; a stub in markup tests. */
  Grid?: ComponentType<GridProps>
}) {
  const { t } = useTranslation(NS)
  const qc = useQueryClient()
  const markOpened = useUnopenedRuns((s) => s.markOpened)
  const unmarkOpened = useUnopenedRuns((s) => s.unmarkOpened)
  const [opened] = useState(() => (address ? formFromAddress(definition, address) : { form: emptyForm(definition), filled: false }))
  const [form, setForm] = useState<FormState>(opened.form)
  // A form filled from its address shows its problems at once (a span over the limit, a malformed day), never runs.
  const [tried, setTried] = useState(opened.filled)
  const [queued, setQueued] = useState<ReportRun | null>(null)
  // oms-react 1070: the server's refusal of a pasted-rows parameter, shown against its lines until the form changes.
  const [refusal, setRefusal] = useState<PastedRowsRefusal | null>(null)
  const [display, setDisplay] = useState<DisplayState | null>(initialDisplay ?? null)
  const [folded, setFolded] = useState(initialDisplay?.phase === 'shown')
  const problems = formProblems(definition, form)
  const title = textIn(definition.title, lang)
  const quick = definition.mode === 'Quick'
  const waitSeconds = definition.displayWaitSeconds || DEFAULT_DISPLAY_WAIT_SECONDS
  const waitingOn = display?.phase === 'waiting' ? display.job : null

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: reportDefinitionKey(definition.key) })
    void qc.invalidateQueries({ queryKey: REPORT_CATALOGUE_KEY })
    // 4831: the shell's run poll wakes for the new run.
    void qc.invalidateQueries({ queryKey: REPORT_JOBS_KEY })
  }
  const star = useMutation({
    mutationFn: (on: boolean) => reportingConsoleApi.favourite(definition.key, on),
    onSuccess: refresh,
    onError: (err) => notify.apiError(t('report.favouriteFailed'), err),
  })
  const run = useMutation({
    mutationFn: (startedAs: 'Background' | 'Display') =>
      reportingConsoleApi.run({
        reportKey: definition.key,
        parameters: runParameters(definition, form),
        language: lang,
        startedAs,
      }),
    onSuccess: (job, startedAs) => {
      if (startedAs === 'Display') {
        // Ticket 4832: a Display is an ordinary job; the page waits on it below. Opened from the request on, so a shell read
        // that sees it finish before the page draws it raises no toast (review fix); unmarked if it moves to the background.
        markOpened(job.jobId)
        setQueued(null)
        setDisplay({ phase: 'waiting', job: { jobId: job.jobId, jobNumber: job.jobNumber } })
      } else {
        setQueued(job)
        notify.success(t('report.queued', { job: fsi(job.jobNumber) }), t('report.queuedHint'))
      }
      refresh()
    },
    onError: (err) => {
      setRefusal(pastedRowsRefusal(err))
      notify.apiError(t('report.runFailed'), err)
    },
  })
  const submit = (startedAs: 'Background' | 'Display') => {
    setTried(true)
    setRefusal(null)
    if (problems.length === 0) run.mutate(startedAs)
  }

  // Wait on a Display: its result in place when it is done; past the wait it moves to the background (the job runs on and
  // lands in My reports & exports). Leaving the page stops the wait, never the job.
  useEffect(() => {
    if (!waitingOn) return
    const leave = new AbortController()
    let drawn = false
    waitForDisplay({
      jobId: waitingOn.jobId,
      read: (jobId) => reportJobsApi.detail(jobId),
      waitMs: waitSeconds * 1000,
      signal: leave.signal,
    })
      .then((outcome) => {
        if (!outcome) return
        if (outcome.kind === 'shown') {
          drawn = true
          markOpened(waitingOn.jobId)
          setDisplay({ phase: 'shown', detail: outcome.detail })
          setFolded(true)
        } else if (outcome.kind === 'ended') {
          drawn = true
          setDisplay({ phase: 'ended', job: outcome.job })
        } else {
          unmarkOpened(waitingOn.jobId)
          setDisplay({ phase: 'moved', job: waitingOn })
        }
        refresh()
      })
      .catch((err: unknown) => {
        if (leave.signal.aborted) return
        unmarkOpened(waitingOn.jobId)
        setDisplay({ phase: 'error', job: waitingOn, message: apiErrorMessage(err, t('display.readFailed')) })
      })
    return () => {
      leave.abort()
      // Left before it was drawn: the run goes on in the background, and the shell announces it.
      if (!drawn) unmarkOpened(waitingOn.jobId)
    }
    // One wait per Display job: keyed on its id alone.
  }, [waitingOn?.jobId])
  const busy = run.isPending || !!waitingOn

  return (
    <div className="flex flex-col gap-3" data-report-pane={definition.key}>
      <Crumbs path={definition.folderPath} title={title} />
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold tracking-tight">
          <bdi>{title}</bdi>
        </h2>
        <ModeBadge mode={definition.mode} />
        <IconButton
          label={definition.favourite ? t('report.unfavourite') : t('report.favourite')}
          aria-pressed={definition.favourite}
          disabled={star.isPending}
          onClick={() => star.mutate(!definition.favourite)}
          data-favourite={definition.favourite ? 'on' : 'off'}
        >
          <Star className={`size-4 ${definition.favourite ? 'fill-attention-500 text-attention-500' : ''}`} aria-hidden />
        </IconButton>
      </div>
      {textIn(definition.purpose, lang) && (
        <p className="text-sm text-muted-foreground">
          <bdi>{textIn(definition.purpose, lang)}</bdi>
        </p>
      )}
      {folded && display?.phase === 'shown' ? (
        <ParametersLine detail={display.detail} onChange={() => setFolded(false)} />
      ) : (
      <section className="rounded-lg border border-border/60 bg-card p-4" data-parameters-card="">
        <h3 className="mb-3 text-sm font-semibold">{t('report.parameters')}</h3>
        <ParametersForm
          definition={definition}
          form={form}
          onChange={(next) => {
            setForm(next)
            setRefusal(null)
          }}
          problems={tried ? problems : []}
          refusal={refusal}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3" data-action-bar="">
              <span className="me-auto text-xs text-muted-foreground">
                {quick ? t('report.quickHint', { seconds: waitSeconds }) : t('report.heavyHint')}
                {tried && problems.length > 0 && <span className="ms-2 text-danger-700">{t('report.fixProblems')}</span>}
              </span>
              <Button variant={quick ? 'secondary' : 'primary'} onClick={() => submit('Background')} disabled={busy} data-run-background="">
                <Clock className="size-3.5" aria-hidden />
                {run.isPending && run.variables === 'Background' ? t('report.queuing') : t('report.run')}
              </Button>
              {quick && (
                <Button variant="primary" onClick={() => submit('Display')} disabled={busy} data-run-display="">
                  <Play className="size-3.5" aria-hidden />
                  {t('report.display')}
                </Button>
              )}
            </div>
          }
        />
      </section>
      )}
      {display && <DisplayPanel display={display} waitSeconds={waitSeconds} Grid={Grid} />}
      {queued && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm" data-queued={queued.jobId}>
          <Clock className="size-4 shrink-0 text-primary" aria-hidden />
          <span>
            {t('report.queued', { job: fsi(queued.jobNumber) })} · {t('report.queuedHint')}
          </span>
        </div>
      )}
      <section className="rounded-lg border border-border/60 bg-card p-3" data-your-runs="">
        <h3 className="mb-2 text-sm font-semibold">{t('report.yourRuns')}</h3>
        {definition.runs.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('report.noRuns')}</p>
        ) : (
          <RunRows runs={definition.runs} lang={lang} />
        )}
      </section>
    </div>
  )
}
