/**
 * A server sentence that carries both languages, English first (spec 4563): the half in the page's language. The
 * separator is the door's own — Tawuniya's support doors glue the halves with ` · `, Care Connect's with ` / ` — and is
 * matched only with whitespace before it, so a value such as `a/b` is never split. A sentence with no separator is shown
 * whole, and a blank half falls back to the other. Pure.
 */
export type SentenceLang = 'en' | 'ar'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function sentenceIn(sentence: string, lang: SentenceLang, separator = '·'): string {
  const text = (sentence ?? '').trim()
  const sep = new RegExp(`\\s+${escape(separator)}(?:\\s+|$)`).exec(text)
  if (!sep) return text
  const en = text.slice(0, sep.index).trim()
  const ar = text.slice(sep.index + sep[0].length).trim()
  return lang === 'ar' ? ar || en : en || ar
}
