/**
 * The approval chain per roster kind (oms 1005, BackOffice spec 4456). Pure.
 *
 * The server keeps each kind's chain as a plain list of Operations levels, **nearest first** — re-ordered by
 * `LevelRank` descending (`DS/DutyChainSettings.cs:79`) — and an empty list means "no step: every proposal of the
 * kind applies at once". The seed is `[OPS_SENIOR]`. The screen edits a draft per kind and posts only the kinds that
 * changed (`POST StoreDutyWeb/Chain`, one body each).
 */
import { DUTY_KINDS, type DutyChainSet, type DutyChainView, type DutyKind } from './wire'

/** The Operations levels, nearest first (LevelRank 4 → 1, seed `4465_organisation_core.sql`). */
export const OPS_CHAIN_LEVELS = ['OPS_SUPERVISOR', 'OPS_SENIOR', 'OPS_DISTRICT', 'OPS_DIRECTOR'] as const

export const SEED_CHAIN: readonly string[] = ['OPS_SENIOR']

export type ChainDraft = Record<DutyKind, string[]>

const rankOrder = (code: string) => {
  const i = (OPS_CHAIN_LEVELS as readonly string[]).indexOf(code)
  return i < 0 ? OPS_CHAIN_LEVELS.length : i
}

/** The server's order: nearest first; an unknown level (never sent by this screen) sorts last. */
export function orderNearestFirst(levels: readonly string[]): string[] {
  return [...new Set(levels)].sort((a, b) => rankOrder(a) - rankOrder(b))
}

export function chainDraft(views: readonly DutyChainView[]): ChainDraft {
  const byKind = new Map(views.map((v) => [v.kindCode, v.levelCodes]))
  return Object.fromEntries(
    DUTY_KINDS.map((kind) => [kind, orderNearestFirst(byKind.get(kind) ?? SEED_CHAIN)]),
  ) as ChainDraft
}

/** Tick or untick one level of one kind; the other kinds are untouched. */
export function toggleLevel(draft: ChainDraft, kind: DutyKind, level: string): ChainDraft {
  const held = draft[kind]
  const next = held.includes(level) ? held.filter((l) => l !== level) : [...held, level]
  return { ...draft, [kind]: orderNearestFirst(next) }
}

export const appliesAtOnce = (levels: readonly string[]) => levels.length === 0

/** The bodies to post: one per kind whose list differs from the server's. */
export function chainBodies(draft: ChainDraft, views: readonly DutyChainView[]): DutyChainSet[] {
  const saved = chainDraft(views)
  return DUTY_KINDS.filter((kind) => draft[kind].join(',') !== saved[kind].join(',')).map((kind) => ({
    kindCode: kind,
    levelCodes: draft[kind],
  }))
}
