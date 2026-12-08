import { useEffect, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { dirOf } from '@/core/command-center-routes'
import { formatValue } from '@/core/charts/format'
import { apiErrorMessage } from '@/core/api'
import { CC_LANGS, type CcLang } from '@/core/models/command-center'
import type { PromotionFound, PromotionNote, PromotionReading } from '@/core/models/promotion-performance'
import { usePermissions } from '@/core/permissions'
import { foundHref, ppStateOf, withPpScope, type PpState } from '@/core/promotion-performance-routes'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatRange, fsi } from '@/core/util/bidi'
import { canOpenPromotionPerformance, promotionPerformanceLive } from './access'
import DrillDowns from './DrillDowns'
import LeaveBar from './LeaveBar'
import PeopleVerdict from './PeopleVerdict'
import PromotionBuyersSection from './PromotionBuyersSection'
import { readQuery, searchQuery, upliftQuery } from './api'
import { enterMatch, matchKey, MAX_SHOWN, openedOf, readAsOffered, readingRequestOf } from './find'
import { NS, usePpLang, type PpT } from './lang'
import BankPickList from './BankPickList'
import ReadingTabs from './ReadingTabs'
import { noUpliftReason, notesUnderTiles, upliftAsked, WARNING_KEYS } from './uplift'
import VerdictTile from './VerdictTile'

/**
 * The Promotion performance page (BackOffice spec 4504 "The page", ticket 4509; layout from the 4447 mock): one
 * promotion read in full. Above the fold, as 4447 decision 1 has it: the find box (a bonus buy number, a promotion number
 * or a name; its list of running and recent promotions folds away once one is open), the header, and the "Did it work?"
 * row of five tiles. A bonus buy that belongs to a promotion number gets the "Read as" switch (decision 4).
 *
 * The address names the state (`@/core/promotion-performance-routes`), the page language rides in `?lang=` and the page
 * root carries `dir`. Every figure is the server's (BO `PromotionReadingService`); the page divides nothing. Under the
 * tiles, the two readings as two coloured tabs (`./ReadingTabs`: Uplift 4511, Against another run 4513). 4511: the verdict
 * tile beside the five reads the Uplift tab's baseline (one baseline for the whole page), and the uplift's warnings sit
 * once, under the tiles. 4517: the leaving actions under the header (`./LeaveBar`) and the drill-downs under the readings
 * (`./DrillDowns`).
 *
 * Hidden until the rollout (4519): without the build switch the route is the app's not-found (`./access`).
 */
export default function PromotionPerformancePage() {
  const pp = usePpLang()
  const permissions = usePermissions()
  const { lang, t, setLang } = pp
  if (!promotionPerformanceLive()) return <Navigate to="/" replace />
  return (
    <div dir={dirOf(lang)} lang={lang} className="h-full" data-pp-page>
      <ScreenGate can={canOpenPromotionPerformance} ns={NS} t={t} title={t('title')} subtitle={t('subtitle')}>
        <div className="flex flex-col gap-4">
          {/* The gate draws the title and subtitle; the language switch stands at the end, as on the command center. */}
          <div className="flex flex-wrap items-start justify-end gap-2">
            <div className="flex items-center gap-1" role="group" aria-label={t('lang.label')}>
              {CC_LANGS.map((option) => (
                <Chip key={option} on={option === lang} lang={option} onClick={() => setLang(option)} data-pp-lang={option}>
                  {t(`lang.${option}`)}
                </Chip>
              ))}
            </div>
          </div>
          {permissions.settled && <Body lang={lang} t={t} />}
        </div>
      </ScreenGate>
    </div>
  )
}

function Body({ lang, t }: { lang: CcLang; t: PpT }) {
  const [params] = useSearchParams()
  const state = ppStateOf(params)
  const opened = Boolean(state.bonusBuy || state.number)
  return (
    <>
      <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-4" data-pp-find>
        <FindBox lang={lang} t={t} />
        <details open={!opened} data-pp-recent>
          <summary className="cursor-pointer text-sm text-muted-foreground">{t('recent.title')}</summary>
          <RecentList lang={lang} t={t} />
        </details>
        <BankPickList lang={lang} t={t} />
      </section>
      {opened && <Opened state={state} lang={lang} t={t} />}
    </>
  )
}

/** The words a match is labelled with: its kind, its key, its name, its dates and whether it runs. */
function MatchRow({ found, lang, t }: { found: PromotionFound; lang: CcLang; t: PpT }) {
  return (
    <>
      <span className="shrink-0">
        <StatusBadge sev="mute">{t(`kind.${kindKey(found)}`)}</StatusBadge>
      </span>
      <span className="shrink-0 font-medium">
        <Ltr>{found.key}</Ltr>
      </span>
      {found.code && (
        <span className="shrink-0 text-xs" data-pp-match-code={found.code}>
          {t('find.code')} <Ltr>{found.code}</Ltr>
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">
        <bdi>{found.name || typeName(found, lang)}</bdi>
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        <Ltr>{formatRange(found.validFrom, found.validTo)}</Ltr>
      </span>
      <RunBadge running={found.running} t={t} />
    </>
  )
}

const kindKey = (found: PromotionFound): string => (found.scope === 'promotion_number' ? 'promotion_number' : found.kind)
const typeName = (found: { typeEn: string | null; typeAr: string | null }, lang: CcLang): string =>
  (lang === 'ar' ? found.typeAr : found.typeEn) ?? ''
const ruleOf = (found: { ruleLabelEn: string | null; ruleLabelAr: string | null }, lang: CcLang): string =>
  (lang === 'ar' ? found.ruleLabelAr : found.ruleLabelEn) ?? ''

function RunBadge({ running, t, children }: { running: boolean; t: PpT; children?: ReactNode }) {
  return (
    <span className="shrink-0" data-pp-running={running ? 'yes' : 'no'}>
      <StatusBadge sev={running ? 'go' : 'mute'}>
        {running ? t('status.running') : t('status.ended')}
        {children}
      </StatusBadge>
    </span>
  )
}

/** One box for a bonus buy number, a promotion number or a name; its matches drop below it, Enter opens the first. */
function FindBox({ lang, t }: { lang: CcLang; t: PpT }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setAsked(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text])
  const search = useQuery({ ...searchQuery(asked), enabled: asked.length > 0 })
  const open = (found: PromotionFound) => {
    setText('')
    setAsked('')
    void navigate(foundHref(found, lang))
  }
  return (
    <div className="relative flex flex-col gap-1">
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          // the text as typed now, never the debounced list's (it can still be an older text's)
          void enterMatch(text, (q) => client.fetchQuery(searchQuery(q))).then((first) => first && open(first))
        }}
        placeholder={t('find.placeholder')}
        aria-label={t('find.label')}
        wrapperClassName="w-full"
        data-pp-find-input
      />
      {asked.length > 0 && (
        <div className="flex flex-col rounded-md border border-border/60 bg-popover text-sm shadow-sm" role="listbox" data-pp-matches>
          {search.isPending ? (
            <p className="px-3 py-2 text-muted-foreground" role="status">
              {t('find.searching')}
            </p>
          ) : search.isError ? (
            <ErrorBanner message={apiErrorMessage(search.error, t('find.failed'))} />
          ) : search.data.matches.length === 0 ? (
            <p className="px-3 py-2 text-muted-foreground">{t('find.none')}</p>
          ) : (
            search.data.matches.slice(0, MAX_SHOWN).map((found) => (
              <button
                key={matchKey(found)}
                type="button"
                role="option"
                aria-selected={false}
                className="flex items-center gap-2 px-3 py-2 text-start hover:bg-muted"
                onClick={() => open(found)}
                data-pp-match={found.key}
              >
                <MatchRow found={found} lang={lang} t={t} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

/** The running and recent promotions (the search with no text), each opening its page. */
function RecentList({ lang, t }: { lang: CcLang; t: PpT }) {
  const recent = useQuery(searchQuery(''))
  if (recent.isPending)
    return (
      <p className="py-2 text-sm text-muted-foreground" role="status">
        {t('recent.loading')}
      </p>
    )
  if (recent.isError) return <ErrorBanner message={apiErrorMessage(recent.error, t('recent.failed'))} />
  if (recent.data.matches.length === 0) return <p className="py-2 text-sm text-muted-foreground">{t('recent.none')}</p>
  return (
    <div className="overflow-x-auto pt-2">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            {(['kind', 'number', 'name', 'type', 'rule', 'dates', 'status'] as const).map((column) => (
              <th key={column} scope="col" className="px-2 py-1.5 text-start font-medium">
                {t(`recent.column.${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {recent.data.matches.map((found) => (
            <tr key={matchKey(found)} className="border-b border-border/40 last:border-b-0" data-pp-recent-row={found.key}>
              <td className="px-2 py-1.5">
                <StatusBadge sev="mute">{t(`kind.${kindKey(found)}`)}</StatusBadge>
              </td>
              <td className="px-2 py-1.5">
                <Link to={foundHref(found, lang)} className="font-medium text-primary underline-offset-2 hover:underline">
                  <Ltr>{found.key}</Ltr>
                </Link>
              </td>
              <td className="px-2 py-1.5">
                <bdi>{found.name}</bdi>
              </td>
              <td className="px-2 py-1.5">
                <bdi>{typeName(found, lang)}</bdi>
              </td>
              <td className="px-2 py-1.5">
                <Ltr>{ruleOf(found, lang)}</Ltr>
              </td>
              <td className="px-2 py-1.5 text-xs">
                <Ltr>{formatRange(found.validFrom, found.validTo)}</Ltr>
              </td>
              <td className="px-2 py-1.5">
                <RunBadge running={found.running} t={t} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The promotion the address names: found through the search (its dates), then read. */
function Opened({ state, lang, t }: { state: PpState; lang: CcLang; t: PpT }) {
  const key = state.scope === 'promotion_number' ? state.number! : state.bonusBuy!
  const found = useQuery(searchQuery(key))
  if (found.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('opened.finding')}
      </p>
    )
  if (found.isError) return <ErrorBanner message={apiErrorMessage(found.error, t('opened.findFailed'))} />
  const promotion = openedOf(state, found.data)
  if (!promotion)
    return (
      <p className="rounded-lg border border-border/60 bg-card p-4 text-sm" data-pp-not-found>
        {t('opened.notFound', { key: fsi(key) })}
      </p>
    )
  return <Reading promotion={promotion} state={state} lang={lang} t={t} />
}

function Reading({ promotion, state, lang, t }: { promotion: PromotionFound; state: PpState; lang: CcLang; t: PpT }) {
  // 4516: a coupon's code from the address rides along, so the coupon block comes back with it expanded.
  const reading = useQuery(readQuery(readingRequestOf(promotion, state.code)))
  // 4511: the uplift on the address's baseline, shared (same query) with the Uplift tab.
  const uplift = useQuery(upliftQuery(promotion, state))
  return (
    <>
      <Header promotion={promotion} reading={reading.data} state={state} lang={lang} t={t} />
      <LeaveBar promotion={promotion} state={state} lang={lang} t={t} />
      {reading.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('reading.loading')}
        </p>
      ) : reading.isError ? (
        <ErrorBanner message={apiErrorMessage(reading.error, t('reading.failed'))} />
      ) : (
        <>
          <DidItWork reading={reading.data} uplift={upliftAsked(promotion) ? uplift : undefined} lang={lang} t={t} />
          {/* oms 1056: the people's verdict (keep, drop or review), a record beside the figures. */}
          <PeopleVerdict promotion={promotion} state={state} reading={reading.data} lang={lang} t={t} />
          {/* oms 1058: who the promotion brought in and who came back; absent when the read carries no buyers section. */}
          <PromotionBuyersSection buyers={reading.data.buyers} lang={lang} t={t} />
          <ReadingTabs promotion={promotion} state={state} lang={lang} t={t} shownNotes={shownUnder(reading.data, upliftAsked(promotion) ? uplift.data : undefined)} />
          <DrillDowns promotion={promotion} state={state} summary={reading.data} lang={lang} t={t} />
        </>
      )}
    </>
  )
}

function Fact({ label, children, k }: { label: string; children: ReactNode; k: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-pp-fact={k}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{children}</span>
    </div>
  )
}

/** The header (4447 decision 1): what it is, its dates, running "to date: day N of M" or ended, and "Read as". */
function Header({
  promotion,
  reading,
  state,
  lang,
  t,
}: {
  promotion: PromotionFound
  reading: PromotionReading | undefined
  state: PpState
  lang: CcLang
  t: PpT
}) {
  const [params, setParams] = useSearchParams()
  const h = reading?.header
  const byNumber = promotion.scope === 'promotion_number'
  // The reading's header (its measured type over the sales, the master's when no sale) once it is in; the match's before.
  const type = h?.type ? (h.type === 'mixed' ? mixedText(h.types, lang, t) : typeName(h, lang)) : typeName(promotion, lang)
  const rule = h ? ruleOf(h, lang) : ruleOf(promotion, lang)
  const running = h ? h.running : promotion.running
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-pp-header data-pp-scope={promotion.scope}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge sev="mute">{t(`kind.${kindKey(promotion)}`)}</StatusBadge>
        <span className="text-muted-foreground">
          <Ltr>{promotion.key}</Ltr>
        </span>
        {running && h && h.daysTotal > 0 ? (
          <span className="shrink-0" data-pp-running="yes">
            <StatusBadge sev="go">{t('status.runningDay', { day: fsi(h.dayOfRun), of: fsi(h.daysTotal) })}</StatusBadge>
          </span>
        ) : (
          <RunBadge running={running} t={t} />
        )}
      </div>
      <h2 className="text-xl font-semibold tracking-tight" data-pp-name>
        {byNumber && !promotion.name ? (
          t('header.numberTitle', { number: fsi(promotion.key) })
        ) : (
          <bdi>{promotion.name}</bdi>
        )}
      </h2>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        <Fact k="type" label={t('header.type')}>
          <bdi>{type || t('header.none')}</bdi>
        </Fact>
        <Fact k="rule" label={t('header.rule')}>
          {rule ? <Ltr>{rule}</Ltr> : t('header.none')}
        </Fact>
        <Fact k="band" label={t('header.band')}>
          {h?.depthBand ? (
            <>
              <Ltr>{`${h.depthBand} %`}</Ltr>{' '}
              <span className="text-xs text-muted-foreground">
                <Ltr>{formatValue(reading?.summary.discountDepth, 'share', lang)}</Ltr>
              </span>
            </>
          ) : (
            t('header.noBand')
          )}
        </Fact>
        <Fact k="dates" label={t('header.dates')}>
          <span className="whitespace-nowrap">
            <Ltr>{formatRange(promotion.validFrom, promotion.validTo)}</Ltr>
          </span>
        </Fact>
        <Fact k="items" label={t('header.items')}>
          {h?.coveredItems != null ? <Ltr>{formatValue(h.coveredItems, 'count', lang)}</Ltr> : t('header.itemsLater')}
        </Fact>
        <Fact k="stores" label={t('header.stores')}>
          {reading ? <Ltr>{formatValue(reading.summary.stores, 'count', lang)}</Ltr> : t('none')}
        </Fact>
        {/* 4516: a coupon's shape (BO 4514's block); a bank card campaign's bank and channels (the bank campaign list). */}
        {promotion.kind === 'coupon' && (
          <Fact k="shape" label={t('header.shape')}>
            {reading?.coupon ? t(`codes.shape.${reading.coupon.shape}`) : t('header.none')}
          </Fact>
        )}
        {promotion.kind === 'bank_card' && (
          <>
            <Fact k="bank" label={t('header.bank')}>
              <bdi>{promotion.bank || t('header.none')}</bdi>
            </Fact>
            <Fact k="channels" label={t('header.channels')}>
              {promotion.channels ? t(`bank.channels.${promotion.channels}`) : t('header.none')}
            </Fact>
          </>
        )}
      </div>
      {readAsOffered(state) && (
        <div className="flex flex-wrap items-center gap-2 text-sm" data-pp-read-as>
          <span className="text-muted-foreground">{t('readAs.label')}</span>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('readAs.label')}>
            <Chip on={state.scope === 'this'} onClick={() => setParams(withPpScope(params, 'this'))} data-pp-scope-option="this">
              {t('readAs.this')} <Ltr>{state.bonusBuy}</Ltr>
            </Chip>
            <Chip
              on={state.scope === 'promotion_number'}
              onClick={() => setParams(withPpScope(params, 'promotion_number'))}
              data-pp-scope-option="promotion_number"
            >
              {t('readAs.number')} <Ltr>{state.number}</Ltr>
            </Chip>
          </div>
        </div>
      )}
      {!byNumber && promotion.promotionNumber && (
        <p className="text-xs text-muted-foreground" data-pp-part-of>
          {t('header.partOf', { number: fsi(promotion.promotionNumber) })}
        </p>
      )}
    </section>
  )
}

/** "Mixed (Buy X get Y free 60 %, Percent off 40 %)": each type with its share of the sales. */
function mixedText(types: PromotionReading['header']['types'], lang: CcLang, t: PpT): string {
  const shares = types.map((x) => `${lang === 'ar' ? x.ar : x.en} ${fsi(formatValue(x.share, 'share', lang))}`).join(lang === 'ar' ? '، ' : ', ')
  return shares ? t('header.mixed', { shares }) : t('header.mixedNone')
}

function Tile({ k, label, value, sub }: { k: string; label: string; value: string; sub: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 bg-card p-3" data-pp-tile={k}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tracking-tight">
        <Ltr>{value}</Ltr>
      </span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  )
}

/** The notes the page says above the tabs (under the tiles, and the verdict tile's reason): a panel never repeats them. */
const shownUnder = (summary: PromotionReading, uplift: PromotionReading | undefined): string[] => {
  const reason = noUpliftReason(summary, uplift)
  return [...notesUnderTiles(summary, uplift).map((n) => n.key), ...(reason ? [reason.key] : [])]
}

/**
 * "Did it work?" (4447 decision 1): the five tiles, the verdict tile beside them (4511), the days read and the notes once,
 * under them - the summary's, then the uplift's warnings for the picked baseline (given, never adjusted for).
 */
function DidItWork({
  reading,
  uplift,
  lang,
  t,
}: {
  reading: PromotionReading
  uplift: UseQueryResult<PromotionReading> | undefined
  lang: CcLang
  t: PpT
}) {
  const s = reading.summary
  const sar = (v: number | null) => (v === null ? t('none') : formatValue(v, 'SAR', lang))
  // Latin digits in every language, as the charts draw them (`@/core/charts/format`); a rate keeps one decimal.
  const num = (v: number | null, digits = 0) =>
    v === null ? t('none') : new Intl.NumberFormat(`${lang}-u-nu-latn`, { maximumFractionDigits: digits }).format(v)
  const perStore = (value: string) => t('tiles.perStorePerDay', { value: fsi(value) })
  const notes = notesUnderTiles(reading, uplift?.data)
  return (
    <section className="flex flex-col gap-2" data-pp-did-it-work>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold">{t('tiles.title')}</h2>
        <span className="text-xs text-muted-foreground">
          <Ltr>{formatRange(reading.from, reading.to)}</Ltr> {t('tiles.daysRun', { days: fsi(reading.daysRun) })} {t('tiles.basis')}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Tile k="sales" label={t('tiles.sales')} value={sar(s.salesPerDay)} sub={perStore(sar(s.salesPerStorePerDay))} />
        <Tile k="units" label={t('tiles.units')} value={num(s.unitsPerDay, 1)} sub={perStore(num(s.unitsPerStorePerDay, 1))} />
        <Tile k="invoices" label={t('tiles.invoices')} value={num(s.invoices)} sub={t('tiles.perDay', { value: fsi(num(s.invoicesPerDay, 1)) })} />
        <Tile k="discount" label={t('tiles.discount')} value={sar(s.discountPerDay)} sub={perStore(sar(s.discountPerStorePerDay))} />
        <Tile
          k="depth"
          label={t('tiles.depth')}
          value={s.discountDepth === null ? t('none') : formatValue(s.discountDepth, 'share', lang)}
          sub={t('tiles.perInvoice', { value: fsi(sar(s.discountPerInvoice)) })}
        />
        <VerdictTile uplift={uplift} reason={noUpliftReason(reading, uplift?.data)} lang={lang} t={t} />
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground" data-pp-notes>
          {notes.map((note) => (
            <Note key={note.key} note={note} lang={lang} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** A note under the tiles; an uplift warning stands out (4447 mock), the rest are plain lines. */
function Note({ note, lang }: { note: PromotionNote; lang: CcLang }) {
  const warning = WARNING_KEYS.includes(note.key)
  return (
    <li
      className={warning ? 'rounded-md border border-attention-border bg-attention-050 px-2.5 py-1 text-attention-800' : undefined}
      data-pp-warning={warning ? '' : undefined}
      data-pp-note={note.key}
    >
      {warning && <AlertTriangle aria-hidden="true" className="me-1 inline size-3.5 align-[-2px]" />}
      <bdi>{lang === 'ar' ? note.ar : note.en}</bdi>
    </li>
  )
}
