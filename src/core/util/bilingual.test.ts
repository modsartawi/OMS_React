/**
 * Spec 4563 code review — a server sentence carries both languages glued by a separator (Care Connect ` / `, Tawuniya
 * ` · `); the page shows the half in its own language.
 */
import { describe, expect, it } from 'vitest'
import { sentenceIn } from './bilingual'

describe('a two-language server sentence', () => {
  it('splits at ` · ` by default (Tawuniya)', () => {
    const s = 'Invoice T1 completed at store P077: return the invoice at the store. · اكتملت الفاتورة T1 في الفرع P077: أرجِع الفاتورة في الفرع.'
    expect(sentenceIn(s, 'en')).toBe('Invoice T1 completed at store P077: return the invoice at the store.')
    expect(sentenceIn(s, 'ar')).toBe('اكتملت الفاتورة T1 في الفرع P077: أرجِع الفاتورة في الفرع.')
  })

  it('splits at ` / ` when told to (Care Connect)', () => {
    const s = 'No Bupa Care Connect order 1006358459. / لا يوجد طلب بوبا كير كونكت 1006358459.'
    expect(sentenceIn(s, 'en', '/')).toBe('No Bupa Care Connect order 1006358459.')
    expect(sentenceIn(s, 'ar', '/')).toBe('لا يوجد طلب بوبا كير كونكت 1006358459.')
    expect(sentenceIn("View is 'attention' or 'all'. / العرض 'attention' أو 'all'.", 'en', '/')).toBe("View is 'attention' or 'all'.")
  })

  it('a sentence with no separator is shown whole; a blank half falls back to the other', () => {
    expect(sentenceIn('Unexpected API error (HTTP 500)', 'ar', '/')).toBe('Unexpected API error (HTTP 500)')
    expect(sentenceIn('English only · ', 'ar')).toBe('English only')
    expect(sentenceIn('English only /', 'ar', '/')).toBe('English only')
    expect(sentenceIn('a/b path', 'ar', '/')).toBe('a/b path')
  })
})
