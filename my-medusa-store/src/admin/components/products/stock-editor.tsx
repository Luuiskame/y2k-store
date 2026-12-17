import { Plus } from "@medusajs/icons"
import { Button, Text, clx } from "@medusajs/ui"
import { ReactNode, useEffect, useState } from "react"

import { useT } from "../../i18n/use-t"
import type { CompactVariant } from "../../lib/compact"
import { priceText } from "../../lib/price"
import {
  EditableProduct,
  Edits,
  NO_EDITS,
  basePrice,
  belowOrders,
  changesOf,
  overCurrent,
  pendingEdits,
  withUnits,
} from "../../lib/product-edits"
import { priceRange, stockLevel } from "../../lib/products-format"
import { useSaveProduct } from "../../lib/use-products"
import { PriceInput } from "./price-input"
import { SizePicker } from "./size-picker"
import { UnitsField } from "./units-field"

const Row = ({
  name,
  note,
  tone,
  children,
}: {
  name: string
  note: string
  tone?: "out" | "low"
  children?: ReactNode
}) => (
  <li className="flex items-center justify-between gap-3 py-2.5">
    <div className="flex min-w-0 flex-col gap-0.5">
      <Text size="small" leading="compact" weight="plus" className="truncate">
        {name}
      </Text>
      <Text
        size="xsmall"
        leading="compact"
        className={
          tone === "out"
            ? "text-ui-fg-error"
            : tone === "low"
            ? "text-ui-tag-orange-text"
            : "text-ui-fg-subtle"
        }
      >
        {note}
      </Text>
    </div>
    {children}
  </li>
)

/** A size the product has: how many can be sold, and how many there are. */
const VariantRow = ({
  variant,
  units,
  onUnits,
  disabled,
}: {
  variant: CompactVariant
  /** As edited; undefined while it is not. */
  units: number | undefined
  onUnits: (value: number) => void
  disabled: boolean
}) => {
  const t = useT()
  const words = t.catalog.stock
  const { stock } = variant
  const name = variant.title || t.catalog.oneSize
  const reserved = stock?.reserved ?? 0
  const available =
    stock && units !== undefined ? Math.max(0, units - reserved) : variant.available
  const level = stockLevel(available)
  const tooFew = belowOrders(variant, units)

  return (
    <Row
      name={name}
      tone={tooFew || level === "out" ? "out" : level === "low" ? "low" : undefined}
      note={
        tooFew
          ? words.heldByOrders(reserved)
          : available === null
          ? words.untracked
          : [
              level === "out" ? words.out : words.available(available),
              reserved > 0 ? words.inOrders(reserved) : null,
            ]
              .filter(Boolean)
              .join(" · ")
      }
    >
      {stock ? (
        <UnitsField
          size={name}
          value={units ?? stock.stocked}
          onChange={onUnits}
          min={reserved}
          changed={units !== undefined && units !== stock.stocked}
          disabled={disabled}
        />
      ) : (
        variant.available !== null && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-muted shrink-0">
            {words.severalWarehouses}
          </Text>
        )
      )}
    </Row>
  )
}

const PriceRow = ({
  product,
  currency,
  typed,
  invalid,
  onType,
  disabled,
}: {
  product: EditableProduct
  currency: string
  typed: string | null
  invalid: boolean
  onType: (text: string) => void
  disabled: boolean
}) => {
  const words = useT().catalog.stock
  const price = basePrice(product)
  // A sale or a price list, which a change of the price leaves alone.
  const sells = product.variants.some(
    (variant) => variant.price !== null && variant.price !== variant.base_price
  )

  return (
    <div className="flex flex-col gap-1.5 py-3">
      <label className="flex items-center justify-between gap-3">
        <Text as="span" size="small" leading="compact" weight="plus">
          {words.price}
        </Text>
        <span className="w-36">
          <PriceInput
            value={typed ?? (price === null ? "" : priceText(price))}
            onChange={(event) => onType(event.target.value)}
            onFocus={(event) => event.target.select()}
            aria-invalid={invalid}
            disabled={disabled}
            className={clx("h-10", typed !== null && "text-[color:var(--y2k-accent)]")}
          />
        </span>
      </label>
      {invalid ? (
        <Text size="xsmall" leading="compact" className="text-ui-fg-error" role="alert">
          {words.badPrice}
        </Text>
      ) : sells ? (
        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
          {words.sellsAt(priceRange(product, currency))}
        </Text>
      ) : (
        price === null &&
        product.variants.length > 0 && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {words.pricesApart}
          </Text>
        )
      )}
    </div>
  )
}

/**
 * The sizes of a product with how many there are of each, sizes to add and,
 * on its own page, its price. Nothing is sent until "Guardar", and then all
 * of it at once.
 *
 * The number edited is what is in the warehouse; what can be sold is that
 * minus what open orders have set aside.
 */
export const StockEditor = ({
  product,
  shows = () => true,
  currency,
  className,
}: {
  product: EditableProduct
  /** Which of its sizes to list. */
  shows?: (variant: CompactVariant) => boolean
  /** Given where the price is edited too. */
  currency?: string
  /** The side padding of the card it is in. */
  className: string
}) => {
  const words = useT().catalog.stock
  const save = useSaveProduct(product)
  const [edits, setEdits] = useState<Edits>(NO_EDITS)
  const [adding, setAdding] = useState(false)

  const edit = (patch: Partial<Edits>) => setEdits((current) => ({ ...current, ...patch }))
  const reset = () => {
    setEdits(NO_EDITS)
    setAdding(false)
  }
  // Said by the server, and why: not a request that never got there.
  const refused = (error: Error) => {
    if ((error as { status?: number }).status === 400) {
      setEdits(overCurrent)
    }
  }

  // What was read again by now says the same is not an edit any more.
  useEffect(() => setEdits((current) => pendingEdits(product, current)), [product])

  const { changes, count, badPrice, valid } = changesOf(product, edits)
  const disabled = save.isPending
  // One with something to save stays, whatever the list is filtered by.
  const listed = product.variants.filter(
    (variant) => shows(variant) || variant.id in edits.units
  )

  return (
    <div className="flex flex-col divide-y">
      <div className={clx("flex flex-col divide-y", className)}>
        {currency && (
          <PriceRow
            product={product}
            currency={currency}
            typed={edits.price}
            invalid={badPrice}
            onType={(price) => edit({ price })}
            disabled={disabled}
          />
        )}
        <ul className="divide-y">
          {listed.map((variant) => (
            <VariantRow
              key={variant.id}
              variant={variant}
              units={edits.units[variant.id]?.units}
              onUnits={(units) =>
                setEdits((current) => withUnits(current, variant, units))
              }
              disabled={disabled}
            />
          ))}
          {edits.added.map(({ size, units }) => (
            <Row key={size} name={size} note={words.newSize}>
              <UnitsField
                size={size}
                value={units}
                onChange={(value) =>
                  setEdits((current) => ({
                    ...current,
                    added: current.added.map((entry) =>
                      entry.size === size ? { size, units: value } : entry
                    ),
                  }))
                }
                changed
                disabled={disabled}
              />
            </Row>
          ))}
        </ul>
        {product.takes_sizes && (
          <div className="flex flex-col gap-3 py-1">
            <button
              type="button"
              aria-expanded={adding}
              disabled={disabled}
              onClick={() => setAdding(!adding)}
              className="text-ui-fg-subtle hover:text-ui-fg-base txt-compact-small-plus focus-visible:shadow-borders-interactive-with-focus flex h-10 w-fit items-center gap-2 rounded-lg outline-none"
            >
              <Plus className={clx("transition-transform", adding && "rotate-45")} />
              {words.addSize}
            </button>
            {adding && (
              <div className="pb-3">
                <SizePicker
                  value={edits.added}
                  onChange={(added) => edit({ added })}
                  existing={product.variants.map((variant) => variant.title)}
                  disabled={disabled}
                />
              </div>
            )}
          </div>
        )}
      </div>
      {count > 0 && (
        <div className={clx("flex items-center justify-end gap-2 py-3", className)}>
          <Button size="small" variant="secondary" onClick={reset} disabled={disabled}>
            {words.undo}
          </Button>
          <Button
            size="small"
            onClick={() => save.mutate(changes, { onSuccess: reset, onError: refused })}
            isLoading={disabled}
            disabled={disabled || !valid}
          >
            {words.save(count)}
          </Button>
        </div>
      )}
    </div>
  )
}
