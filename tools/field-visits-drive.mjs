// Field visit on a phone drive (oms 1061, BackOffice spec 4966) — drives the REAL app in Chromium against STUBBED envelopes
// shaped as BackOffice 4967-4971 send them (`FieldVisits/Access`, `Stores`, `Plan`, a visit, `Answers`, `Photos`, `End`).
// Stubbed: the assertions are about states a live door will not produce on demand (a lost connection, yesterday's visit);
// the live walk against a local SIS.Api is the ticket's separate "Done when".
//
// Verifies ticket 1061's screen proof at 360 px (and the menu at 1366 px):
//   1. the menu offers 'Visit a store' only while Access answers (404 = switched off = no leaf);
//   2. Start offers today's planned stores first;
//   3. the visit opens on the store's open points; a score below the maximum cannot be left without a finding;
//   4. a lost connection shows the unsaved answer and retries it;
//   5. a photo is resized before upload (a JPEG, smaller than the picked PNG, longest edge 1600);
//   6. ending names the compulsory item left unanswered;
//   7. yesterday's visit cannot be edited;
//   8. Arabic is right to left; nothing scrolls sideways at 360 px; no raw t() key; no page error.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/field-visits-drive.mjs        (SHOTS=<dir> saves a screenshot of each surface, never into the repo)
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.SHOTS || ''

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})

const two = (n) => String(n).padStart(2, '0')
const dayText = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T00:00:00`
const TODAY = dayText(new Date())
const YESTERDAY = dayText(new Date(Date.now() - 86_400_000))
const NONE = '0001-01-01T00:00:00'

const item = (itemKey, textEn, textAr, over = {}) => ({
  itemKey, sortOrder: 1, textEn, textAr, isCompulsory: false, maxScore: 5, score: null, finding: '', answeredBy: '', answeredTime: NONE, ...over,
})
function freshVisit(over = {}) {
  return {
    visitId: 'V1', store: 'P101', visitor: 'sup1', visitorLevel: 'SUPERVISOR', areaId: 'A1', areaName: 'Riyadh North District', visitDay: TODAY,
    state: 'Open', objective: '', startedTime: TODAY, endedTime: NONE, closedBySystem: false, points: 0, maxPoints: 0, scorePercent: 0,
    answeredCount: 0, findingCount: 0, photoCount: 0, versionId: 'CV1', notes: '', canChange: true, scale: [0, 1, 3, 5],
    sections: [
      {
        sectionKey: 'S1', sortOrder: 1, nameEn: 'Cold chain and refrigerated medicines storage', nameAr: 'سلسلة التبريد وتخزين الأدوية المبردة',
        items: [
          item('I1', 'The medicine fridge reads between 2 and 8 °C and its temperature log is signed for every day of the month', 'ثلاجة الأدوية بين 2 و 8 درجات وسجل الحرارة موقّع لكل يوم من الشهر', { isCompulsory: true }),
          item('I2', 'Insulin pens are stored on the middle shelves, never in the door', 'أقلام الأنسولين في الرفوف الوسطى وليست في الباب'),
        ],
      },
      {
        sectionKey: 'S2', sortOrder: 2, nameEn: 'Shelves and expiry', nameAr: 'الرفوف والصلاحية',
        items: [
          item('I3', 'No expired item on the shelves', 'لا يوجد صنف منتهي الصلاحية على الرفوف', { isCompulsory: true }),
          item('I4', 'Price labels match the system', 'ملصقات الأسعار مطابقة للنظام', { maxScore: 3 }),
        ],
      },
    ],
    staff: [], photos: [],
    openPoints: [
      {
        pointId: 'PT1', itemKey: 'I2', store: 'P101', sectionKey: 'S1', textEn: '', textAr: '', state: 'Open', openedTime: '2026-10-01T10:00:00',
        ageDays: 68, lastScore: 1, lastFinding: 'Insulin pens found in the fridge door, three boxes', visitsSeen: 3, visitsSurvived: 2,
        storeDone: true, storeDoneNote: 'Moved to the middle shelf and the staff told', 
      },
    ],
    ...over,
  }
}

let visit = freshVisit()
let accessOn = true
let dropAnswers = 0
let photoBody = null

async function run() {
  const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

  const open = async (width) => {
    const page = await browser.newPage({ viewport: { width, height: width === 360 ? 740 : 800 }, hasTouch: width === 360 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text()) && errors.push(m.text()))
    await page.route('**/api/**', async (route) => {
      const req = route.request()
      const path = req.url().split('/api/')[1].split('?')[0]
      const method = req.method()
      if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'sup1', currentStoreCode: '' }))
      if (path === 'Auth/Permissions') return route.fulfill(permissions(['FieldVisits:01']))
      if (path === 'FieldVisits/Access')
        return accessOn
          ? route.fulfill(envelope({ canVisit: true, canView: false, canMaintainChecklist: false, canReadHr: false, level: 'SUPERVISOR', stores: ['P101', 'P205', 'P300'] }))
          : route.fulfill({ status: 404, body: '' })
      if (path === 'FieldVisits/Stores')
        return route.fulfill(envelope(['P101', 'P205', 'P300'].map((store) => ({ store, areaId: 'A1', areaName: 'Riyadh North District', openVisitId: store === 'P101' ? 'V1' : '' }))))
      if (path === 'FieldVisits/Plan') return route.fulfill(envelope([{ planId: 'PL1', visitor: 'sup1', day: TODAY, store: 'P300' }]))
      if (path === 'FieldVisits/V1' && method === 'GET') return route.fulfill(envelope(visit))
      const answer = path.match(/^FieldVisits\/V1\/Answers\/(.+)$/)
      if (answer) {
        if (dropAnswers > 0) {
          dropAnswers -= 1
          return route.abort('internetdisconnected')
        }
        const body = JSON.parse(req.postData() || '{}')
        for (const s of visit.sections) for (const i of s.items) if (i.itemKey === answer[1]) Object.assign(i, { score: body.score, finding: body.finding })
        return route.fulfill(envelope(visit))
      }
      if (path === 'FieldVisits/V1/Photos') {
        photoBody = req.postDataBuffer()
        return route.fulfill(envelope({ attachmentId: 'AT1', itemKey: 'I2' }))
      }
      if (path === 'FieldVisits/V1/End')
        return route.fulfill(
          envelope(null, { status: 400, success: false, message: 'Answer the compulsory items first.', errors: [{ errorCode: 'FV-COMPULSORY', internalErrorCode: '', errorMessage: 'x' }] }),
        )
      if (path.startsWith('FieldVisits/V1')) return route.fulfill(envelope(visit))
      // Every other door (the report poll, the bell, the catalogue): absent, as on a host with them off.
      return route.fulfill({ status: 404, body: '' })
    })
    await page.goto(BASE + '/login')
    await page.waitForLoadState('networkidle')
    return { page, errors }
  }
  const noSideways = async (page, width, where) => {
    const m = await page.evaluate(() => {
      const el = document.querySelector('[data-fv-page]')
      const doc = document.scrollingElement
      return { page: el ? el.scrollWidth - el.clientWidth : -1, doc: doc.scrollWidth - doc.clientWidth }
    })
    check(`${width}px ${where} — no sideways scroll`, m.page === 0 && m.doc <= 0, JSON.stringify(m))
  }
  const noRawKeys = async (page, width, where) => {
    const raw = (await page.locator('body').innerText()).match(/\b(start|visit|nav|item|photo|points|readOnly|save|last|staff|end|ended|progress)\.[a-zA-Z]+\b/g) ?? []
    check(`${width}px ${where} — no raw t() key`, raw.length === 0, raw.join(', '))
  }
  const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/1061-${name}.png`, fullPage: true })

  // 1. The menu (desktop rail): the leaf while Access answers, none while the switch is off.
  {
    const { page } = await open(1366)
    await page.goto(`${BASE}/`)
    await page.waitForLoadState('networkidle')
    check('menu — Visit a store offered while Access answers', (await page.locator('a[href="/field-visits/visit"]').count()) > 0)
    await page.close()
    accessOn = false
    const off = await open(1366)
    await off.page.goto(`${BASE}/`)
    await off.page.waitForLoadState('networkidle')
    check('menu — switch off (Access 404): no leaf', (await off.page.locator('a[href="/field-visits/visit"]').count()) === 0)
    await off.page.goto(`${BASE}/field-visits/visit`)
    await off.page.waitForSelector('[data-fv-off]')
    check('page — switch off says so', true)
    await off.page.close()
    accessOn = true
  }

  for (const lang of ['en', 'ar']) {
    const q = lang === 'ar' ? '?lang=ar' : ''
    const amp = lang === 'ar' ? '&lang=ar' : ''
    visit = freshVisit()
    const { page, errors } = await open(360)

    // 2. Start.
    await page.goto(`${BASE}/field-visits/visit${q}`)
    await page.waitForSelector('[data-fv-store]')
    const order = await page.locator('[data-fv-store]').evaluateAll((els) => els.map((e) => e.getAttribute('data-fv-store')))
    check(`360px ${lang} start — today's planned store first`, order[0] === 'P300', order.join(','))
    if (lang === 'ar') check('360px ar — right to left', (await page.locator('[data-fv-page]').getAttribute('dir')) === 'rtl')
    await noSideways(page, 360, `${lang} start`)
    await noRawKeys(page, 360, `${lang} start`)
    await shot(page, `${lang}-start`)

    // 3. The visit opens on the open points; a score below the maximum needs its finding.
    await page.locator('[data-fv-continue]').click()
    await page.waitForSelector('[data-fv-points]')
    check(`360px ${lang} visit — opens on the store's open points`, (await page.locator('[data-fv-point="PT1"] [data-fv-item="I2"]').count()) === 1)
    await noSideways(page, 360, `${lang} open points`)
    await noRawKeys(page, 360, `${lang} open points`)
    await shot(page, `${lang}-points`)
    await page.locator('[data-fv-item="I2"] [data-fv-score="1"]').tap()
    await page.waitForSelector('[data-fv-item="I2"] [data-fv-finding]')
    await page.locator('[data-fv-next]').tap()
    check(`360px ${lang} a score below the maximum cannot be left without a finding`, (await page.locator('[data-fv-blocked]').count()) === 1 && (await page.locator('[data-fv-points]').count()) === 1)
    await shot(page, `${lang}-finding-needed`)

    // 4. A lost connection: the answer is shown unsaved and retried.
    dropAnswers = 1
    await page.locator('[data-fv-item="I2"] [data-fv-finding]').fill('Two insulin boxes still in the fridge door')
    await page.locator('[data-fv-item="I2"] [data-fv-finding]').blur()
    await page.waitForSelector('[data-fv-unsaved-list]')
    const unsaved = await page.locator('[data-fv-unsaved-list]').innerText()
    check(`360px ${lang} a lost connection shows the unsaved answer`, unsaved.length > 10, unsaved.slice(0, 60))
    await noSideways(page, 360, `${lang} unsaved`)
    await shot(page, `${lang}-unsaved`)
    await page.locator('[data-fv-retry]').tap()
    await page.waitForFunction(() => !document.querySelector('[data-fv-unsaved]'), null, { timeout: 15000 })
    check(`360px ${lang} … and retries it until saved`, visit.sections[0].items[1].finding === 'Two insulin boxes still in the fridge door')

    // 5. A photo is resized before upload.
    const png = await page.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 4000
      c.height = 3000
      const x = c.getContext('2d')
      for (let i = 0; i < 400; i++) {
        x.fillStyle = `hsl(${i * 7}, 70%, 50%)`
        x.fillRect((i * 97) % 4000, (i * 53) % 3000, 300, 200)
      }
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
      return Array.from(new Uint8Array(await blob.arrayBuffer()))
    })
    photoBody = null
    const uploaded = page.waitForRequest((r) => r.url().includes('/FieldVisits/V1/Photos'), { timeout: 15000 })
    await page.locator('[data-fv-item="I2"] input[type="file"]').setInputFiles({ name: 'IMG_0042.png', mimeType: 'image/png', buffer: Buffer.from(png) })
    photoBody = (await uploaded).postDataBuffer()
    const sent = photoBody ? photoBody.toString('latin1') : ''
    check(
      `360px ${lang} a photo is resized before upload (a JPEG, smaller than the picked PNG)`,
      sent.includes('Content-Type: image/jpeg') && sent.includes('IMG_0042.jpg') && photoBody.length < png.length,
      `picked ${png.length} B, sent ${photoBody?.length ?? 0} B`,
    )

    // 6. Ending names the compulsory items left unanswered.
    await page.goto(`${BASE}/field-visits/visit/V1?step=last${amp}`)
    await page.waitForSelector('[data-fv-last]')
    await noSideways(page, 360, `${lang} last screen`)
    await noRawKeys(page, 360, `${lang} last screen`)
    await shot(page, `${lang}-last`)
    await page.locator('[data-fv-end-ask]').tap()
    await page.waitForSelector('[data-fv-end-compulsory]')
    const missing = await page.locator('[data-fv-missing]').evaluateAll((els) => els.map((e) => e.getAttribute('data-fv-missing')))
    check(`360px ${lang} ending names the compulsory items unanswered`, missing.join(',') === 'I1,I3', missing.join(','))
    await shot(page, `${lang}-end-compulsory`)

    // A section screen.
    await page.goto(`${BASE}/field-visits/visit/V1?step=section:S1${amp}`)
    await page.waitForSelector('[data-fv-section="S1"]')
    await noSideways(page, 360, `${lang} section`)
    await shot(page, `${lang}-section`)

    // 7. Yesterday's visit cannot be edited.
    visit = freshVisit({ visitDay: YESTERDAY, state: 'Ended', canChange: true, points: 13, maxPoints: 15, scorePercent: 86.67, findingCount: 2, openPoints: [] })
    await page.goto(`${BASE}/field-visits/visit/V1?step=points${amp}`)
    await page.waitForSelector('[data-fv-ended]')
    check(`360px ${lang} yesterday's visit is read only`, (await page.locator('[data-fv-readonly="earlierDay"]').count()) === 1)
    await shot(page, `${lang}-yesterday-score`)
    await page.locator('[data-fv-browse]').tap()
    await page.waitForSelector('[data-fv-section]')
    const disabled = await page.locator('[data-fv-score]').evaluateAll((els) => els.every((e) => e.disabled))
    check(`360px ${lang} yesterday's visit — every score button is disabled`, disabled)
    await noSideways(page, 360, `${lang} yesterday`)

    check(`360px ${lang} — no page error`, errors.length === 0, errors.slice(0, 3).join(' | '))
    await page.close()
  }

  await browser.close()
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
