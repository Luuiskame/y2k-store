import { tr } from "../i18n/tr"
import { parsePrice, priceText } from "./price"
import { EditableProduct, SizeUnits, basePrice } from "./product-edits"

/**
 * The "Nuevo producto" form: its state, what it needs before it is sent, how
 * it starts from another product, and how it is kept while it is being
 * filled. Pure.
 */

export type ProductForm = {
  title: string
  /** As typed; see `parsePrice`. */
  price: string
  description: string
  sizes: SizeUnits[]
  /** Addresses of the photos already uploaded; the first is the cover. */
  photos: string[]
  collection_id: string | null
  category_ids: string[]
  tag_ids: string[]
}

export const EMPTY_PRODUCT: ProductForm = {
  title: "",
  price: "",
  description: "",
  sizes: [],
  photos: [],
  collection_id: null,
  category_ids: [],
  tag_ids: [],
}

export type ProductStatus = "published" | "draft"

/** The body of `POST /admin/compact/products`. */
export type NewProductInput = {
  title: string
  description: string | null
  price: number
  sizes: SizeUnits[]
  photos: string[]
  collection_id: string | null
  category_ids: string[]
  tag_ids: string[]
  status: ProductStatus
}

export type ProductFormError = {
  field: "photos" | "title" | "price" | "sizes"
  message: string
}

/**
 * What is missing, from top to bottom; a draft can wait for its photos and
 * for somebody to count it.
 */
export const validateProduct = (
  form: ProductForm,
  status: ProductStatus,
  /** Whether the store has a product called the same. */
  nameTaken = false
): ProductFormError[] => {
  const errors: ProductFormError[] = []
  const words = tr().catalog.newProduct.errors

  if (status === "published" && form.photos.length === 0) {
    errors.push({ field: "photos", message: words.noPhotos })
  }
  if (!form.title.trim()) {
    errors.push({ field: "title", message: words.noTitle })
  } else if (nameTaken) {
    errors.push({ field: "title", message: words.nameTaken })
  }
  if (parsePrice(form.price) === null) {
    errors.push({
      field: "price",
      message: form.price.trim() ? words.badPrice : words.noPrice,
    })
  }
  if (form.sizes.length === 0) {
    errors.push({ field: "sizes", message: words.noSizes })
  } else if (status === "published" && form.sizes.every(({ units }) => units === 0)) {
    errors.push({ field: "sizes", message: words.noUnits })
  }
  return errors
}

/** Only for a form with nothing missing. */
export const toProductInput = (
  form: ProductForm,
  status: ProductStatus
): NewProductInput => ({
  title: form.title.trim(),
  description: form.description.trim() || null,
  price: parsePrice(form.price) ?? 0,
  sizes: form.sizes,
  photos: form.photos,
  collection_id: form.collection_id,
  category_ids: form.category_ids,
  tag_ids: form.tag_ids,
  status,
})

/** A product with where it is filed, as `GET /admin/compact/products/:id` gives it. */
export type FiledProduct = EditableProduct & {
  collection_id: string | null
  category_ids: string[]
  tags: { id: string; value: string }[]
}

/** The store's badge (`isBestSeller` in its lib/util/product-tags.ts). */
const isBestSeller = (tag: string): boolean => /^best\s*sellers?$/i.test(tag.trim())

/**
 * The form of a garment like another one: what two of a kind have in common.
 * Not its photos; the sizes with no units, because those are counted; and not
 * that it sells the most, which a new one has yet to do.
 */
export const likeProduct = (product: FiledProduct): Omit<ProductForm, "photos"> => {
  const price = basePrice(product)
  return {
    title: product.title,
    price: price === null ? "" : priceText(price),
    description: product.description,
    sizes: product.takes_sizes
      ? product.variants.map(({ title }) => ({ size: title, units: 0 }))
      : [],
    collection_id: product.collection_id,
    category_ids: product.category_ids,
    tag_ids: product.tags.filter(({ value }) => !isBestSeller(value)).map(({ id }) => id),
  }
}

export const isBlankProduct = (form: ProductForm): boolean =>
  !form.title.trim() &&
  !form.price.trim() &&
  !form.description.trim() &&
  form.sizes.length === 0 &&
  form.photos.length === 0 &&
  !form.collection_id &&
  form.category_ids.length === 0 &&
  form.tag_ids.length === 0

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []

const text = (value: unknown): string => (typeof value === "string" ? value : "")

/** A stored form back as state; null for anything that is not one. */
export const parseProductDraft = (raw: string | null | undefined): ProductForm | null => {
  try {
    const value = JSON.parse(raw ?? "null")
    if (!value || typeof value !== "object" || !Array.isArray(value.sizes)) {
      return null
    }
    return {
      title: text(value.title),
      price: text(value.price),
      description: text(value.description),
      sizes: value.sizes.filter(
        (entry: Partial<SizeUnits> | null) =>
          typeof entry?.size === "string" && Number.isInteger(entry.units)
      ),
      photos: texts(value.photos),
      collection_id: text(value.collection_id) || null,
      category_ids: texts(value.category_ids),
      tag_ids: texts(value.tag_ids),
    }
  } catch {
    return null
  }
}
