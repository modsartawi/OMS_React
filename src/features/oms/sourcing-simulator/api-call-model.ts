import type { AdvisePin, AdviseReply, AdviseRerunRequest } from '@/core/models/sourcing-run'
import type { RunAsk, SimulatorRequest } from './replan-model'
import { cartRequest } from './replan-model'

/**
 * The simulator's "Request and reply" tab: the call this page made, exactly as sent, and the same cart as a channel
 * would send it on its own route (BackOffice `docs/integrations/ADVISE-DOOR-INTEGRATION-GUIDE.md` §2–§4), so a developer
 * can play with the cart, the pins and the weights and read the JSON move beside the plans.
 */

/** The user's route, the one this page calls (`AdviseEndpoints.AdviseRoute`). */
export const USER_ROUTE = 'SourcingAdvisor/Advise'

/** The channel's route (`AdviseEndpoints.ChannelRoute`, ticket 4382). */
export const CHANNEL_ROUTE = 'SourcingAdvisor/Channel/Advise'

/** The stored-run read a run opened by its link came from (`StoredRunEndpoints`, ticket 4380). */
export const OPEN_RUN_ROUTE = 'SourcingAdvisor/Runs/Open'

/**
 * The fields only the user's route takes (guide §3, "Fields of the user's route only"). On the channel's route each is
 * refused with `ADVISE-403` naming the field, so the channel's version leaves every one of them out.
 */
export const USER_ROUTE_ONLY = ['weightSet', 'level', 'plannedFor', 'orderNumber', 'withCustomerPoint', 'basedOnRun', 'allPlans'] as const

/** What the page sent: the route and the body, as they went. A stored run opened by its link sent no body. */
export type SentCall = { kind: 'advise'; body: SimulatorRequest } | { kind: 'open'; runId: string }

/** Why a run has no channel version: a replay names an OMS order, and a stored run was read, not asked. */
export type NoChannelVersion = 'replay' | 'stored'

/**
 * The cart as a channel sends it: the run's cart and pins (never the re-run's `basedOnRun` — a channel always sends its
 * cart whole), without the user route's fields. A replay has none: a channel has no OMS order number to send.
 */
export function channelRequestOf(ask: RunAsk | null): Record<string, unknown> | NoChannelVersion {
  if (!ask) return 'stored'
  const cart = cartRequest(ask) as unknown as Record<string, unknown>
  if ('orderNumber' in cart) return 'replay'
  const out: Record<string, unknown> = {}
  for (const [field, value] of Object.entries(cart)) if (!(USER_ROUTE_ONLY as readonly string[]).includes(field)) out[field] = value
  return out
}

/** The body as text, two-space indented, as the page shows and copies it. */
export const jsonText = (value: unknown) => JSON.stringify(value, null, 2)

/**
 * A `curl` line for the channel's route, as the guide shows a call: the address and the key are the caller's own and
 * stay placeholders (guide §2: never in a file, a collection or a ticket). Single quotes in the body are escaped for a
 * POSIX shell.
 */
export function channelCurl(body: Record<string, unknown>): string {
  const data = JSON.stringify(body).replace(/'/g, `'\\''`)
  return [
    `curl -X POST '{address}/${CHANNEL_ROUTE}' \\`,
    `  -H 'x-api-key: {your key}' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -d '${data}'`,
  ].join('\n')
}

/** One top-level part of the reply, with its size, for the folded list. */
export interface ReplyPart {
  name: string
  text: string
  /** How much it holds: a list's entries, an object's fields; null for a plain value. */
  count: number | null
  /** Characters of its JSON, so a big part reads as big before it is opened. */
  size: number
}

/** The reply split by its top-level fields, in the order the server wrote them. */
export function replyParts(reply: AdviseReply): ReplyPart[] {
  return Object.entries(reply as unknown as Record<string, unknown>).map(([name, value]) => {
    const text = jsonText(value)
    const count = Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).length : null
    return { name, text, count, size: text.length }
  })
}

/**
 * The reply a channel gets for this cart, asked of the server without a second read: the run planned again on its own
 * held figures (`basedOnRun`), at the channel's plans-only level, on the candidate set (no `weightSet`: the channel sends
 * none) and with the cart's pins (a channel may send pins). The server cuts it (`RunRecordLevels.Cut`), so the page
 * never copies the cut. Hidden plans are left out, as on the channel's route (no `allPlans`).
 */
export function channelReplyAsk(runId: string, pins: AdvisePin[]): AdviseRerunRequest {
  return { basedOnRun: runId, level: 'plans', ...(pins.length ? { pins } : {}) }
}

/**
 * The channel's optional fields (guide §3) and what the server does when one is not sent: the developer's "default
 * settings". The words are the locale's (`apiCall.fields.<name>`); the list is the order the table shows.
 */
export const CHANNEL_OPTIONAL_FIELDS = ['goodsTotal', 'customer.district', 'collectFrom', 'lines[].namedStore', 'pins', 'orderRef', 'cartRef'] as const

/** Whether the request sends this optional field. */
export function sendsField(body: Record<string, unknown>, field: (typeof CHANNEL_OPTIONAL_FIELDS)[number]): boolean {
  switch (field) {
    case 'customer.district':
      return !!(body.customer as { district?: string } | undefined)?.district
    case 'lines[].namedStore':
      return ((body.lines as { namedStore?: string }[] | undefined) ?? []).some((l) => !!l.namedStore)
    default:
      return body[field] !== undefined
  }
}

/** One value on one line, `{ "a": 1, "b": "x" }`, for the payload's small parts. */
function inline(value: unknown): string {
  if (Array.isArray(value)) return value.length ? `[ ${value.map(inline).join(', ')} ]` : '[]'
  if (value && typeof value === 'object') {
    const fields = Object.entries(value as Record<string, unknown>).map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`)
    return fields.length ? `{ ${fields.join(', ')} }` : '{}'
  }
  return JSON.stringify(value)
}

/**
 * The channel's payload as an order payload reads: one field a row, one cart line (or pin) a row, the customer on one
 * row. Still JSON: it parses back to the same body.
 */
export function payloadText(body: Record<string, unknown>): string {
  const rows = Object.entries(body).map(([key, value]) => {
    const name = JSON.stringify(key)
    if (Array.isArray(value) && value.length) return `  ${name}: [\n${value.map((v) => `    ${inline(v)}`).join(',\n')}\n  ]`
    return `  ${name}: ${inline(value)}`
  })
  return `{\n${rows.join(',\n')}\n}`
}
