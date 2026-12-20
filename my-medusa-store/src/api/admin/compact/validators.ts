import { z } from "@medusajs/framework/zod"

import { MAX_PRODUCTS } from "../../../lib/product-search"
import { MAX_SIZE_LENGTH, hasRepeatedSize } from "../../../lib/sizes"

/** Queries and bodies of `/admin/compact/*` (see `src/lib/compact.ts`). */

const queryInt = (min: number, max: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() !== "" ? Number(value) : value,
    z.number().int().min(min).max(max).optional()
  )

export const CompactOrdersQuerySchema = z.object({
  view: z.enum(["all", "unpaid", "unfulfilled"]).optional(),
  q: z.string().max(120).optional(),
  limit: queryInt(1, 50),
  offset: queryInt(0, 100000),
})

export type CompactOrdersQuery = z.infer<typeof CompactOrdersQuerySchema>

export const CompactProductsQuerySchema = z.object({
  q: z.string().max(120).optional(),
  /**
   * "published": what is on sale; "available": what there are units of, on
   * sale or not; "all": everything.
   */
  status: z.enum(["published", "available", "all"]).optional(),
  limit: queryInt(1, MAX_PRODUCTS),
  offset: queryInt(0, 100000),
})

export type CompactProductsQuery = z.infer<typeof CompactProductsQuerySchema>

/* Adding and changing products (see `src/lib/product-editor.ts`). */

const id = z.string().trim().min(1).max(64)

const units = z.number().int().min(0).max(99999)

const price = z.number().positive().max(9999999)

const sizes = z
  .array(z.object({ size: z.string().trim().min(1).max(MAX_SIZE_LENGTH), units }).strict())
  .max(30)
  .refine((list) => !hasRepeatedSize(list.map(({ size }) => size)), {
    message: "Hay una talla repetida.",
  })

export const NewProductSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(5000).nullish(),
    price,
    sizes: sizes.refine((list) => list.length > 0, { message: "Falta al menos una talla." }),
    photos: z.array(z.string().url().max(2048)).max(20),
    collection_id: id.nullish(),
    category_ids: z.array(id).max(10).optional(),
    tag_ids: z.array(id).max(30).optional(),
    status: z.enum(["published", "draft"]),
  })
  .strict()

export type NewProductBody = z.infer<typeof NewProductSchema>

export const ChangeProductSchema = z
  .object({
    stock: z
      // Medusa can leave a size under zero: `was` takes it, to put it right.
      .array(z.object({ variant_id: id, units, was: z.number().int() }).strict())
      .max(100)
      .optional(),
    new_sizes: sizes.optional(),
    price: price.optional(),
  })
  .strict()

export type ChangeProductBody = z.infer<typeof ChangeProductSchema>
