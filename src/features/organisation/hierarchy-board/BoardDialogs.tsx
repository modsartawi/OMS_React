import AttachDialog from './AttachDialog'
import CoverDialog from './CoverDialog'
import MoveDialog from './MoveDialog'
import PersonDialog from './PersonDialog'
import { ClosePositionDialog, MergeDialog, OpenInLineDialog, OpenPositionDialog, RenameDialog, ReparentDialog, VacateDialog } from './PositionDialogs'
import SeatDialog from './SeatDialog'
import StoreClassDialog from './StoreClassDialog'
import type { BoardDialog } from './board-actions'
import type { DialogCtx } from './dialog-ctx'

/** The one open action dialog (ticket 1002), from the board's state. A committed move empties the selection. */
export default function BoardDialogs({ dialog, ctx, onClose, onMoved }: { dialog: BoardDialog; ctx: DialogCtx; onClose: () => void; onMoved: () => void }) {
  switch (dialog.kind) {
    case 'move':
      return <MoveDialog ctx={ctx} storeCodes={dialog.storeCodes} patchId={dialog.patchId} onClose={onClose} onDone={onMoved} />
    case 'seat':
      return <SeatDialog ctx={ctx} positionId={dialog.positionId} personId={dialog.personId} onClose={onClose} />
    case 'vacate':
      return <VacateDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'open':
      return <OpenPositionDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'close':
      return <ClosePositionDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'rename':
      return <RenameDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'merge':
      return <MergeDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'reparent':
      return <ReparentDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'cover':
      return <CoverDialog ctx={ctx} positionId={dialog.positionId} onClose={onClose} />
    case 'person':
      return <PersonDialog ctx={ctx} person={dialog.person} onClose={onClose} />
    case 'openIn':
      return <OpenInLineDialog ctx={ctx} lineCode={dialog.lineCode} parent={dialog.parent} onClose={onClose} />
    case 'attach':
      return <AttachDialog ctx={ctx} line={dialog.line} onClose={onClose} />
    case 'storeClass':
      return <StoreClassDialog ctx={ctx} storeCode={dialog.storeCode} storeName={dialog.storeName} current={dialog.current} onClose={onClose} />
  }
}
