/**
 * The return-pincode grants (BackOffice ticket 4541, spec 4536 D9), read off the ONE permissions answer (oms 914).
 * BackOffice 4540 seeds the CONTROLLER `ReturnPincode`: 03 view (`ReturnPincode.View`: the page, Load, Check, Send) and
 * AFTERTIME (`ReturnPincode.AfterTime`: an after-time pincode). The after-time role does not carry view.
 *
 * These are the same rights `GET ReturnPincodeWeb/Access` answers as `{ canView, canAfterTime }`; reading them off the
 * one permissions answer keeps the shell at one call (oms 914 retired the per-area `*\/Access` probes). Show/hide only:
 * every door checks its own grant, and Send with `A` is refused by the server without AFTERTIME (`RTP-00013`).
 */
import type { Permissions } from '@/core/permissions'

/** `ReturnPincode:03` (`canView`): the menu leaf, the page, Load, Check and Send. */
export const canViewReturnPincode = (p: Permissions): boolean => p.has('ReturnPincode:03')

/** `ReturnPincode:AFTERTIME` (`canAfterTime`): the after-time choice is offered. */
export const canIssueAfterTime = (p: Permissions): boolean => p.has('ReturnPincode:AFTERTIME')
