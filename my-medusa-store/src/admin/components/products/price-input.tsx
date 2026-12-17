import { Input, clx } from "@medusajs/ui"
import type { ComponentProps } from "react"

/**
 * A price in lempiras. Text with the number pad, not a number field: those
 * drop what was typed when the decimals are written with the other key.
 */
export const PriceInput = ({ className, ...props }: ComponentProps<typeof Input>) => (
  // Its own layer, so the L stays under the dialogs that open over it.
  <div className="relative isolate">
    <span
      aria-hidden
      className="text-ui-fg-muted txt-compact-small pointer-events-none absolute inset-y-0 left-0 z-[1] flex w-8 items-center justify-center"
    >
      L
    </span>
    <Input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0.00"
      className={clx("pl-8 tabular-nums", className)}
      {...props}
    />
  </div>
)
