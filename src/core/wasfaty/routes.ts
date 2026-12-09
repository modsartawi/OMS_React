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

/** A store's Wasfaty login (oms 1068): `?code=<store code | EPHP licence>`. */
export const WASFATY_STORES_PATH = `${WASFATY_PATH}/stores`

/** A pharmacist's Wasfaty login (oms 1068): `?code=<staff id>`. */
export const WASFATY_STAFF_PATH = `${WASFATY_PATH}/staff`

/** The Wasfaty drug list — block, unblock, review (oms 1069): `?q=&show=&drug=&item=`. */
export const WASFATY_DRUGS_PATH = `${WASFATY_PATH}/drugs`
