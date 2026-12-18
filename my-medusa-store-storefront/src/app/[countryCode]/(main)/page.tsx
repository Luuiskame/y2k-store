import { Metadata } from "next"
import { Suspense } from "react"

import {
  shareMetadata,
  SITE_DESCRIPTION,
  SITE_TITLE,
} from "@lib/config/seo"
import {
  listCatalogCollections,
  listCatalogProducts,
  listCategoryIndex,
  toCatalogEntry,
} from "@lib/data/catalog"
import { getRegion } from "@lib/data/regions"
import { pickVaried, sortEntries } from "@lib/util/catalog"
import { isLaidFlat, pickCoverPhotos } from "@lib/util/cover-photos"
import { compareSizes } from "@lib/util/product-availability"
import AvailableNow from "@modules/home/components/available-now"
import Hero from "@modules/home/components/hero"
import HomeClosing from "@modules/home/components/home-closing"
import HomeCreators from "@modules/home/components/home-creators"
import HomeProof from "@modules/home/components/home-proof"
import ShopByType, { TypeTile } from "@modules/home/components/shop-by-type"
import SizeShortcut from "@modules/home/components/size-shortcut"

export const revalidate = 600

// One row on a computer, two on a phone.
const AVAILABLE_SHOWN = 4

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  return {
    title: { absolute: SITE_TITLE },
    description: SITE_DESCRIPTION,
    alternates: { canonical: `/${countryCode}` },
    ...shareMetadata({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      path: `/${countryCode}`,
    }),
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  // The same cached catalog list the store reads: one request feeds the hero,
  // the products, the size chips and the type tiles.
  const [products, categories, collections] = await Promise.all([
    listCatalogProducts(region.id),
    listCategoryIndex(),
    listCatalogCollections(),
  ])

  const collectionTitles = new Map<string, string>(
    collections.map((collection) => [collection.id, collection.title])
  )

  const entries = products.map((product) => ({
    ...toCatalogEntry(product, { categories, collectionTitles }),
    product,
  }))

  // Only what can be bought today, best sellers first, then the newest.
  const available = sortEntries(
    entries.filter((entry) => entry.inStock),
    "best_selling"
  )

  // One per type of garment (the admin's top-level categories), so the four
  // cards show the range of the store rather than four colours of its
  // best-selling shirt. A garment filed under no category counts by its
  // collection instead.
  const typeIds = new Set(categories.topLevel.map((category) => category.id))

  const featured = pickVaried(
    available,
    AVAILABLE_SHOWN,
    (entry) =>
      entry.categoryIds.find((id) => typeIds.has(id)) ??
      entry.product.collection_id
  ).map((entry) => entry.product)

  const sizes = Array.from(
    new Set(available.flatMap((entry) => entry.sizesInStock))
  ).sort(compareSizes)

  // Top-level categories in the admin's order, and only those with products:
  // a tile that opens an empty page costs more trust than it earns. Each one
  // shows a garment that is in stock when the category has any.
  const tiles = categories.topLevel.flatMap((category): TypeTile[] => {
    const inCategory = sortEntries(
      entries.filter((entry) => entry.categoryIds.includes(category.id)),
      "best_selling"
    )

    if (!inCategory.length) return []

    const cover =
      inCategory.find((entry) => entry.product.thumbnail)?.product ?? null

    return [
      {
        id: category.id,
        name: category.name,
        handle: category.handle,
        photo: cover?.thumbnail ?? null,
        laidFlat: isLaidFlat(cover?.title),
      },
    ]
  })

  return (
    <div className="pb-8 small:pb-14">
      <Hero photos={pickCoverPhotos(products, 2)} />
      <AvailableNow products={featured} region={region} />
      <SizeShortcut sizes={sizes} />
      <ShopByType tiles={tiles} />

      {/* Both read from outside the catalog (the creators' feed, the buyer
          count). Streamed, so neither holds back the products above. */}
      <Suspense fallback={null}>
        <HomeCreators />
      </Suspense>
      <Suspense fallback={null}>
        <HomeProof />
      </Suspense>

      <HomeClosing />
    </div>
  )
}
