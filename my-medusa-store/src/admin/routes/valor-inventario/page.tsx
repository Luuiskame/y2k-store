import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, ArrowPath, XMarkMini } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Text, Tooltip } from "@medusajs/ui"
import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"

import {
  DIMENSIONS,
  STOCK_VIEWS,
  breakdownOf,
  filterInventory,
} from "../../../lib/inventory-value"
import { ChartColors } from "../../components/analytics/colors"
import { CardSkeleton, Chip, ErrorState, SearchField } from "../../components/mobile/parts"
import { DownloadSheet } from "../../components/store-data/download-sheet"
import { FilterSelect } from "../../components/store-data/filter-select"
import { InventoryBreakdown } from "../../components/store-data/inventory-breakdown"
import { InventoryHero } from "../../components/store-data/inventory-hero"
import { InventoryProducts } from "../../components/store-data/inventory-products"
import { tr } from "../../i18n/tr"
import { useT } from "../../i18n/use-t"
import { errorMessage } from "../../lib/compact"
import {
  NO_FILTERS,
  SORTS,
  filtersOf,
  isFiltered,
  oneOf,
  withParams,
} from "../../lib/inventory-view"
import { InventoryResponse, useInventory } from "../../lib/store-data"
import { useDebounced } from "../../lib/use-debounced"
import { useIsPhone } from "../../lib/use-media"
import { useSheet } from "../../lib/use-sheet"
import "../../theme/boot"

/**
 * Everything under the title. The whole inventory is already here: it is
 * filtered and added up as the owner taps, with the same code the downloads
 * and the data API use (src/lib/inventory-value.ts).
 */
const Inventory = ({ data: { products, currency } }: { data: InventoryResponse }) => {
  const t = useT()
  const words = t.storeData.inventory
  const isPhone = useIsPhone()
  const [params, setParams] = useSearchParams()
  const set = (changes: Record<string, string | null>) =>
    setParams((before) => withParams(before, changes), { replace: true })

  // Typed text goes to the address once it settles: Safari refuses to have it
  // changed on every key.
  const [search, setSearch] = useState(params.get("q") ?? "")
  const q = useDeferredValue(search.trim())
  const settled = useDebounced(search.trim())
  useEffect(() => {
    if (settled !== (params.get("q") ?? "")) {
      set({ q: settled || null })
    }
  }, [settled])

  const filters = useMemo(() => ({ ...filtersOf(params), q }), [params, q])
  const shown = useMemo(() => filterInventory(products, filters), [products, filters])
  const filtered = isFiltered(filters)

  // What can be chosen comes from the whole store, so going from one
  // collection to another is one step.
  const options = useMemo(
    () =>
      DIMENSIONS.map((dimension) => {
        const groups = breakdownOf(products, dimension).map(({ key, label }) => ({
          key,
          label: (dimension === "status" ? words.statuses[key] : label) || words.none[dimension],
        }))
        return {
          dimension,
          groups:
            dimension === "size"
              ? groups
              : groups.sort((a, b) => a.label.localeCompare(b.label, "es", { numeric: true })),
        }
        // Everything under one name, or under none, is nothing to choose from.
      }).filter(
        ({ dimension, groups }) => groups.length > 1 || filters[dimension] !== null
      ),
    [products, filters, words]
  )
  const dimensions = options.map(({ dimension }) => dimension)
  const by = oneOf(params.get("by"), dimensions, dimensions[0] ?? "category")

  const clear = () => {
    setSearch("")
    set(NO_FILTERS)
  }

  const row = isPhone ? "y2k-chips" : "y2k-chips-wrap"

  return (
    <>
      <div className="flex flex-col gap-3" role="group" aria-label={words.filtersAria}>
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t.catalog.searchExample}
          label={words.searchLabel}
        />
        <div className={row} role="group" aria-label={words.stockAria}>
          {STOCK_VIEWS.map((view) => (
            <Chip
              key={view}
              on={filters.stock === view}
              onClick={() => set({ stock: view === "all" ? null : view })}
            >
              {words.stock[view]}
            </Chip>
          ))}
        </div>
        {(options.length > 0 || filtered) && (
          <div className={row}>
            {options.map(({ dimension, groups }) => (
              <FilterSelect
                key={dimension}
                dimension={dimension}
                options={groups}
                value={filters[dimension] ?? null}
                onChange={(value) => set({ [dimension]: value })}
              />
            ))}
            {filtered && (
              <button type="button" className="y2k-chip" onClick={clear}>
                <XMarkMini />
                {words.clear}
              </button>
            )}
          </div>
        )}
      </div>

      <InventoryHero products={shown} currency={currency} filtered={filtered} />
      {dimensions.length > 0 && (
        <InventoryBreakdown
          products={products}
          filters={filters}
          currency={currency}
          dimensions={dimensions}
          by={by}
          onBy={(dimension) => set({ by: dimension })}
          onPick={(key) => set({ [by]: key })}
        />
      )}
      <InventoryProducts
        products={shown}
        currency={currency}
        sort={oneOf(params.get("sort"), SORTS, "value")}
        onSort={(sort) => set({ sort: sort === "value" ? null : sort })}
        onClear={filtered ? clear : undefined}
      />
    </>
  )
}

/** How many garments there are and what they would bring in at today's prices. */
const ValorInventarioPage = () => {
  const words = useT().storeData.inventory
  const isPhone = useIsPhone()
  const inventory = useInventory()
  const download = useSheet("descargar")

  return (
    <div className="y2k-analytics flex flex-col gap-y-3" data-y2k-ready>
      <ChartColors />
      <Container className="flex items-start justify-between gap-4 px-6 py-4">
        <div className="flex flex-col gap-1">
          <Heading>{words.title}</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {words.intro}
          </Text>
        </div>
        <div className="flex shrink-0 items-center gap-x-2">
          {isPhone ? (
            <IconButton size="small" aria-label={words.download} onClick={download.open}>
              <ArrowDownTray />
            </IconButton>
          ) : (
            <Button size="small" variant="secondary" onClick={download.open}>
              <ArrowDownTray />
              {words.download}
            </Button>
          )}
          <Tooltip content={words.refresh}>
            <IconButton
              size="small"
              aria-label={words.refresh}
              onClick={() => inventory.refetch()}
            >
              <ArrowPath className={inventory.isFetching ? "animate-spin" : undefined} />
            </IconButton>
          </Tooltip>
        </div>
      </Container>

      {inventory.data ? (
        <Inventory data={inventory.data} />
      ) : inventory.isError ? (
        <ErrorState
          message={errorMessage(inventory.error, words.loadError)}
          onRetry={() => inventory.refetch()}
        />
      ) : (
        <>
          <CardSkeleton lines={4} />
          <CardSkeleton lines={6} />
        </>
      )}

      <DownloadSheet
        isOpen={download.isOpen}
        onClose={download.close}
        dataset="inventory"
      />
    </div>
  )
}

export const config = defineRouteConfig({
  // A key, not the words: Medusa looks it up in our menu labels (i18n/menu.ts).
  label: "menu.inventoryValue",
  translationNs: "y2k",
  nested: "/inventory",
})

export const handle = {
  breadcrumb: () => tr().storeData.inventory.title,
}

export default ValorInventarioPage
