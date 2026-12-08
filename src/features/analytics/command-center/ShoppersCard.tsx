import type { CcLang } from '@/core/models/command-center'
import type { ShopperCategoryMix } from '@/core/models/shoppers'
import { definitionIn, shopperT, windowText } from '@/core/shoppers/figures'
import { MixTable } from '@/core/shoppers/ShopperTables'
import type { CcT } from './lang'

/** The server's definitions the card shows under its tables, in this order (BO 4958 `ShopperBuyerReadingService`). */
const CARD_TERMS = ['category_buyers', 'chain_wide', 'fewer'] as const

/**
 * The category profile's "Buyers by group" card (oms 1059, BackOffice spec 4952, ticket 4958): the category's member buyers
 * by frequency group and by promotion group, with their sales here, beside the chain's members in the same group — the
 * profile's `shoppers` block, counted chain-wide whatever the profile's filter. Each table ends in the server's totals
 * (the buyers here, the chain's members). Only placed when the server sent the block (`./category-view`); a reading that
 * is refused, not built or failed says why and shows no figure.
 *
 * The title is the command center's words; the rest is the shopper reading's (`@/core/shoppers`), in the page language,
 * with the server's group names and definitions.
 */
export default function ShoppersCard({ mix, lang, t }: { mix: ShopperCategoryMix; lang: CcLang; t: CcT }) {
  const st = shopperT(lang)
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-cc-profile-section="shoppers">
      <h3 className="text-sm font-semibold tracking-tight">{t('categoryProfile.section.shoppers')}</h3>
      {!mix.available ? (
        <p className="text-sm text-muted-foreground" data-shoppers-reason={mix.reason}>
          {st(`mix.reason.${mix.reason || 'unavailable'}`, { defaultValue: st('mix.reason.unavailable') })}
        </p>
      ) : !mix.found ? (
        <p className="text-sm text-muted-foreground" data-shoppers-not-found>
          {st('mix.notFound')}
        </p>
      ) : (
        <>
          <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            <span>{windowText(mix, st)}</span>
            <span>{st('moneyNote')}</span>
          </p>
          <MixTable
            name="frequency"
            here={mix.byFrequencyGroup}
            chain={mix.chain.byFrequencyGroup}
            hereTotal={mix.buyers}
            chainTotal={mix.chain.buyers}
            labelHeader={st('section.frequency')}
            lang={lang}
            t={st}
          />
          <MixTable
            name="promotion"
            here={mix.byPromotionGroup}
            chain={mix.chain.byPromotionGroup}
            hereTotal={mix.buyers}
            chainTotal={mix.chain.buyers}
            labelHeader={st('section.promotion')}
            lang={lang}
            t={st}
          />
          <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
            {CARD_TERMS.map((term) => {
              const words = definitionIn(mix.definitions, term, lang)
              return (
                words && (
                  <li key={term} data-shoppers-term={term}>
                    <bdi>{words}</bdi>
                  </li>
                )
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
