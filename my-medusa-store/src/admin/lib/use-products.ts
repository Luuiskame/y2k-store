import { toast } from "@medusajs/ui"
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { useLocation } from "react-router-dom"

import { tr } from "../i18n/tr"
import { sdk } from "./client"
import { COMPACT_PRODUCTS_KEY, errorMessage } from "./compact"
import type { NewProductInput } from "./new-product"
import type { EditableProduct, ProductChanges } from "./product-edits"

/**
 * Adding and changing products from a phone. Each save is one request the
 * server does whole or not at all (src/api/admin/compact/products).
 */

/** Ours, and the copies Medusa's own pages keep of the same things. */
const PRODUCT_KEYS = [
  COMPACT_PRODUCTS_KEY,
  ["products"],
  ["product_variants"],
  ["product_options"],
  ["inventory_items"],
  ["inventory_item_levels"],
]

const readAgain = (queryClient: QueryClient) =>
  Promise.all(
    PRODUCT_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  )

type EditableResponse = { product: EditableProduct; currency_code: string }

/** One product with its units, its prices and what can be changed of it. */
export const useEditableProduct = (productId: string) => {
  const query = useQuery({
    queryKey: [...COMPACT_PRODUCTS_KEY, "one", productId],
    queryFn: () =>
      sdk.client.fetch<EditableResponse>(`/admin/compact/products/${productId}`),
    refetchOnMount: "always",
  })

  // Medusa's own dialogs on that page (prices, stock, variants) are routes,
  // and don't know about this: read it again when one closes.
  const { pathname } = useLocation()
  const { refetch } = query
  const seen = useRef(pathname)
  useEffect(() => {
    if (seen.current !== pathname) {
      seen.current = pathname
      refetch()
    }
  }, [pathname, refetch])

  return query
}

export const useSaveProduct = (product: { id: string; title: string }) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (changes: ProductChanges) =>
      sdk.client.fetch(`/admin/compact/products/${product.id}`, {
        method: "POST",
        body: changes,
      }),
    onSuccess: () => {
      toast.success(tr().catalog.stock.saved(product.title))
    },
    onError: (error) => {
      toast.error(errorMessage(error, tr().catalog.stock.saveFailed))
    },
    // Waited for, so the old numbers are not back on screen in between. Also
    // when it fails: most often, because they are no longer those.
    onSettled: () => readAgain(queryClient),
  })
}

/** Puts a draft in the store. */
export const usePublishProduct = (product: { id: string; title: string }) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => sdk.admin.product.update(product.id, { status: "published" }),
    onSuccess: () => {
      toast.success(tr().catalog.newProduct.published(product.title))
    },
    onError: (error) => {
      toast.error(errorMessage(error, tr().catalog.stock.publishFailed))
    },
    onSettled: () => readAgain(queryClient),
  })
}

export const useCreateProduct = (onCreated: () => void) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: NewProductInput) =>
      sdk.client.fetch<{ product: { id: string; title: string } }>(
        "/admin/compact/products",
        { method: "POST", body: input }
      ),
    // Here and not where it is called: it has to happen too when the page was
    // left while it was being saved.
    onSuccess: () => {
      onCreated()
      return readAgain(queryClient)
    },
  })
}

/** Far more than the store has. */
const ALL_LABELS = 100

/**
 * The collections and tags a product can be put in. Under Medusa's own keys
 * for its lists, so one added in its pages is here the next time.
 */
export const useCollections = () =>
  useQuery({
    queryKey: ["collections", "list", "y2k-new-product"],
    queryFn: () =>
      sdk.admin.productCollection.list({
        limit: ALL_LABELS,
        order: "title",
        fields: "id,title",
      }),
    select: ({ collections }) =>
      collections.map(({ id, title }) => ({ id, name: title })),
  })

export const useTags = () =>
  useQuery({
    queryKey: ["tags", "list", "y2k-new-product"],
    queryFn: () =>
      sdk.admin.productTag.list({
        limit: ALL_LABELS,
        order: "value",
        fields: "id,value",
      }),
    select: ({ product_tags }) =>
      product_tags.map(({ id, value }) => ({ id, name: value })),
  })
