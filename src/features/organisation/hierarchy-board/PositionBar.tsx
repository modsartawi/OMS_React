import { History, ShieldCheck, UserMinus, Merge } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import { localizedName } from '@/core/util/localized-name'
import Pill from './Pill'
import { DeputyPills, HolderLine, LevelLabel } from './PositionBits'
import type { BoardNode } from './board-tree'
import { actionsFor, type BoardActionName } from './manager-mode'

export interface PositionBarProps {
  node: BoardNode
  /** The server's `board.readOnly`. */
  readOnly: boolean
  day: string
  /** The wired actions. An allowed action without a handler (its dialog is ticket 1002's) stays shown, disabled. */
  handlers: Partial<Record<BoardActionName, () => void>>
}

const ICON: Record<BoardActionName, ReactNode> = {
  cover: <ShieldCheck className="size-3.5" aria-hidden />,
  vacate: <UserMinus className="size-3.5" aria-hidden />,
  merge: <Merge className="size-3.5" aria-hidden />,
  history: <History className="size-3.5" aria-hidden />,
}

/**
 * The focused position's bar (ticket 1001): name, level, holder or vacant/acting, deputies, "yours", and the actions —
 * shown to everyone, enabled by `actionsFor` (a manager's are disabled, not hidden).
 */
export default function PositionBar({ node, readOnly, day, handlers }: PositionBarProps) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const p = node.position
  const actions = actionsFor(node, { readOnly, yours: p.yours }).filter((a) => a.shown)
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-card p-3" data-position-bar={p.positionId}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-sm font-semibold">
            <bdi>{localizedName(p, i18n.language)}</bdi>
          </h3>
          <span className="text-xs text-muted-foreground">
            <LevelLabel levelCode={p.levelCode} />
          </span>
          {p.yours && <Pill tone="primary">{t('tree.yours')}</Pill>}
        </div>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <HolderLine position={p} />
          <DeputyPills position={p} day={day} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1" data-read-only-actions={readOnly || undefined}>
        {actions.map(({ action, enabled }) => {
          const handler = handlers[action]
          const live = enabled && !!handler
          const reason = live ? undefined : enabled ? t('actions.coming') : t('actions.notYours')
          return (
            <Button key={action} variant="outlined" disabled={!live} title={reason} onClick={handler} data-action={action}>
              {ICON[action]}
              {t(`actions.${action}`)}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
