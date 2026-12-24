import { Select, clx } from "@medusajs/ui"

import type { Dimension } from "../../../lib/inventory-value"
import { useT } from "../../i18n/use-t"

/**
 * An option cannot be empty in Medusa's Select, and "sin colección" is. Real
 * ones carry a mark in front, so no name can be taken for "todas".
 */
const ALL = "all"
const toOption = (key: string | null): string => (key === null ? ALL : `=${key}`)
const fromOption = (option: string): string | null =>
  option === ALL ? null : option.slice(1)

export type FilterOption = { key: string; label: string }

/** One thing to filter by: a pill with its name, or with what was chosen. */
export const FilterSelect = ({
  dimension,
  options,
  value,
  onChange,
}: {
  dimension: Dimension
  options: FilterOption[]
  value: string | null
  onChange: (value: string | null) => void
}) => {
  const words = useT().storeData.inventory
  const name = words.dimensions[dimension]
  const chosen = options.find(({ key }) => key === value)?.label ?? value
  const on = value !== null

  return (
    <Select
      value={toOption(value)}
      onValueChange={(option) => onChange(fromOption(option))}
    >
      <Select.Trigger
        aria-label={name}
        data-filter={dimension}
        className={clx(
          "bg-ui-bg-base shadow-borders-base text-ui-fg-subtle h-[34px] w-auto max-w-60 shrink-0 gap-x-1.5 rounded-full px-3.5",
          "[&>span]:truncate [&_svg]:shrink-0",
          on && "[&_svg]:text-current"
        )}
        // The same as a chip that is on (theme.css).
        style={on ? { backgroundColor: "var(--y2k-fill)", color: "#fff" } : undefined}
      >
        <Select.Value>{on ? chosen || words.none[dimension] : name}</Select.Value>
      </Select.Trigger>
      <Select.Content>
        <Select.Item value={ALL}>{words.any[dimension]}</Select.Item>
        {options.map(({ key, label }) => (
          <Select.Item key={key} value={toOption(key)}>
            {label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  )
}
