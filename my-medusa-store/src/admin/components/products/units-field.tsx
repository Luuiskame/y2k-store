import { Minus, Plus } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import type { ReactNode } from "react"

import { useT } from "../../i18n/use-t"
import { MAX_UNITS } from "../../lib/product-edits"

const Step = ({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className="shadow-borders-base bg-ui-bg-field hover:bg-ui-bg-field-hover text-ui-fg-subtle disabled:text-ui-fg-disabled focus-visible:shadow-borders-interactive-with-focus flex h-10 w-10 items-center justify-center rounded-lg outline-none"
  >
    {children}
  </button>
)

/** How many there are of a size: a minus and a plus for the thumb, or typed. */
export const UnitsField = ({
  size,
  value,
  onChange,
  min = 0,
  changed = false,
  disabled = false,
}: {
  size: string
  value: number
  onChange: (value: number) => void
  /** The minus stops here. Typing does not: 1 comes before 12. */
  min?: number
  /** Not saved yet. */
  changed?: boolean
  disabled?: boolean
}) => {
  const words = useT().catalog.stock
  const set = (next: number) =>
    onChange(Number.isFinite(next) ? Math.min(MAX_UNITS, Math.max(0, next)) : 0)

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Step
        label={words.oneLess(size)}
        disabled={disabled || value <= min}
        onClick={() => set(value - 1)}
      >
        <Minus />
      </Step>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={MAX_UNITS}
        value={value}
        disabled={disabled}
        onChange={(event) => set(Math.round(Number(event.target.value)))}
        onFocus={(event) => event.target.select()}
        aria-label={words.inWarehouse(size)}
        aria-invalid={changed && value < min}
        className={clx(
          "bg-ui-bg-field shadow-borders-base focus-visible:shadow-borders-interactive-with-active h-10 w-16 rounded-lg text-center tabular-nums outline-none",
          "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          changed ? "text-[color:var(--y2k-accent)] font-semibold" : "text-ui-fg-base"
        )}
      />
      <Step
        label={words.oneMore(size)}
        disabled={disabled || value >= MAX_UNITS}
        onClick={() => set(value + 1)}
      >
        <Plus />
      </Step>
    </div>
  )
}
