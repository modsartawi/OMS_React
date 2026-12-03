import { ArrowUpFromLine, History, Merge, PencilLine, ShieldCheck, SquarePlus, UserMinus, XSquare } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import { localizedName } from '@/core/util/localized-name'
import Pill from './Pill'
import { DeputyPills, HolderLine, LevelLabel } from './PositionBits'
import { useBoardActions } from './board-actions'
import type { BoardNode } from './board-tree'
import { canDrop } from './drop-target'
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
  open: <SquarePlus className="size-3.5" aria-hidden />,
  rename: <PencilLine className="size-3.5" aria-hidden />,
  reparent: <ArrowUpFromLine className="size-3.5" aria-hidden />,
  close: <XSquare className="size-3.5" aria-hidden />,
  merge: <Merge className="size-3.5" aria-hidden />,
  history: <History className="size-3.5" aria-hidden />,
}

/**
 * The focused position's bar (ticket 1001): name, level, holder or vacant/acting, deputies, "yours", and the actions —
 * shown to everyone, enabled by `actionsFor` (a manager's are disabled, not hidden).
 *
 * Ticket 1002: the seat slot - the editor drags the holder chip to another seat, and drops a person here (vacant ->
 * Seat, filled -> Replace; `canDrop`).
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
        <SeatSlot node={node} />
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

/** The seat's drop slot (ticket 1002): shown to the editor only; the holder chip drags from here. */
function SeatSlot({ node }: { node: BoardNode }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const actions = useBoardActions()
  const [over, setOver] = useState(false)
  if (!actions || actions.readOnly) return null
  const p = node.position
  const accepts = !!actions.drag && canDrop(actions.drag, { kind: 'seat', position: p }, false)
  const holder = !p.vacant ? p.holder : null
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 rounded-md border border-dashed px-2 py-1 text-xs text-muted-foreground ${accepts && over ? 'border-primary bg-primary-050' : accepts ? 'border-primary' : 'border-border'}`}
      data-seat-slot={p.positionId}
      data-drop-target={accepts || undefined}
      onDragOver={
        accepts
          ? (e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (!over) setOver(true)
            }
          : undefined
      }
      onDragLeave={() => setOver(false)}
      onDrop={
        accepts
          ? (e) => {
              e.preventDefault()
              setOver(false)
              const drag = actions.drag
              actions.setDrag(null)
              if (drag?.kind === 'person') actions.open({ kind: 'seat', positionId: p.positionId, personId: drag.personId })
            }
          : undefined
      }
    >
      {holder && (
        <span
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('text/plain', holder.employeeNumber)
            actions.setDrag({ kind: 'person', personId: holder.personId })
          }}
          onDragEnd={() => actions.setDrag(null)}
          title={t('slot.holder')}
          className="cursor-grab rounded-full border border-border bg-card px-2 py-px font-medium text-foreground"
          data-drag-person={holder.personId}
        >
          <bdi>{localizedName(holder, i18n.language)}</bdi>
        </span>
      )}
      <span>{holder ? t('slot.replace') : t('slot.vacant')}</span>
    </div>
  )
}
