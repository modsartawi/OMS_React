import { useTranslation } from 'react-i18next'
import { canViewOrganisation } from '@/core/organisation/access'
import ScreenGate from '@/core/ui/ScreenGate'

/**
 * The hierarchy board (BackOffice spec 4456; oms 1001 read-only, 1002 actions): the Operations line on one day —
 * positions, holders, deputies and each patch's store cards.
 *
 * Behind `canViewOrganisation` (`Organisation:03` on the one permissions answer), failing closed. F's placeholder body;
 * 1001 replaces `Board` with the tree, the side panel and the store sheet. The board read is
 * `@/core/organisation/board-query` (shared with the duty page's store list).
 */
export default function HierarchyBoardPage() {
  const { t } = useTranslation('hierarchy-board')
  return (
    <ScreenGate can={canViewOrganisation} ns="hierarchy-board" title={t('title')} subtitle={t('subtitle')}>
      <Board />
    </ScreenGate>
  )
}

function Board() {
  const { t } = useTranslation('hierarchy-board')
  return (
    <section className="flex flex-col gap-3" data-hierarchy-board="">
      <h2 className="text-base font-semibold">{t('tree.title')}</h2>
    </section>
  )
}
