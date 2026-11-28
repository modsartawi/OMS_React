import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { withPpTab, type PpTab } from '@/core/promotion-performance-routes'
import { upliftQuery } from './api'
import { PP_TAB_PANELS, ppTabBuilt } from './tab-registry'
import { openTab, PP_TABS, tabClosed, type PpTabProps } from './tabs'

/** Each reading's colour (4447 decision 2, the mock's `--up` / `--post`): the open tab's underline and the panel's top
 * edge. Uplift is the chart teal (`--chart-1`), Against another run the post violet. */
const TAB_LOOK: Record<PpTab, { on: string; edge: string }> = {
  uplift: { on: 'border-chart-1', edge: 'border-t-chart-1' },
  runs: { on: 'border-post', edge: 'border-t-post' },
}

/**
 * The two readings as two coloured tabs (BackOffice spec 4504 "The page", tickets 4511 / 4513): Uplift and Against
 * another run, each with its one-line description. A tab that cannot be opened is greyed with its reason (a coupon, a
 * bank card discount or a web promotion has no uplift). The open tab is in the address (`rd`), so a link keeps it.
 */
export default function ReadingTabs(props: PpTabProps) {
  const { promotion, state, t } = props
  const [params, setParams] = useSearchParams()
  // 4516: the uplift reading the verdict tile shares (same query): a bonus buy it does not offer (basket-wide, no item
  // list, a promotion number) is greyed like a kind without one, once the answer is in.
  const uplift = useQuery(upliftQuery(promotion, state))
  const offered = uplift.data?.uplift?.offered !== false
  const open = openTab(state.tab, promotion.kind, ppTabBuilt, offered)
  const Panel = PP_TAB_PANELS[open]
  return (
    <section className="flex flex-col" data-pp-readings>
      <div role="tablist" aria-label={t('tabs.label')} className="flex flex-wrap border-b border-border/60">
        {PP_TABS.map((tab) => {
          const closed = tabClosed(tab, promotion.kind, ppTabBuilt, offered)
          const on = tab === open
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`pp-tab-${tab}`}
              aria-selected={on}
              aria-controls="pp-tab-panel"
              aria-disabled={closed !== null}
              title={closed === null ? undefined : t(`tabs.closed.${closed}`)}
              onClick={() => closed === null && !on && setParams(withPpTab(params, tab))}
              className={`-mb-px flex flex-col items-start border-b-[3px] px-4 py-2 text-start text-sm font-semibold ${
                on ? `${TAB_LOOK[tab].on} bg-card text-foreground` : 'border-transparent text-muted-foreground hover:text-foreground'
              } ${closed !== null ? 'cursor-not-allowed opacity-60' : ''}`}
              data-pp-tab={tab}
              data-pp-tab-closed={closed ?? ''}
            >
              {t(`tabs.${tab}`)}
              <span className="text-xs font-normal text-muted-foreground">
                {closed === null ? t(`tabs.${tab}Hint`) : t(`tabs.closed.${closed}`)}
              </span>
            </button>
          )
        })}
      </div>
      <div
        role="tabpanel"
        id="pp-tab-panel"
        aria-labelledby={`pp-tab-${open}`}
        className={`rounded-b-lg border border-t-[3px] border-border/60 bg-card p-4 ${TAB_LOOK[open].edge}`}
        data-pp-tab-panel={open}
      >
        {Panel ? <Panel {...props} /> : null}
      </div>
    </section>
  )
}
