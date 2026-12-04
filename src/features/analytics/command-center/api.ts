/**
 * The command center home's server calls (oms 946; BO 4176, as shipped — 1014). Through `@/core/api` (`.claude/rules/api-envelope.md`). The scorecard (947) and the profiles (948, 949)
 * keep their calls in their own `*-api.ts` files beside this one.
 */
import { api } from '@/core/api'
import type { CcLang, CcMapsAccess, CommandCenterHome } from '@/core/models/command-center'

/** The feature's query keys. Every read is keyed by its language: an answer in one language never stands for the other. */
const CC_KEYS_ALL = ['command-center'] as const

export const CC_KEYS = {
  all: CC_KEYS_ALL,
  home: (lang: CcLang) => [...CC_KEYS_ALL, 'home', lang] as const,
  maps: [...CC_KEYS_ALL, 'maps'] as const,
}

/** The model's `maps` part, or null when it carries no key (ADR 0139). */
export function mapsOf(model: unknown): CcMapsAccess | null {
  const maps = model && typeof model === 'object' ? (model as { maps?: unknown }).maps : null
  if (!maps || typeof maps !== 'object') return null
  const { key, mapId } = maps as { key?: unknown; mapId?: unknown }
  if (typeof key !== 'string' || !key.trim()) return null
  return { key, ...(typeof mapId === 'string' && mapId ? { mapId } : {}) }
}

export const commandCenterApi = {
  /** `GET CommandCenter/Home?language=` — the latest published brief in the asked language, the runs, the regions and the points. */
  home: (lang: CcLang): Promise<CommandCenterHome> => api.get<CommandCenterHome>('CommandCenter/Home', { language: lang }),
  /**
   * The map's browser key. The home does not carry it (BO 4176): it is the analytics model's `maps` part, the same
   * `GET Analytics/Model` the analytics map chart reads (another feature: read here, not imported).
   */
  maps: async (): Promise<CcMapsAccess | null> => mapsOf(await api.get<unknown>('Analytics/Model')),
}

/** The map key: read once a session; a model without one leaves the map saying it cannot draw. */
export const mapsQuery = () => ({
  queryKey: CC_KEYS.maps,
  queryFn: commandCenterApi.maps,
  retry: false,
  staleTime: Infinity,
})

/** The home's query: asked in the page language, once per language. */
export const homeQuery = (lang: CcLang) => ({
  queryKey: CC_KEYS.home(lang),
  queryFn: () => commandCenterApi.home(lang),
  retry: false,
})
