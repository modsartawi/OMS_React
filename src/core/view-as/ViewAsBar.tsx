import { useTranslation } from 'react-i18next'
import { Eye, LogOut } from 'lucide-react'
import Button from '@/core/ui/Button'
import { useViewAs, useViewedPerson } from './index'

/**
 * "Viewing as Fatima Al-Harbi — read only" (spec 4457 story 24, ticket 4561): the mark a page carries while a curator
 * views it as a named person, with the way back to their own view. Nothing at all when not viewing as. The person's
 * band is not repeated here: it stands under the page's title, as the server sent it for them. `compact`: the TV mark.
 */
export default function ViewAsBar({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('common')
  const person = useViewedPerson()
  const leave = useViewAs((s) => s.leave)
  if (!person) return null
  // A board on TV (4561 review F7): the wall screen still says whose figures these are, in one quiet line and with no
  // button (the curator leaves TV first, then view-as).
  if (compact) {
    return (
      <div role="status" aria-label={t('viewAs.label')} className="flex items-center gap-1.5 text-xs text-muted-foreground" data-view-as={person.id} data-view-as-compact>
        <Eye className="size-3.5 shrink-0" aria-hidden />
        <span>{t('viewAs.viewing')}</span>
        <bdi className="font-medium text-foreground">{person.name || person.id}</bdi>
        <span>{t('viewAs.readOnly')}</span>
      </div>
    )
  }
  return (
    <div
      role="status"
      aria-label={t('viewAs.label')}
      className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-attention-050 px-3 py-1.5 text-sm text-foreground"
      data-view-as={person.id}
    >
      <Eye className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="font-medium">{t('viewAs.viewing')}</span>
      <bdi className="font-semibold">{person.name || person.id}</bdi>
      <span className="text-muted-foreground">{t('viewAs.readOnly')}</span>
      <Button variant="secondary" className="ms-auto" onClick={leave} data-view-as-leave>
        <LogOut className="size-3.5" aria-hidden />
        {t('viewAs.leave')}
      </Button>
    </div>
  )
}
