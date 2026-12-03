import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import PositionBar from './PositionBar'
import { buildTree, findNode } from './board-tree'
import { actionsFor } from './manager-mode'
import { drawBoard, FIXTURE } from './test-render'

// Ticket 1001 Proof: a manager sees everything read-only; the actions are shown disabled, not hidden. A manager may
// set a deputy cover on a position beneath them ("yours"); History is always open.

const roots = buildTree(FIXTURE)
const olaya = findNode(roots, 'p-olaya')! // a held patch
const malaz = findNode(roots, 'p-malaz')! // a vacant patch
const senior = findNode(roots, 'p-senior')! // above patch level

/** The opening tag of the button for `action`, and whether it carries the `disabled` attribute. */
const disabledIn = (html: string, action: string) => {
  const tag = html.match(new RegExp(`<button[^>]*data-action="${action}"[^>]*>`))?.[0]
  expect(tag, action).toBeDefined()
  return / disabled=""/.test(tag!)
}

/** The shown actions and whether each is enabled. */
const enabled = (list: ReturnType<typeof actionsFor>) => Object.fromEntries(list.filter((a) => a.shown).map((a) => [a.action, a.enabled]))

describe('ManagerMode_ActionsDisabledNotHidden', () => {
  it('a manager (read-only) has every action shown and only History enabled', () => {
    const list = actionsFor(olaya, { readOnly: true, yours: false })
    // On a patch every action is shown but Open position (a patch has no level under it).
    expect(list.filter((a) => !a.shown).map((a) => a.action)).toEqual(['open'])
    expect(enabled(list)).toEqual({ cover: false, vacate: false, rename: false, reparent: false, close: false, merge: false, history: true })
  })

  it('a manager may set a deputy cover on a position that is theirs, and nothing more', () => {
    expect(enabled(actionsFor(olaya, { readOnly: true, yours: true }))).toEqual({ cover: true, vacate: false, rename: false, reparent: false, close: false, merge: false, history: true })
  })

  it('the editor may cover, make a held seat vacant, and merge a patch', () => {
    expect(enabled(actionsFor(olaya, { readOnly: false, yours: false }))).toEqual({ cover: true, vacate: true, rename: true, reparent: true, close: true, merge: true, history: true })
    // A vacant seat cannot be made vacant again.
    expect(enabled(actionsFor(malaz, { readOnly: false, yours: false })).vacate).toBe(false)
  })

  it('merge belongs to patches only: above patch level it is not offered at all', () => {
    const merge = actionsFor(senior, { readOnly: false, yours: false }).find((a) => a.action === 'merge')!
    expect(merge.shown).toBe(false)
  })

  it('ticket 1002: opening a position is offered above patch level only; moving under another needs a parent', () => {
    const shown = (n: typeof olaya) => actionsFor(n, { readOnly: false, yours: false }).filter((a) => a.shown).map((a) => a.action)
    expect(shown(senior)).toContain('open')
    expect(shown(olaya)).not.toContain('open')
    expect(shown(findNode(roots, 'p-director')!)).not.toContain('reparent')
    // A manager sees them too, disabled.
    expect(actionsFor(senior, { readOnly: true, yours: true }).find((a) => a.action === 'open')).toEqual({ action: 'open', shown: true, enabled: false })
  })

  it('the position bar draws the buttons for a manager, present and disabled', () => {
    const html = drawBoard(createElement(PositionBar, { node: olaya, readOnly: true, day: '2026-11-28', handlers: { history: () => {} } }))
    for (const action of ['cover', 'vacate', 'merge']) expect([action, disabledIn(html, action)]).toEqual([action, true])
    expect(disabledIn(html, 'history')).toBe(false)
    expect(html).toContain('data-read-only-actions')
  })

  it('for the editor, an action is live once its handler is wired', () => {
    const html = drawBoard(createElement(PositionBar, { node: olaya, readOnly: false, day: '2026-11-28', handlers: { cover: () => {}, history: () => {} } }))
    expect(disabledIn(html, 'cover')).toBe(false)
    // An allowed action without a wired handler stays shown, disabled.
    expect(disabledIn(html, 'vacate')).toBe(true)
  })
})
