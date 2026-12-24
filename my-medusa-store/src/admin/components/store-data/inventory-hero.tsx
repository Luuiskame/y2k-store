import { Text } from "@medusajs/ui"

import { InventoryProduct, totalsOf } from "../../../lib/inventory-value"
import { useT } from "../../i18n/use-t"
import { formatMoney, formatNumber } from "../../lib/analytics-format"
import { Mini } from "../analytics/hero"
import { FitText } from "../common/fit-text"

/**
 * What everything on the list would sell for today, as big as it fits, and
 * the units behind it. Under them, what the figure leaves out or takes in, so
 * that nobody has to wonder.
 */
export const InventoryHero = ({
  products,
  currency,
  filtered,
}: {
  products: InventoryProduct[]
  currency: string
  filtered: boolean
}) => {
  const words = useT().storeData.inventory
  const money = (amount: number) => formatMoney(amount, currency)

  const totals = totalsOf(products)
  const drafts = totalsOf(products.filter(({ status }) => status !== "published"))
  const priced = totals.available - totals.unpriced
  const inStock = products.filter((product) => totalsOf([product]).available > 0).length

  const notes = [
    totals.full_value > totals.value &&
      words.notes.sale(money(totals.full_value - totals.value), money(totals.full_value)),
    drafts.available > 0 &&
      words.notes.drafts(
        drafts.available,
        formatNumber(drafts.available),
        money(drafts.value)
      ),
    totals.unpriced > 0 &&
      words.notes.unpriced(totals.unpriced, formatNumber(totals.unpriced)),
    totals.uncounted > 0 &&
      words.notes.uncounted(totals.uncounted, formatNumber(totals.uncounted)),
    words.notes.meaning,
  ].filter((note): note is string => !!note)

  return (
    <section
      className="y2k-hero flex flex-col gap-5 px-5 py-5 md:px-6 md:py-6"
      aria-label={filtered ? words.hero.filtered : words.hero.title}
      data-y2k-inventory-hero
    >
      <div className="flex min-w-0 flex-col gap-2">
        <span className="txt-compact-xsmall-plus text-ui-fg-subtle uppercase tracking-[0.16em]">
          {filtered ? words.hero.filtered : words.hero.title}
        </span>
        <FitText max={68} min={28} className="y2k-num y2k-hero-number">
          {money(totals.value)}
        </FitText>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {words.hero.garments(totals.available, formatNumber(totals.available))}
        </Text>
      </div>

      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Mini
          label={words.hero.toSell}
          value={formatNumber(totals.available)}
          hint={words.hero.inProducts(inStock, formatNumber(inStock))}
        />
        <Mini
          label={words.hero.average}
          value={priced > 0 ? money(totals.value / priced) : null}
          hint={words.hero.averageHint}
        />
        <Mini
          label={words.hero.stocked}
          value={formatNumber(totals.stocked)}
          hint={words.hero.stockedHint}
        />
        <Mini
          label={words.hero.reserved}
          value={formatNumber(totals.reserved)}
          hint={words.hero.reservedHint}
        />
      </dl>

      <ul className="flex flex-col gap-1">
        {notes.map((note) => (
          <li key={note}>
            <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
              {note}
            </Text>
          </li>
        ))}
      </ul>
    </section>
  )
}
