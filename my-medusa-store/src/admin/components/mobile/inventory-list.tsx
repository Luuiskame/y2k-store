import { Plus, TriangleRightMini } from "@medusajs/icons"
import { Button, Heading, Text } from "@medusajs/ui"
import { memo, useDeferredValue, useMemo, useState } from "react"
import { Link } from "react-router-dom"

import { valueOf } from "../../../lib/inventory-value"
import { findProducts, isOfSize, isSoldOut } from "../../../lib/product-search"
import { useT } from "../../i18n/use-t"
import { formatMoney, formatNumber } from "../../lib/analytics-format"
import {
  CompactProduct,
  CompactVariant,
  errorMessage,
  useCatalog,
} from "../../lib/compact"
import { LOW_STOCK, stockLevel } from "../../lib/products-format"
import { readStored, writeStored } from "../../lib/use-debounced"
import { Thumb } from "../common/thumb"
import { StockEditor } from "../products/stock-editor"
import {
  CardSkeleton,
  Chip,
  EmptyState,
  ErrorState,
  SearchField,
  SoldOutLast,
} from "./parts"

type View = "all" | "low" | "out"

const VIEW_KEY = "y2k-inventory-view"
const VIEWS: readonly View[] = ["all", "low", "out"]

/** Whether a size is listed: of those asked for, and as low as asked for. */
const isListed = (
  variant: CompactVariant,
  view: View,
  sizes: readonly string[]
): boolean =>
  isOfSize(variant, sizes) &&
  (view === "all" || stockLevel(variant.available) === view)

/**
 * The catalog in the order it had when the page opened, and each product as
 * it was then. Counting units is done here: a card that went to another part
 * of the list as soon as it was saved would look like it was gone.
 */
const useSteadyCatalog = () => {
  const query = useCatalog()
  const products = query.data?.products

  // Taken again only once: what is kept from another visit is shown until
  // today's numbers are here.
  const opened = useMemo(
    () => new Map(products?.map((product, at) => [product.id, { product, at }])),
    [!products, query.isFetchedAfterMount]
  )
  const steady = useMemo(() => {
    // One made since then goes first, like any new one.
    const placeOf = ({ id }: CompactProduct) => opened.get(id)?.at ?? -1
    return products && [...products].sort((a, b) => placeOf(a) - placeOf(b))
  }, [products, opened])

  return {
    query,
    products: steady,
    wasSoldOut: (product: CompactProduct, sizes: readonly string[]) =>
      isSoldOut(opened.get(product.id)?.product ?? product, sizes),
  }
}

const ProductCard = memo(function ProductCard({
  product,
  view,
  sizes,
}: {
  product: CompactProduct
  view: View
  sizes: readonly string[]
}) {
  return (
    <li className="bg-ui-bg-base shadow-elevation-card-rest flex flex-col rounded-xl">
      <Link
        to={`/products/${product.id}`}
        className="focus-visible:shadow-borders-interactive-with-focus flex items-center gap-3 rounded-t-xl px-4 pt-4 outline-none"
      >
        <Thumb src={product.thumbnail} alt="" size="sm" />
        <Text size="base" leading="compact" weight="plus" className="line-clamp-2">
          {product.title}
        </Text>
      </Link>
      <StockEditor
        product={product}
        shows={(variant) => isListed(variant, view, sizes)}
        className="px-4"
      />
    </li>
  )
})

/** How much there is and what it is worth, on the way to where it is split up. */
const ValueRow = ({
  products,
  currency,
}: {
  products: CompactProduct[]
  currency: string
}) => {
  const { inventory } = useT().storeData
  const variants = products.flatMap((product) => product.variants)
  const units = variants.reduce((sum, { available }) => sum + (available ?? 0), 0)
  const value = variants.reduce((sum, variant) => sum + valueOf(variant), 0)

  return (
    <Link
      to="/valor-inventario"
      className="y2k-tap bg-ui-bg-base shadow-elevation-card-rest focus-visible:shadow-borders-interactive-with-focus flex min-h-12 items-center gap-3 rounded-xl px-4 py-2.5 outline-none"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Text as="span" size="small" leading="compact" weight="plus">
          {inventory.title}
        </Text>
        <Text as="span" size="small" leading="compact" className="text-ui-fg-subtle">
          {inventory.link.total(units, formatNumber(units), formatMoney(value, currency))}
        </Text>
      </span>
      <TriangleRightMini className="text-ui-fg-muted shrink-0" />
    </Link>
  )
}

/**
 * The inventory page on a phone: stock by product and size, with a minus and
 * a plus on each. Medusa's own list is one row per inventory item, named
 * only by its size ("M"), which says nothing without the product next to it.
 *
 * The number edited is what is in the warehouse; what can be sold is that
 * minus what open orders have reserved. Changes are saved per product. A size
 * in the search ("hoodie m") leaves only that size of each.
 *
 * Rendered by the `inventory_item.list.before` widget; the class on its root
 * hides Medusa's own table below it (see theme.css).
 */
export const MobileInventory = () => {
  const t = useT()
  const words = t.catalog.inventory
  const [view, setView] = useState<View>(() => readStored(VIEW_KEY, VIEWS, "all"))
  const [search, setSearch] = useState("")
  const q = useDeferredValue(search.trim())

  const { query, products, wasSoldOut } = useSteadyCatalog()
  const { found, sizes } = useMemo(() => findProducts(products ?? [], q), [products, q])

  const listed = (product: CompactProduct, which: View) =>
    product.variants.filter((variant) => isListed(variant, which, sizes)).length
  const count = (which: View) =>
    found.reduce((sum, product) => sum + listed(product, which), 0)

  const visible = found.filter((product) => listed(product, view) > 0)
  const first = visible.filter((product) => !wasSoldOut(product, sizes))
  const soldOut = visible.filter((product) => wasSoldOut(product, sizes))

  const choose = (next: View) => {
    setView(next)
    writeStored(VIEW_KEY, next)
  }

  return (
    <div className="y2k-m-takeover flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 px-1 pt-1">
        <Heading>{words.title}</Heading>
        <Button variant="secondary" asChild>
          <Link to="/nuevo-producto">
            <Plus />
            {t.catalog.newProduct.title}
          </Link>
        </Button>
      </div>

      {products && products.length > 0 && (
        <ValueRow products={products} currency={query.data?.currency_code ?? "hnl"} />
      )}

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={t.catalog.searchExample}
        label={words.searchLabel}
      />

      <div className="y2k-chips" role="group" aria-label={words.filterAria}>
        <Chip on={view === "all"} onClick={() => choose("all")}>
          {words.all}
        </Chip>
        <Chip on={view === "low"} onClick={() => choose("low")} count={count("low")}>
          {words.low}
        </Chip>
        <Chip on={view === "out"} onClick={() => choose("out")} count={count("out")}>
          {words.out}
        </Chip>
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} lines={5} />
          ))}
        </div>
      ) : !products ? (
        <ErrorState
          message={errorMessage(query.error, words.loadError)}
          onRetry={() => query.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title={
            q
              ? t.orders.list.noResults
              : view === "low"
              ? words.emptyLow
              : view === "out"
              ? words.emptyOut
              : words.emptyAll
          }
        >
          {q
            ? t.orders.list.nothingMatches(q)
            : view === "all"
            ? undefined
            : view === "low"
            ? words.noneAtOrUnder(LOW_STOCK)
            : words.noneAtZero}
        </EmptyState>
      ) : (
        <SoldOutLast
          first={first}
          soldOut={soldOut}
          sizes={sizes}
          card={(product) => (
            <ProductCard key={product.id} product={product} view={view} sizes={sizes} />
          )}
        />
      )}
    </div>
  )
}
