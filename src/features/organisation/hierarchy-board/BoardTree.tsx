import { useTranslation } from 'react-i18next'
import PositionNode, { type TreeProps } from './PositionNode'
import type { BoardNode } from './board-tree'

/** The Operations tree on the start side (ticket 1001): one `treeitem` per position, from `buildTree`. */
export default function BoardTree({ roots, ...props }: TreeProps & { roots: readonly BoardNode[] }) {
  const { t } = useTranslation('hierarchy-board')
  if (roots.length === 0) return <p className="p-3 text-sm text-muted-foreground">{t('tree.empty')}</p>
  return (
    <ul role="tree" aria-label={t('tree.title')} className="flex flex-col gap-0.5 text-sm" data-board-tree>
      {roots.map((n) => (
        <PositionNode key={n.position.positionId} node={n} {...props} />
      ))}
    </ul>
  )
}
