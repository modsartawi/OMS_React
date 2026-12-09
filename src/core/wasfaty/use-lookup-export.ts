import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { notify } from '@/core/services/notify'
import { exportLookup, type ExportColumn } from './export'

/**
 * The Export button's wiring for a Wasfaty look-up (oms 1066): writes the rows the page holds, guarded against a second
 * click while the writer loads; a failure is a toast in the page's words (`ns`, `export.*`). Copy and columns are the
 * page's.
 */
export function useLookupExport<T>(ns: string, columns: readonly ExportColumn<T>[], rows: readonly T[], fileBase: string) {
  const { t } = useTranslation(ns)
  const [writing, setWriting] = useState(false)
  const onExport = useCallback(() => {
    setWriting(true)
    exportLookup(columns, rows, (key) => t(`col.${key}`), t('export.sheet'), fileBase)
      .catch((error: unknown) => {
        console.error('wasfaty export failed', error)
        notify.error(t('export.failed'), t('export.failedHint'))
      })
      .finally(() => setWriting(false))
  }, [columns, rows, t, fileBase])
  return { onExport, disabled: rows.length === 0 || writing, label: t('export.button') }
}
