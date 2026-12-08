import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { categoryProfileHref, homeHref, pickPeriod, storeProfileHref, targetHref, withPeriod, withScope } from '@/core/command-center-routes'
import { categoryParts } from './category-view'
import type { HrefOf } from '@/core/findings/finding-card'
import type { CcCategoryProfile, CcScope } from '@/core/models/command-center'
import Ltr from '@/core/ui/Ltr'
import { formatRange } from '@/core/util/bidi'
import { categoryRequestOf, type CategoryProfileRequest } from './category-profile'
import { CategoryAvailability, CategoryClusterFit } from './ClusterFit'
import { CategorySellsNowhereCard } from './DeadStockCards'
import { categoryExportName, categoryProfileApi, categoryProfileQuery } from './category-profile-api'
import ExportButton from './ExportButton'
import type { CcT } from './lang'
import PageFrame from './PageFrame'
import PeriodPicker from './PeriodPicker'
import { periodKey } from './period-picker'
import PriceIndexSection from './PriceIndexSection'
import ProfileSection from './ProfileSection'
import QueryState from './QueryState'
import ScopeFilter from './ScopeFilter'
import ShoppersCard from './ShoppersCard'

/**
 * A category profile (oms 949, BackOffice spec 4165 "The category profile"; BO 4178 "a filter … and a period"): one
 * category at the top or the second level, for the chain, a region or one pharmacy, over a period. Opened from a
 * category name in the brief, from a store profile's category mix, or from a top-level profile's list of its
 * second-level categories (the same page one level down). In the command center's frame (`./PageFrame`), in the home's
 * language (`?lang=`, decisions §3). 1017: the shipped answer is typed and carries no words: the page lays its parts out
 * in the server's section order (`./category-view`) with its own words. The page computes no figure.
 */
export default function CategoryProfilePage() {
  return (
    <PageFrame titleKey="categoryProfile.title" subtitleKey="categoryProfile.subtitle">
      {({ t }) => <Profile t={t} />}
    </PageFrame>
  )
}

/** The filter remounts on a new narrowing, so its typed pharmacy code follows the URL. */
const scopeKey = (scope: CcScope): string =>
  scope.kind === 'region' ? `region:${scope.region}` : scope.kind === 'store' ? `store:${scope.storeCode}` : 'chain'

function Profile({ t }: { t: CcT }) {
  const route = useParams()
  const [params, setParams] = useSearchParams()
  const request = categoryRequestOf(route, params)
  const profile = useQuery(categoryProfileQuery(request))
  const period = pickPeriod(request)
  // No period named is the server's default, the last four weeks: the picker shows it as the rolling 4 weeks.
  const shown = period.period ? period : ({ period: 'rolling4' } as const)
  return (
    <div className="flex flex-col gap-4">
      <QueryState query={profile} loading={t('categoryProfile.loading')} failed={t('categoryProfile.loadFailed')} lang={request.lang}>
        {(data) => (
          <ProfileBody profile={data} request={request} t={t}>
            <div className="flex flex-wrap items-end gap-2">
              <ScopeFilter key={scopeKey(request.scope)} scope={request.scope} onChange={(next) => setParams(withScope(params, next))} t={t} />
              <PeriodPicker key={periodKey(shown)} value={shown} onChange={(next) => setParams(withPeriod(params, next))} t={t} />
            </div>
          </ProfileBody>
        )}
      </QueryState>
    </div>
  )
}

/** The narrowing in the page's words: the chain, a region's name, a pharmacy's code. */
const scopeLabel = (scope: CcScope, t: CcT): string =>
  scope.kind === 'region'
    ? t(`regions.name.${scope.region}`, { defaultValue: scope.region })
    : scope.kind === 'store'
      ? scope.storeCode
      : t('categoryProfile.scope.chain')

function ProfileBody({ profile, request, t, children }: { profile: CcCategoryProfile; request: CategoryProfileRequest; t: CcT; children: ReactNode }) {
  const { lang, scope } = request
  const period = pickPeriod(request)
  // On a profile a pharmacy opens its store profile (948); a category opens its own profile, narrowed as this page is;
  // both over the period shown, in the page language.
  const hrefOf: HrefOf = (target) => targetHref(target, { lang, store: 'profile', period, scope })
  const second = profile.level === 'second'
  // 1016: with a cluster-fit night held the server places the cluster and availability sections before "not available
  // yet" and drops availability from that list; the page follows its order.
  const parts = categoryParts(profile, t)
  return (
    <div className="flex flex-col gap-4" data-cc-category-level={profile.level}>
      <header className="flex flex-col gap-1">
        <nav className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-label={t('categoryProfile.trail')}>
          <Link to={homeHref({ lang })} className="text-primary underline-offset-2 hover:underline">
            {t('title')}
          </Link>
          {second && (
            <Link
              to={categoryProfileHref({ level: 'top', code: profile.category, scope, ...period, lang })}
              className="text-primary underline-offset-2 hover:underline"
              data-cc-parent
            >
              <bdi>{profile.category}</bdi>
            </Link>
          )}
        </nav>
        <h2 className="flex flex-wrap items-baseline gap-2 text-lg font-semibold tracking-tight">
          <bdi>{second ? profile.classB : profile.category}</bdi>
          {profile.isUnclassified && (
            <span className="text-xs font-medium text-muted-foreground" data-cc-unclassified>
              {t('categoryProfile.unclassified')}
            </span>
          )}
        </h2>
        <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
          <bdi data-cc-scope-label>{scopeLabel(scope, t)}</bdi>
          <span>
            {t(`period.${period.period ?? 'rolling4'}`)} <Ltr>{formatRange(profile.from, profile.to)}</Ltr>
          </span>
        </p>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-2">
        {children}
        <ExportButton
          download={() => categoryProfileApi.export(request)}
          fallbackName={categoryExportName(request)}
          label={t('categoryProfile.export')}
          failed={t('categoryProfile.exportFailed')}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {parts.map((part) =>
          part.kind === 'cluster-fit' ? (
            <CategoryClusterFit
              key="cluster-fit"
              fit={profile.clusterFit}
              lang={lang}
              t={t}
              storeHref={(storeCode) => storeProfileHref(storeCode, { lang, ...period })}
            />
          ) : part.kind === 'availability' ? (
            <CategoryAvailability key="availability" availability={profile.availability} lang={lang} t={t} />
          ) : part.kind === 'price-index' ? (
            profile.priceIndex && <PriceIndexSection key="price-index" priceIndex={profile.priceIndex} lang={lang} t={t} />
          ) : part.kind === 'shoppers' ? (
            profile.shoppers && <ShoppersCard key="shoppers" mix={profile.shoppers} lang={lang} t={t} />
          ) : (
            <ProfileSection key={part.table.key} section={part.table} hrefOf={hrefOf} t={t} />
          ),
        )}
        {/* oms 1052 (BO 4809): the category's items that sell nowhere, a sibling route; not drawn while it is absent. */}
        <CategorySellsNowhereCard category={profile.category} classB={second ? profile.classB : ''} t={t} />
      </div>
    </div>
  )
}
