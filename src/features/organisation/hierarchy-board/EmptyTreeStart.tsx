import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import { useBoardActions } from './board-actions'
import { OPS_LINE } from './line-view'

/**
 * Ticket 1041: the Operations tree is empty on the day. An editor starts it by opening the top position (a Director, no
 * parent); every other position then opens under one already on the board. A read-only board draws nothing here.
 */
export default function EmptyTreeStart() {
  const { t } = useTranslation('hierarchy-board')
  const actions = useBoardActions()
  if (!actions || actions.readOnly) return null
  return (
    <div className="flex flex-col items-start gap-1.5 p-1" data-empty-tree-start="">
      <p className="text-xs text-muted-foreground">{t('openTop.emptyHint')}</p>
      <Button variant="outlined" onClick={() => actions.open({ kind: 'openIn', lineCode: OPS_LINE, parent: null })} data-open-top={OPS_LINE}>
        <Plus className="size-3.5" aria-hidden />
        {t('openTop.ops')}
      </Button>
    </div>
  )
}
