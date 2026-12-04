/**
 * oms 946 (BackOffice spec 4165): the command center home — the morning brief, the status line and the language switch,
 * behind the analytics view grant and the server's `CommandCenter:Home` switch (read off the one permissions answer as
 * `commandCenterOn`, decisions §2). The page is rendered as static markup with the permissions answer and the home
 * answer seeded in the query cache — the answer in the shape the shipped server sends (1017, `__fixtures__/home.ts`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, permissionsOf, type PermissionsAnswer } from '@/core/permissions'
import { ANALYTICS_MENU } from '@/layout/menu-analytics'
import { resolveMenu } from '@/layout/useVisibleMenu'
import type { CcLang, CommandCenterHome } from '@/core/models/command-center'
import CommandCenterPage from './CommandCenterPage'
import { canOpenCommandCenter } from './access'
import { CC_KEYS, homeQuery } from './api'
import { langSwitchTarget, withLang } from './lang'
import StoreProfilePage from './StoreProfilePage'
import CategoryProfilePage from './CategoryProfilePage'
import { homeFixture } from './__fixtures__/home'
import ar from '@/locales/ar/command-center.json'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[], commandCenterOn = true): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const drawPage = ({
  url = '/analytics/command-center',
  screens = ['Analytics:03'],
  on = true,
  homes = { en: homeFixture('en') } as Partial<Record<CcLang, CommandCenterHome>>,
  page = CommandCenterPage as () => ReturnType<typeof CommandCenterPage>,
} = {}) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens, on))
  for (const [lang, home] of Object.entries(homes)) client.setQueryData(CC_KEYS.home(lang as CcLang), home)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(page))),
  )
}

/** The markup of one brief section, from its opening tag to the next section's. */
const sectionOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-section="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-section="', at + 1)
  return html.slice(at, next === -1 ? undefined : next)
}

describe('the command center home', () => {
  it('the open sections render and the four others are folded with their summaries', () => {
    const html = drawPage()
    // The server says which sections stand open (`open`), and titles them in the asked language.
    for (const key of ['headline', 'what-changed', 'top-risks', 'top-opportunities']) expect(sectionOf(html, key)).toContain('data-cc-folded="false"')
    expect(sectionOf(html, 'what-changed')).toContain('What changed overnight')
    // The headline: the model's paragraph the server kept (`brief.headline`), not the fixed sentence beside it.
    const headline = sectionOf(html, 'headline')
    expect(headline).toContain('Yesterday the chain sold SAR 12,400,000 from 182,340 receipts')
    expect(headline).not.toContain('4-week basket SAR 68.10')
    // Every line: its sentence as sent and its SAR figure; the pharmacy code or category name it links to is the link.
    const changed = sectionOf(html, 'what-changed')
    expect(changed).toContain('is newly flagged: sales growth is 9 points under its peers.')
    expect(changed).toContain('SAR 1,240,000')
    expect(changed).toMatch(/href="\/analytics\/command-center\?store=P166&amp;lang=en"[^>]*><bdi dir="ltr">P166<\/bdi><\/a>/)
    expect(changed).toMatch(/href="\/analytics\/command-center\/category\/top\/Skin%20care\?lang=en"[^>]*><bdi>Skin care<\/bdi><\/a>/)
    expect(html).toContain('More in today&#x27;s brief')
    const folded = [
      ['slipped-and-improved', '3 pharmacies slipped, 2 improved.'],
      ['categories', '2 categories moved share by 0.4 points or more.'],
      ['omni-channel', 'Delivery orders rose 6% on last week.'],
      ['products-and-stock', 'Not available this morning'],
    ]
    for (const [key, summary] of folded) {
      const section = sectionOf(html, key)
      expect(section).toContain('data-cc-folded="true"')
      expect(section).toMatch(/^[^>]*>/) // the folded section is a closed <details>: no `open` on it
      expect(section.slice(0, section.indexOf('>'))).not.toContain(' open')
      expect(section).toContain(summary)
    }
    // The four folded sections come after "More in today's brief", the open ones before it.
    const more = html.indexOf('More in today&#x27;s brief')
    expect(html.indexOf('data-cc-section="top-opportunities"')).toBeLessThan(more)
    expect(html.indexOf('data-cc-section="slipped-and-improved"')).toBeGreaterThan(more)
  })

  it('a not-available section shows its last good date and no figure', () => {
    const home = homeFixture('en')
    // The top risks failed tonight; the server still names the line it would have shown, which the page must not draw.
    const risks = home.brief.sections.find((s) => s.key === 'top-risks')!
    Object.assign(risks, { state: 'not-available', lastGoodNight: '2026-11-18', dataAsOf: '', summary: 'The scorecard run failed.' })
    const html = drawPage({ homes: { en: home } })
    const section = sectionOf(html, 'top-risks')
    expect(section).toContain('data-cc-not-available')
    expect(section).toContain('Not available this morning')
    expect(section).toContain('Last good brief: ⁨2026-11-18⁩')
    expect(section).toContain('The scorecard run failed.')
    expect(section).not.toContain('SAR')
    expect(section).not.toContain('data-finding')
    // The folded product health section, not available too: the same sentence and date, no summary of its own.
    const products = sectionOf(html, 'products-and-stock')
    expect(products).toContain('Last good brief: ⁨2026-11-19⁩')
    expect(products).not.toContain('SAR')
  })

  it('the language switch asks for the other language and lays the page right to left', async () => {
    // The switch moves the URL to the other language, keeping everything else (an open scorecard, 947).
    expect(withLang(new URLSearchParams('store=P166'), 'ar').toString()).toBe('store=P166&lang=ar')
    // The page asks the server for the brief in that language: it translates nothing itself.
    api.get.mockResolvedValueOnce(homeFixture('ar'))
    const query = homeQuery('ar')
    expect(query.queryKey).toEqual(CC_KEYS.home('ar'))
    await query.queryFn()
    expect(api.get).toHaveBeenCalledWith('CommandCenter/Home', { language: 'ar' })

    const html = drawPage({ url: '/analytics/command-center?store=P166&lang=ar', homes: { ar: homeFixture('ar') } })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    // The page's own words in Arabic, the server's sentences as it wrote them, the links keeping the language.
    expect(html).toContain('المزيد في موجز اليوم')
    expect(html).toContain('غير متاح هذا الصباح')
    expect(html).toContain('أُشّرت حديثًا')
    expect(html).toContain('href="/analytics/command-center?store=P166&amp;lang=ar"')
    expect(html).not.toContain('More in today')
    // The switch: Arabic pressed, English offered.
    expect(html).toMatch(/aria-pressed="true"[^>]*data-cc-lang="ar"/)
    expect(html).toMatch(/aria-pressed="false"[^>]*data-cc-lang="en"/)

    // The switch's own handler: the other language moves the URL, everything else kept; the pressed one goes nowhere.
    expect(langSwitchTarget(new URLSearchParams('store=P166&filter=sales'), 'en', 'ar')?.toString()).toBe('store=P166&filter=sales&lang=ar')
    expect(langSwitchTarget(new URLSearchParams('lang=ar'), 'ar', 'ar')).toBeNull()

    // English by default: left to right, the switch the other way round.
    const en = drawPage()
    expect(en).toMatch(/^<div dir="ltr" lang="en"/)
    expect(en).toMatch(/aria-pressed="true"[^>]*data-cc-lang="en"/)
  })

  it('the status line shows a red dot for a failed run', () => {
    const html = drawPage()
    const at = html.indexOf('data-cc-status')
    expect(at).toBeGreaterThan(-1)
    const line = html.slice(at, html.indexOf('data-cc-section="'))
    // The data-as-of day, then each run named in the page's words with its finish time; failed or missed is a red dot.
    expect(line).toContain('Data as of ⁨2026-11-20⁩')
    const run = (agent: string) => line.slice(line.indexOf(`data-cc-run="${agent}"`), line.indexOf('</li>', line.indexOf(`data-cc-run="${agent}"`)))
    expect(run('product-health')).toMatch(/bg-danger[^"]*" data-dot="red"/)
    expect(run('product-health')).toContain('Product health')
    expect(run('product-health')).toContain('03:05')
    expect(run('product-health')).toContain('Failed')
    expect(run('scorecard')).toMatch(/bg-success[^"]*" data-dot="green"/)
    expect(run('brief')).toContain('05:40')
    expect(run('brief')).toContain('Morning brief')
    // A run still waiting has no finish time and no colour: its state is written, its dot hollow.
    const waiting = homeFixture('en')
    waiting.runs.push({ agent: 'cluster-fit', status: 'waiting', startedTime: null, finishedTime: null, dataAsOf: '' })
    const pending = drawPage({ homes: { en: waiting } })
    const fit = pending.slice(pending.indexOf('data-cc-run="cluster-fit"'), pending.indexOf('</li>', pending.indexOf('data-cc-run="cluster-fit"')))
    expect(fit).toContain('Cluster fit')
    expect(fit).toContain('data-dot="none"')
    expect(fit).toContain('not finished')
    // The status line sits under the title, above the brief.
    expect(at).toBeLessThan(html.indexOf('data-cc-brief'))
    expect(html.indexOf('Command center')).toBeLessThan(at)
  })

  it('the page is absent when the server does not offer it', () => {
    // Switch off (`commandCenterOn` missing or false), grant held: the app's own not-found (the catch-all's redirect
    // home), never a sentence of its own — nothing of the page is drawn, not even its title.
    expect(drawPage({ on: false })).toBe('')
    expect(drawPage({ on: false, url: '/analytics/command-center?lang=ar' })).toBe('')
    // The two profiles stand in the same frame: absent too.
    for (const page of [StoreProfilePage, CategoryProfilePage]) expect(drawPage({ on: false, page })).toBe('')
    // No analytics view grant, switch on or not: the denial.
    const denied = drawPage({ screens: ['PriceWatch:03'], on: true })
    expect(denied).toContain('No access to the command center')
    expect(denied).not.toContain('data-cc-brief')
    // The menu leaf reads the page gate's own predicate: hidden until both the grant and the switch say yes.
    const leaf = ANALYTICS_MENU.items?.find((i) => i.routerLink === '/analytics/command-center')
    expect(leaf?.requires).toBe(canOpenCommandCenter)
    const offersLeaf = (screens: string[], commandCenterOn: boolean) =>
      resolveMenu([ANALYTICS_MENU], permissionsOf({ screens, extras: answer(screens, commandCenterOn).extras }))
        .items.flatMap((g) => g.items ?? [])
        .some((i) => i.routerLink === '/analytics/command-center')
    expect(offersLeaf(['Analytics:03'], true)).toBe(true)
    expect(offersLeaf(['Analytics:03'], false)).toBe(false)
    expect(offersLeaf([], true)).toBe(false)
  })

  it('the gate speaks the page language: without the grant, under ?lang=ar, the denial is in Arabic', () => {
    for (const page of [CommandCenterPage, StoreProfilePage, CategoryProfilePage]) {
      const html = drawPage({ screens: ['PriceWatch:03'], url: '/analytics/command-center?lang=ar', page })
      expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
      expect(html).toContain(ar.access.deniedTitle)
      expect(html).not.toContain('No access to the command center')
    }
  })

  it("an earlier night's brief is marked with its day", () => {
    const home = homeFixture('en')
    home.brief.isEarlierNight = true
    home.brief.night = '2026-11-21'
    expect(drawPage({ homes: { en: home } })).toContain('This is the brief of ⁨2026-11-21⁩')
    expect(drawPage()).not.toContain('data-cc-previous-night')
  })

  it('a pharmacy code in the brief keeps the map filter the reader is on', () => {
    const html = drawPage({ url: '/analytics/command-center?filter=sales' })
    expect(sectionOf(html, 'what-changed')).toContain('href="/analytics/command-center?filter=sales&amp;store=P166&amp;lang=en"')
  })

  it('a folded section states its own data-as-of day in its summary line, which stays when it is opened', () => {
    const html = drawPage()
    for (const key of ['slipped-and-improved', 'categories', 'omni-channel']) {
      const section = sectionOf(html, key)
      const summary = section.slice(section.indexOf('<summary'), section.indexOf('</summary>'))
      expect(summary, key).toContain('data-cc-section-as-of')
      expect(summary, key).toMatch(/Data as of ⁨\d{4}-\d{2}-\d{2}⁩/)
    }
  })
})
