/**
 * "My categories" read for the page (oms 1046, BackOffice spec 4773, ticket 4776): which manager the URL names, the
 * switch, the picker's choices and where a count links. Pure; the server counts every figure (BO
 * `CommandCenterCategoryManagerPage`), the page lays them out.
 */
import { ApiError, apiErrorCode } from '@/core/api'
import { COMMAND_CENTER_PATH, NO_CATEGORY_MANAGER } from '@/core/command-center-routes'
import type { CcLang } from '@/core/models/command-center'
import type { CcCategoryManagerList, CcCategoryManagerView } from '@/core/models/command-center-price-index'
import { fsi } from '@/core/util/bidi'
import type { CcT } from './lang'

const MANAGER = 'manager'

/**
 * The page is switched off (`CommandCenter:PriceIndex` not X): its routes are absent, a bare 404 with no error code (the
 * supply room's decision O8: no permissions extra). A coded 404 is a refusal, not the switch.
 */
export const isSwitchedOff = (error: unknown): boolean => error instanceof ApiError && error.statusCode === 404 && !apiErrorCode(error)

/** The manager the URL names: '' = the reader's own page, a user id, or `none` (the categories no manager owns). */
export const managerOf = (params: URLSearchParams): string => (params.get(MANAGER) ?? '').trim()

/** The same URL on another manager's page, every other parameter (the language) kept; the reader's own names nothing. */
export function withManager(params: URLSearchParams, manager: string): URLSearchParams {
  const next = new URLSearchParams(params)
  if (manager) next.set(MANAGER, manager)
  else next.delete(MANAGER)
  return next
}

/** One choice of the picker: its value for `withManager`, and its words (a string-only sink: data isolated by `fsi`). */
export interface ManagerChoice {
  value: string
  label: string
}

/** Me first, then every manager by the server's order with their category count, then the categories no one owns. */
export function managerChoices(list: CcCategoryManagerList | undefined, t: CcT): ManagerChoice[] {
  const managers = (list?.managers ?? []).map((m) => ({
    value: m.userId,
    label: t('myCategories.picker.manager', { name: fsi(m.name || m.userId), count: m.categories }),
  }))
  return [
    { value: '', label: t('myCategories.picker.me') },
    ...managers,
    { value: NO_CATEGORY_MANAGER, label: t('myCategories.picker.none', { count: list?.unownedCategories ?? 0 }) },
  ]
}

/** Whose page this is, in the page's words. */
export function whoseWords(view: Pick<CcCategoryManagerView, 'manager' | 'isMe' | 'unowned'>, t: CcT): string {
  if (view.unowned) return t('myCategories.whose.none')
  if (view.isMe || !view.manager) return t('myCategories.whose.me')
  return t('myCategories.whose.other', { name: fsi(view.manager.name || view.manager.userId) })
}

/**
 * The cluster alerts list (spec 4756's page, linked by its path, never imported): the reader's own categories on their
 * own page; every category (`all=1`) on another manager's, which the list honours for a reader who may see them all.
 */
export const clusterAlertsListHref = ({ isMe, lang }: { isMe: boolean; lang?: CcLang }): string => {
  const query = new URLSearchParams()
  if (!isMe) query.set('all', '1')
  if (lang) query.set('lang', lang)
  const s = query.toString()
  return `${COMMAND_CENTER_PATH}/cluster-alerts${s ? `?${s}` : ''}`
}
