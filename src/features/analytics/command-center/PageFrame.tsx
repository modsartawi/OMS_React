import { useEffect, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { dirOf } from '@/core/command-center-routes'
import { usePermissions } from '@/core/permissions'
import type { Permissions } from '@/core/permissions'
import ScreenGate from '@/core/ui/ScreenGate'
import { useViewAs } from '@/core/view-as'
import { canOpenCommandCenter, commandCenterNotOffered } from './access'
import LanguageSwitch from './LanguageSwitch'
import { NS, useCcLang, type CcPageLang } from './lang'

/**
 * The frame every command center page stands in (oms 946, 948, 949):
 *
 * - **Absent while the server does not offer it** (ticket 946 "the page is absent when the server does not offer it";
 *   "Nothing is shown until the server switch is on"): with the grant held but `commandCenterOn` off, the page is the
 *   app's own not-found — the catch-all route's redirect home (`app/router.tsx` `path: '*'`), never a sentence.
 * - **Behind the analytics view grant** (`canOpenCommandCenter`, the menu leaf's own predicate), its gate sentences in
 *   the page language (the gate takes the page's translator).
 * - **In the page language** (`?lang=`, decisions §3): its root carries `dir` and `lang`, and the language switch
 *   stands at its end, beside the page's `lead` (the home's status line).
 * - **A page on its own grant** (1042, the cluster alerts on `ClusterAlerts:03`) hands in its predicates (`can`,
 *   `notOffered`) and where its gate sentences live (`gateKeys`); the rest read the analytics view grant.
 */
export default function PageFrame({
  titleKey,
  subtitleKey,
  lead,
  children,
  can = canOpenCommandCenter,
  notOffered = commandCenterNotOffered,
  gateKeys,
}: {
  titleKey: string
  subtitleKey: string
  lead?: (cc: CcPageLang) => ReactNode
  children: (cc: CcPageLang) => ReactNode
  /** The page's own gate predicate (its menu leaf's). Default: the analytics view grant and the server's switch. */
  can?: (p: Permissions) => boolean
  /** The grant is held but the page is not offered: the app's not-found. */
  notOffered?: (p: Permissions) => boolean
  /** Where the gate's five sentences live in the namespace (`ScreenGate`'s `keyPrefix`). Default `access`. */
  gateKeys?: string
}) {
  const cc = useCcLang()
  const permissions = usePermissions()
  const { lang, t, setLang } = cc
  // Spec 4457 (4558, 4561): the Command Center is not part of view-as (its doors refuse the header), so opening it
  // leaves view-as: the page is always the reader's own, and nothing marks it as anyone else's.
  useEffect(() => useViewAs.getState().leave(), [])
  if (notOffered(permissions)) return <Navigate to="/" replace />
  return (
    <div dir={dirOf(lang)} lang={lang} className="h-full" data-cc-page>
      <ScreenGate can={can} ns={NS} keyPrefix={gateKeys} t={t} title={t(titleKey)} subtitle={t(subtitleKey)}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">{lead?.(cc)}</div>
            <LanguageSwitch lang={lang} onChange={setLang} t={t} />
          </div>
          {children(cc)}
        </div>
      </ScreenGate>
    </div>
  )
}
