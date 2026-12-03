import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { useBoardActions } from './board-actions'

/**
 * The selection tray (ticket 1002, prototype 4408): sticky under the cards, "N stores selected — drag any of them onto
 * a patch to move them all", Move to… (the keyboard path: the Move dialog picks the patch) and Clear. Hidden when
 * nothing is selected.
 */
export default function SelectionTray() {
  const { t } = useTranslation('hierarchy-board')
  const actions = useBoardActions()
  if (!actions || actions.readOnly || actions.selection.storeCodes.length === 0) return null
  const codes = actions.selection.storeCodes
  return (
    <div className="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-lg border border-primary-border bg-primary-050 p-2 text-sm text-primary-800" data-selection-tray={codes.length}>
      <span>
        {t('tray.selected')} <strong><Ltr>{codes.length}</Ltr></strong>
      </span>
      <span className="text-xs">{t('tray.hint')}</span>
      <span className="flex-1" />
      <Button variant="outlined" onClick={() => actions.open({ kind: 'move', storeCodes: codes, patchId: null })} data-tray-move="">
        {t('tray.moveTo')}
      </Button>
      <Button variant="text" onClick={() => actions.select({ type: 'clear' })} data-tray-clear="">
        {t('tray.clear')}
      </Button>
    </div>
  )
}
