import { Plus } from "@medusajs/icons"
import { Button, Heading, Text } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"

import { useT } from "../../i18n/use-t"
import {
  CompactProduct,
  CompactVariant,
  errorMessage,
  useCompactProducts,
} from "../../lib/compact"
import { LOW_STOCK, stockLevel } from "../../lib/products-format"
import { readStored, useDebounced, writeStored } from "../../lib/use-debounced"
import { Thumb } from "../common/thumb"
import { StockEditor } from "../products/stock-editor"
import {
  CardSkeleton,
  Chip,
  EmptyState,
  ErrorState,
  ListFooter,
  SearchField,
} from "./parts"

type View = "all" | "low" | "out"

const VIEW_KEY = "y2k-inventory-view"
const VIEWS: readonly View[] = ["all", "low", "out"]

const matchesView = (variant: CompactVariant, view: View): boolean => {
  return view === "all" || stockLevel(variant.available) === view
}

const ProductCard = ({
  product,
  view,
}: {
  product: CompactProduct
  view: View
}) => (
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
      shows={(variant) => matchesView(variant, view)}
      className="px-4"
    />
  </li>
)

/**
 * The inventory page on a phone: stock by product and size, with a minus and
 * a plus on each. Medusa's own list is one row per inventory item, named
 * only by its size ("M"), which says nothing without the product next to it.
 *
 * The number edited is what is in the warehouse; what can be sold is that
 * minus what open orders have reserved. Changes are saved per product.
 *
 * Rendered by the `inventory_item.list.before` widget; the class on its root
 * hides Medusa's own table below it (see theme.css).
 */
export const MobileInventory = () => {
  const t = useT()
  const words = t.catalog.inventory
  const [view, setView] = useState<View>(() => readStored(VIEW_KEY, VIEWS, "all"))
  const [search, setSearch] = useState("")
  const q = useDebounced(search.trim(), 350)

  const query = useCompactProducts({ q, status: "all", pageSize: 20 })
  const pages = query.data?.pages ?? []
  const products = pages.flatMap((page) => page.products)
  const total = pages[0]?.count ?? 0

  const count = (which: View) =>
    products.reduce(
      (sum, product) =>
        sum + product.variants.filter((variant) => matchesView(variant, which)).length,
      0
    )
  const visible = products.filter((product) =>
    product.variants.some((variant) => matchesView(variant, view))
  )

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

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={t.catalog.searchProduct}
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

      {query.isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} lines={5} />
          ))}
        </div>
      ) : query.isError && products.length === 0 ? (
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
            : query.hasNextPage
            ? words.amongLoaded
            : view === "low"
            ? words.noneAtOrUnder(LOW_STOCK)
            : words.noneAtZero}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} view={view} />
          ))}
        </ul>
      )}

      {products.length > 0 && (
        <ListFooter
          shown={products.length}
          total={total}
          noun={words.noun}
          hasMore={!!query.hasNextPage}
          loading={query.isFetchingNextPage}
          onMore={() => query.fetchNextPage()}
        />
      )}
    </div>
  )
}
