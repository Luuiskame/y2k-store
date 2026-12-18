import { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"

import { RENAMED_COLLECTION_HANDLES } from "@lib/config/redirects"
import { shareMetadata } from "@lib/config/seo"
import { getCollectionByHandle, listCollections } from "@lib/data/collections"
import { listRegions } from "@lib/data/regions"
import { StoreCollection, StoreRegion } from "@medusajs/types"
import CollectionTemplate from "@modules/collections/templates"
import { parseSort } from "@lib/util/catalog"

export const revalidate = 1800

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<{
    sortBy?: string
  }>
}

export const PRODUCT_LIMIT = 12

export async function generateStaticParams() {
  const { collections } = await listCollections({
    fields: "handle",
  })

  if (!collections) {
    return []
  }

  const countryCodes = await listRegions().then(
    (regions: StoreRegion[]) =>
      regions
        ?.map((r) => r.countries?.map((c) => c.iso_2))
        .flat()
        .filter(Boolean) as string[]
  )

  const collectionHandles = collections.map(
    (collection: StoreCollection) => collection.handle
  )

  const staticParams = countryCodes
    ?.map((countryCode: string) =>
      collectionHandles.map((handle: string | undefined) => ({
        countryCode,
        handle,
      }))
    )
    .flat()

  return staticParams
}

/**
 * No collection has this handle. One that was renamed sends the visitor to
 * its new address, for good; anything else does not exist. See
 * lib/config/redirects.
 */
function leaveMissingCollection(countryCode: string, handle: string): never {
  const renamed = RENAMED_COLLECTION_HANDLES[handle]

  if (renamed) {
    permanentRedirect(`/${countryCode}/collections/${renamed}`)
  }

  notFound()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    leaveMissingCollection(params.countryCode, params.handle)
  }

  // The collection's name is the title: it is written to say what is inside
  // ("Hoodies góticas"), and the layout adds the store's name after it.
  const title = collection.title
  const description = `${collection.title} en Y2K Fit Honduras: ropa gótica de gym en cantidades limitadas. Envío a toda Honduras y pago contra entrega en Tegucigalpa y San Pedro Sula.`
  const path = `/${params.countryCode}/collections/${params.handle}`

  return {
    title,
    description,
    alternates: { canonical: path },
    ...shareMetadata({ title, description, path }),
  }
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy } = searchParams

  const collection = await getCollectionByHandle(params.handle).then(
    (collection: StoreCollection) => collection
  )

  if (!collection) {
    leaveMissingCollection(params.countryCode, params.handle)
  }

  return (
    <CollectionTemplate
      collection={collection}
      sortBy={parseSort(sortBy)}
      countryCode={params.countryCode}
    />
  )
}
