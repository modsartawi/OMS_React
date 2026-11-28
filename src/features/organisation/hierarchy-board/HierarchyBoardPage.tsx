import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import { canViewOrganisation } from '@/core/organisation/access'
import { boardQuery } from '@/core/organisation/board-query'
import type { OrgBoardStore } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { localToday } from '@/core/util/date-window'
import type { ChangeLogFilter } from './api'
import AsOfDate from './AsOfDate'
import BoardTree from './BoardTree'
import ChangeLogDialog from './ChangeLogDialog'
import LineView, { LineSwitcher } from './LineView'
import PositionBar from './PositionBar'
import ReadOnlyBanner from './ReadOnlyBanner'
import SearchBox from './SearchBox'
import SidePanel from './SidePanel'
import StoreCards from './StoreCards'
import StoreSheet from './StoreSheet'
import { buildTree, defaultFocus, findNode, flatten, placeOf, storesUnder } from './board-tree'
import { boardQueryFromParams, boardQueryToParams } from './board-url'
import { lineChoices, marksByOpsPosition, OPS_LINE } from './line-view'
import { linesQuery } from './queries'
import type { SearchItem } from './search'

/**
 * The hierarchy board (BackOffice spec 4456; oms 1001 read-only, 1002 actions): the Operations line on one day —
 * positions, holders, deputies and each patch's store cards — after prototype 4408's layout 1 (tree + cards).
 *
 * Behind `canViewOrganisation` (`Organisation:03` on the one permissions answer), failing closed. The board read is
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
  const { query, update } = useUrlQuery(boardQueryFromParams, boardQueryToParams)
  const today = localToday()
  const day = query.day && query.day !== today ? query.day : null
  const board = useQuery(boardQuery(day))
  const lines = useQuery(linesQuery(day))
  const [sheetStore, setSheetStore] = useState<OrgBoardStore | null>(null)
  const [logFilter, setLogFilter] = useState<ChangeLogFilter | null>(null)
  const [hits, setHits] = useState<{ positions: Set<string>; stores: Set<string> }>({ positions: new Set(), stores: new Set() })

  const roots = useMemo(() => buildTree(board.data?.positions ?? []), [board.data])
  const marks = useMemo(() => marksByOpsPosition(lines.data), [lines.data])
  const choices = lineChoices(lines.data)
  const focusId = findNode(roots, query.focus) ? query.focus : defaultFocus(roots)
  const focus = findNode(roots, focusId)
  const readOnly = board.data?.readOnly ?? true
  const boardDay = board.data?.day?.slice(0, 10) ?? day ?? today
  const hasYours = flatten(roots).some((n) => n.position.yours)
  const otherLine = query.line !== OPS_LINE ? lines.data?.lines.find((l) => l.lineCode === query.line) : undefined

  const setFocus = (positionId: string | null) => update((q) => ({ ...q, focus: positionId }))

  const pick = (item: SearchItem) => {
    if (item.storeCode) {
      const path = placeOf(roots, item.storeCode)
      if (path.length) setFocus(path[path.length - 1].position.positionId)
      const store = path.length ? path[path.length - 1].position.stores.find((s) => s.storeCode === item.storeCode) : undefined
      setHits({ positions: new Set(), stores: new Set([item.storeCode]) })
      if (store) setSheetStore(store)
    } else if (item.focus) {
      setFocus(item.focus)
      setHits({ positions: new Set([item.focus]), stores: new Set() })
    }
    update((q) => ({ ...q, line: OPS_LINE }))
  }

  return (
    <div className="flex min-h-0 flex-col gap-3" data-hierarchy-board="" data-read-only={readOnly || undefined}>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2" data-board-toolbar>
        <LineSwitcher choices={choices} value={query.line} onChange={(line) => update((q) => ({ ...q, line }))} />
        <SearchBox day={day} onPick={pick} />
        <span className="flex-1" />
        <AsOfDate day={day} today={today} onChange={(d) => update((q) => ({ ...q, day: d }))} />
        <Button variant="outlined" onClick={() => setLogFilter({})} data-open-change-log>
          <ScrollText className="size-3.5" aria-hidden />
          {t('log.title')}
        </Button>
      </div>

      {board.data && <ReadOnlyBanner readOnly={readOnly} hasYours={hasYours} futureDay={!readOnly && day ? day : null} />}

      {board.isError ? (
        <ErrorBanner title={t('tree.failed')} message={apiErrorMessage(board.error, t('tree.failed'))} className="p-3" />
      ) : board.data === undefined ? (
        <p className="text-sm text-muted-foreground">{t('panel.loading')}</p>
      ) : (
        <div className="grid min-h-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
          {otherLine ? (
            <LineView line={otherLine} />
          ) : (
            <div className="grid min-h-0 grid-cols-1 gap-3 rounded-lg border border-border bg-card md:grid-cols-[minmax(18rem,38%)_minmax(0,1fr)]">
              <div className="max-h-[70vh] overflow-auto border-b border-border p-2 md:border-e md:border-b-0">
                <BoardTree roots={roots} focusId={focusId} day={boardDay} onFocus={setFocus} hits={hits.positions} marks={marks} />
              </div>
              <div className="flex min-w-0 flex-col gap-2 p-2">
                {focus ? (
                  <>
                    <PositionBar
                      node={focus}
                      readOnly={readOnly}
                      day={boardDay}
                      handlers={{ history: () => setLogFilter({ positionId: focus.position.positionId }) }}
                    />
                    <p className="text-xs text-muted-foreground" data-focus-store-count>
                      {t('cards.count')} <Ltr>{storesUnder(focus).length}</Ltr>
                    </p>
                    <StoreCards stores={storesUnder(focus)} deputies={focus.position.deputies} day={boardDay} onOpen={setSheetStore} hits={hits.stores} />
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('tree.empty')}</p>
                )}
              </div>
            </div>
          )}
          <SidePanel readOnly={readOnly} day={day} boardDay={boardDay} onOpenStore={setSheetStore} />
        </div>
      )}

      {sheetStore && (
        <StoreSheet store={sheetStore} place={placeOf(roots, sheetStore.storeCode)} day={day} boardDay={boardDay} onClose={() => setSheetStore(null)} />
      )}
      {logFilter && <ChangeLogDialog filter={logFilter} onClose={() => setLogFilter(null)} />}
    </div>
  )
}
