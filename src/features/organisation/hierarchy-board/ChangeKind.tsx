import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'

/** The change kinds the board names (OrgChangeKinds); any other code is shown as it arrives (a machine value). */
export const KNOWN_KINDS = [
  'SEED',
  'ADD_PERSON',
  'OPEN_POSITION',
  'SEAT_PERSON',
  'END_SEAT',
  'MOVE_STORE',
  'CANCEL_PLANNED',
  'EDIT_PLANNED',
  'KEEP_OFF_TREE',
  'CLOSED_LEFT_PATCH',
  'ATTACH_LINE',
  'DETACH_LINE',
  'CLOSE_POSITION',
  'RENAME_POSITION',
  'MERGE_POSITION',
  'REPARENT_POSITION',
  'EDIT_PERSON',
  'SET_STORE_CLASS',
] as const

const KNOWN = new Set<string>(KNOWN_KINDS)

export default function ChangeKind({ kind }: { kind: string }) {
  const { t } = useTranslation('hierarchy-board')
  return KNOWN.has(kind) ? <>{t(`log.kind.${kind}`)}</> : <Ltr>{kind}</Ltr>
}
