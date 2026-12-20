import { SquareTwoStack } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"

import { useT } from "../../i18n/use-t"
import { errorMessage } from "../../lib/compact"
import { totalAvailable } from "../../lib/products-format"
import { useEditableProduct, usePublishProduct } from "../../lib/use-products"
import { Thumb } from "../common/thumb"
import { CardSkeleton, ErrorState } from "../mobile/parts"
import { StockEditor } from "./stock-editor"

/**
 * On top of a product's page on a phone: what is changed most days, its
 * price and how many there are, without Medusa's spreadsheets, whose numbers
 * are off the side of the screen. And the way to the next one of its kind.
 */
export const ProductStock = ({
  product,
}: {
  product: { id: string; title: string }
}) => {
  const t = useT()
  const words = t.catalog.stock
  const query = useEditableProduct(product.id)
  const publish = usePublishProduct(product)

  if (query.isError && !query.data) {
    return (
      <ErrorState
        message={errorMessage(query.error, words.loadError)}
        onRetry={() => query.refetch()}
      />
    )
  }
  if (!query.data) {
    return <CardSkeleton lines={6} />
  }

  const { product: current, currency_code } = query.data
  const available = totalAvailable(current)

  return (
    <Container className="divide-y p-0" data-y2k-product-stock>
      <div className="flex items-center gap-3 px-6 py-4">
        <Thumb src={current.thumbnail} alt="" size="md" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <Heading level="h2" className="line-clamp-2">
            {current.title}
          </Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {available === null
              ? words.untracked
              : available === 0
              ? words.out
              : words.available(available)}
          </Text>
        </div>
      </div>
      {current.status === "draft" && (
        <div className="flex items-center justify-between gap-3 px-6 py-3">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {words.draft}
          </Text>
          <Button
            size="small"
            className="shrink-0"
            onClick={() => publish.mutate()}
            isLoading={publish.isPending}
            disabled={publish.isPending}
          >
            {t.catalog.newProduct.publish}
          </Button>
        </div>
      )}
      <StockEditor product={current} currency={currency_code} className="px-6" />
      <div className="px-6 py-2">
        <Button variant="transparent" className="text-ui-fg-subtle -mx-3 h-10" asChild>
          <Link to={`/nuevo-producto?desde=${product.id}`}>
            <SquareTwoStack />
            {words.createAlike}
          </Link>
        </Button>
      </div>
    </Container>
  )
}
