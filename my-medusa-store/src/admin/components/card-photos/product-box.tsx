import type { AdminProduct } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, clx, toast } from "@medusajs/ui"
import { ReactNode, useId, useState } from "react"
import { Link } from "react-router-dom"

import { useT } from "../../i18n/use-t"
import {
  CARD_PHOTO_STYLES,
  CardChoice,
  CardPhotoStyle,
  Person,
  arrange,
  choiceOf,
  isUnisex,
  manPhotoOf,
  photosOf,
  sameChoice,
} from "../../lib/card-photos"
import { errorMessage } from "../../lib/compact"
import {
  useOnlySmallLeft,
  useSaveCardChoice,
  useStoreCardStyle,
} from "../../lib/use-card-photos"
import { Thumb } from "../common/thumb"
import { ErrorState } from "../mobile/parts"
import { CardPhotosPreview } from "./preview"

/** One of the product's photos to tap, with who is in it written under it. */
const Tile = ({
  selected,
  caption,
  label,
  onSelect,
  children,
}: {
  selected: boolean
  caption?: string
  label?: string
  onSelect: () => void
  children: ReactNode
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    aria-label={label}
    onClick={onSelect}
    className="group flex flex-col items-center gap-1.5 outline-none"
  >
    <span
      className={clx(
        "flex rounded-lg transition-shadow",
        "group-focus-visible:shadow-borders-interactive-with-focus",
        selected && "y2k-selected"
      )}
    >
      {children}
    </span>
    {/* Keeps its height when empty, so the row doesn't move. */}
    <span className="text-ui-fg-subtle h-4 text-[11px] leading-4">{caption}</span>
  </button>
)

/** A setting with a few possible values; "" is the one that decides itself. */
const Choice = <Value extends string>({
  label,
  value,
  options,
  onChange,
  children,
}: {
  label: string
  value: Value | null
  options: { value: Value | null; label: string }[]
  onChange: (value: Value | null) => void
  /** Said under the options. */
  children: ReactNode
}) => {
  const id = useId()

  return (
    <div className="flex flex-col gap-2">
      <Text id={id} size="small" leading="compact" weight="plus">
        {label}
      </Text>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={id}>
        {options.map((option) => (
          <button
            key={option.value ?? "default"}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            data-value={option.value ?? "default"}
            className={clx("y2k-chip", option.value === value && "is-on")}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        {children}
      </Text>
    </div>
  )
}

/**
 * On a product: which of its photos is the woman's, and how the store shows
 * her and the man together. Nothing is sent until "Guardar"; until then the
 * preview shows what would change.
 */
export const ProductCardPhotos = ({ product }: { product: AdminProduct }) => {
  const words = useT().cardPhotos
  const storeStyle = useStoreCardStyle()
  const onlySmall = useOnlySmallLeft(product.id)
  const save = useSaveCardChoice(product.id)
  const [draft, setDraft] = useState<CardChoice | null>(null)

  const photos = photosOf(product)
  const saved = choiceOf(product)
  // The photo chosen here can be deleted from "Medios" before it is saved.
  const choice =
    draft && (draft.woman === null || photos.includes(draft.woman)) ? draft : saved
  const man = manPhotoOf(product, choice.woman)
  const set = (patch: Partial<CardChoice>) => setDraft({ ...choice, ...patch })

  const canShowBoth = photos.length > 1
  const failed = storeStyle.error ?? onlySmall.error

  const body = () => {
    if (failed) {
      return (
        <ErrorState
          message={errorMessage(failed, words.loadError)}
          onRetry={() => {
            storeStyle.refetch()
            onlySmall.refetch()
          }}
        />
      )
    }

    if (storeStyle.data === undefined || onlySmall.data === undefined) {
      return <div aria-hidden className="bg-ui-bg-component h-56 animate-pulse rounded-xl" />
    }

    const style = choice.style ?? storeStyle.data

    return (
      <div className="flex flex-col gap-6 md:flex-row md:justify-between">
        <div className="flex min-w-0 flex-col gap-5">
          <div
            className="flex flex-wrap gap-3"
            role="radiogroup"
            aria-label={words.box.photosAria}
          >
            <Tile selected={choice.woman === null} onSelect={() => set({ woman: null })}>
              <span className="border-ui-border-strong text-ui-fg-subtle flex h-20 w-16 items-center justify-center rounded-lg border border-dashed text-[11px]">
                {words.box.none}
              </span>
            </Tile>
            {photos.map((url, index) => (
              <Tile
                key={url}
                selected={url === choice.woman}
                label={words.box.photoAria(index + 1)}
                caption={
                  url === choice.woman
                    ? words.woman
                    : choice.woman && url === man
                    ? words.man
                    : undefined
                }
                onSelect={() => set({ woman: url })}
              >
                <Thumb src={url} size="lg" />
              </Tile>
            ))}
          </div>

          {choice.woman && (
            <>
              <Choice<CardPhotoStyle>
                label={words.box.style}
                value={choice.style}
                options={[
                  {
                    value: null,
                    label: words.box.asStore(words.styles[storeStyle.data].name),
                  },
                  ...CARD_PHOTO_STYLES.map((value) => ({
                    value,
                    label: words.styles[value].name,
                  })),
                ]}
                onChange={(value) => set({ style: value })}
              >
                <Link
                  to="/settings/fotos"
                  className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                >
                  {words.box.settings}
                </Link>
              </Choice>
              <Choice<Person>
                label={words.box.first[style]}
                value={choice.first}
                options={[
                  { value: null, label: words.box.automatic },
                  { value: "man", label: words.man },
                  { value: "woman", label: words.woman },
                ]}
                onChange={(value) => set({ first: value })}
              >
                {words.box.automaticHelp[style]}
              </Choice>
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">
            {words.box.preview}
          </Text>
          <CardPhotosPreview
            className="w-40"
            arrangement={arrange(product, choice, storeStyle.data, onlySmall.data)}
          />
        </div>
      </div>
    )
  }

  return (
    <Container className="divide-y p-0" data-y2k-card-photos>
      <div className="flex flex-col gap-1 px-6 py-4">
        <Heading level="h2">{words.box.title}</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {canShowBoth ? words.box.detail : words.box.needsTwo}
        </Text>
      </div>

      {canShowBoth && <div className="px-6 py-4">{body()}</div>}

      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {isUnisex(product) ? words.box.unisexOn : words.box.unisexOff}
        </Text>
        {canShowBoth && (
          <Button
            size="small"
            className="shrink-0"
            isLoading={save.isPending}
            disabled={save.isPending || sameChoice(choice, saved)}
            onClick={() =>
              save.mutate(choice, {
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
        )}
      </div>
    </Container>
  )
}
