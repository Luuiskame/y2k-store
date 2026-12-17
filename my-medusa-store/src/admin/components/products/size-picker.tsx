import { Button, Input, toast } from "@medusajs/ui"
import { FormEvent, useState } from "react"

import { COMMON_SIZES, MAX_SIZE_LENGTH, sizeKey } from "../../../lib/sizes"
import { useT } from "../../i18n/use-t"
import { SizeUnits, hasSize, withSize } from "../../lib/product-edits"

/**
 * The sizes of a product: the usual ones to tap, and "Otra" for the rest. A
 * chip stays in its place once it is on, and tapping it again takes the size
 * out, so several can be tapped in a row without the next one moving.
 */
export const SizePicker = ({
  value,
  onChange,
  existing = [],
  disabled = false,
}: {
  value: SizeUnits[]
  onChange: (sizes: SizeUnits[]) => void
  /** Sizes the product already has: not offered. */
  existing?: string[]
  disabled?: boolean
}) => {
  const words = useT().catalog.stock
  const [typed, setTyped] = useState<string | null>(null)

  const chosen = value.map(({ size }) => size)
  const usual = COMMON_SIZES.filter((size) => !hasSize(existing, size))
  const sizes = [...usual, ...chosen.filter((size) => !hasSize(usual, size))]

  const toggle = (size: string) =>
    onChange(
      hasSize(chosen, size)
        ? value.filter((entry) => sizeKey(entry.size) !== sizeKey(size))
        : withSize(value, size)
    )

  const addTyped = (event: FormEvent) => {
    event.preventDefault()
    const size = (typed ?? "").trim()
    if (!size) {
      return
    }
    if (hasSize([...existing, ...chosen], size)) {
      toast.info(words.alreadyThere(size))
      return
    }
    onChange(withSize(value, size))
    setTyped(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={words.sizes}>
        {sizes.map((size) => (
          <button
            key={size}
            type="button"
            className="y2k-chip min-w-12 justify-center"
            aria-pressed={hasSize(chosen, size)}
            disabled={disabled}
            onClick={() => toggle(size)}
          >
            {size}
          </button>
        ))}
        <button
          type="button"
          className="y2k-chip"
          aria-expanded={typed !== null}
          disabled={disabled}
          onClick={() => setTyped(typed === null ? "" : null)}
        >
          {words.otherSize}
        </button>
      </div>
      {typed !== null && (
        <form className="flex items-center gap-2" onSubmit={addTyped}>
          <div className="flex-1">
            <Input
              autoFocus
              autoComplete="off"
              enterKeyHint="done"
              maxLength={MAX_SIZE_LENGTH}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={words.otherSizeExample}
              aria-label={words.otherSize}
            />
          </div>
          <Button type="submit" size="small" variant="secondary" disabled={!typed.trim()}>
            {words.add}
          </Button>
        </form>
      )}
    </div>
  )
}
