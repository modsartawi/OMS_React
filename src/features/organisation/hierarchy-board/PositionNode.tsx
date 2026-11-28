import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import Pill from './Pill'
import { DeputyPills, HolderLine, LevelLabel } from './PositionBits'
import { useBoardActions } from './board-actions'
import { indentClass, type BoardNode } from './board-tree'
import { canDrop } from './drop-target'

export interface TreeProps {
  focusId: string | null
  /** The board's day (yyyy-MM-dd): which covers are current and which planned. */
  day: string
  onFocus: (positionId: string) => void
  /** Positions the search picked (a bar at the start edge). */
  hits?: ReadonlySet<string>
  /** Line marks (OPX / Pro line codes) drawn on an OPS position, by position id. */
  marks?: ReadonlyMap<string, readonly string[]>
}

/**
 * One tree row (ticket 1001): level, name, store count, holder or vacant/acting, deputies, "yours", line marks, then
 * its children. Indented with logical `ps-*` from `indentClass`, so the tree indents from the right under Arabic.
 */
export default function PositionNode({ node, ...props }: TreeProps & { node: BoardNode }) {
  const { focusId, day, onFocus, hits, marks } = props
  const { t, i18n } = useTranslation('hierarchy-board')
  const p = node.position
  const focused = focusId === p.positionId
  const hit = hits?.has(p.positionId) ?? false
  const lineMarks = marks?.get(p.positionId) ?? []
  const actions = useBoardActions()
  const [over, setOver] = useState(false)
  const accepts = !!actions?.drag && canDrop(actions.drag, { kind: 'node', node }, actions.readOnly)
  return (
    <li role="treeitem" aria-level={node.depth + 1} aria-selected={focused} aria-expanded={node.children.length ? true : undefined}>
      <div className={indentClass(node.depth)}>
        <div
          data-node={p.positionId}
          data-focused={focused ? 'true' : undefined}
          data-patch={node.isPatch || undefined}
          data-hit={hit || undefined}
          data-drop-target={accepts || undefined}
          data-drag-over={(accepts && over) || undefined}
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
                  const drag = actions!.drag
                  actions!.setDrag(null)
                  if (drag?.kind === 'stores') actions!.open({ kind: 'move', storeCodes: drag.storeCodes, patchId: p.positionId })
                }
              : undefined
          }
          className={`flex flex-col gap-0.5 rounded-md border-s-[3px] px-2 py-1 ${focused ? 'bg-primary-050' : ''} ${hit ? 'border-attention' : 'border-transparent'} ${accepts && over ? 'outline-2 outline-dashed outline-primary' : ''}`}
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-[11px] text-muted-foreground">
              <LevelLabel levelCode={p.levelCode} />
            </span>
            <Button
              variant="text"
              aria-current={focused ? 'true' : undefined}
              onClick={() => onFocus(p.positionId)}
              className="min-w-0 justify-start px-1 font-semibold text-foreground"
              data-focus={p.positionId}
            >
              <bdi className="truncate">{localizedName(p, i18n.language)}</bdi>
            </Button>
            <span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground" title={t('tree.storeCount', { count: fsi(p.storeCount) })}>
              <Ltr>{p.storeCount}</Ltr>
            </span>
            {p.yours && (
              <Pill tone="primary" data-yours={p.positionId}>
                {t('tree.yours')}
              </Pill>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <HolderLine position={p} />
            <DeputyPills position={p} day={day} />
            {lineMarks.map((m) => (
              <Pill key={m} tone="post" data-line-mark={m} title={t('lines.markTitle', { line: fsi(m) })}>
                <Ltr>{m}</Ltr>
              </Pill>
            ))}
          </div>
        </div>
      </div>
      {node.children.length > 0 && (
        <ul role="group" className="flex flex-col gap-0.5">
          {node.children.map((c) => (
            <PositionNode key={c.position.positionId} node={c} {...props} />
          ))}
        </ul>
      )}
    </li>
  )
}
