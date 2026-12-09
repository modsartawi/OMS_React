/**
 * The Wasfaty area's addresses (BackOffice spec 5005 D3, oms 1066). The area is mounted at `/wasfaty` by
 * `app/wasfaty-routes.tsx`; the menu (`layout/menu-wasfaty.ts`) and any cross-page link read these, so a path is
 * spelled once.
 */
export const WASFATY_PATH = '/wasfaty'

/** Erx look-up by reference: `?ref=<reference>&open=<erx row id>`. */
export const WASFATY_ERXS_PATH = `${WASFATY_PATH}/erxs`

/** Approval look-up by reference: `?ref=<reference>&open=<approval row id>`. */
export const WASFATY_APPROVALS_PATH = `${WASFATY_PATH}/approvals`
