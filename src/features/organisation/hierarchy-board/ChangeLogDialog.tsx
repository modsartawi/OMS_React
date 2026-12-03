import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatDateTime } from '@/core/util/date-format'
import type { ChangeLogFilter } from './api'
import ChangeKind from './ChangeKind'
import { changeLogQuery } from './queries'
import type { OrgChangeLogLine } from './wire'

const COLUMNS = ['set', 'entered', 'effective', 'kind', 'subject', 'from', 'to', 'reasonNote', 'by', 'reverse'] as const

/**
 * The change log, read-only (ticket 1001): newest first, as the server sends it (a manager reads only the lines for
 * what is beneath them). Reverse is shown disabled: its door is not on the server yet and its dialog is ticket 1002's.
 */
export function ChangeLogTable({ lines, compact = false }: { lines: readonly OrgChangeLogLine[]; compact?: boolean }) {
  const { t } = useTranslation('hierarchy-board')
  const columns = compact ? COLUMNS.filter((c) => c !== 'set' && c !== 'reverse' && c !== 'entered') : COLUMNS
  if (lines.length === 0) return <p className="text-xs text-muted-foreground">{t('log.empty')}</p>
  return (
    <div className="overflow-auto">
      <table className="w-full text-xs" data-change-log>
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            {columns.map((c) => (
              <th key={c} className={TH}>
                {t(`log.col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.changeLogLineId} className="border-b border-border/60" data-log-line={l.changeLogLineId}>
              {columns.map((c) => (
                <td key={c} className={TD}>
                  <Cell line={l} column={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Cell({ line, column }: { line: OrgChangeLogLine; column: (typeof COLUMNS)[number] }) {
  const { t } = useTranslation('hierarchy-board')
  switch (column) {
    case 'set':
      return <Ltr>{line.changeSetId.slice(0, 8)}</Ltr>
    case 'entered':
      return <Ltr>{formatDateTime(line.enteredAt)}</Ltr>
    case 'effective':
      return <Ltr>{line.effectiveDate.slice(0, 10)}</Ltr>
    case 'kind':
      return <ChangeKind kind={line.kind} />
    case 'subject':
      return <bdi>{line.subject}</bdi>
    case 'from':
      return <bdi>{line.fromValue}</bdi>
    case 'to':
      return <bdi>{line.toValue}</bdi>
    case 'reasonNote':
      return (
        <span className="flex flex-col whitespace-normal">
          {line.reasonCode && <Ltr>{line.reasonCode}</Ltr>}
          {line.note && <bdi>{line.note}</bdi>}
        </span>
      )
    case 'by':
      return <bdi>{line.author}</bdi>
    case 'reverse':
      return (
        <Button variant="text" disabled title={line.kind === 'SEED' ? t('log.seedNotReversible') : t('log.reverseHint')} data-reverse={line.changeLogLineId}>
          {t('log.reverse')}
        </Button>
      )
  }
}

export default function ChangeLogDialog({ filter, onClose }: { filter: ChangeLogFilter; onClose: () => void }) {
  const { t } = useTranslation('hierarchy-board')
  const log = useQuery(changeLogQuery(filter))
  return (
    <Modal open onClose={onClose} title={t('log.title')} width="72rem" closeLabel={t('log.close')}>
      <div data-change-log-dialog className="flex flex-col gap-2">
        {log.isError ? (
          <ErrorBanner message={apiErrorMessage(log.error, t('log.failed'))} className="p-2" />
        ) : log.data === undefined ? (
          <p className="text-xs text-muted-foreground">{t('panel.loading')}</p>
        ) : (
          <ChangeLogTable lines={log.data} />
        )}
      </div>
    </Modal>
  )
}
