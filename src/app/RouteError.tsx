import { useEffect, useState } from 'react'
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { isStaleChunkError, reloadForNewBuild } from './stale-build'

/**
 * The router's error screen (2026-12-03). Before it there was none, so any failure in a screen showed React Router's
 * raw "Unexpected Application Error!" with a stack. Inside the shell it replaces only the page, so the menu stays.
 * A screen from an older build (a tab open across a deploy) reloads itself once instead.
 */
export default function RouteError() {
  const error = useRouteError()
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const stale = isStaleChunkError(error)
  const [reloading] = useState(() => stale && reloadForNewBuild())

  useEffect(() => {
    if (!reloading) console.error(error)
  }, [error, reloading])

  if (reloading) return <p className="p-6 text-sm text-muted-foreground">{t('routeError.newVersion')}</p>

  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error)
  return (
    <div className="p-6" data-route-error="">
      <ErrorBanner className="p-3" title={t(stale ? 'routeError.staleTitle' : 'routeError.title')} message={t(stale ? 'routeError.staleBody' : 'routeError.body')}>
        <p className="mt-1 font-mono text-xs opacity-80">
          <bdi>{detail}</bdi>
        </p>
        <div className="mt-3 flex gap-2">
          <Button onClick={() => window.location.reload()}>{t('routeError.reload')}</Button>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            {t('routeError.back')}
          </Button>
        </div>
      </ErrorBanner>
    </div>
  )
}
