import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Folder, FolderOpen, FolderPlus, KeyRound } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { REPORT_CATALOGUE_KEY } from '@/core/reporting/api'
import { fsi } from '@/core/util/bidi'
import { canAdministerReportFolders } from './access'
import {
  REPORT_FOLDERS_KEY,
  reportFoldersApi,
  type AdminFolder,
  type ReportFolderAdminView,
  type ReportText,
} from './api'
import { adminTree, moveTargets, parentChoices, refileTargets, type AdminNode } from './folders-model'

const NS = 'report-folders'

type Lang = 'en' | 'ar'
const textIn = (text: ReportText | null | undefined, lang: Lang): string =>
  !text ? '' : (lang === 'ar' ? text.ar || text.en : text.en || text.ar) ?? ''

/**
 * **Folders & permissions** (BackOffice spec 4822, ticket 4835) at `/reporting/folders`, behind `ReportJobAdmin:03`.
 * On the left every folder of the two-level tree (empty ones too) with a form for a new one, and the selected folder's
 * rename and move (only the moves the two-level rule allows are offered); on the right every report, the folder it is
 * filed in (change it to re-file) and the run grant it needs — read-only, so the admin knows what to grant in BackOffice.
 *
 * Filing only: folders carry no permission. A re-filing invalidates the console's catalogue, so the report shows under
 * its new folder there at once; a folder left holding no report a user may run hides from that user's console.
 */
export default function ReportFoldersPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canAdministerReportFolders} ns={NS} title={t('page.title')} subtitle={t('page.subtitle')}>
      <FoldersBody />
    </ScreenGate>
  )
}

export function FoldersBody() {
  const { t, i18n } = useTranslation(NS)
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en'
  const view = useQuery({ queryKey: REPORT_FOLDERS_KEY, queryFn: () => reportFoldersApi.list() })
  const [params] = useSearchParams()
  const selected = params.get('folder') ?? ''

  if (view.isPending) return <p className="p-4 text-sm text-muted-foreground">{t('page.loading')}</p>
  if (view.isError || !view.data)
    return <ErrorBanner className="m-4" title={t('page.loadFailed')} message={apiErrorMessage(view.error, t('page.loadFailed'))} />

  const data = view.data
  const tree = adminTree(data)
  const folder = data.folders.find((f) => f.folderId === selected)
  return (
    <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-start" data-report-folders="">
      <section className="flex w-full flex-col gap-3 lg:w-80 lg:shrink-0">
        <header>
          <h1 className="text-lg font-semibold">{t('page.title')}</h1>
          <p className="text-xs text-muted-foreground">{t('page.subtitle')}</p>
        </header>
        <NewFolder view={data} />
        <div className="rounded-lg border border-border/60 bg-card p-2">
          <h2 className="px-1 pb-1 text-xs font-semibold text-muted-foreground">{t('tree.title')}</h2>
          {tree.length === 0 ? (
            <p className="px-1 text-xs text-muted-foreground">{t('tree.none')}</p>
          ) : (
            <ul>{tree.map((node) => <FolderRow key={node.folder.folderId} node={node} selected={selected} depth={0} />)}</ul>
          )}
        </div>
        {folder && <FolderEditor key={folder.folderId} view={data} folder={folder} />}
      </section>
      <section className="min-w-0 flex-1 rounded-lg border border-border/60 bg-card">
        <header className="border-b border-border/60 px-3 py-2">
          <h2 className="text-sm font-semibold">{t('reports.title')}</h2>
          <p className="text-xs text-muted-foreground">{t('reports.hint')}</p>
        </header>
        {data.reports.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">{t('reports.none')}</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 text-start font-medium">{t('reports.col.report')}</th>
                <th className="px-3 py-1.5 text-start font-medium">{t('reports.col.folder')}</th>
                <th className="px-3 py-1.5 text-start font-medium">{t('reports.col.grant')}</th>
              </tr>
            </thead>
            <tbody>
              {data.reports.map((r) => (
                <tr key={r.key} className="border-t border-border/60" data-admin-report={r.key}>
                  <td className="px-3 py-1.5">
                    <div className="font-medium">
                      <bdi>{textIn(r.title, lang)}</bdi>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      <Ltr>{r.key}</Ltr>
                    </div>
                  </td>
                  <td className="px-3 py-1.5">
                    <RefileSelect view={data} reportKey={r.key} folderId={r.folderId} label={textIn(r.title, lang)} />
                  </td>
                  <td className="px-3 py-1.5">
                    <span className="inline-flex items-center gap-1 font-mono" data-run-grant="">
                      <Ltr>{`${r.runController}:${r.runCommand}`}</Ltr>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="flex items-center gap-1.5 border-t border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
          <KeyRound className="size-3.5 shrink-0" aria-hidden /> {t('reports.grantHint')}
        </p>
      </section>
    </div>
  )
}

function FolderRow({ node, selected, depth }: { node: AdminNode; selected: string; depth: number }) {
  const on = node.folder.folderId === selected
  return (
    <li>
      <Link
        to={`?folder=${encodeURIComponent(node.folder.folderId)}`}
        className={`flex items-center gap-1.5 rounded px-1 py-1 text-xs ${on ? 'bg-primary/15 font-semibold text-primary' : 'hover:bg-muted'}`}
        style={{ paddingInlineStart: 4 + depth * 16 }}
        data-admin-folder={node.folder.folderId}
        data-report-count={node.folder.reportCount}
      >
        {on ? (
          <FolderOpen className="size-3.5 shrink-0 text-attention-700" aria-hidden />
        ) : (
          <Folder className="size-3.5 shrink-0 text-attention-700" aria-hidden />
        )}
        <bdi className="flex-1 truncate">{node.folder.name}</bdi>
        <span className="text-[10px] text-muted-foreground">{node.folder.reportCount}</span>
      </Link>
      {node.children.length > 0 && (
        <ul>{node.children.map((c) => <FolderRow key={c.folder.folderId} node={c} selected={selected} depth={depth + 1} />)}</ul>
      )}
    </li>
  )
}

/** After any change: the admin's view, and the console's catalogue (a re-filed report moves there too). */
function useRefresh() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: REPORT_FOLDERS_KEY })
    void qc.invalidateQueries({ queryKey: REPORT_CATALOGUE_KEY })
  }
}

function NewFolder({ view }: { view: ReportFolderAdminView }) {
  const { t } = useTranslation(NS)
  const refresh = useRefresh()
  const [name, setName] = useState('')
  const [parent, setParent] = useState('')
  const create = useMutation({
    mutationFn: () => reportFoldersApi.create(parent || null, name.trim()),
    onSuccess: (folder) => {
      notify.success(t('create.done', { name: fsi(folder.name) }))
      setName('')
      refresh()
    },
    onError: (err) => notify.apiError(t('create.failed'), err),
  })
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-new-folder="">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold">
        <FolderPlus className="size-3.5" aria-hidden /> {t('create.title')}
      </h2>
      <Field label={t('create.name')}>
        <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('create.parent')}>
        <Select value={parent} onChange={(e) => setParent(e.target.value)}>
          <option value="">{t('create.top')}</option>
          {parentChoices(view).map((f) => (
            <option key={f.folderId} value={f.folderId}>
              {fsi(f.name)}
            </option>
          ))}
        </Select>
      </Field>
      <Button variant="primary" disabled={name.trim().length === 0 || create.isPending} onClick={() => create.mutate()}>
        {t('create.submit')}
      </Button>
    </div>
  )
}

function FolderEditor({ view, folder }: { view: ReportFolderAdminView; folder: AdminFolder }) {
  const { t } = useTranslation(NS)
  const refresh = useRefresh()
  const [name, setName] = useState(folder.name)
  const [target, setTarget] = useState(folder.parentFolderId ?? '')
  const targets = moveTargets(view, folder.folderId)
  const hasChildren = view.folders.some((f) => f.parentFolderId === folder.folderId)
  const rename = useMutation({
    mutationFn: () => reportFoldersApi.rename(folder.folderId, name.trim()),
    onSuccess: () => refresh(),
    onError: (err) => notify.apiError(t('edit.renameFailed'), err),
  })
  const move = useMutation({
    mutationFn: () => reportFoldersApi.move(folder.folderId, target || null),
    onSuccess: () => refresh(),
    onError: (err) => notify.apiError(t('edit.moveFailed'), err),
  })
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-folder-editor={folder.folderId}>
      <h2 className="text-xs font-semibold">
        <bdi>{folder.path.replaceAll('/', ' › ')}</bdi>
      </h2>
      <Field label={t('edit.name')}>
        <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Button
        variant="secondary"
        disabled={name.trim().length === 0 || name.trim() === folder.name || rename.isPending}
        onClick={() => rename.mutate()}
      >
        {t('edit.rename')}
      </Button>
      <Field label={t('edit.moveTo')} hint={hasChildren ? t('edit.hasChildren') : undefined}>
        <Select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="" data-move-target="">
            {t('edit.top')}
          </option>
          {targets.map((f) => (
            <option key={f.folderId} value={f.folderId} data-move-target={f.folderId}>
              {fsi(f.name)}
            </option>
          ))}
        </Select>
      </Field>
      <Button
        variant="secondary"
        disabled={target === (folder.parentFolderId ?? '') || move.isPending}
        onClick={() => move.mutate()}
      >
        {t('edit.move')}
      </Button>
    </div>
  )
}

function RefileSelect({ view, reportKey, folderId, label }: { view: ReportFolderAdminView; reportKey: string; folderId: string; label: string }) {
  const { t } = useTranslation(NS)
  const refresh = useRefresh()
  const refile = useMutation({
    mutationFn: (to: string) => reportFoldersApi.refile(reportKey, to),
    onSuccess: () => {
      notify.success(t('refile.done', { report: fsi(label) }))
      refresh()
    },
    onError: (err) => notify.apiError(t('refile.failed'), err),
  })
  return (
    <Select
      value={folderId}
      aria-label={t('refile.label', { report: fsi(label) })}
      disabled={refile.isPending}
      onChange={(e) => refile.mutate(e.target.value)}
      data-refile={reportKey}
    >
      {refileTargets(view).map((f) => (
        <option key={f.folderId} value={f.folderId}>
          {fsi(f.path.replaceAll('/', ' › '))}
        </option>
      ))}
    </Select>
  )
}
