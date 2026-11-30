import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import Modal from '@/core/ui/Modal'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { notify } from '@/core/services/notify'
import { downloadCsv } from '@/core/util/download-file'
import { refusalText, runBatch } from '@/core/util/batch-runner'
import type { AuthzRoleLists, RoleCatalogEntry } from '@/core/models/authz-admin'
import { authzAdminApi } from './api'
import {
  applyChecks,
  buildResultsCsv,
  checkPerson,
  peopleToCheck,
  personKey,
  readRoleChangeFile,
  readyCounts,
  resultsFileName,
  rowNote,
  runOrder,
  tally,
  templateCsv,
  type PersonCheck,
  type RoleChangeOutcome,
  type RoleChangeRow,
} from './role-changes'

interface Props {
  open: boolean
  onClose: () => void
  roleLists: AuthzRoleLists
  catalog: RoleCatalogEntry[]
}

/**
 * pick → checking → preview → running → done. Everything that can refuse a row refuses it in the
 * PREVIEW (catalog, delegation scope, the person, their current roles); the run only meets what the
 * server alone can say.
 */
type Phase = 'pick' | 'checking' | 'preview' | 'running' | 'done'

const OUTCOME_SEV: Record<RoleChangeOutcome, Severity> = {
  ready: 'go',
  blocked: 'bad',
  skipped: 'mute',
  done: 'ok',
  refused: 'bad',
  notAttempted: 'warn',
}

const CELL = 'border-b border-border px-2 py-1 align-top'

/**
 * Bulk role changes from a CSV (a Role change file, CONTEXT.md): each row assigns or revokes one
 * role — single or composite — for one person, through the same `Users/AssignRole` /
 * `Users/RevokeRole` doors the screen uses one at a time. Rows go one at a time through the batch
 * runner, every assign before any revoke, and the run carries on past a refusal: there is no batch
 * door to roll back, so the honest shape is a per-row result and a file of them.
 */
export default function BulkRoleChangesModal({ open, onClose, roleLists, catalog }: Props) {
  const { t } = useTranslation('authz-admin')
  const queryClient = useQueryClient()
  const [phase, setPhase] = useState<Phase>('pick')
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<RoleChangeRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [revokesChecked, setRevokesChecked] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const busy = phase === 'checking' || phase === 'running'
  const refusal = { fallback: t('roleChanges.unexpected'), denied: t('common.denied') }
  const label = (key: string, options?: Record<string, unknown>) => t(key, options ?? {})

  function reset() {
    setPhase('pick')
    setFileName('')
    setRows([])
    setError(null)
    setProgress({ done: 0, total: 0 })
    setRevokesChecked(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  // A run in flight cannot be abandoned by Escape or a backdrop click: the rows it has not reached
  // yet would be neither changed nor reported.
  function close() {
    if (busy) return
    onClose()
  }

  async function onFile(file: File | null) {
    reset()
    if (!file) return
    setFileName(file.name)

    const read = readRoleChangeFile(await file.text(), catalog, roleLists)
    if (!read.ok) {
      setError(
        t(`roleChanges.readError.${read.error}`, {
          columns: read.missing.map((c) => t(`roleChanges.column.${c}`)).join(', '),
        }),
      )
      return
    }

    // One check per person, not per row: the exact-id search, then their current roles.
    const people = peopleToCheck(read.rows)
    setRows(read.rows)
    setPhase('checking')
    setProgress({ done: 0, total: people.length })
    const checks = new Map<string, PersonCheck>()
    const outcome = await runBatch(
      people,
      async (id) => {
        checks.set(
          personKey(id),
          await checkPerson(id, {
            search: (term) => authzAdminApi.search(term),
            assignedRoles: (userId) => authzAdminApi.assignedRoles(userId),
          }),
        )
      },
      (p) => setProgress({ done: p.completed, total: p.total }),
    )
    // An expired session is handle401's: it is already redirecting to the login.
    if (outcome.stopped) return
    for (const o of outcome.outcomes) {
      if (o.status === 'refused') checks.set(personKey(o.item), { status: 'failed', message: refusalText(o.error, refusal) })
    }
    setRows(applyChecks(read.rows, checks))
    setPhase('preview')
  }

  /** Sends the rows in `from` (ready, or refused on a retry): assigns first, then revokes. */
  async function run(from: RoleChangeOutcome) {
    const list = [...rows]
    const order = runOrder(list, from)
    setPhase('running')
    setProgress({ done: 0, total: order.length })
    const patch = (i: number, over: Partial<RoleChangeRow>) => {
      list[i] = { ...list[i], ...over }
      setRows([...list])
    }

    const result = await runBatch(
      order,
      (i) => {
        const r = list[i]
        return r.action === 'revoke'
          ? authzAdminApi.revokeRole(r.userId, r.roleName)
          : authzAdminApi.assignRole(r.userId, r.roleName)
      },
      (p) => {
        const o = p.outcome
        if (o.status === 'done') patch(o.item, { outcome: 'done', message: '' })
        else if (o.status === 'refused') patch(o.item, { outcome: 'refused', message: refusalText(o.error, refusal) })
        setProgress({ done: p.completed, total: p.total })
      },
    )
    for (const o of result.outcomes) if (o.status === 'not-attempted') patch(o.item, { outcome: 'notAttempted' })

    setPhase('done')
    if (result.done > 0) void queryClient.invalidateQueries({ queryKey: ['authz-admin'] })
    if (!result.stopped) {
      notify.success(
        t('roleChanges.doneToast'),
        t('roleChanges.doneToastDetail', { done: result.done, refused: result.refused }),
      )
    }
  }

  const n = tally(rows)
  const ready = readyCounts(rows)
  const needsTick = ready.revoke > 0 && !revokesChecked

  const footer =
    phase === 'preview' ? (
      <>
        <Button variant="text" onClick={reset}>
          {t('roleChanges.reset')}
        </Button>
        {ready.revoke > 0 && (
          <label className="flex items-center gap-1.5 text-xs font-medium text-danger-800">
            <input
              type="checkbox"
              checked={revokesChecked}
              onChange={(e) => setRevokesChecked(e.target.checked)}
              data-testid="role-changes-revoke-tick"
            />
            {t('roleChanges.revokeTick', { count: ready.revoke })}
          </label>
        )}
        <Button
          variant="primary"
          onClick={() => void run('ready')}
          disabled={ready.assign + ready.revoke === 0 || needsTick}
        >
          {t('roleChanges.run', { assign: ready.assign, revoke: ready.revoke })}
        </Button>
      </>
    ) : phase === 'done' ? (
      <>
        {n.refused > 0 && (
          <Button variant="secondary" onClick={() => void run('refused')}>
            {t('roleChanges.retry', { count: n.refused })}
          </Button>
        )}
        <Button variant="outlined" onClick={() => downloadCsv(resultsFileName(new Date()), buildResultsCsv(rows, label))}>
          {t('roleChanges.download')}
        </Button>
        <Button variant="primary" onClick={close}>
          {t('roleChanges.close')}
        </Button>
      </>
    ) : (
      <Button variant="text" onClick={close} disabled={busy}>
        {t('common.cancel')}
      </Button>
    )

  return (
    <Modal open={open} onClose={close} title={t('roleChanges.title')} width="64rem" onShow={reset} footer={footer}>
      {phase === 'pick' && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{t('roleChanges.intro')}</p>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{t('roleChanges.chooseFile')}</span>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
              className="rounded-md border border-border bg-card p-2 text-sm file:me-3 file:rounded-full file:border-0 file:bg-muted file:px-3 file:py-1 file:text-xs"
              data-testid="role-changes-file"
            />
            <span className="text-xs text-muted-foreground">{t('roleChanges.saveAsHint')}</span>
          </label>
          <div>
            <Button variant="text" onClick={() => downloadCsv('authz-role-changes-template.csv', templateCsv())}>
              {t('roleChanges.template')}
            </Button>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} className="mt-3 p-3" />}

      {phase !== 'pick' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">{t('roleChanges.fileName', { name: fileName })}</span>
            <span className="font-medium tabular-nums" role="status">
              {busy ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {phase === 'checking'
                    ? t('roleChanges.checking', { done: progress.done, total: progress.total })
                    : t('roleChanges.progress', { done: progress.done, total: progress.total })}
                </span>
              ) : phase === 'preview' ? (
                t('roleChanges.summary', n)
              ) : (
                t('roleChanges.resultSummary', n)
              )}
            </span>
          </div>
          <div className="max-h-[55vh] overflow-auto rounded-md border border-border/60">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead className="sticky top-0 bg-card">
                <tr className="text-start text-muted-foreground">
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.line')}</th>
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.userId')}</th>
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.name')}</th>
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.role')}</th>
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.action')}</th>
                  <th className={CELL + ' text-start'}>{t('roleChanges.grid.result')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const note = rowNote(r, label)
                  return (
                    <tr key={r.line} data-outcome={r.outcome}>
                      <td className={CELL + ' tabular-nums text-muted-foreground'}>{r.line}</td>
                      <td className={CELL + ' tabular-nums'}>
                        <bdi>{r.userId}</bdi>
                      </td>
                      <td className={CELL}>{r.displayName}</td>
                      <td className={CELL}>
                        <bdi>{r.roleName || r.roleInput}</bdi>
                      </td>
                      <td className={CELL + (r.action === 'revoke' ? ' font-semibold text-danger-800' : '')}>
                        {r.action ? t(`roleChanges.action.${r.action}`) : <bdi>{r.actionInput}</bdi>}
                      </td>
                      <td className={CELL}>
                        <StatusBadge sev={OUTCOME_SEV[r.outcome]}>{t(`roleChanges.outcome.${r.outcome}`)}</StatusBadge>
                        {note !== '' && (
                          <div className={'mt-0.5 ' + (r.outcome === 'skipped' ? 'text-muted-foreground' : 'text-danger-800')}>
                            {note}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  )
}
