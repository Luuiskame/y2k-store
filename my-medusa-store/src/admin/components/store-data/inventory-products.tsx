import { Badge, Button, Container, Heading, Select, Text } from "@medusajs/ui"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"

import { dayKey } from "../../../lib/analytics/time"
import { InventoryProduct, STILL_DAYS, isStill } from "../../../lib/inventory-value"
import { useT } from "../../i18n/use-t"
import { formatDay, formatMoney, formatNumber } from "../../lib/analytics-format"
import { InventoryRow, SORTS, Sort, rowsOf } from "../../lib/inventory-view"
import { priceRange } from "../../lib/products-format"
import { Thumb } from "../common/thumb"
import { ListFooter } from "../mobile/parts"
import { STATUS_TONE, SizePill } from "../mobile/products-list"

const PAGE = 25

/**
 * How it is selling. One with units that nobody buys stands out, unless it
 * has not been in the store long enough to say so.
 */
const Selling = ({ product }: { product: InventoryProduct }) => {
  const words = useT().storeData.inventory.products
  const added = Date.parse(product.created_at)
  const isNew = Date.now() - added < STILL_DAYS * 24 * 60 * 60 * 1000

  if (isStill(product) && !isNew) {
    return (
      <Badge size="2xsmall" color="orange">
        {words.unsold}
      </Badge>
    )
  }
  const said = isStill(product)
    ? words.unsoldSince(formatDay(dayKey(added)))
    : product.sold > 0
    ? words.sold(product.sold, formatNumber(product.sold))
    : null
  return (
    said && (
      <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-muted">
        {said}
      </Text>
    )
  )
}

const Row = ({ row: { product, totals }, currency }: { row: InventoryRow; currency: string }) => {
  const words = useT().storeData.inventory
  const tone = STATUS_TONE[product.status]

  return (
    <li>
      <Link
        to={`/products/${product.id}`}
        className="hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover flex items-start gap-3 px-4 py-3 outline-none transition-colors md:px-6"
      >
        <Thumb src={product.thumbnail} alt="" size="md" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-3">
            <Text as="span" size="small" leading="compact" weight="plus" className="line-clamp-2">
              {product.title}
            </Text>
            <Text
              as="span"
              size="small"
              leading="compact"
              weight="plus"
              className="shrink-0 tabular-nums"
            >
              {formatMoney(totals.value, currency)}
            </Text>
          </span>
          <Text as="span" size="small" leading="compact" className="text-ui-fg-subtle tabular-nums">
            {words.breakdown.units(totals.available, formatNumber(totals.available))}
            {" · "}
            {words.products.each(priceRange(product, currency))}
          </Text>
          <span className="flex flex-wrap gap-1.5">
            {product.variants.map((variant) => (
              <SizePill key={variant.id} variant={variant} />
            ))}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {tone && (
              <Badge size="2xsmall" color={tone}>
                {words.statuses[product.status]}
              </Badge>
            )}
            <Selling product={product} />
          </span>
        </span>
      </Link>
    </li>
  )
}

/** Every product on the list with its sizes, and what each one is worth. */
export const InventoryProducts = ({
  products,
  currency,
  sort,
  onSort,
  onClear,
}: {
  products: InventoryProduct[]
  currency: string
  sort: Sort
  onSort: (sort: Sort) => void
  /** Takes the filters off; nothing when there are none. */
  onClear?: () => void
}) => {
  const words = useT().storeData.inventory
  const rows = useMemo(() => rowsOf(products, sort), [products, sort])
  // As many pages as were asked for of this list; another one starts over.
  const [more, setMore] = useState({ rows, pages: 1 })
  const pages = more.rows === rows ? more.pages : 1
  const shown = rows.slice(0, pages * PAGE)

  return (
    <Container className="divide-y p-0" data-y2k-inventory-products>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Heading level="h2">{words.products.title}</Heading>
        <Select size="small" value={sort} onValueChange={(value) => onSort(value as Sort)}>
          <Select.Trigger className="w-auto min-w-36 gap-x-2" aria-label={words.products.sortAria}>
            <Select.Value />
          </Select.Trigger>
          <Select.Content align="end">
            {SORTS.map((option) => (
              <Select.Item key={option} value={option}>
                {words.products.sorts[option]}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3 px-6 py-6">
          <div className="flex flex-col gap-1">
            <Text size="small" leading="compact" weight="plus">
              {onClear ? words.products.empty : words.products.nothing}
            </Text>
            {onClear && (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                {words.products.emptyDetail}
              </Text>
            )}
          </div>
          {onClear && (
            <Button size="small" variant="secondary" onClick={onClear}>
              {words.clear}
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul className="divide-y">
            {shown.map((row) => (
              <Row key={row.product.id} row={row} currency={currency} />
            ))}
          </ul>
          <div className="px-6 py-3">
            <ListFooter
              shown={shown.length}
              total={rows.length}
              noun={words.products.noun}
              hasMore={shown.length < rows.length}
              loading={false}
              onMore={() => setMore({ rows, pages: pages + 1 })}
            />
          </div>
        </>
      )}
    </Container>
  )
}
