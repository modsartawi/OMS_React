/**
 * Which position-bar actions a viewer may use (ticket 1001; the dialogs are ticket 1002). Pure.
 *
 * - The editor (`board.readOnly` false, i.e. `Organisation:02`) may cover, make a held seat vacant, open a position
 *   under this one, rename, move it under another, close it, and merge a patch.
 * - A manager or viewer (`readOnly` true) sees the board read-only: every action is **shown, disabled** — except a
 *   deputy cover on a position that is theirs (`position.yours`, the `Covers/Mine*` doors).
 * - History is always open. Merge belongs to patches only, and opening a position needs a level under this one (so not
 *   on a patch); moving under another needs a parent (so not the top of the line). Where they do not apply they are not
 *   offered at all.
 */
export const BOARD_ACTIONS = ['cover', 'vacate', 'open', 'rename', 'reparent', 'close', 'merge', 'history'] as const
export type BoardActionName = (typeof BOARD_ACTIONS)[number]

export interface BoardAction {
  action: BoardActionName
  shown: boolean
  enabled: boolean
}

export interface ActionContext {
  /** The server's `board.readOnly`: the viewer lacks `Organisation:02`. */
  readOnly: boolean
  /** The position is beneath the viewer today. */
  yours: boolean
}

export function actionsFor(
  node: { isPatch: boolean; depth: number; position: { vacant: boolean } },
  { readOnly, yours }: ActionContext,
): BoardAction[] {
  const editor = !readOnly
  return [
    { action: 'cover', shown: true, enabled: editor || yours },
    { action: 'vacate', shown: true, enabled: editor && !node.position.vacant },
    { action: 'open', shown: !node.isPatch, enabled: editor && !node.isPatch },
    { action: 'rename', shown: true, enabled: editor },
    { action: 'reparent', shown: node.depth > 0, enabled: editor && node.depth > 0 },
    { action: 'close', shown: true, enabled: editor },
    { action: 'merge', shown: node.isPatch, enabled: editor && node.isPatch },
    { action: 'history', shown: true, enabled: true },
  ]
}
