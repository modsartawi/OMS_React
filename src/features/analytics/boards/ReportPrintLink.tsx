import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { buttonClass } from '@/core/ui/control-classes'
import { useViewedPerson } from '@/core/view-as'

/**
 * A report's Print (opens the print page in a new tab). Not offered while viewing as a named person (spec 4457, 4561
 * review F8): view-as is memory only, so the new tab is the curator's own page and would print the curator's figures
 * under a report the curator is looking at as someone else.
 */
export default function ReportPrintLink({ href }: { href: string }) {
  const { t } = useTranslation('boards')
  if (useViewedPerson()) return null
  return (
    <a href={href} target="_blank" rel="noreferrer" className={buttonClass('secondary')} data-report-print>
      <Printer className="size-3.5" aria-hidden />
      {t('report.print')}
    </a>
  )
}
