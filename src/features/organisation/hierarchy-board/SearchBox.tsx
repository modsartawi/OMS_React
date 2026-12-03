import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { usePopoverDismiss } from '@/core/ui/use-popover-dismiss'
import type { LocalDate } from '@/core/util/date-window'
import { useDebounced } from '@/core/util/use-debounced'
import { searchQuery } from './queries'
import { groupResults, type SearchItem } from './search'

/** Characters before the search door is asked. */
const MIN_CHARS = 2

/**
 * The board's search (ticket 1001): a drop-down of the server's matches grouped stores / people / positions
 * (`groupResults`). Picking an item hands it to the page, which focuses its position or the store's patch.
 */
export default function SearchBox({ day, onPick }: { day: LocalDate | null; onPick: (item: SearchItem) => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  usePopoverDismiss(open, ref, () => setOpen(false))
  const q = useDebounced(text.trim(), 250)
  const search = useQuery({ ...searchQuery(q, day), enabled: q.length >= MIN_CHARS })
  const groups = search.data ? groupResults(search.data, i18n.language) : []

  const pick = (item: SearchItem) => {
    setOpen(false)
    onPick(item)
  }

  return (
    <div ref={ref} className="relative" data-board-search>
      <Input
        type="search"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder={t('search.placeholder')}
        aria-label={t('search.label')}
        wrapperClassName="w-72 max-w-full"
        data-board-search-input
      />
      {open && q.length >= MIN_CHARS && (
        <div className="absolute start-0 top-full z-20 mt-1 max-h-96 w-[24rem] max-w-[90vw] overflow-auto rounded-lg border border-border-strong bg-card p-1 shadow-lg" data-board-search-results>
          {search.isError ? (
            <p className="p-2 text-xs text-danger-800">
              <bdi>{apiErrorMessage(search.error, t('search.failed'))}</bdi>
            </p>
          ) : search.data === undefined ? (
            <p className="p-2 text-xs text-muted-foreground">{t('panel.loading')}</p>
          ) : groups.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">{t('search.none')}</p>
          ) : (
            groups.map((g) => (
              <section key={g.group} data-search-group={g.group}>
                <h4 className="px-2 pt-1.5 pb-0.5 text-[11px] font-semibold text-muted-foreground">{t(`search.group.${g.group}`)}</h4>
                <ul>
                  {g.items.map((item) => (
                    <li key={item.key}>
                      <Button variant="text" className="w-full justify-start text-foreground" onClick={() => pick(item)} data-search-item={`${item.kind}:${item.key}`}>
                        {item.code && (
                          <span className="font-mono text-muted-foreground">
                            <Ltr>{item.code}</Ltr>
                          </span>
                        )}
                        <bdi className="truncate">{item.label}</bdi>
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  )
}
