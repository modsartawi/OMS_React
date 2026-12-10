import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import { saveBlob } from '@/core/util/download-file'

/** An export file the server wrote (oms 1084): the bytes and the name to save them under. */
export interface LoginExportFile {
  blob: Blob
  fileName: string
}

/**
 * The Export button of a Wasfaty login list (oms 1084, BackOffice 5062): the SERVER writes the filtered list
 * (`…/Export?filter=`, every matching login, no page, never a password) and the browser saves it. Guarded against a
 * second click while it runs; a failure is a toast in the page's words (`ns`, `list.exportFailed`) with the server's.
 */
export function useLoginExport(ns: string, fetchFile: () => Promise<LoginExportFile>) {
  const { t } = useTranslation(ns)
  const [exporting, setExporting] = useState(false)
  const onExport = useCallback(() => {
    setExporting(true)
    fetchFile()
      .then((file) => saveBlob(file.fileName, file.blob))
      .catch((error: unknown) => notify.error(t('list.exportFailed'), apiErrorMessage(error, t('list.exportFailedHint'))))
      .finally(() => setExporting(false))
  }, [fetchFile, t])
  return { onExport, exporting }
}
