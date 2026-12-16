import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircleSolid, TriangleRightMini } from "@medusajs/icons"
import { Button, Container, Heading, Text, clx, toast } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"

import { CardPhotosPreview } from "../../../components/card-photos/preview"
import { Thumb } from "../../../components/common/thumb"
import { ErrorState } from "../../../components/mobile/parts"
import { tr } from "../../../i18n/tr"
import { useT } from "../../../i18n/use-t"
import {
  CARD_PHOTO_STYLES,
  CardArrangement,
  CardPhotoStyle,
  choiceOf,
  manPhotoOf,
} from "../../../lib/card-photos"
import { errorMessage } from "../../../lib/compact"
import {
  useMarkedProducts,
  useSaveStoreCardStyle,
  useStoreCardStyle,
} from "../../../lib/use-card-photos"
import "../../../theme/boot"

const Loading = () => (
  <div aria-hidden className="bg-ui-bg-component h-40 animate-pulse rounded-xl" />
)

const StyleCard = ({
  value,
  example,
  selected,
  onSelect,
}: {
  value: CardPhotoStyle
  /** The photos of a real product, or no address while none has both. */
  example: { man: string | null; woman: string | null }
  selected: boolean
  onSelect: () => void
}) => {
  const words = useT().cardPhotos.styles[value]
  const arrangement: CardArrangement = {
    style: value,
    main: { url: example.man, woman: false },
    other: { url: example.woman, woman: true },
  }

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      data-value={value}
      onClick={onSelect}
      className={clx(
        "bg-ui-bg-base flex flex-col gap-3 rounded-xl p-3 text-left outline-none transition-shadow",
        "focus-visible:shadow-borders-interactive-with-focus",
        selected ? "y2k-selected" : "shadow-borders-base hover:bg-ui-bg-base-hover"
      )}
    >
      <CardPhotosPreview className="w-full max-w-40" arrangement={arrangement} />
      <span className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5">
          <Text size="small" leading="compact" weight="plus">
            {words.name}
          </Text>
          {selected && (
            <CheckCircleSolid className="shrink-0 text-[color:var(--y2k-accent)]" />
          )}
        </span>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {words.detail}
        </Text>
      </span>
    </button>
  )
}

/**
 * Ajustes → Fotos en la tienda: how every product that has both shows the man
 * and the woman, and which products those are. One product can go its own way
 * from its page (components/card-photos/product-box.tsx).
 */
const FotosPage = () => {
  const words = useT().cardPhotos
  const stored = useStoreCardStyle()
  const products = useMarkedProducts()
  const save = useSaveStoreCardStyle()
  const [draft, setDraft] = useState<CardPhotoStyle | null>(null)

  const style = draft ?? stored.data
  const first = products.data?.[0]
  const example = {
    woman: first ? choiceOf(first).woman : null,
    man: first ? manPhotoOf(first, choiceOf(first).woman) : null,
  }

  return (
    <div className="flex flex-col gap-y-3" data-y2k-ready>
      <Container className="flex flex-col gap-1 px-6 py-4">
        <Heading>{words.title}</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {words.intro}
        </Text>
      </Container>

      <Container className="divide-y p-0" data-y2k-section="style">
        <div className="flex items-center justify-between gap-4 px-6 py-4">
          <div className="flex flex-col gap-1">
            <Heading level="h2">{words.store.title}</Heading>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {words.store.detail}
            </Text>
          </div>
          <Button
            size="small"
            className="shrink-0"
            isLoading={save.isPending}
            disabled={save.isPending || !style || style === stored.data}
            onClick={() =>
              style &&
              save.mutate(style, {
                onSuccess: () => {
                  setDraft(null)
                  toast.success(words.saved)
                },
                onError: (error) => toast.error(errorMessage(error, words.saveFailed)),
              })
            }
          >
            {words.save}
          </Button>
        </div>
        <div className="px-6 py-4">
          {stored.error ? (
            <ErrorState
              message={errorMessage(stored.error, words.loadError)}
              onRetry={stored.refetch}
            />
          ) : stored.data === undefined || products.isPending ? (
            <Loading />
          ) : (
            <div
              className="grid grid-cols-2 gap-3 md:gap-4"
              role="radiogroup"
              aria-label={words.store.title}
            >
              {CARD_PHOTO_STYLES.map((value) => (
                <StyleCard
                  key={value}
                  value={value}
                  example={example}
                  selected={value === style}
                  onSelect={() => setDraft(value)}
                />
              ))}
            </div>
          )}
        </div>
      </Container>

      <Container className="divide-y p-0" data-y2k-section="products">
        <div className="flex flex-col gap-1 px-6 py-4">
          <Heading level="h2">{words.list.title}</Heading>
          {products.data && (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {products.data.length
                ? words.list.count(products.data.length)
                : words.list.empty}
            </Text>
          )}
        </div>
        {products.error ? (
          <div className="px-6 py-4">
            <ErrorState
              message={errorMessage(products.error, words.loadError)}
              onRetry={products.refetch}
            />
          </div>
        ) : products.isPending ? (
          <div className="px-6 py-4">
            <Loading />
          </div>
        ) : products.data.length === 0 ? (
          <div className="px-6 py-4">
            <Button size="small" variant="secondary" asChild>
              <Link to="/products">{words.list.goToProducts}</Link>
            </Button>
          </div>
        ) : (
          products.data.map((product) => {
            const choice = choiceOf(product)

            return (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                className="hover:bg-ui-bg-base-hover flex items-center gap-3 px-6 py-3 outline-none transition-colors focus-visible:bg-ui-bg-base-hover"
              >
                <Thumb src={manPhotoOf(product, choice.woman)} alt={words.man} />
                <Thumb src={choice.woman} alt={words.woman} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Text size="small" leading="compact" weight="plus">
                    {product.title}
                  </Text>
                  <Text size="small" leading="compact" className="text-ui-fg-subtle">
                    {choice.style ? words.styles[choice.style].name : words.list.asStore}
                  </Text>
                </span>
                <TriangleRightMini className="text-ui-fg-muted shrink-0" />
              </Link>
            )
          })
        )}
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({
  // A key, not the words: Medusa looks it up in our menu labels (i18n/menu.ts).
  label: "menu.photos",
  translationNs: "y2k",
})

export const handle = {
  breadcrumb: () => tr().cardPhotos.title,
}

export default FotosPage
