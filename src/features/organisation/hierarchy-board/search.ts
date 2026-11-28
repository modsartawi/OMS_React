/**
 * The search drop-down's model (ticket 1001), pure: `OrganisationWeb/Search` already groups its answer; this fixes the
 * order (stores, people, positions), drops an empty group, and labels each item in the page's language. Picking an
 * item focuses its position (`focus`), or for a store the patch that holds it (`storeCode`, resolved on the tree).
 */
import { localizedName } from '@/core/util/localized-name'
import type { OrgSearchResult } from './wire'

export const SEARCH_GROUPS = ['stores', 'people', 'positions'] as const
export type SearchGroupName = (typeof SEARCH_GROUPS)[number]

export interface SearchItem {
  kind: 'store' | 'person' | 'position'
  /** Unique within its group. */
  key: string
  /** A machine value shown beside the label (store code, employee number); null for a position. */
  code: string | null
  /** Free text: the store's (English-only) name, the person's or position's name in the language. */
  label: string
  /** The position to focus on pick (a person's seat; a position itself); null when only the tree can tell. */
  focus: string | null
  /** A store: focus the patch that holds it. */
  storeCode: string | null
}

export interface SearchGroup {
  group: SearchGroupName
  items: SearchItem[]
}

export function groupResults(result: OrgSearchResult, lang: string): SearchGroup[] {
  const groups: Record<SearchGroupName, SearchItem[]> = {
    stores: (result.stores ?? []).map((s) => ({
      kind: 'store',
      key: s.storeCode,
      code: s.storeCode,
      label: s.nameEn,
      focus: null,
      storeCode: s.storeCode,
    })),
    people: (result.people ?? []).map((p) => ({
      kind: 'person',
      key: p.personId,
      code: p.employeeNumber,
      label: localizedName(p, lang),
      focus: p.seatPositionId ?? null,
      storeCode: null,
    })),
    positions: (result.positions ?? []).map((p) => ({
      kind: 'position',
      key: p.positionId,
      code: null,
      label: localizedName(p, lang),
      focus: p.positionId,
      storeCode: null,
    })),
  }
  return SEARCH_GROUPS.filter((g) => groups[g].length > 0).map((group) => ({ group, items: groups[group] }))
}
