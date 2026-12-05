import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { changeHref } from './changes'

/**
 * A change request's number, a link to its page (oms 1033). Every masters page that names a request — the request a change
 * opened, a rule's request on Blocks and uplifts, Item lists and Cover settings — links it with this. Bare, it shows the
 * number left to right; with `children` (a sentence naming the request), the sentence keeps its own direction.
 */
export default function RequestLink({ id, children }: { id: string; children?: ReactNode }) {
  return (
    <Link to={changeHref(id)} className="text-primary-800 hover:underline" dir={children ? undefined : 'ltr'} data-dp-request-link={id}>
      {children ?? id}
    </Link>
  )
}
