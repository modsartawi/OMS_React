/**
 * The brief's pure half (oms 946; 1014 reads the shipped shape, BackOffice `CommandCenterHomeBrief`): which sections stand
 * open and which fold under "More in today's brief" — the server says which (`open`) and in what order — and a server
 * line as the shared finding card draws it. It computes no figure, colour or order.
 */
import type { CcAsk, CcBrief, CcHomeLine, CcLine, CcPart, CcSection, CcTarget } from '@/core/models/command-center'
import { sar } from './format'
import type { CcT } from './lang'

export interface BriefLayout {
  /** The headline, what changed overnight, the top risks and the top opportunities — as the server ordered them. */
  open: CcSection[]
  /** The four folded sections, each shown by its one-line summary. */
  folded: CcSection[]
}

export const briefLayout = (brief: CcBrief): BriefLayout => ({
  open: brief.sections.filter((s) => s.open),
  folded: brief.sections.filter((s) => !s.open),
})

/** Where a line's link goes: a pharmacy opens its scorecard, a category its top-level profile. */
export const linkTarget = (link: CcHomeLine['link']): CcTarget | null =>
  !link || !link.key
    ? null
    : link.type === 'pharmacy'
      ? { kind: 'store', storeCode: link.key }
      : link.type === 'category'
        ? { kind: 'category', level: 'top', code: link.key }
        : null

/**
 * The sentence in parts. The server sends one sentence and, beside it, what it links to: the words naming it (the
 * pharmacy code, the category name) become the link where the sentence carries them; a sentence that does not spell
 * them (a category named in the other script) is a link whole. The words are never changed.
 */
export function partsOf(text: string, link: CcHomeLine['link']): CcPart[] {
  const target = linkTarget(link)
  if (!target || !link) return [{ text }]
  const at = text.indexOf(link.key)
  if (at < 0) return [{ text, target }]
  return [{ text: text.slice(0, at) }, { text: link.key, target }, { text: text.slice(at + link.key.length) }].filter((p) => p.text)
}

/** The server's question for "Ask", with the finding it carries; none when the server wrote none. */
export const askOf = (line: CcHomeLine): CcAsk | undefined => (line.question ? { question: line.question, findingId: line.findingId } : undefined)

/** A server line as the shared finding card draws it (and the copilot draws it again, 950). */
export const lineView = (line: CcHomeLine, t: CcT): CcLine => ({
  findingId: line.findingId,
  parts: partsOf(line.text, line.link),
  money: sar(line.moneySar, t),
  ...(askOf(line) ? { ask: askOf(line) } : {}),
})
