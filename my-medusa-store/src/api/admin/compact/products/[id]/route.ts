import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { readHomeRegion } from "../../../../../lib/home-region"
import { EditableProduct, homePrice } from "../../../../../lib/product-editor"
import { changeProductWorkflow } from "../../../../../workflows/products/change-product"
import type { ChangeProductBody } from "../../validators"
import { listCompactProducts } from "../queries"

/**
 * One product for the box that edits it on a phone: what the list says of it,
 * and what each size costs without any sale, the price a change replaces.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const home = await readHomeRegion(req.scope)

  const { products } = home
    ? await listCompactProducts(req.scope, home, { id }, { take: 1, skip: 0 })
    : { products: [] }
  const [product] = products

  if (!home || !product) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ese producto ya no existe.")
  }

  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "variants.id",
      "variants.price_set.prices.*",
      "variants.price_set.prices.price_rules.*",
    ],
    filters: { id },
  })
  const prices = new Map(
    ((data[0] as unknown as EditableProduct).variants ?? []).map((variant) => [
      variant.id,
      homePrice(variant.price_set?.prices ?? [], home),
    ])
  )

  res.json({
    currency_code: home.currency_code,
    product: {
      ...product,
      variants: product.variants.map((variant) => ({
        ...variant,
        base_price: prices.get(variant.id) ?? null,
      })),
    },
  })
}

/** Units of each size, new sizes and the price: all of it or none. */
export async function POST(
  req: AuthenticatedMedusaRequest<ChangeProductBody>,
  res: MedusaResponse
) {
  const { result } = await changeProductWorkflow(req.scope).run({
    input: { ...req.validatedBody, product_id: req.params.id },
  })

  res.json({ product: result })
}
