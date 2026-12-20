import { SquareTwoStack } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  Input,
  Select,
  Text,
  Textarea,
  clx,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { ReactNode, useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"

import { isSameName } from "../../../lib/product-search"
import { Field } from "../../components/common/field"
import { CopySheet } from "../../components/products/copy-sheet"
import { PhotosField } from "../../components/products/photos-field"
import { PriceInput } from "../../components/products/price-input"
import { SizePicker } from "../../components/products/size-picker"
import { UnitsField } from "../../components/products/units-field"
import { tr } from "../../i18n/tr"
import { useT } from "../../i18n/use-t"
import { cheer } from "../../lib/cheer"
import { errorMessage, useCatalog } from "../../lib/compact"
import {
  EMPTY_PRODUCT,
  ProductForm,
  ProductFormError,
  ProductStatus,
  isBlankProduct,
  likeProduct,
  parseProductDraft,
  toProductInput,
  validateProduct,
} from "../../lib/new-product"
import {
  fetchProduct,
  useCategories,
  useCollections,
  useCreateProduct,
  useTags,
} from "../../lib/use-products"
import { usePhotoUploads } from "../../lib/use-photo-uploads"
import { useSheet } from "../../lib/use-sheet"
import "../../theme/boot"

/**
 * The form in progress. In the browser's lasting storage: going to the camera
 * for a photo is when a phone short of memory closes the app behind it.
 */
const DRAFT_KEY = "y2k-nuevo-producto-draft"

const readDraft = (): ProductForm | null => {
  try {
    return parseProductDraft(localStorage.getItem(DRAFT_KEY))
  } catch {
    return null
  }
}

const writeDraft = (draft: string | null) => {
  try {
    if (draft) {
      localStorage.setItem(DRAFT_KEY, draft)
    } else {
      localStorage.removeItem(DRAFT_KEY)
    }
  } catch {
    // Storage blocked: leaving the page loses the form.
  }
}

const forgetDraft = () => writeDraft(null)

const Section = ({
  id,
  title,
  hint,
  error,
  children,
}: {
  id: string
  title: string
  hint?: string
  error?: string
  children: ReactNode
}) => (
  <Container id={id} className="flex flex-col gap-4 px-6 py-4">
    <div className="flex flex-col gap-1">
      <Heading level="h2">{title}</Heading>
      {error ? (
        <Text size="small" leading="compact" className="text-ui-fg-error" role="alert">
          {error}
        </Text>
      ) : (
        hint && (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {hint}
          </Text>
        )
      )}
    </div>
    {children}
  </Container>
)

/** Names to tap, any number of them, for what a product is filed under. */
const Labels = ({
  title,
  hint,
  options,
  chosen,
  onChange,
}: {
  title: string
  hint?: string
  options: { id: string; name: string }[] | undefined
  chosen: string[]
  onChange: (ids: string[]) => void
}) =>
  options?.length ? (
    <div className="flex flex-col gap-2">
      <Text size="small" leading="compact" weight="plus">
        {title}
      </Text>
      <div className="y2k-chips-wrap" role="group" aria-label={title}>
        {options.map(({ id, name }) => {
          const on = chosen.includes(id)
          return (
            <button
              key={id}
              type="button"
              className="y2k-chip"
              aria-pressed={on}
              onClick={() =>
                onChange(on ? chosen.filter((other) => other !== id) : [...chosen, id])
              }
            >
              {name}
            </button>
          )
        })}
      </div>
      {hint && (
        <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
          {hint}
        </Text>
      )}
    </div>
  ) : null

/** The choice of no collection: a Select takes no empty value. */
const NONE = "none"

/**
 * A new garment in one screen, for a phone first: its photos, its price and
 * how many there are of each size. Medusa's own form asks for that in a
 * four-step dialog and two spreadsheets, and leaves the units for another
 * page.
 *
 * Most garments are like one the store already has, so it can start from that
 * one: what is left is its photos, what its name says different and counting.
 *
 * Opened from Productos and Inventario, and from a product's page on a phone
 * to make another like it (?desde=prod_…); not in the menu.
 */
const NuevoProductoPage = () => {
  const words = useT().catalog.newProduct
  const navigate = useNavigate()
  const prompt = usePrompt()
  const [searchParams, setSearchParams] = useSearchParams()

  const [draft] = useState(readDraft)
  const [fields, setFields] = useState<ProductForm>(draft ?? EMPTY_PRODUCT)
  const uploads = usePhotoUploads(draft?.photos ?? [])
  const form: ProductForm = {
    ...fields,
    photos: uploads.photos.flatMap(({ url }) => url ?? []),
  }
  const blank = isBlankProduct(form) && uploads.photos.length === 0

  const kept = blank ? null : JSON.stringify(form)
  useEffect(() => writeDraft(kept), [kept])

  // Errors stay quiet until the owner tries to save, and are those of what
  // was asked for: a draft needs less than a product on sale.
  const [attempted, setAttempted] = useState<ProductStatus | null>(null)

  const create = useCreateProduct(forgetDraft)
  const catalog = useCatalog().data?.products
  const categories = useCategories()
  const collections = useCollections()
  const tags = useTags()

  // Not while it is being saved, when the catalog has it already.
  const nameTaken =
    !create.isPending && !!catalog?.some(({ title }) => isSameName(title, form.title))
  const errors = attempted ? validateProduct(form, attempted, nameTaken) : []
  const errorOf = (field: ProductFormError["field"]) =>
    errors.find((error) => error.field === field)?.message

  const set = (patch: Partial<ProductForm>) =>
    setFields((current) => ({ ...current, ...patch }))

  const clear = () => {
    uploads.clear()
    setFields(EMPTY_PRODUCT)
    setAttempted(null)
  }

  const askToClear = async () => {
    const sure = await prompt({
      title: words.clearAsk,
      description: words.clearDetail,
      confirmText: words.clear,
      cancelText: words.cancel,
    })
    if (sure) {
      clear()
    }
  }

  const copySheet = useSheet("copiar")
  const [copying, setCopying] = useState(false)

  /** Fills the form in as another product. The photos already there stay. */
  const copyFrom = async (productId: string) => {
    setCopying(true)
    try {
      const { product } = await fetchProduct(productId)
      const sure =
        isBlankProduct({ ...fields, photos: [] }) ||
        (await prompt({
          title: words.copy.ask,
          description: words.copy.askDetail(product.title),
          confirmText: words.copy.replace,
          cancelText: words.cancel,
          variant: "confirmation",
        }))
      if (sure) {
        set(likeProduct(product))
        setAttempted(null)
        toast.success(words.copy.done(product.title), { description: words.copy.next })
      }
    } catch (error) {
      toast.error(errorMessage(error, words.copy.failed))
    } finally {
      setCopying(false)
    }
  }

  // The product in the address, asked for once: React runs an effect twice in
  // development, and reloading the page must not fill it in again.
  const like = searchParams.get("desde")
  const started = useRef<string | null>(null)
  useEffect(() => {
    if (like && started.current !== like) {
      setSearchParams({}, { replace: true })
      copyFrom(like)
    }
    started.current = like
  }, [like])

  const save = (status: ProductStatus) => {
    if (uploads.photos.some((photo) => photo.failed)) {
      toast.error(words.photos.someFailed)
      return
    }
    if (uploads.photos.some((photo) => !photo.url)) {
      toast.info(words.photos.wait)
      return
    }
    setAttempted(status)
    const [missing] = validateProduct(form, status, nameTaken)
    if (missing) {
      toast.error(missing.message)
      document
        .getElementById(`np-${missing.field}`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" })
      return
    }
    create.mutate(toProductInput(form, status), {
      onSuccess: ({ product }) => {
        toast.success(
          status === "published"
            ? cheer(words.published(product.title), "created")
            : words.drafted(product.title)
        )
        clear()
        navigate(`/products/${product.id}`)
      },
      onError: (error) => toast.error(errorMessage(error, words.createFailed)),
    })
  }

  const units = form.sizes.reduce((sum, size) => sum + size.units, 0)
  const saving = (status: ProductStatus) =>
    create.isPending && create.variables?.status === status

  return (
    <div className="flex flex-col gap-y-3" data-y2k-ready>
      <Container className="flex flex-col gap-4 px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <Heading>{words.title}</Heading>
          {!blank && (
            <Button
              size="small"
              variant="secondary"
              className="shrink-0"
              onClick={askToClear}
              disabled={create.isPending}
            >
              {words.clear}
            </Button>
          )}
        </div>
        {/* Not in a store with no products yet. */}
        {catalog?.length !== 0 && (
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
            <Button
              size="large"
              variant="secondary"
              className="w-full shrink-0 md:w-auto"
              onClick={copySheet.open}
              isLoading={copying}
              disabled={copying || create.isPending}
            >
              {/* Medusa stacks an icon and its words while it loads. */}
              <span className="flex items-center gap-x-1.5">
                <SquareTwoStack />
                {words.copy.button}
              </span>
            </Button>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {words.copy.hint}
            </Text>
          </div>
        )}
      </Container>
      <CopySheet
        isOpen={copySheet.isOpen}
        onClose={copySheet.close}
        onPick={({ id }) => {
          copySheet.close()
          copyFrom(id)
        }}
      />

      <Section
        id="np-photos"
        title={words.photos.title}
        hint={uploads.photos.length > 1 ? words.photos.hint : undefined}
        error={uploads.photos.length === 0 ? errorOf("photos") : undefined}
      >
        <PhotosField
          photos={uploads.photos}
          onAdd={uploads.add}
          onCover={uploads.makeCover}
          onRetry={uploads.retry}
          onRemove={uploads.remove}
        />
      </Section>

      <Container className="flex flex-col gap-4 px-6 py-4">
        <Field
          id="np-title"
          label={words.name}
          error={errorOf("title")}
          hint={nameTaken && words.errors.nameTaken}
        >
          <Input
            id="np-title"
            autoComplete="off"
            autoCapitalize="sentences"
            maxLength={200}
            value={form.title}
            onChange={(event) => set({ title: event.target.value })}
            placeholder={words.nameExample}
            aria-invalid={!!errorOf("title")}
          />
        </Field>
        <Field id="np-price" label={words.price} error={errorOf("price")}>
          <PriceInput
            id="np-price"
            value={form.price}
            onChange={(event) => set({ price: event.target.value })}
            aria-invalid={!!errorOf("price")}
          />
        </Field>
        <Field id="np-description" label={words.description} optional>
          <Textarea
            id="np-description"
            rows={3}
            maxLength={5000}
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        </Field>
      </Container>

      <Section
        id="np-sizes"
        title={words.sizes}
        hint={form.sizes.length > 0 ? words.units(units) : words.sizesHint}
        error={errorOf("sizes")}
      >
        <SizePicker value={form.sizes} onChange={(sizes) => set({ sizes })} />
        {form.sizes.length > 0 && (
          <ul className="divide-y border-t">
            {form.sizes.map(({ size, units: value }) => (
              <li key={size} className="flex items-center justify-between gap-3 py-2.5">
                <Text
                  size="small"
                  leading="compact"
                  weight="plus"
                  className={clx("truncate", value === 0 && "text-ui-fg-muted")}
                >
                  {size}
                </Text>
                <UnitsField
                  size={size}
                  value={value}
                  onChange={(next) =>
                    set({
                      sizes: form.sizes.map((entry) =>
                        entry.size === size ? { size, units: next } : entry
                      ),
                    })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {[categories, collections, tags].some(({ data }) => !!data?.length) && (
        <Section id="np-where" title={words.where}>
          <Labels
            title={words.category}
            hint={form.category_ids.length === 0 ? words.categoryHint : undefined}
            options={categories.data}
            chosen={form.category_ids}
            onChange={(category_ids) => set({ category_ids })}
          />
          {!!collections.data?.length && (
            <Field id="np-collection" label={words.collection}>
              <Select
                value={form.collection_id ?? NONE}
                onValueChange={(id) => set({ collection_id: id === NONE ? null : id })}
              >
                <Select.Trigger id="np-collection">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value={NONE}>{words.noCollection}</Select.Item>
                  {collections.data.map(({ id, name }) => (
                    <Select.Item key={id} value={id}>
                      {name}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </Field>
          )}
          <Labels
            title={words.tags}
            options={tags.data}
            chosen={form.tag_ids}
            onChange={(tag_ids) => set({ tag_ids })}
          />
        </Section>
      )}

      <Text size="small" leading="compact" className="text-ui-fg-subtle px-6 py-1 text-center">
        {words.moreOptions}{" "}
        <Link
          to="/products/create"
          className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
        >
          {words.fullForm}
        </Link>
      </Text>

      {!blank && (
        <div className="y2k-actionbar grid grid-cols-2 gap-3">
          <Button
            size="large"
            variant="secondary"
            className="w-full"
            onClick={() => save("draft")}
            isLoading={saving("draft")}
            disabled={create.isPending}
          >
            {words.saveDraft}
          </Button>
          <Button
            size="large"
            className="w-full"
            onClick={() => save("published")}
            isLoading={saving("published")}
            disabled={create.isPending}
          >
            {words.publish}
          </Button>
        </div>
      )}
    </div>
  )
}

export const handle = {
  breadcrumb: () => tr().catalog.newProduct.title,
}

export default NuevoProductoPage
