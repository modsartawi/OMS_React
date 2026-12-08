/**
 * Field visits' grants (BackOffice spec 4966, `Seed-FieldVisits-Authorization.sql`), read off the one permissions answer:
 * `FieldVisits:01` visits (starts, answers, ends one's own visits at the stores of one's seat), `FieldVisits:03` reads by
 * reach. In core so the menu and the pages read one predicate. For drawing only: every door checks again.
 *
 * The switch (`FieldVisits:Enabled`) is not a grant: while it is off every `FieldVisits*` route is absent (404). So the
 * visit leaf is also `offered` only while `GET FieldVisits/Access` answers and says the reader may visit — a switched-off
 * server, or a reader with the grant but no seat at a visiting level, sees no leaf (oms 1061).
 */
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/core/api'
import type { FvAccess } from '@/core/models/field-visits'
import type { Permissions } from '@/core/permissions'

/** `FieldVisits:01` — visit one's stores. */
export const canVisitStores = (p: Permissions): boolean => p.has('FieldVisits:01')

/** `FieldVisits:03` — read visits, open points and scores by reach; a store's reader marks its points done (oms 1062). */
export const canViewFieldVisits = (p: Permissions): boolean => p.has('FieldVisits:03')

/** The plan: a visitor plans their own month, a reader reads the months of the visitors under them (BackOffice 4971). */
export const canOpenFieldVisitPlan = (p: Permissions): boolean => canVisitStores(p) || canViewFieldVisits(p)

/** `FieldVisitsChecklist:02` — maintain and import the checklist (BackOffice 4968). */
export const canMaintainFieldVisitChecklist = (p: Permissions): boolean => p.has('FieldVisitsChecklist:02')

/** `GET FieldVisits/Access`; a missing part reads as no. Throws the 404 of a switched-off server. */
export async function readFieldVisitAccess(): Promise<FvAccess> {
  const a = await api.get<Partial<FvAccess> | null>('FieldVisits/Access')
  return {
    canVisit: a?.canVisit === true,
    canView: a?.canView === true,
    canMaintainChecklist: a?.canMaintainChecklist === true,
    canReadHr: a?.canReadHr === true,
    level: a?.level ?? '',
    stores: a?.stores ?? [],
  }
}

export const FV_REACH_KEY = ['field-visits', 'access'] as const

/** The menu's door for the visit leaf: offered while Access answers that the reader may visit (a 404 = switched off = no). */
export const FIELD_VISIT_OFFER = {
  queryKey: [...FV_REACH_KEY, 'offered'] as const,
  queryFn: async (): Promise<boolean> => (await readFieldVisitAccess()).canVisit,
}

/** The menu's doors for the desktop leaves (oms 1062): offered while Access answers (404 = switched off) and says so. */
export const FIELD_VISIT_PLAN_OFFER = {
  queryKey: [...FV_REACH_KEY, 'offered', 'plan'] as const,
  queryFn: async (): Promise<boolean> => {
    const a = await readFieldVisitAccess()
    return a.canVisit || a.canView
  },
}
export const FIELD_VISIT_VIEW_OFFER = {
  queryKey: [...FV_REACH_KEY, 'offered', 'view'] as const,
  queryFn: async (): Promise<boolean> => (await readFieldVisitAccess()).canView,
}
export const FIELD_VISIT_CHECKLIST_OFFER = {
  queryKey: [...FV_REACH_KEY, 'offered', 'checklist'] as const,
  queryFn: async (): Promise<boolean> => (await readFieldVisitAccess()).canMaintainChecklist,
}

/** The reader's Access answer for a page; `off` = a 404 = the server's switch is off. */
export function useFvAccess() {
  const access = useQuery({ queryKey: FV_REACH_KEY, queryFn: readFieldVisitAccess, retry: false, staleTime: 60_000 })
  const off = access.error instanceof ApiError && access.error.statusCode === 404
  return { access, off }
}
