import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Plus } from "@medusajs/icons"
import { Button, Container, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"

import { MobileProducts } from "../components/mobile/products-list"
import { useT } from "../i18n/use-t"
import { useIsPhone } from "../lib/use-media"
import "../theme/boot"

/**
 * Top of the products page.
 *
 * - On a phone, the products as cards with every size and what is left of it;
 *   Medusa's table below is hidden.
 * - On a computer, the way into "Nuevo producto": a garment with its units in
 *   one screen, or copied from another one. Medusa's own form, behind the
 *   button of its table, leaves the units for another page.
 */
const ProductsTopWidget = () => {
  const words = useT().catalog
  const phone = useIsPhone()

  return phone ? (
    <MobileProducts />
  ) : (
    <Container className="flex items-center justify-between gap-4 px-6 py-4">
      <div className="flex flex-col gap-1">
        <Text size="small" leading="compact" weight="plus">
          {words.products.top.question}
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {words.products.top.hint}
        </Text>
      </div>
      <Button size="small" className="shrink-0" asChild>
        <Link to="/nuevo-producto">
          <Plus />
          {words.newProduct.title}
        </Link>
      </Button>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default ProductsTopWidget
