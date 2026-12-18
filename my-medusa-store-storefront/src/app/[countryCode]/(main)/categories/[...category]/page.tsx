import { Metadata } from "next"
import { notFound } from "next/navigation"

import { shareMetadata } from "@lib/config/seo"
import { getCategoryByHandle, listCategories } from "@lib/data/categories"
import { listRegions } from "@lib/data/regions"
import { StoreRegion } from "@medusajs/types"
import CategoryTemplate from "@modules/categories/templates"
import { parseSort } from "@lib/util/catalog"

export const revalidate = 1800

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: string
  }>
}

export async function generateStaticParams() {
  const product_categories = await listCategories()

  if (!product_categories) {
    return []
  }

  const countryCodes = await listRegions().then((regions: StoreRegion[]) =>
    regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
  )

  const categoryHandles = product_categories.map(
    (category: any) => category.handle
  )

  const staticParams = countryCodes
    ?.map((countryCode: string | undefined) =>
      categoryHandles.map((handle: any) => ({
        countryCode,
        category: [handle],
      }))
    )
    .flat()

  return staticParams
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  try {
    const productCategory = await getCategoryByHandle(params.category)

    // A category is named short, for the filter chips ("Manga larga"). The
    // title adds what the store sells; the layout adds the store's name.
    const title = `${productCategory.name} · Ropa gótica de gym`

    // `||`, not `??`: a category saved without a description has an empty
    // text, not a missing one, and the page went out with no description.
    const description =
      productCategory.description?.trim() ||
      `${productCategory.name} en Y2K Fit Honduras: ropa gótica de gym con envío a toda Honduras y pago contra entrega en Tegucigalpa y San Pedro Sula.`

    const path = `/${params.countryCode}/categories/${params.category.join("/")}`

    return {
      title,
      description,
      alternates: { canonical: path },
      ...shareMetadata({ title, description, path }),
    }
  } catch (error) {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy } = searchParams

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={parseSort(sortBy)}
      countryCode={params.countryCode}
    />
  )
}
