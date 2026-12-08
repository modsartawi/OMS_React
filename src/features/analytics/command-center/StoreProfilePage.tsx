import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { homeHref, pickPeriod, targetHref, withPeriod } from '@/core/command-center-routes'
import type { HrefOf } from '@/core/findings/finding-card'
import type { CcStoreProfile } from '@/core/models/command-center'
import { canViewFieldVisits } from '@/core/field-visits/access'
import { usePermissions } from '@/core/permissions'
import { canRaiseSpecialRequests, canViewAllSpecialRequests } from '@/core/special-requests/access'
import Ltr from '@/core/ui/Ltr'
import { storeSectionView } from './profile-table'
import { formatRange } from '@/core/util/bidi'
import ExportButton from './ExportButton'
import type { CcT } from './lang'
import PageFrame from './PageFrame'
import PeriodPicker from './PeriodPicker'
import { periodKey } from './period-picker'
import ProfileSection from './ProfileSection'
import QueryState from './QueryState'
import { StoreDeadStockCard } from './DeadStockCards'
import { CcBand } from './reach'
import { storeRequestOf, type StoreProfileRequest } from './store-profile'
import { storeExportName, storeProfileApi, storeProfileQuery } from './store-profile-api'
import { StoreTransfersCard } from './TransferCards'

/**
 * A pharmacy's store profile (oms 948, BackOffice spec 4165 "The store profile"; BO 4177): one pharmacy for a period —
 * the rolling 4 weeks with the same weeks last year beside them by default, year-to-date, or dates. Opened from the
 * scorecard panel, a scorecard list or a link (`storeProfileHref`). In the command center's frame (`./PageFrame`), in
 * the home's language (`?lang=`, decisions §3). 1017: the shipped answer (`CommandCenterStoreProfile`) carries both
 * languages; the page picks its own and names the period in its own words. The sections are the server's, in its order;
 * the page computes no figure.
 */
export default function StoreProfilePage() {
  return (
    <PageFrame titleKey="storeProfile.title" subtitleKey="storeProfile.subtitle">
      {({ t }) => <Profile t={t} />}
    </PageFrame>
  )
}

function Profile({ t }: { t: CcT }) {
  const route = useParams()
  const [params, setParams] = useSearchParams()
  const request = storeRequestOf(route, params)
  const profile = useQuery(storeProfileQuery(request))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <PeriodPicker key={periodKey(request)} value={request} onChange={(next) => setParams(withPeriod(params, next))} t={t} />
        <ExportButton
          download={() => storeProfileApi.export(request)}
          fallbackName={storeExportName(request)}
          label={t('storeProfile.export')}
          failed={t('storeProfile.exportFailed')}
        />
      </div>
      <QueryState query={profile} loading={t('storeProfile.loading')} failed={t('storeProfile.loadFailed')} lang={request.lang}>
        {(data) => <ProfileBody profile={data} request={request} t={t} />}
      </QueryState>
    </div>
  )
}

/** The server's period kinds in the picker's words. */
const PERIOD_WORD: Record<string, 'rolling4' | 'ytd' | 'dates'> = { 'rolling-4-weeks': 'rolling4', 'year-to-date': 'ytd', dates: 'dates' }

function ProfileBody({ profile, request, t }: { profile: CcStoreProfile; request: StoreProfileRequest; t: CcT }) {
  const { lang } = request
  // A category opens its category profile narrowed to this pharmacy (unless the server names another narrowing); a
  // pharmacy its store profile; both over the period shown, in the page language.
  const hrefOf: HrefOf = (target) =>
    targetHref(target, { lang, store: 'profile', period: pickPeriod(request), scope: { kind: 'store', storeCode: profile.store } })
  const kind = PERIOD_WORD[profile.periodKind] ?? request.period
  // oms 1048: the special requests counts link to the list this reader may open (all requests, or the store's page).
  const permissions = usePermissions()
  const srReader = { viewAll: canViewAllSpecialRequests(permissions), raise: canRaiseSpecialRequests(permissions) }
  // oms 1062: the field visits card links to the pharmacy's field visits page for a reader of field visits.
  const fvReader = { fieldVisits: canViewFieldVisits(permissions) }
  return (
    <div className="flex flex-col gap-4" data-cc-store={profile.store}>
      <header className="flex flex-col gap-1">
        <nav className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-label={t('storeProfile.trail')}>
          <Link to={homeHref({ lang })} className="text-primary underline-offset-2 hover:underline">
            {t('title')}
          </Link>
        </nav>
        <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold tracking-tight">
          <Ltr>{profile.store}</Ltr>
          {profile.peerGroup && (
            <span className="text-sm font-normal text-muted-foreground">
              <bdi>{profile.peerGroup}</bdi>
            </span>
          )}
        </h2>
        <CcBand band={profile.band} lang={lang} />
        <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground" data-cc-period-shown={kind}>
          <span>{t(`period.${kind}`)}</span>
          <Ltr>{formatRange(profile.from, profile.to)}</Ltr>
          <span>{t('storeProfile.beside')}</span>
          <Ltr>{formatRange(profile.lastYearFrom, profile.lastYearTo)}</Ltr>
        </p>
      </header>
      <div className="grid gap-4 lg:grid-cols-2 lg:grid-flow-row-dense">
        {profile.sections.map((section) => (
          <ProfileSection key={section.key} section={storeSectionView(section, lang, t, srReader, fvReader, profile.store)} hrefOf={hrefOf} t={t} />
        ))}
        {/* oms 1040 (BO 4754): today's transfer proposals; not drawn with the transfers switch off. */}
        <StoreTransfersCard store={profile.store} t={t} />
        {/* oms 1052 (BO 4810): the pharmacy's dead stock; not drawn while its route is absent. */}
        <StoreDeadStockCard store={profile.store} t={t} />
      </div>
    </div>
  )
}
