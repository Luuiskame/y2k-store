import { Minus, Trash } from "@medusajs/icons"
import { Button, Text, clx } from "@medusajs/ui"
import { memo, useDeferredValue, useMemo, useState } from "react"

import { isOfSize } from "../../../lib/product-search"
import { useT } from "../../i18n/use-t"
import { Facet, browse } from "../../lib/browse"
import {
  CompactProduct,
  CompactVariant,
  errorMessage,
  useCatalog,
} from "../../lib/compact"
import {
  Line,
  addVariant,
  isSellable,
  maxQuantity,
  setQuantity,
} from "../../lib/manual-order-form"
import { priceRange, stockLevel } from "../../lib/products-format"
import { useScreenful } from "../../lib/use-screenful"
import { Thumb } from "../common/thumb"
import { Chip, SearchField, SoldOutHeading } from "../mobile/parts"

/**
 * A size to add. Tapping it again takes one more, so it stays where it is
 * once it is in the order, and what takes one out shows up after it.
 */
const SizeButton = ({
  product,
  variant,
  quantity,
  onAdd,
  onLess,
}: {
  product: CompactProduct
  variant: CompactVariant
  /** How many of it are in the order. */
  quantity: number
  onAdd: () => void
  onLess: () => void
}) => {
  const t = useT()
  const words = t.manualOrder.picker
  const { available } = variant
  const name = variant.title || t.catalog.oneSize
  const title = `${product.title} ${name}`

  const note =
    available === null || (available <= 0 && variant.allow_backorder)
      ? quantity > 0
        ? `×${quantity}`
        : available === null
        ? ""
        : words.backorder
      : quantity > 0
      ? words.taken(quantity, available)
      : words.left(available)

  return (
    <div
      className={clx(
        "flex h-11 min-w-0 rounded-lg transition-colors",
        quantity > 0
          ? "bg-[color:var(--y2k-fill)] text-white"
          : "shadow-borders-base bg-ui-bg-field hover:bg-ui-bg-field-hover text-ui-fg-base"
      )}
    >
      <button
        type="button"
        onClick={onAdd}
        disabled={!isSellable(variant) || quantity >= maxQuantity(variant)}
        aria-label={words.add(product.title, variant.title)}
        className={clx(
          "focus-visible:shadow-borders-interactive-with-focus flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-lg pl-3 outline-none",
          quantity === 0 && "pr-3"
        )}
      >
        <span className="txt-compact-small-plus shrink-0">{name}</span>
        <span
          className={clx(
            "txt-compact-xsmall truncate tabular-nums",
            quantity === 0 &&
              (stockLevel(available) === "low"
                ? "text-ui-tag-orange-text"
                : "text-ui-fg-muted")
          )}
        >
          {note}
        </span>
      </button>
      {quantity > 0 && (
        <button
          type="button"
          onClick={onLess}
          aria-label={quantity === 1 ? words.remove(title) : words.oneLess(title)}
          className="focus-visible:shadow-borders-interactive-with-focus flex w-10 shrink-0 items-center justify-center rounded-lg outline-none"
        >
          {quantity === 1 ? <Trash /> : <Minus />}
        </button>
      )}
    </div>
  )
}

/** A product with a button for each size there is, and the ones there are not. */
const ProductRow = memo(function ProductRow({
  product,
  sizes,
  currency,
  lines,
  onChange,
}: {
  product: CompactProduct
  /** The sizes asked for; none is any of them. */
  sizes: readonly string[]
  currency: string
  lines: Line[]
  onChange: (lines: Line[]) => void
}) {
  const t = useT()
  const quantityOf = (variant: CompactVariant) =>
    lines.find((line) => line.variant_id === variant.id)?.quantity ?? 0

  const asked = product.variants.filter((variant) => isOfSize(variant, sizes))
  // What is in the order can always be taken out of it.
  const offered = product.variants.filter(
    (variant) =>
      quantityOf(variant) > 0 || (asked.includes(variant) && isSellable(variant))
  )
  const out = asked
    .filter((variant) => !offered.includes(variant))
    .map((variant) => variant.title || t.catalog.oneSize)

  return (
    <li className="flex gap-3 px-4 py-3 md:px-6">
      <Thumb
        src={product.thumbnail}
        alt=""
        size={offered.length > 0 ? "xl" : "md"}
        className={clx(offered.length === 0 && "opacity-60")}
      />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
        <div className="flex flex-col gap-0.5">
          <Text
            size="base"
            leading="compact"
            weight="plus"
            className={clx(offered.length === 0 && "text-ui-fg-subtle")}
          >
            {product.title}
          </Text>
          {/* "relative" frames the hidden text, which would stretch the app. */}
          <div className="text-ui-fg-subtle txt-compact-small relative flex flex-wrap items-baseline gap-x-2">
            <span>{priceRange(product, currency)}</span>
            {out.length > 0 && (
              <>
                <span className="sr-only">
                  {t.manualOrder.picker.soldOutSizes(out.join(", "))}
                </span>
                {out.map((name) => (
                  <span key={name} aria-hidden className="text-ui-fg-muted line-through">
                    {name}
                  </span>
                ))}
              </>
            )}
          </div>
        </div>
        {offered.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
            {offered.map((variant) => (
              <SizeButton
                key={variant.id}
                product={product}
                variant={variant}
                quantity={quantityOf(variant)}
                onAdd={() => onChange(addVariant(lines, product, variant))}
                onLess={() =>
                  onChange(setQuantity(lines, variant.id, quantityOf(variant) - 1))
                }
              />
            ))}
          </div>
        )}
      </div>
    </li>
  )
})

/** One choice of each kind; tapping it again takes it off. */
const Facets = ({
  facets,
  chosen,
  onChoose,
}: {
  facets: Facet[]
  chosen: string | null
  onChoose: (key: string | null) => void
}) =>
  facets.map(({ key, label, count }) => {
    const on = key === chosen
    return (
      <Chip
        key={key}
        on={on}
        count={count}
        dim={count === 0 && !on}
        onClick={() => onChoose(on ? null : key)}
      >
        {label}
      </Chip>
    )
  })

const Note = ({ children }: { children: string }) => (
  <Text size="small" leading="compact" className="text-ui-fg-subtle">
    {children}
  </Text>
)

/** How many a computer starts with, where the list is only a part of the page. */
const A_FEW = 6

/**
 * The catalog to fill an order from: what was asked for over WhatsApp is
 * typed ("hoodie roja m") or narrowed down by size and category, and each
 * size there is is a button. Sold-out products go last, and are there only to
 * answer that they are.
 */
export const ProductBrowser = ({
  lines,
  currency,
  onChange,
  inline = false,
}: {
  lines: Line[]
  currency: string
  onChange: (lines: Line[]) => void
  /** In the page itself, and not alone in a sheet. */
  inline?: boolean
}) => {
  const t = useT()
  const words = t.manualOrder.picker
  const query = useCatalog()
  const catalog = query.data?.products

  const [search, setSearch] = useState("")
  const [size, setSize] = useState<string | null>(null)
  const [category, setCategory] = useState<string | null>(null)
  const [all, setAll] = useState(!inline)
  // The keyboard goes first: the list catches up with it.
  const q = useDeferredValue(search.trim())

  const { sizes, toSell, soldOut, bySize, byCategory } = useMemo(
    () => browse(catalog ?? [], { q, size, category }),
    [catalog, q, size, category]
  )
  const total = toSell.length + soldOut.length
  const screenful = useScreenful(!!catalog)
  const shown = Math.min(total, all ? screenful : A_FEW)

  const clear = () => {
    setSearch("")
    setSize(null)
    setCategory(null)
  }

  const row = (product: CompactProduct) => (
    <ProductRow
      key={product.id}
      product={product}
      sizes={sizes}
      currency={currency}
      lines={lines}
      onChange={onChange}
    />
  )
  const list = clx("divide-y", inline && "lg:grid lg:grid-cols-2 lg:divide-y-0")

  return (
    <div>
      <div
        className={clx(
          "bg-ui-bg-base flex flex-col gap-3 border-b px-4 py-3 md:px-6",
          !inline && "sticky top-0 z-10"
        )}
      >
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t.catalog.searchExample}
          label={t.catalog.searchProduct}
        />
        {bySize.length + byCategory.length > 0 && (
          <div className="y2k-chips" role="group" aria-label={words.filterAria}>
            <Facets facets={bySize} chosen={size} onChoose={setSize} />
            {bySize.length > 0 && byCategory.length > 0 && (
              <span aria-hidden className="bg-ui-border-base my-1 w-px shrink-0" />
            )}
            <Facets facets={byCategory} chosen={category} onChoose={setCategory} />
          </div>
        )}
      </div>

      {query.isPending ? (
        <div className="px-4 py-6 md:px-6">
          <Note>{words.loading}</Note>
        </div>
      ) : !catalog ? (
        <div className="flex flex-col items-start gap-2 px-4 py-4 md:px-6">
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {errorMessage(query.error, words.loadError)}
          </Text>
          <Button size="small" variant="secondary" onClick={() => query.refetch()}>
            {t.orders.list.retry}
          </Button>
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-start gap-3 px-4 py-6 md:px-6">
          <Note>
            {size !== null || category !== null
              ? words.noneWith
              : q
              ? words.noneMatch(q)
              : words.none}
          </Note>
          {(search || size !== null || category !== null) && (
            <Button size="small" variant="secondary" onClick={clear}>
              {words.clearFilters}
            </Button>
          )}
        </div>
      ) : (
        <div className="divide-y">
          {toSell.length > 0 && <ul className={list}>{toSell.slice(0, shown).map(row)}</ul>}
          {shown > toSell.length && (
            <div>
              <SoldOutHeading
                count={soldOut.length}
                sizes={sizes}
                className="px-4 pb-1 pt-4 md:px-6"
              />
              <ul className={list}>{soldOut.slice(0, shown - toSell.length).map(row)}</ul>
            </div>
          )}
          {!all && shown < total && (
            <div className="px-4 py-3 md:px-6">
              <Button size="small" variant="transparent" onClick={() => setAll(true)}>
                {words.more(total - shown)}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
