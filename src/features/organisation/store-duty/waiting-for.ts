/**
 * "waiting for <name>, <level> <position>" in the UI language (oms 1004). The server's `waitingForEn` is English only
 * (wire-duty §4), so the line is built from the step's fields: the person and the level in Arabic or English by
 * `localizedName`; the position has an English name only on the wire. `personId === ''` = nobody up the chain. Pure;
 * the screen words the sentence (`propose.waitingFor`, `propose.waitingForNobody`).
 */
import { localizedName } from '@/core/util/localized-name'
import type { DutyStepView } from './wire'

export interface WaitingFor {
  nobody: boolean
  name: string
  level: string
  position: string
}

export function waitingFor(step: DutyStepView, lang: string | null | undefined): WaitingFor {
  return {
    nobody: step.personId === '',
    name: localizedName({ nameEn: step.personNameEn, nameAr: step.personNameAr }, lang),
    level: localizedName({ nameEn: step.levelNameEn, nameAr: step.levelNameAr }, lang),
    position: step.positionNameEn,
  }
}
