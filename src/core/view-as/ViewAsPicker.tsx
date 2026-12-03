import { useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Eye } from 'lucide-react'
import { useCandidates } from '@/core/analytics-audience/use-candidates'
import { canCurateAnalytics } from '@/core/analytics-access'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import Input from '@/core/ui/Input'
import { usePopoverDismiss } from '@/core/ui/use-popover-dismiss'
import { formatPair } from '@/core/util/bidi'
import Ltr from '@/core/ui/Ltr'
import { keepsViewAs, useViewAs, useViewedPerson } from './index'

const NO_SEED = { roles: [], users: [] }

/**
 * "View as…" (spec 4457 story 23, ticket 4561): a curator picks a person and the page (a board, a report, the copilot)
 * is shown as that person sees it. Offered to a holder of the curate grant (`GET Analytics/Access` `canCurate`), and
 * hidden while already viewing as (the bar then offers the way back).
 *
 * The people are the share dialog's (`GET Analytics/AudienceCandidates`, by name or employee id): analytics users only,
 * and asked as an author. ⚠ An organisation editor without the curate grant is allowed view-as by the server (4558) but
 * has no way in here: there is no people search open to them and no probe of their grant (noted on ticket 4561).
 *
 * Offered only on the pages view-as lives on (`keepsViewAs`, 4561 review F2): the copilot sheet opened over any other
 * page offers no picker, since that page would show the person's copilot beside the curator's own, writable screen.
 */
export default function ViewAsPicker() {
  const { t } = useTranslation('common')
  const canCurate = canCurateAnalytics(usePermissions())
  const viewing = useViewedPerson()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  usePopoverDismiss(open, box, () => setOpen(false))
  const onItsPage = keepsViewAs(useLocation().pathname)
  const candidates = useCandidates(NO_SEED, open && canCurate && onItsPage)
  if (!canCurate || viewing || !onItsPage) return null
  const users = candidates.data?.users ?? []
  return (
    <div ref={box} className="relative" data-view-as-picker>
      <Button variant="secondary" onClick={() => setOpen((o) => !o)} title={t('viewAs.openHint')} aria-expanded={open} data-view-as-open>
        <Eye className="size-3.5" aria-hidden />
        {t('viewAs.open')}
      </Button>
      {open && (
        <div className="absolute end-0 top-full z-30 mt-1 flex w-80 flex-col gap-2 rounded-md border border-border/60 bg-card p-3 shadow-lg" role="dialog" aria-label={t('viewAs.open')}>
          <p className="text-xs text-muted-foreground">{t('viewAs.openHint')}</p>
          <Input type="search" autoFocus placeholder={t('viewAs.search')} aria-label={t('viewAs.search')} onChange={(e) => candidates.setTyped(e.target.value)} />
          <p className="text-xs text-muted-foreground">{t('viewAs.searchHint')}</p>
          <ul className="flex max-h-64 flex-col overflow-y-auto" data-view-as-people>
            {candidates.failed ? (
              <li className="text-sm text-danger-800">{t('viewAs.failed')}</li>
            ) : users.length === 0 && !candidates.loading ? (
              <li className="text-sm text-muted-foreground">{t('viewAs.none')}</li>
            ) : (
              users.map((u) => (
                <li key={u.id}>
                  <Button
                    variant="ghost"
                    className="w-full justify-start"
                    onClick={() => {
                      useViewAs.getState().enter({ id: u.id, name: u.name || u.id, employeeId: u.employeeId })
                      setOpen(false)
                    }}
                    data-view-as-person={u.id}
                  >
                    <Ltr>{formatPair(u.employeeId || u.id, u.name)}</Ltr>
                  </Button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
