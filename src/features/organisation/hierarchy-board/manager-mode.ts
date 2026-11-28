/**
 * Which position-bar actions a viewer may use (ticket 1001; the dialogs are ticket 1002). Pure.
 *
 * - The editor (`board.readOnly` false, i.e. `Organisation:02`) may cover, make a held seat vacant, and merge a patch.
 * - A manager or viewer (`readOnly` true) sees the board read-only: every action is **shown, disabled** — except a
 *   deputy cover on a position that is theirs (`position.yours`, the `Covers/Mine*` doors).
 * - History is always open. Merge belongs to patches only, so above patch level it is not offered at all.
 */
export const BOARD_ACTIONS = ['cover', 'vacate', 'merge', 'history'] as const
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

export function actionsFor(node: { isPatch: boolean; position: { vacant: boolean } }, { readOnly, yours }: ActionContext): BoardAction[] {
  const editor = !readOnly
  return [
    { action: 'cover', shown: true, enabled: editor || yours },
    { action: 'vacate', shown: true, enabled: editor && !node.position.vacant },
    { action: 'merge', shown: node.isPatch, enabled: editor && node.isPatch },
    { action: 'history', shown: true, enabled: true },
  ]
}
