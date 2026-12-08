/**
 * Field visits' grants (BackOffice spec 4966, `Seed-FieldVisits-Authorization.sql`), read off the one permissions answer:
 * `FieldVisits:01` visits (starts, answers, ends one's own visits at the stores of one's seat), `FieldVisits:03` reads by
 * reach. In core so the menu and the pages read one predicate. For drawing only: every door checks again.
 *
 * The switch (`FieldVisits:Enabled`) is not a grant: while it is off every `FieldVisits*` route is absent (404). So the
 * visit leaf is also `offered` only while `GET FieldVisits/Access` answers and says the reader may visit — a switched-off
 * server, or a reader with the grant but no seat at a visiting level, sees no leaf (oms 1061).
 */
import { api } from '@/core/api'
import type { FvAccess } from '@/core/models/field-visits'
import type { Permissions } from '@/core/permissions'

/** `FieldVisits:01` — visit one's stores. */
export const canVisitStores = (p: Permissions): boolean => p.has('FieldVisits:01')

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
