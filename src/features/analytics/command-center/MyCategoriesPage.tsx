import { Fragment, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { categoryProfileHref } from '@/core/command-center-routes'
import type { CcLang } from '@/core/models/command-center'
import type { CcCategoryManagerView, CcManagerCategory, CcPriceIndexLine } from '@/core/models/command-center-price-index'
import { usePermissions } from '@/core/permissions'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { canOpenClusterAlertList } from './access'
import { count, percent } from './format'
import type { CcT } from './lang'
import { categoryManagersQuery, myCategoriesQuery } from './my-categories-api'
import { clusterAlertsListHref, isSwitchedOff, managerChoices, managerOf, whoseWords, withManager } from './my-categories-view'
import PageFrame from './PageFrame'
import { IndexWithWords, WeekChange } from './PriceIndexSection'
import { inLang, lineState, priceAlertsHref } from './price-index-view'
import QueryState from './QueryState'

/**
 * "My categories" (oms 1046, BackOffice spec 4773, ticket 4776): a category manager's top-level categories, each with its
 * price index against every competitor (the paid index with its words, the change against last week, the coverage), its
 * open price alerts and — only when the route returns them — its open and overdue cluster alerts. A category opens its
 * profile; a count opens its list, for a reader who holds that list's grant.
 *
 * - **Whose page**: the reader's own by default; any reader of the page (it needs the command center's view grant) may
 *   choose another manager, or the categories no manager owns (`?manager=`).
 * - **Switched off** (`CommandCenter:PriceIndex`): the routes are absent and the page says so.
 * - Every "not known" figure says so in words, never 0. The index is one price for the kingdom.
 *
 * In the command center's frame (`./PageFrame`): behind the analytics view grant, in English or Arabic (`?lang=`).
 */
export default function MyCategoriesPage() {
  return (
    <PageFrame titleKey="myCategories.title" subtitleKey="myCategories.subtitle" lead={({ t }) => <AsOf t={t} />}>
      {({ lang, t }) => <Body lang={lang} t={t} />}
    </PageFrame>
  )
}

/** The price day under the title, once the page has answered (the body's own query: one request). */
function AsOf({ t }: { t: CcT }) {
  const [params] = useSearchParams()
  const page = useQuery(myCategoriesQuery(managerOf(params)))
  if (!page.data?.dataAsOf) return null
  return (
    <p className="text-xs font-medium text-foreground" data-cc-mc-as-of>
      {t('priceIndex.dataAsOf', { date: fsi(page.data.dataAsOf) })}
    </p>
  )
}

function Body({ lang, t }: { lang: CcLang; t: CcT }) {
  const [params, setParams] = useSearchParams()
  const manager = managerOf(params)
  const page = useQuery(myCategoriesQuery(manager))
  if (page.isError && isSwitchedOff(page.error))
    return (
      <p className="text-sm text-muted-foreground" role="status" data-cc-mc-off>
        {t('myCategories.switchedOff')}
      </p>
    )
  return (
    <div className="flex flex-col gap-4" data-cc-my-categories>
      <Picker manager={manager} onChange={(next) => setParams(withManager(params, next))} t={t} />
      <QueryState query={page} loading={t('myCategories.loading')} failed={t('myCategories.loadFailed')} lang={lang}>
        {(view) => <PageBody view={view} lang={lang} t={t} />}
      </QueryState>
    </div>
  )
}

/** The manager picker: me, each manager with their category count, and the categories no manager owns. */
function Picker({ manager, onChange, t }: { manager: string; onChange: (manager: string) => void; t: CcT }) {
  const list = useQuery(categoryManagersQuery())
  const choices = managerChoices(list.data, t)
  // A manager named in the URL that the list does not carry (yet) keeps its place, so the choice shown is the page shown.
  const shown = choices.some((c) => c.value === manager) ? choices : [...choices, { value: manager, label: fsi(manager) }]
  return (
    <Field label={t('myCategories.picker.label')} className="w-80 max-w-full">
      <Select value={manager} onChange={(e) => onChange(e.target.value)} data-cc-mc-picker="">
        {shown.map((choice) => (
          <option key={choice.value || 'me'} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </Select>
    </Field>
  )
}

function PageBody({ view, lang, t }: { view: CcCategoryManagerView; lang: CcLang; t: CcT }) {
  const permissions = usePermissions()
  const links = { priceAlerts: view.canOpenPriceRoom, clusterAlerts: canOpenClusterAlertList(permissions) }
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight" data-cc-mc-whose>
        {whoseWords(view, t)}
      </h2>
      {view.manager && view.manager.categoryManagers.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('myCategories.itemMasterNames', { names: fsi(view.manager.categoryManagers.join(', ')) })}
        </p>
      )}
      {!view.managersAvailable && <Note attr="managers">{t('myCategories.managersNotKnown')}</Note>}
      {view.priceIndexAvailable ? (
        <p className="text-xs text-muted-foreground">
          <bdi data-cc-price-basis>{inLang(view.basis, lang)}</bdi>
          {view.coverageLimit !== null && <> {t('priceIndex.coverageLimit', { limit: fsi(percent(view.coverageLimit, t)) })}</>}
        </p>
      ) : (
        <Note attr="price-index">
          <bdi>{inLang(view.priceIndexMessage, lang) || t('priceIndex.notAvailable')}</bdi>
        </Note>
      )}
      {!view.priceAlertsAvailable && <Note attr="price-alerts">{t('myCategories.priceAlertsNotAvailable')}</Note>}
      {view.categories.length === 0 ? (
        <Note attr="empty">{t(view.unowned ? 'myCategories.empty.none' : view.isMe ? 'myCategories.empty.me' : 'myCategories.empty.other')}</Note>
      ) : (
        <CategoryTable view={view} links={links} lang={lang} t={t} />
      )}
    </div>
  )
}

function Note({ attr, children }: { attr: string; children: ReactNode }) {
  return (
    <p className="text-sm text-muted-foreground" data-cc-mc-note={attr}>
      {children}
    </p>
  )
}

const CELL = 'px-2 py-1.5 align-top'
const FIGURE = `${CELL} text-end tabular-nums`

/**
 * One table: a category's name and its alert counts span its competitor rows. Hand-rolled, not AG Grid: the page switches
 * direction live and AG Grid reads it once at mount (as the profiles' tables).
 */
function CategoryTable({
  view,
  links,
  lang,
  t,
}: {
  view: CcCategoryManagerView
  links: { priceAlerts: boolean; clusterAlerts: boolean }
  lang: CcLang
  t: CcT
}) {
  const heads = ['category', 'competitor', 'paid', 'change', 'coverage', 'priceAlerts', ...(view.clusterAlertsShown ? ['clusterAlerts'] : [])]
  return (
    <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            {heads.map((key) => (
              <th
                key={key}
                scope="col"
                className={`px-2 py-1.5 font-medium ${key === 'category' || key === 'competitor' ? 'text-start' : 'text-end'}`}
                data-cc-mc-head={key}
              >
                {t(`myCategories.column.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.categories.map((category) => (
            <CategoryRows key={category.categoryCode} category={category} view={view} links={links} lang={lang} t={t} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CategoryRows({
  category,
  view,
  links,
  lang,
  t,
}: {
  category: CcManagerCategory
  view: CcCategoryManagerView
  links: { priceAlerts: boolean; clusterAlerts: boolean }
  lang: CcLang
  t: CcT
}) {
  const lines: (CcPriceIndexLine | null)[] = category.competitors.length > 0 ? category.competitors : [null]
  const span = lines.length
  return (
    <>
      {lines.map((line, i) => (
        <tr
          key={line?.competitor ?? 'none'}
          className={i === span - 1 ? 'border-b border-border/60 last:border-b-0' : ''}
          data-cc-mc-category={i === 0 ? category.categoryCode : undefined}
        >
          {i === 0 && (
            <th scope="rowgroup" rowSpan={span} className={`${CELL} text-start font-medium`}>
              <Link
                to={categoryProfileHref({ level: 'top', code: category.category, lang })}
                className="text-primary underline-offset-2 hover:underline"
                data-cc-mc-profile
              >
                <bdi>{category.category}</bdi>
              </Link>
            </th>
          )}
          {line ? (
            <Competitor line={line} lang={lang} t={t} />
          ) : (
            <td colSpan={4} className={`${CELL} text-muted-foreground`}>
              {inLang(view.priceIndexMessage, lang) ? <bdi>{inLang(view.priceIndexMessage, lang)}</bdi> : t('priceIndex.notAvailable')}
            </td>
          )}
          {i === 0 && (
            <Fragment>
              <td rowSpan={span} className={FIGURE} data-cc-mc-price-alerts="">
                <PriceAlerts category={category} link={links.priceAlerts} t={t} />
              </td>
              {view.clusterAlertsShown && (
                <td rowSpan={span} className={FIGURE} data-cc-mc-cluster-alerts="">
                  <ClusterAlerts counts={category.clusterAlerts} href={links.clusterAlerts ? clusterAlertsListHref({ isMe: view.isMe, lang }) : null} t={t} />
                </td>
              )}
            </Fragment>
          )}
        </tr>
      ))}
    </>
  )
}

/** One competitor's figures, or only the server's sentence when they are not shown (too few products, none matched). */
function Competitor({ line, lang, t }: { line: CcPriceIndexLine; lang: CcLang; t: CcT }) {
  const state = lineState(line)
  return (
    <>
      <td className={`${CELL} text-start`} data-cc-price-competitor={line.competitor}>
        <Ltr>{line.competitor}</Ltr>
      </td>
      {state === 'shown' ? (
        <>
          <td className={FIGURE}>
            <IndexWithWords share={line.paid} t={t} />
          </td>
          <WeekChange line={line} t={t} />
          <td className={FIGURE}>
            <Ltr>{percent(line.coverage, t)}</Ltr>
          </td>
        </>
      ) : (
        <td colSpan={3} className={`${CELL} text-muted-foreground`} data-cc-price-sentence={state}>
          <bdi>{inLang(line.message, lang) || t(`priceIndex.state.${state}`)}</bdi>
        </td>
      )}
    </>
  )
}

function PriceAlerts({ category, link, t }: { category: CcManagerCategory; link: boolean; t: CcT }) {
  if (!category.priceAlerts) return <span className="text-muted-foreground">{t('myCategories.notAvailable')}</span>
  const shown = <Ltr>{count(category.priceAlerts.open)}</Ltr>
  return link ? (
    <Link to={priceAlertsHref(category.categoryCode)} className="font-medium text-primary underline-offset-2 hover:underline" data-cc-mc-link="price-alerts">
      {shown}
    </Link>
  ) : (
    shown
  )
}

function ClusterAlerts({ counts, href, t }: { counts?: { open: number; overdue: number }; href: string | null; t: CcT }) {
  if (!counts) return <span className="text-muted-foreground">{t('myCategories.notAvailable')}</span>
  // Each count isolated; the words carry the order (`.claude/rules/bidi.md`).
  const words = t('myCategories.clusterCounts', { open: fsi(count(counts.open)), overdue: fsi(count(counts.overdue)) })
  return href ? (
    <Link to={href} className="font-medium text-primary underline-offset-2 hover:underline" data-cc-mc-link="cluster-alerts">
      {words}
    </Link>
  ) : (
    <span>{words}</span>
  )
}
