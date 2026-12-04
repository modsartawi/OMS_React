import { targetHref } from '@/core/command-center-routes'
import AskButton from '@/core/findings/AskButton'
import type { HrefOf } from '@/core/findings/finding-card'
import FindingCard from '@/core/findings/FindingCard'
import type { CcBrief, CcFilter, CcLang, CcSection } from '@/core/models/command-center'
import { fsi } from '@/core/util/bidi'
import { briefLayout, lineView } from './brief-view'
import type { CcT } from './lang'

/**
 * The morning brief (oms 946, BackOffice spec 4165 "The morning brief"; 1017 reads the shipped `CommandCenterHomeBrief`):
 * the sections the server marks `open` (the headline, what changed overnight, the top risks and the top opportunities)
 * stand open; the four others fold under "More in today's brief", each showing its one-line summary. The headline is the
 * server's paragraph (`brief.headline`: the model's words when kept, else the fixed sentence). Every line is drawn
 * through the shared finding card (`@/core/findings`), its sentence as the server wrote it and its SAR figure. The
 * pharmacy code or category name a line links to opens its scorecard on this page (947, `?store=`, under the map filter
 * the reader is on) or its category profile (949). A line with the server's written question carries "Ask" (950).
 * Titles, summaries and notes are the server's, in the asked language; the page adds only its own labels.
 */
export default function Brief({ brief, lang, filter, t }: { brief: CcBrief; lang: CcLang; filter?: CcFilter; t: CcT }) {
  const { open, folded } = briefLayout(brief)
  const hrefOf: HrefOf = (target) => targetHref(target, { lang, store: 'scorecard', filter })
  return (
    <div className="flex min-w-0 flex-col gap-3" data-cc-brief>
      {open.map((section) => (
        <section
          key={section.key}
          className="rounded-lg border border-border/60 bg-card p-4"
          data-cc-section={section.key}
          data-cc-folded="false"
        >
          <SectionHeader section={section} t={t} />
          <SectionBody section={section} headline={section.key === 'headline' ? brief.headline || section.summary : undefined} hrefOf={hrefOf} lang={lang} t={t} />
        </section>
      ))}
      {folded.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="pt-1 text-sm font-semibold tracking-tight">{t('brief.more')}</h2>
          {folded.map((section) => (
            <details
              key={section.key}
              className="rounded-lg border border-border/60 bg-card"
              data-cc-section={section.key}
              data-cc-folded="true"
            >
              <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-2 gap-y-1 p-3 text-sm">
                <span className="font-semibold">
                  <SectionTitle section={section} t={t} />
                </span>
                <span className="text-muted-foreground">
                  {section.state === 'not-available' ? t('brief.notAvailable') : <bdi>{section.summary}</bdi>}
                </span>
                {/* Spec story 10: a folded section states its own data-as-of day, closed and (the summary stays) opened. */}
                <DataAsOf date={section.dataAsOf} t={t} />
              </summary>
              <div className="px-3 pb-3">
                <SectionBody section={section} hrefOf={hrefOf} lang={lang} t={t} />
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}

function SectionHeader({ section, t }: { section: CcSection; t: CcT }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2">
      <h2 className="text-sm font-semibold tracking-tight">
        <SectionTitle section={section} t={t} />
      </h2>
      <DataAsOf date={section.dataAsOf} t={t} />
    </div>
  )
}

/** The server's title in the asked language; the page's own word for the key when the server sent none. */
function SectionTitle({ section, t }: { section: CcSection; t: CcT }) {
  return section.title ? <bdi>{section.title}</bdi> : <>{t(`brief.section.${section.key}`, { defaultValue: section.key })}</>
}

/** A section's own data-as-of day (spec 4165 story 10), when the server names one. */
function DataAsOf({ date, t }: { date: string | null | undefined; t: CcT }) {
  if (!date) return null
  return (
    <span className="text-xs text-muted-foreground" data-cc-section-as-of>
      {t('brief.dataAsOf', { date: fsi(date) })}
    </span>
  )
}

/**
 * A section's content: the headline paragraph, its lines and notes — or, not available (ticket 4174), its last good
 * night and the server's summary of why, and no line, note or figure.
 */
function SectionBody({ section, headline, hrefOf, lang, t }: { section: CcSection; headline?: string; hrefOf: HrefOf; lang: CcLang; t: CcT }) {
  if (section.state === 'not-available') {
    return (
      <div className="flex flex-col gap-1 text-sm" data-cc-not-available>
        <p className="font-medium">{t('brief.notAvailable')}</p>
        {section.lastGoodNight && <p className="text-xs text-muted-foreground">{t('brief.lastGood', { date: fsi(section.lastGoodNight) })}</p>}
        {section.summary && (
          <p className="text-xs text-muted-foreground">
            <bdi>{section.summary}</bdi>
          </p>
        )}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {headline && (
        <p className="text-base leading-snug" data-cc-headline>
          <bdi>{headline}</bdi>
        </p>
      )}
      {section.lines.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {section.lines.map((l) => lineView(l, t)).map((line) => (
            <li key={line.findingId}>
              <FindingCard
                line={line}
                hrefOf={hrefOf}
                action={<AskButton ask={line.ask} line={line} lang={lang} label={t('ask.button')} hint={t('ask.hint')} />}
              />
            </li>
          ))}
        </ol>
      ) : (
        !headline &&
        !section.notes?.length && <p className="text-sm text-muted-foreground">{t('brief.empty')}</p>
      )}
      {/* The server's sentences that are not lines (1016: the cluster-fit line in products and stock), as written. */}
      {section.notes && section.notes.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm text-muted-foreground" data-cc-notes>
          {section.notes.map((note, i) => (
            <li key={i}>
              <bdi>{note}</bdi>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
