import {
  Button,
  Container,
  Heading,
  Input,
  Text,
  Textarea,
  clx,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { ReactNode, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"

import { Field } from "../../components/common/field"
import { PhotosField } from "../../components/products/photos-field"
import { PriceInput } from "../../components/products/price-input"
import { SizePicker } from "../../components/products/size-picker"
import { UnitsField } from "../../components/products/units-field"
import { tr } from "../../i18n/tr"
import { useT } from "../../i18n/use-t"
import { cheer } from "../../lib/cheer"
import { errorMessage } from "../../lib/compact"
import {
  EMPTY_PRODUCT,
  ProductForm,
  ProductFormError,
  ProductStatus,
  isBlankProduct,
  parseProductDraft,
  toProductInput,
  validateProduct,
} from "../../lib/new-product"
import { useCollections, useCreateProduct, useTags } from "../../lib/use-products"
import { usePhotoUploads } from "../../lib/use-photo-uploads"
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

/** Names to tap, for what a product is filed under. */
const Labels = ({
  title,
  options,
  isOn,
  onToggle,
}: {
  title: string
  options: { id: string; name: string }[] | undefined
  isOn: (id: string) => boolean
  onToggle: (id: string) => void
}) =>
  options?.length ? (
    <div className="flex flex-col gap-2">
      <Text size="small" leading="compact" weight="plus">
        {title}
      </Text>
      <div className="y2k-chips-wrap" role="group" aria-label={title}>
        {options.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className="y2k-chip"
            aria-pressed={isOn(id)}
            onClick={() => onToggle(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  ) : null

/**
 * A new garment in one screen, for a phone: its photos, its price and how
 * many there are of each size. Medusa's own form asks for that in a four-step
 * dialog and two spreadsheets, and leaves the units for another page.
 *
 * Opened from Productos and Inventario on a phone; not in the menu, because
 * on a computer Medusa's form is the better one.
 */
const NuevoProductoPage = () => {
  const words = useT().catalog.newProduct
  const navigate = useNavigate()
  const prompt = usePrompt()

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
  const errors = attempted ? validateProduct(form, attempted) : []
  const errorOf = (field: ProductFormError["field"]) =>
    errors.find((error) => error.field === field)?.message

  const create = useCreateProduct(forgetDraft)
  const collections = useCollections()
  const tags = useTags()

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
    const [missing] = validateProduct(form, status)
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
      <Container className="flex items-start justify-between gap-4 px-6 py-4">
        <div className="flex flex-col gap-1">
          <Heading>{words.title}</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {words.intro}
          </Text>
        </div>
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
      </Container>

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
        <Field id="np-title" label={words.name} error={errorOf("title")}>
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

      {(!!collections.data?.length || !!tags.data?.length) && (
        <Container className="flex flex-col gap-4 px-6 py-4">
          <Labels
            title={words.collection}
            options={collections.data}
            isOn={(id) => form.collection_id === id}
            onToggle={(id) => set({ collection_id: form.collection_id === id ? null : id })}
          />
          <Labels
            title={words.tags}
            options={tags.data}
            isOn={(id) => form.tag_ids.includes(id)}
            onToggle={(id) =>
              set({
                tag_ids: form.tag_ids.includes(id)
                  ? form.tag_ids.filter((tag) => tag !== id)
                  : [...form.tag_ids, id],
              })
            }
          />
        </Container>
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
