import { Text } from "@medusajs/ui"
import { useDeferredValue, useMemo, useState } from "react"

import { findProducts } from "../../../lib/product-search"
import { useT } from "../../i18n/use-t"
import { CompactProduct, errorMessage, useCatalog } from "../../lib/compact"
import { priceRange } from "../../lib/products-format"
import { Sheet } from "../common/sheet"
import { Thumb } from "../common/thumb"
import { CardSkeleton, ErrorState, SearchField } from "../mobile/parts"

const List = ({ onPick }: { onPick: (product: CompactProduct) => void }) => {
  const t = useT()
  const { data, isError, error, refetch } = useCatalog()
  const [search, setSearch] = useState("")
  const q = useDeferredValue(search.trim())
  const { found } = useMemo(() => findProducts(data?.products ?? [], q), [data, q])

  return (
    <div>
      <div className="bg-ui-bg-base sticky top-0 z-10 border-b px-4 py-3 md:px-6">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t.catalog.searchExample}
          label={t.catalog.searchProduct}
        />
      </div>
      {!data ? (
        <div className="px-4 py-3 md:px-6">
          {isError ? (
            <ErrorState
              message={errorMessage(error, t.catalog.products.loadError)}
              onRetry={refetch}
            />
          ) : (
            <CardSkeleton />
          )}
        </div>
      ) : found.length === 0 ? (
        <Text size="small" leading="compact" className="text-ui-fg-subtle px-4 py-6 md:px-6">
          {t.orders.list.nothingMatches(q)}
        </Text>
      ) : (
        <ul className="divide-y">
          {found.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => onPick(product)}
                className="hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover flex w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors md:px-6"
              >
                <Thumb src={product.thumbnail} alt="" size="md" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <Text as="span" size="small" leading="compact" weight="plus">
                    {product.title}
                  </Text>
                  <Text
                    as="span"
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    {priceRange(product, data.currency_code ?? "hnl")}
                  </Text>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The catalog, to say which product a new one is like. */
export const CopySheet = ({
  isOpen,
  onClose,
  onPick,
}: {
  isOpen: boolean
  onClose: () => void
  onPick: (product: CompactProduct) => void
}) => (
  <Sheet isOpen={isOpen} onClose={onClose} title={useT().catalog.newProduct.copy.title}>
    <List onPick={onPick} />
  </Sheet>
)
