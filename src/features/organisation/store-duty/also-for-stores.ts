/**
 * "Also for other stores" in the propose dialog (oms 1004, proof `AlsoForOtherStores_TicksAPatch`). The stores in reach
 * come from `GET StoreDutyWeb/Proposals/MyPatches`; each store ticked gets its own proposal (`alsoForStores`). A patch
 * button ticks that whole patch except the store being proposed for; pressed again on a fully ticked patch, it clears
 * it. Pure; every function returns a new set.
 */
import type { DutyPatchStores } from './wire'

const others = (patch: DutyPatchStores, current: string) => patch.storeCodes.filter((c) => c !== current)

export function tickPatch(ticked: ReadonlySet<string>, patch: DutyPatchStores, current: string): Set<string> {
  const codes = others(patch, current)
  const next = new Set(ticked)
  const all = codes.length > 0 && codes.every((c) => ticked.has(c))
  for (const c of codes) {
    if (all) next.delete(c)
    else next.add(c)
  }
  return next
}

export const tickNone = (): Set<string> => new Set()

export function toggleStore(ticked: ReadonlySet<string>, code: string): Set<string> {
  const next = new Set(ticked)
  if (next.has(code)) next.delete(code)
  else next.add(code)
  return next
}

export interface PatchButton {
  patch: DutyPatchStores
  /** The patch's stores other than the current one. */
  count: number
  /** The current store's own patch (listed first). */
  own: boolean
}

export function patchButtons(patches: readonly DutyPatchStores[], current: string): PatchButton[] {
  const buttons = patches.map((patch) => ({ patch, count: others(patch, current).length, own: patch.storeCodes.includes(current) }))
  return [...buttons.filter((b) => b.own), ...buttons.filter((b) => !b.own)]
}

export function reachableStores(patches: readonly DutyPatchStores[], current: string): string[] {
  return [...new Set(patches.flatMap((p) => others(p, current)))].sort()
}
