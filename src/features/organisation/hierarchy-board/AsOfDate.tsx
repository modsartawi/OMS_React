import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Input from '@/core/ui/Input'
import type { LocalDate } from '@/core/util/date-window'

/**
 * The toolbar's as-of date (ticket 1001): the board on that day, planned changes up to it applied (the server's
 * `Board?day=`). Any day other than today wears the "planned" (post) outline; Today goes back.
 */
export default function AsOfDate({ day, today, onChange }: { day: LocalDate | null; today: LocalDate; onChange: (day: LocalDate | null) => void }) {
  const { t } = useTranslation('hierarchy-board')
  const shown = day ?? today
  const other = shown !== today
  return (
    <div className="flex items-center gap-1.5" data-as-of={shown}>
      <label className="text-xs text-muted-foreground" htmlFor="hierarchy-board-as-of">
        {t('toolbar.asOf')}
      </label>
      <Input
        id="hierarchy-board-as-of"
        type="date"
        dir="ltr"
        value={shown}
        onChange={(e) => onChange(e.target.value && e.target.value !== today ? e.target.value : null)}
        className={other ? 'border-post ring-1 ring-post' : ''}
        data-as-of-input
      />
      <Button variant="outlined" disabled={!other} onClick={() => onChange(null)} data-as-of-today>
        {t('toolbar.today')}
      </Button>
    </div>
  )
}
