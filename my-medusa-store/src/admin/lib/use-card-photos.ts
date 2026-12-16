import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  CardChoice,
  CardPhotoStyle,
  choiceMetadata,
  choiceOf,
  onlySmallLeft,
} from "./card-photos"
import { sdk } from "./client"

/**
 * Reading and saving how products show a man and a woman in the store. The
 * style of the whole store has a route of its own (src/api/admin/card-photos);
 * what belongs to one product is in that product's metadata.
 */

const KEY = ["y2k-card-photos"]
const STORE_STYLE_KEY = [...KEY, "store"]

/** Many times the catalog; the list is filtered here, metadata cannot be. */
const ALL_PRODUCTS = 500

type StoreStyle = { style: CardPhotoStyle }

export const useStoreCardStyle = () =>
  useQuery({
    queryKey: STORE_STYLE_KEY,
    queryFn: () => sdk.client.fetch<StoreStyle>("/admin/card-photos"),
    select: ({ style }) => style,
  })

export const useSaveStoreCardStyle = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (style: CardPhotoStyle) =>
      sdk.client.fetch<StoreStyle>("/admin/card-photos", {
        method: "POST",
        body: { style },
      }),
    onSuccess: (saved) => queryClient.setQueryData(STORE_STYLE_KEY, saved),
  })
}

/** Whether all that is left of a product is M or smaller. */
export const useOnlySmallLeft = (productId: string) =>
  useQuery({
    queryKey: [...KEY, "sizes", productId],
    queryFn: () =>
      sdk.admin.product.listVariants(productId, {
        limit: 100,
        fields: "id,manage_inventory,allow_backorder,inventory_quantity,*options",
      }),
    select: ({ variants }) => onlySmallLeft(variants),
  })

export const useSaveCardChoice = (productId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (choice: CardChoice) =>
      sdk.admin.product.update(productId, { metadata: choiceMetadata(choice) }),
    // Waited for, so the box is not back to "nothing to save" while the page
    // still holds the product as it was.
    onSuccess: () =>
      Promise.all(
        // Medusa's own copies of the product, and ours.
        [["products"], KEY].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  })
}

/** The products whose photo of a woman is marked. */
export const useMarkedProducts = () =>
  useQuery({
    queryKey: [...KEY, "products"],
    queryFn: () =>
      sdk.admin.product.list({
        limit: ALL_PRODUCTS,
        order: "title",
        fields: "id,title,thumbnail,metadata,images.url",
      }),
    select: ({ products }) =>
      products.filter((product) => choiceOf(product).woman !== null),
  })
