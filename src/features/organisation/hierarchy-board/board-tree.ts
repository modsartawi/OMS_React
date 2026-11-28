/**
 * The Operations tree, pure (ticket 1001): the board's flat position list → nested nodes with depth, the patches
 * marked, the stores under a node, a store's place, the default focus, and the deputy pills. No React, no i18n.
 */
import { PATCH_LEVEL, type OrgBoardPosition, type OrgBoardStore, type OrgDeputyCover } from '@/core/organisation/board'

export interface BoardNode {
  position: OrgBoardPosition
  /** 0 = top of the line. */
  depth: number
  children: BoardNode[]
  /** A patch (`OPS_SUPERVISOR`): the level that holds store cards. */
  isPatch: boolean
}

const byRankThenName = (a: OrgBoardPosition, b: OrgBoardPosition) =>
  a.levelRank - b.levelRank || a.nameEn.localeCompare(b.nameEn, 'en') || a.positionId.localeCompare(b.positionId)

/**
 * Nest the board's positions. The wire's order does not matter; siblings sort by level then English name, so the tree
 * reads the same in both languages. A position whose parent is not on the board becomes a root rather than vanishing.
 */
export function buildTree(positions: readonly OrgBoardPosition[]): BoardNode[] {
  const ids = new Set(positions.map((p) => p.positionId))
  const childrenOf = new Map<string | null, OrgBoardPosition[]>()
  for (const p of positions) {
    const parent = p.parentPositionId && ids.has(p.parentPositionId) ? p.parentPositionId : null
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), p])
  }
  const seen = new Set<string>()
  const grow = (p: OrgBoardPosition, depth: number): BoardNode => {
    seen.add(p.positionId)
    const kids = (childrenOf.get(p.positionId) ?? []).filter((k) => !seen.has(k.positionId)).sort(byRankThenName)
    return { position: p, depth, isPatch: p.levelCode === PATCH_LEVEL, children: kids.map((k) => grow(k, depth + 1)) }
  }
  return (childrenOf.get(null) ?? []).sort(byRankThenName).map((p) => grow(p, 0))
}

/** Every node, top-down (pre-order). */
export function flatten(roots: readonly BoardNode[]): BoardNode[] {
  return roots.flatMap((n) => [n, ...flatten(n.children)])
}

export function findNode(roots: readonly BoardNode[], positionId: string | null): BoardNode | null {
  if (!positionId) return null
  return flatten(roots).find((n) => n.position.positionId === positionId) ?? null
}

/** Every store under a node, recursively (a patch: its own cards), in tree order. */
export function storesUnder(node: BoardNode): OrgBoardStore[] {
  return [...node.position.stores, ...node.children.flatMap(storesUnder)]
}

/** The first patch, the viewer's own first; else the first node; null on an empty board. */
export function defaultFocus(roots: readonly BoardNode[]): string | null {
  const all = flatten(roots)
  const patches = all.filter((n) => n.isPatch)
  const pick = patches.find((n) => n.position.yours) ?? patches[0] ?? all[0]
  return pick?.position.positionId ?? null
}

/** The path from the top of the line to the patch that holds the store; [] when no patch holds it (unplaced). */
export function placeOf(roots: readonly BoardNode[], storeCode: string): BoardNode[] {
  for (const root of roots) {
    const path = walk(root, storeCode)
    if (path) return path
  }
  return []
}

function walk(node: BoardNode, storeCode: string): BoardNode[] | null {
  if (node.position.stores.some((s) => s.storeCode === storeCode)) return [node]
  for (const child of node.children) {
    const path = walk(child, storeCode)
    if (path) return [node, ...path]
  }
  return null
}

/** Indentation per depth (logical `ps-*` only, so the tree indents from the right under Arabic), listed whole. */
export const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12', 'ps-16', 'ps-20'] as const

export function indentClass(depth: number): (typeof INDENT)[number] {
  return INDENT[Math.max(0, Math.min(depth, INDENT.length - 1))]
}

export interface DeputyPill {
  cover: OrgDeputyCover
  /** Starts after the board's day: drawn "planned deputy". */
  planned: boolean
  /** How many stores a partial cover takes; null for "all stores". */
  storeCount: number | null
}

/** The covers not yet ended on `day` (yyyy-MM-dd), each as a pill. */
export function deputyPills(deputies: readonly OrgDeputyCover[], day: string): DeputyPill[] {
  return deputies
    .filter((c) => c.toDate.slice(0, 10) >= day)
    .map((cover) => ({
      cover,
      planned: cover.fromDate.slice(0, 10) > day,
      storeCount: cover.allStores ? null : cover.storeCodes.length,
    }))
}

/** Whether a deputy covers this store on `day`. */
export function coveredOn(deputies: readonly OrgDeputyCover[], storeCode: string, day: string): boolean {
  return deputies.some(
    (c) => c.fromDate.slice(0, 10) <= day && c.toDate.slice(0, 10) >= day && (c.allStores || c.storeCodes.includes(storeCode)),
  )
}

/** The first word of a name (the deputy pill's "deputy Sami"). */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''
