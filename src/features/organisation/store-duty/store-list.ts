/**
 * The duty page's store list, pure (oms 1003): the stores grouped by patch, from the core board read
 * (`OrganisationWeb/Board`, shared cache with the hierarchy board). There is no duty list door, so the roster-today
 * T / P marks and the waiting dot are a server gap (BackOffice follow-up `GET StoreDutyWeb/Stores?day=`): the list
 * shows what the board knows — the patch, its holder (or "vacant, acting"), the store and "yours".
 */
import { PATCH_LEVEL, type OrgBoard, type OrgBoardPosition, type OrgBoardStore, type OrgPersonView } from '@/core/organisation/board'

export interface PatchGroup {
  positionId: string
  nameEn: string
  nameAr: string
  holder: OrgPersonView | null
  vacant: boolean
  acting: OrgPersonView | null
  yours: boolean
  stores: OrgBoardStore[]
}

/** Each patch with its stores, in board order; a search narrows by store code or name (case-insensitive), and a
 * patch left with no store is dropped. */
export function patchGroups(board: OrgBoard | undefined, search = ''): PatchGroup[] {
  if (!board) return []
  const needle = search.trim().toLowerCase()
  return board.positions
    .filter((p) => p.levelCode === PATCH_LEVEL)
    .map((p) => ({
      positionId: p.positionId,
      nameEn: p.nameEn,
      nameAr: p.nameAr,
      holder: p.holder,
      vacant: p.vacant,
      acting: p.acting,
      yours: p.yours,
      stores: p.stores.filter(
        (s) => needle === '' || s.storeCode.toLowerCase().includes(needle) || s.nameEn.toLowerCase().includes(needle),
      ),
    }))
    .filter((g) => g.stores.length > 0)
}

export interface StoreContext {
  store: OrgBoardStore
  patch: OrgBoardPosition
  /** The positions above the patch, nearest first (senior, district, director). */
  above: OrgBoardPosition[]
}

/** Where a store sits on the board: its card, its patch and the chain above; null when the board does not hold it. */
export function storeContext(board: OrgBoard | undefined, storeCode: string): StoreContext | null {
  if (!board) return null
  for (const patch of board.positions) {
    const store = patch.stores.find((s) => s.storeCode === storeCode)
    if (!store) continue
    const above: OrgBoardPosition[] = []
    const seen = new Set<string>([patch.positionId])
    let parentId = patch.parentPositionId
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId)
      const parent = board.positions.find((p) => p.positionId === parentId)
      if (!parent) break
      above.push(parent)
      parentId = parent.parentPositionId
    }
    return { store, patch, above }
  }
  return null
}
