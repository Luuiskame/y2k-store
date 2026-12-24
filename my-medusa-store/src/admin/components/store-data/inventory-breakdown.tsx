import { Button, Text } from "@medusajs/ui"
import { useMemo, useState } from "react"

import {
  Dimension,
  InventoryFilters,
  InventoryProduct,
  breakdownOf,
  filterInventory,
  totalsOf,
} from "../../../lib/inventory-value"
import { useT } from "../../i18n/use-t"
import { formatMoney, formatNumber } from "../../lib/analytics-format"
import { MEASURES, Measure } from "../../lib/inventory-view"
import { BarList } from "../analytics/bar-list"
import { Section } from "../analytics/section"
import { Chip } from "../mobile/parts"

const COLLAPSED = 8

/**
 * The money or the garments by collection, category, size… The bars of what
 * is being split are always all there, with the one filtered by standing out:
 * a filter that took the others away would leave nothing to compare it with.
 */
export const InventoryBreakdown = ({
  products,
  filters,
  currency,
  dimensions,
  by,
  onBy,
  onPick,
}: {
  /** The whole inventory: the filters are put here, all but one. */
  products: InventoryProduct[]
  filters: InventoryFilters
  currency: string
  /** What there is to split it by in this store. */
  dimensions: Dimension[]
  by: Dimension
  onBy: (dimension: Dimension) => void
  onPick: (key: string | null) => void
}) => {
  const words = useT().storeData.inventory
  const [measure, setMeasure] = useState<Measure>("value")
  const [all, setAll] = useState(false)

  const { groups, repeats } = useMemo(() => {
    const shown = filterInventory(products, { ...filters, [by]: null })
    const found = breakdownOf(shown, by)
    return {
      groups:
        measure === "units" && by !== "size"
          ? [...found].sort((a, b) => b.available - a.available)
          : found,
      repeats:
        found.reduce((sum, { available }) => sum + available, 0) >
        totalsOf(shown).available,
    }
  }, [products, filters, by, measure])

  const picked = filters[by] ?? null

  return (
    <Section
      title={words.breakdown.title}
      description={words.breakdown.hint}
      actions={
        <div className="flex gap-2" role="group" aria-label={words.breakdown.measureAria}>
          {MEASURES.map((option) => (
            <Chip key={option} on={measure === option} onClick={() => setMeasure(option)}>
              {option === "value" ? words.breakdown.byValue : words.breakdown.byUnits}
            </Chip>
          ))}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="y2k-chips" role="group" aria-label={words.breakdown.title}>
          {dimensions.map((dimension) => (
            <Chip key={dimension} on={by === dimension} onClick={() => onBy(dimension)}>
              {words.dimensions[dimension]}
            </Chip>
          ))}
        </div>
        <BarList
          empty={words.products.empty}
          items={(all ? groups : groups.slice(0, COLLAPSED)).map((group) => {
            const money = formatMoney(group.value, currency)
            const units = words.breakdown.units(
              group.available,
              formatNumber(group.available)
            )
            return {
              key: group.key,
              label:
                (by === "status" ? words.statuses[group.key] : group.label) ||
                words.none[by],
              value: measure === "value" ? group.value : group.available,
              display: measure === "value" ? money : units,
              detail: measure === "value" ? units : money,
            }
          })}
          picked={picked}
          onPick={(key) => onPick(key === picked ? null : key)}
        />
        {groups.length > COLLAPSED && (
          <Button
            size="small"
            variant="transparent"
            className="self-start"
            onClick={() => setAll((value) => !value)}
          >
            {all ? words.breakdown.showLess : words.breakdown.showAll(groups.length)}
          </Button>
        )}
        {repeats && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {words.breakdown.repeated}
          </Text>
        )}
      </div>
    </Section>
  )
}
