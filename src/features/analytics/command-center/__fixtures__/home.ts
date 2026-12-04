/**
 * Test-only: one home answer per language, in the shape the shipped server sends (`GET CommandCenter/Home?language=`,
 * BackOffice `CommandCenterHome` / `CommandCenterHomeBrief` / `CommandCenterHomeSection` / `CommandCenterHomeLine`;
 * camelCase, raw numbers). The brief's words differ by language because the server writes them. Later tickets' tests
 * (947-950, 1013) reuse it.
 */
import type { CcHomeLine, CcLang, CcSection, CommandCenterHome } from '@/core/models/command-center'

const words = {
  en: {
    titles: [
      'Headline',
      'What changed overnight',
      'Top risks',
      'Top opportunities',
      'Slipped and improved',
      'Products and stock',
      'Categories',
      'Omni-channel pulse',
    ],
    headline: 'Yesterday the chain sold SAR 12,400,000 from 182,340 receipts, above its 4-week pace; P210 slipped against its peers.',
    fixedHeadline: "Yesterday's sales SAR 12,400,000; receipts 182,340; 4-week basket SAR 68.10; orders 9,812.",
    changed: 'P166 is newly flagged: sales growth is 9 points under its peers.',
    changedCat: 'Skin care moved share by 0.6 points.',
    risks: 'P031 holds SAR 840,000 of dead stock at cost.',
    opp: 'P402 can rebalance SAR 220,000 of stock to its region.',
    slipped: '3 pharmacies slipped, 2 improved.',
    products: 'Not available this morning: the product-health run failed. Last good brief: 2026-11-19.',
    categories: '2 categories moved share by 0.4 points or more.',
    omni: 'Delivery orders rose 6% on last week.',
    question: (id: string) => `Explain finding ${id}: why is it flagged?`,
  },
  ar: {
    titles: ['العنوان', 'ما تغيّر خلال الليل', 'أهم المخاطر', 'أهم الفرص', 'ما تراجع وما تحسّن', 'الأصناف والمخزون', 'الفئات', 'نبض القنوات'],
    headline: 'باعت السلسلة أمس 12,400,000 ريال من 182,340 فاتورة فوق وتيرتها لأربعة أسابيع؛ تراجعت P210 أمام نظيراتها.',
    fixedHeadline: 'مبيعات الأمس 12,400,000 ريال؛ الفواتير 182,340؛ سلة 4 أسابيع 68.10 ريال؛ الطلبات 9,812.',
    changed: 'P166 أُشّرت حديثًا: نمو المبيعات أقل من نظيراتها بـ 9 نقاط.',
    changedCat: 'تغيّرت حصة Skin care بـ 0.6 نقطة.',
    risks: 'لدى P031 مخزون راكد بقيمة 840,000 ريال بالتكلفة.',
    opp: 'يمكن لـ P402 إعادة توزيع مخزون بقيمة 220,000 ريال في منطقتها.',
    slipped: 'تراجعت 3 صيدليات وتحسنت 2.',
    products: 'غير متاح هذا الصباح: فشل تشغيل صحة الأصناف. آخر موجز سليم: 2026-11-19.',
    categories: 'تغيرت حصة فئتين بـ 0.4 نقطة أو أكثر.',
    omni: 'ارتفعت طلبات التوصيل 6% عن الأسبوع الماضي.',
    question: (id: string) => `اشرح النتيجة ${id}: لماذا أُشّرت؟`,
  },
} as const

const line = (lang: CcLang, over: Partial<CcHomeLine> & Pick<CcHomeLine, 'findingId' | 'text'>): CcHomeLine => ({
  kind: 'flag-change',
  subjectType: 'pharmacy',
  subjectKey: '',
  moneySar: 0,
  link: null,
  question: words[lang].question(over.findingId),
  ...over,
})

export function homeFixture(lang: CcLang = 'en'): CommandCenterHome & { brief: NonNullable<CommandCenterHome['brief']> } {
  const w = words[lang]
  const section = (i: number, key: string, over: Partial<CcSection> = {}): CcSection => ({
    key,
    title: w.titles[i],
    open: i < 4,
    state: 'ok',
    lastGoodNight: null,
    dataAsOf: '2026-11-21',
    summary: '',
    lines: [],
    notes: [],
    ...over,
  })
  return {
    night: '2026-11-22',
    dataAsOf: '2026-11-20',
    runs: [
      { agent: 'brief', status: 'done', startedTime: '2026-11-22T05:30:00', finishedTime: '2026-11-22T05:40:00', dataAsOf: '2026-11-21' },
      { agent: 'product-health', status: 'failed', startedTime: '2026-11-22T01:00:00', finishedTime: '2026-11-22T03:05:00', dataAsOf: '' },
      { agent: 'scorecard', status: 'done', startedTime: '2026-11-22T01:00:00', finishedTime: '2026-11-22T02:14:00', dataAsOf: '2026-11-20' },
    ],
    brief: {
      night: '2026-11-22',
      isEarlierNight: false,
      language: lang,
      headline: w.headline,
      modelWordsKept: true,
      dataAsOf: '2026-11-20',
      publishedTime: '2026-11-22T05:40:12',
      sections: [
        section(0, 'headline', { summary: w.fixedHeadline }),
        section(1, 'what-changed', {
          lines: [
            line(lang, { findingId: 'f-changed-1', subjectKey: 'P166', moneySar: 1240000, text: w.changed, link: { type: 'pharmacy', key: 'P166' } }),
            line(lang, {
              findingId: 'f-changed-2',
              kind: 'category-share',
              subjectType: 'category',
              subjectKey: 'Skin care',
              moneySar: 310000,
              text: w.changedCat,
              link: { type: 'category', key: 'Skin care' },
              question: '',
            }),
          ],
        }),
        section(2, 'top-risks', {
          lines: [line(lang, { findingId: 'f-risk-1', kind: 'dead-stock', subjectKey: 'P031', moneySar: 840000, text: w.risks, link: { type: 'pharmacy', key: 'P031' } })],
        }),
        section(3, 'top-opportunities', {
          lines: [line(lang, { findingId: 'f-opp-1', kind: 'rebalancing-value', subjectKey: 'P402', moneySar: 220000, text: w.opp, link: { type: 'pharmacy', key: 'P402' } })],
        }),
        section(4, 'slipped-and-improved', { summary: w.slipped }),
        section(5, 'products-and-stock', { state: 'not-available', lastGoodNight: '2026-11-19', dataAsOf: '', summary: w.products }),
        section(6, 'categories', { summary: w.categories }),
        section(7, 'omni-channel', { summary: w.omni }),
      ],
    },
    briefHidden: false,
    band: null,
    mapNight: '2026-11-21',
    pharmacies: [],
    regions: [],
  }
}
