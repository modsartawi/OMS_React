import { useTranslation } from 'react-i18next'
import type { ConsoleAnswer } from './wire'

/**
 * The till's audit timeline: pinned as layout B's end column from 1280 px, the **Audit** tab below (`./layout`).
 *
 * 🔌 **1014 plugs in here.** The 4696 door does not serve `audit` yet, so this slice holds the place with a sentence, in
 * both homes. 1014 reads `audit[]` (`PosAuditEvent` in `SequenceNumber` order) off the console answer and draws the
 * prototype's `AuditTimeline` — the 24-hour strip, the action filters, operator / supervisor / line / reason /
 * before → after / success — the same component in the column (`pinned`) and in the tab.
 */
export default function AuditTimeline(_: { c: ConsoleAnswer; pinned?: boolean }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <p className="text-xs text-muted-foreground" data-pos-audit="pending">
      {t('console.auditPending')}
    </p>
  )
}
