import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Ltr from '@/core/ui/Ltr'
import { localizedName } from '@/core/util/localized-name'
import Pill from './Pill'
import { HolderLine, LevelLabel } from './PositionBits'
import { useBoardActions } from './board-actions'
import { indentClass } from './board-tree'
import { lineChildLevel, lineTopLevel } from './dialog-ctx'
import { OPS_LINE, lineRows } from './line-view'
import type { OrgLineView } from './wire'

/** The toolbar's line switcher: Operations, then OPX / Pro as the server lists them (BackOffice 4471). */
export function LineSwitcher({ choices, value, onChange }: { choices: readonly string[]; value: string; onChange: (line: string) => void }) {
  const { t } = useTranslation('hierarchy-board')
  return (
    <div role="group" aria-label={t('lines.label')} className="flex gap-1" data-line-switcher>
      {choices.map((c) => (
        <Chip key={c} on={value === c} onClick={() => onChange(c)} data-line={c}>
          {c === OPS_LINE ? t('lines.ops') : <Ltr>{c}</Ltr>}
        </Chip>
      ))}
    </div>
  )
}

/**
 * Another line (OPX / Pro), read-only (ticket 1001): one indented row per position with its level, name, holder or
 * vacant/acting, what it is attached to and how many stores it reaches. Attach and Deputy cover are ticket 1002's;
 * Open a top position and Open under are ticket 1041's (shown disabled on a read-only board, as Attach).
 */
export default function LineView({ line }: { line: OrgLineView }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const actions = useBoardActions()
  const editor = actions && !actions.readOnly ? actions : null
  const rows = lineRows(line)
  return (
    <section className="flex flex-col gap-2" data-line-view={line.lineCode}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-xs text-muted-foreground">{t('lines.note')}</p>
        {lineTopLevel(line.lineCode) && (
          <Button
            variant="outlined"
            disabled={!editor}
            title={editor ? undefined : t('actions.notYours')}
            onClick={editor ? () => editor.open({ kind: 'openIn', lineCode: line.lineCode, parent: null }) : undefined}
            data-open-top={line.lineCode}
          >
            {t('openTop.line')}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('lines.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {rows.map(({ position: p, depth }) => (
            <li key={p.positionId} className={indentClass(depth)} data-line-position={p.positionId}>
              <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1.5">
                <span className="text-[11px] text-muted-foreground">
                  <LevelLabel levelCode={p.levelCode} />
                </span>
                <bdi className="font-semibold">{localizedName(p, i18n.language)}</bdi>
                <span className="text-xs">
                  <HolderLine position={p} />
                </span>
                {p.attachments.map((a) => (
                  <Pill key={a.attachmentId} tone="post" data-attachment={a.attachmentId}>
                    {a.storeCode ? <Ltr>{a.storeCode}</Ltr> : <bdi>{a.opsPositionNameEn}</bdi>}
                  </Pill>
                ))}
                <span className="text-xs text-muted-foreground">
                  {t('lines.reach')} <Ltr>{p.reachCount}</Ltr>
                </span>
                <span className="ms-auto flex gap-1">
                  {lineChildLevel(p.levelCode) && (
                    <Button
                      variant="outlined"
                      disabled={!editor}
                      title={editor ? undefined : t('actions.notYours')}
                      onClick={editor ? () => editor.open({ kind: 'openIn', lineCode: line.lineCode, parent: p }) : undefined}
                      data-line-open={p.positionId}
                    >
                      {t('actions.open')}
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    disabled={!editor}
                    title={editor ? undefined : t('actions.notYours')}
                    onClick={editor ? () => editor.open({ kind: 'attach', line: p }) : undefined}
                    data-line-attach={p.positionId}
                  >
                    {t('lines.attach')}
                  </Button>
                  <Button variant="outlined" disabled title={t('lines.coverNotYet')}>
                    {t('actions.cover')}
                  </Button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
