import { Metadata } from "next"

import { shareMetadata } from "@lib/config/seo"
import { parseSort } from "@lib/util/catalog"
import StoreTemplate from "@modules/store/templates"

export const revalidate = 600

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params

  const title = "Tienda de ropa gótica de gym y estilo Y2K"
  const description =
    "Toda la tienda Y2K Fit Honduras: camisas de compresión góticas, camisetas oversize, hoodies, joggers y buzos. Filtra por talla y por tipo. Envío a toda Honduras."
  const path = `/${countryCode}/store`

  return {
    title,
    description,
    alternates: { canonical: path },
    ...shareMetadata({ title, description, path }),
  }
}

type Params = {
  // Filters, search and paging are read in the browser (CatalogBrowser);
  // the server only needs the order, to know which cards load first.
  searchParams: Promise<{
    sortBy?: string
  }>
  params: Promise<{
    countryCode: string
  }>
}

export default async function StorePage(props: Params) {
  const params = await props.params
  const { sortBy } = await props.searchParams

  return (
    <StoreTemplate sortBy={parseSort(sortBy)} countryCode={params.countryCode} />
  )
}
