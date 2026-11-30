import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { apiErrorMessage } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { refusalWordsIn } from './reach'

/**
 * A command center read's three states (oms 946-949): waiting (the page's sentence), failed (the server's message, or
 * the page's sentence, through `apiErrorMessage`), or its answer drawn by `children`.
 */
export default function QueryState<T>({
  query,
  loading,
  failed,
  lang,
  children,
}: {
  query: UseQueryResult<T>
  loading: string
  failed: string
  /** The page language: a refusal carrying its own words (spec 4457: "not one of your stores") is shown in it. */
  lang?: CcLang
  children: (data: T) => ReactNode
}) {
  if (query.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {loading}
      </p>
    )
  if (query.isError) return <ErrorBanner message={(lang && refusalWordsIn(query.error, lang)) || apiErrorMessage(query.error, failed)} />
  return <>{children(query.data)}</>
}
