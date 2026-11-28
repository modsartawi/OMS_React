import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, ExternalLink, LayoutDashboard, Loader2, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { itemHref } from '@/core/analytics-routes'
import { canOpenBbyInquiry } from '@/core/bonus-buy/api'
import { useCopilotPanel } from '@/core/copilot-panel'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionFound } from '@/core/models/promotion-performance'
import { usePermissions } from '@/core/permissions'
import type { PpState } from '@/core/promotion-performance-routes'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import { saveBlob } from '@/core/util/download-file'
import { promotionApi } from './api'
import type { PpT } from './lang'
import { ASK_COPILOT_BUILT, askQuestionOf, exportName, exportRequestOf, omsLinkOf, savedViewOf } from './leave'

/**
 * Leaving the page (BackOffice spec 4504 "The page", ticket 4517; 4447 decision 8): Export to Excel (the server's
 * workbook, from the same figures), Save as view / board tile (a Personal view carrying the page's whole state; a board
 * takes it as a tile from its editor), Ask the Copilot (hidden until 4518) and the OMS bonus buy screen. Every action
 * carries the address's state (`./leave`).
 */
export default function LeaveBar({ promotion, state, lang, t }: { promotion: PromotionFound; state: PpState; lang: CcLang; t: PpT }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const permissions = usePermissions()
  const copilot = useCopilotPanel((s) => s.available)
  const [busy, setBusy] = useState<'export' | 'save' | null>(null)
  const oms = omsLinkOf(promotion, state)
  const saved = savedViewOf(promotion, state, promotion.name ? `${promotion.key} ${promotion.name}` : promotion.key)

  async function exportWorkbook() {
    setBusy('export')
    try {
      const file = await promotionApi.export(exportRequestOf(promotion, state))
      saveBlob(file.filename || exportName(promotion, t), file.blob)
    } catch (err) {
      notify.apiError(t('leave.exportFailed'), err, t('leave.exportFailed'))
    } finally {
      setBusy(null)
    }
  }

  async function saveView() {
    if (!saved) return
    setBusy('save')
    try {
      const item = await promotionApi.saveView(saved)
      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
      notify.success(t('leave.saved'), t('leave.savedHint'))
      void navigate(itemHref('view', item.id))
    } catch (err) {
      notify.apiError(t('leave.saveFailed'), err, t('leave.saveFailed'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2" data-pp-leave>
      <Button variant="secondary" onClick={exportWorkbook} disabled={busy !== null} data-pp-export>
        {busy === 'export' ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : <Download aria-hidden className="size-3.5" />}
        {t('leave.export')}
      </Button>
      {saved && (
        <Button variant="secondary" onClick={saveView} disabled={busy !== null} title={t('leave.saveHint')} data-pp-save-view>
          {busy === 'save' ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : <LayoutDashboard aria-hidden className="size-3.5" />}
          {t('leave.save')}
        </Button>
      )}
      {ASK_COPILOT_BUILT && copilot && (
        <Button variant="primary" onClick={() => useCopilotPanel.getState().prefill(askQuestionOf(promotion, state, t))} data-pp-ask>
          <Sparkles aria-hidden className="size-3.5" />
          {t('leave.ask')}
        </Button>
      )}
      {oms && permissions.settled && canOpenBbyInquiry(permissions) && (
        <Link
          to={oms}
          target="_blank"
          rel="noreferrer"
          lang={lang}
          className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline"
          data-pp-oms
        >
          <ExternalLink aria-hidden className="size-3.5" />
          {t('leave.oms')}
        </Link>
      )}
    </div>
  )
}
