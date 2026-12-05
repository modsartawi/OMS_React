import { BULK_STORES_MAX } from '@/core/models/hybris-stock'
import { pastedCodes } from '@/core/util/code-list'

// The bulk Enable / Disable dialog's pure reading of the pasted store codes (BackOffice 4801).

/** Store codes as pasted (the core paste rule: split on space, comma or line, repeats collapsed, order kept), upper-cased
 *  the way the store master spells them, repeats that differ only by case collapsed too. */
export function parseStoreCodes(text: string): string[] {
  const seen = new Set<string>()
  const codes: string[] = []
  for (const code of pastedCodes(text)) {
    const upper = code.toUpperCase()
    if (seen.has(upper)) continue
    seen.add(upper)
    codes.push(upper)
  }
  return codes
}

export type BulkStoresBlock = 'none' | 'tooMany'

/** Why the batch cannot be sent yet (`bulk.block.<kind>`), or `null`. The door's limit is checked before it is asked. */
export function bulkStoresBlock(codes: readonly string[]): BulkStoresBlock | null {
  if (codes.length === 0) return 'none'
  if (codes.length > BULK_STORES_MAX) return 'tooMany'
  return null
}
