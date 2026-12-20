import { Minus, Plus, Trash } from "@medusajs/icons"
import { Text } from "@medusajs/ui"

import { useT } from "../../i18n/use-t"
import { formatMoney } from "../../lib/analytics-format"
import { Line, maxQuantity, setQuantity } from "../../lib/manual-order-form"
import { StepButton } from "../common/step-button"
import { Thumb } from "../common/thumb"

const LineRow = ({
  line,
  currency,
  onQuantity,
}: {
  line: Line
  currency: string
  onQuantity: (quantity: number) => void
}) => {
  const words = useT().manualOrder.picker
  const max = maxQuantity(line)
  const over = line.quantity > max
  const name = [line.title, line.variant_title].filter(Boolean).join(" ")

  return (
    <li className="flex gap-3 px-6 py-3">
      <Thumb src={line.thumbnail} alt="" size="md" />
      {/* Whole names: what tells two garments apart comes last in them. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
        <Text size="small" leading="compact" weight="plus" className="md:flex-1">
          {line.title}
        </Text>
        <div className="flex items-center justify-between gap-3">
          <Text
            size="small"
            leading="compact"
            className={over ? "text-ui-fg-error" : "text-ui-fg-subtle"}
          >
            {[
              line.variant_title,
              line.price !== null ? formatMoney(line.price, currency) : null,
              over ? words.onlyThereAre(max) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <div className="flex shrink-0 items-center gap-1">
            <StepButton
              onClick={() => onQuantity(line.quantity - 1)}
              label={line.quantity === 1 ? words.remove(name) : words.oneLess(name)}
            >
              {line.quantity === 1 ? <Trash /> : <Minus />}
            </StepButton>
            <span
              className="txt-compact-medium-plus w-7 text-center tabular-nums"
              aria-label={words.quantity(line.quantity)}
            >
              {line.quantity}
            </span>
            <StepButton
              onClick={() => onQuantity(line.quantity + 1)}
              disabled={line.quantity >= max}
              label={words.oneMore(name)}
            >
              <Plus />
            </StepButton>
          </div>
        </div>
      </div>
    </li>
  )
}

/** What the order has so far, and how many of each. */
export const OrderLines = ({
  lines,
  currency,
  onChange,
}: {
  lines: Line[]
  currency: string
  onChange: (lines: Line[]) => void
}) => {
  const words = useT().manualOrder.picker

  return (
    <ul className="divide-y" aria-label={words.linesAria}>
      {lines.map((line) => (
        <LineRow
          key={line.variant_id}
          line={line}
          currency={currency}
          onQuantity={(quantity) => onChange(setQuantity(lines, line.variant_id, quantity))}
        />
      ))}
    </ul>
  )
}
