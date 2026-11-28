import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/hierarchy-board.json'
import ar from '@/locales/ar/hierarchy-board.json'
import { KNOWN_KINDS } from './ChangeKind'
import { BOARD_ACTIONS } from './manager-mode'
import { SEARCH_GROUPS } from './search'
import { SIDE_TABS } from './side-tabs'

// Ticket 1001: every key the board builds at run time (tabs, actions, levels, change kinds, search groups), and every
// literal `t('…')` key in its components, exists in English and Arabic. The shell's parity test is `i18n-keys.test.ts`.

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const built = [
  ...SIDE_TABS.map((k) => `panel.tab.${k}`),
  ...BOARD_ACTIONS.map((k) => `actions.${k}`),
  ...['OPS_DIRECTOR', 'OPS_DISTRICT', 'OPS_SENIOR', 'OPS_SUPERVISOR'].map((k) => `tree.level.${k}`),
  ...KNOWN_KINDS.map((k) => `log.kind.${k}`),
  ...SEARCH_GROUPS.map((k) => `search.group.${k}`),
  ...['set', 'entered', 'effective', 'kind', 'subject', 'from', 'to', 'reasonNote', 'by', 'reverse'].map((k) => `log.col.${k}`),
]

const dir = join(process.cwd(), 'src/features/organisation/hierarchy-board')
const literal = readdirSync(dir)
  .filter((f) => f.endsWith('.tsx'))
  .flatMap((f) => [...readFileSync(join(dir, f), 'utf8').matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)].map((m) => m[1]))

describe('hierarchy-board keys the board uses exist in EN and AR', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every built and literal key is a string', (_, locale) => {
    const missing = [...new Set([...built, ...literal])].filter((k) => typeof at(locale, k) !== 'string')
    expect(missing).toEqual([])
  })

  it('the components use some literal keys (the scan is alive)', () => {
    expect(literal.length).toBeGreaterThan(40)
  })
})
