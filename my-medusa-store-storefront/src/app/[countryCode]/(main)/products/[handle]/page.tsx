import { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { RENAMED_PRODUCT_HANDLES } from "@lib/config/redirects"
import { SHARE_IMAGE, shareMetadata, SITE_NAME } from "@lib/config/seo"
import { getStoreCardStyle } from "@lib/data/card-photos"
import { listProducts } from "@lib/data/products"
import { getRegion, listRegions } from "@lib/data/regions"
import { getCardPhotos, orderGallery } from "@lib/util/card-photos"
import { getBaseURL } from "@lib/util/env"
import { serializeJsonLd } from "@lib/util/json-ld"
import { getProductStock } from "@lib/util/product-availability"
import ProductTemplate from "@modules/products/templates"
import { HttpTypes } from "@medusajs/types"

export const revalidate = 600

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

export async function generateStaticParams() {
  try {
    const countryCodes = await listRegions().then((regions) =>
      regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
    )

    if (!countryCodes) {
      return []
    }

    const promises = countryCodes.map(async (country) => {
      const { response } = await listProducts({
        countryCode: country,
        queryParams: { limit: 100, fields: "handle" },
      })

      return {
        country,
        products: response.products,
      }
    })

    const countryProducts = await Promise.all(promises)

    return countryProducts
      .flatMap((countryData) =>
        countryData.products.map((product) => ({
          countryCode: countryData.country,
          handle: product.handle,
        }))
      )
      .filter((param) => param.handle)
  } catch (error) {
    console.error(
      `Failed to generate static paths for product pages: ${
        error instanceof Error ? error.message : "Unknown error"
      }.`
    )
    return []
  }
}

function getImagesForVariant(
  product: HttpTypes.StoreProduct,
  selectedVariantId?: string
): HttpTypes.StoreProductImage[] {
  const images = product.images ?? []

  if (!selectedVariantId || !product.variants) {
    return images
  }

  const variant = product.variants.find((v) => v.id === selectedVariantId)
  if (!variant || !variant.images?.length) {
    return images
  }

  const imageIdsMap = new Map(variant.images.map((i) => [i.id, true]))
  return images.filter((i) => imageIdsMap.has(i.id))
}

/**
 * The catalog has no product with this handle. If it is one that was renamed,
 * the visitor goes to its new address, for good; otherwise the page does not
 * exist. Only reached when the lookup comes back empty, so an entry in the
 * list does nothing while the old handle is still the product's.
 */
function leaveMissingProduct(countryCode: string, handle: string): never {
  const renamed = RENAMED_PRODUCT_HANDLES[handle]

  if (renamed) {
    permanentRedirect(`/${countryCode}/products/${renamed}`)
  }

  notFound()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    leaveMissingProduct(params.countryCode, handle)
  }

  // Per-product SEO overrides set from Medusa Admin (product metadata),
  // falling back to the product's own name and description. The name is
  // enough for the title: it already says what the garment is, and the
  // layout adds the store's name after it.
  const metaTitle =
    (product.metadata?.meta_title as string | undefined)?.trim() ||
    product.title

  const metaDescription =
    (product.metadata?.meta_description as string | undefined)?.trim() ||
    product.description?.replace(/\s+/g, " ").trim().slice(0, 160) ||
    `${product.title} en Y2K Fit Honduras: ropa gótica de gym con envío a toda Honduras y pago contra entrega en Tegucigalpa y San Pedro Sula.`

  // Medusa serves thumbnails as WebP, which WhatsApp/Facebook crawlers can't
  // render (they fall back to the site favicon). Route the thumbnail through
  // /api/og, which re-encodes it to JPEG. Fall back to the store's share picture.
  const shareImages = product.thumbnail
    ? [
        {
          url: `/api/og?u=${encodeURIComponent(product.thumbnail)}`,
          type: "image/jpeg",
          alt: product.title,
        },
      ]
    : [SHARE_IMAGE]

  const path = `/${params.countryCode}/products/${handle}`

  return {
    title: metaTitle,
    description: metaDescription,
    alternates: { canonical: path },
    ...shareMetadata({
      title: product.title,
      description: metaDescription,
      path,
      images: shareImages,
    }),
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  const searchParams = await props.searchParams

  const selectedVariantId = searchParams.v_id

  if (!region) {
    notFound()
  }

  const [pricedProduct, cardStyle] = await Promise.all([
    listProducts({
      countryCode: params.countryCode,
      queryParams: { handle: params.handle },
    }).then(({ response }) => response.products[0]),
    getStoreCardStyle(),
  ])

  if (!pricedProduct) {
    leaveMissingProduct(params.countryCode, params.handle)
  }

  const stock = getProductStock(pricedProduct)

  const images = orderGallery(
    getImagesForVariant(pricedProduct, selectedVariantId),
    getCardPhotos(pricedProduct, stock, cardStyle)
  )

  const cheapestVariant = pricedProduct.variants
    ?.map((v: any) => v.calculated_price)
    .filter((p: any) => p?.calculated_amount != null)
    .sort(
      (a: any, b: any) => a.calculated_amount - b.calculated_amount
    )[0]

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: pricedProduct.title,
    description:
      (pricedProduct.metadata?.meta_description as string | undefined) ||
      pricedProduct.description ||
      `${pricedProduct.title} — ropa gótica de gym de Y2K Fit Honduras.`,
    image: (pricedProduct.images || []).map((i: any) => i.url).filter(Boolean),
    sku: pricedProduct.variants?.[0]?.sku ?? undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    // The collection says what kind of garment it is ("Hoodies góticas"); a
    // fixed text called every product, joggers included, a compression shirt.
    category: pricedProduct.collection?.title ?? undefined,
    offers: cheapestVariant
      ? {
          "@type": "Offer",
          price: cheapestVariant.calculated_amount,
          priceCurrency:
            cheapestVariant.currency_code?.toUpperCase() ||
            region.currency_code?.toUpperCase(),
          // A search result that promises stock on a sold-out garment costs
          // the click and the trust: this follows the real stock.
          availability:
            stock.status === "sold_out"
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          url: `${getBaseURL()}/${params.countryCode}/products/${params.handle}`,
        }
      : undefined,
  }

  return (
    <>
      <script
        type="application/ld+json"
        // Title and description are typed in the admin.
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
      />
      <ProductTemplate
        product={pricedProduct}
        region={region}
        countryCode={params.countryCode}
        images={images}
      />
    </>
  )
}
