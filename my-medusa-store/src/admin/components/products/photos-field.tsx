import { Camera, Photo as PhotoIcon, Spinner, XMarkMini } from "@medusajs/icons"
import { Text, clx, toast } from "@medusajs/ui"

import { useT } from "../../i18n/use-t"
import { MAX_PHOTOS, PHOTO_TYPES, Photo } from "../../lib/use-photo-uploads"

const Tile = ({
  photo,
  position,
  onCover,
  onRetry,
  onRemove,
}: {
  photo: Photo
  position: number
  onCover: () => void
  onRetry: () => void
  onRemove: () => void
}) => {
  const words = useT().catalog.newProduct.photos
  const src = photo.preview ?? photo.url
  const cover = position === 1

  return (
    <li className="relative aspect-[3/4]">
      <button
        type="button"
        onClick={photo.failed ? onRetry : onCover}
        disabled={cover && !photo.failed}
        aria-label={photo.failed ? words.retry(position) : words.makeCover(position)}
        className={clx(
          "bg-ui-bg-component shadow-borders-base focus-visible:shadow-borders-interactive-with-focus flex h-full w-full items-center justify-center overflow-hidden rounded-lg outline-none",
          cover && "y2k-selected"
        )}
      >
        {src ? (
          <img
            src={src}
            alt=""
            className={clx("h-full w-full object-cover", !photo.url && "opacity-40")}
          />
        ) : (
          <PhotoIcon className="text-ui-fg-muted" />
        )}
        {photo.failed ? (
          <span className="bg-ui-bg-base text-ui-fg-error txt-compact-xsmall-plus absolute inset-x-1 bottom-1 rounded-md px-1 py-1.5 text-center">
            {words.failed}
          </span>
        ) : !photo.url ? (
          <Spinner className="text-ui-fg-base absolute animate-spin" />
        ) : (
          cover && (
            <span className="bg-ui-bg-base text-ui-fg-base txt-compact-xsmall-plus absolute bottom-1 left-1 rounded-md px-1.5 py-1">
              {words.cover}
            </span>
          )
        )}
      </button>
      {/* Bigger to the thumb than to the eye. */}
      <button
        type="button"
        onClick={onRemove}
        aria-label={words.remove(position)}
        className="group absolute -right-1 -top-1 flex h-10 w-10 items-center justify-center rounded-lg outline-none"
      >
        <span className="bg-ui-bg-base text-ui-fg-subtle shadow-borders-base group-focus-visible:shadow-borders-interactive-with-focus flex h-6 w-6 items-center justify-center rounded-full">
          <XMarkMini />
        </span>
      </button>
    </li>
  )
}

/** The photos of a new product: the first is the cover, tapping another makes it so. */
export const PhotosField = ({
  photos,
  onAdd,
  onCover,
  onRetry,
  onRemove,
}: {
  photos: Photo[]
  onAdd: (files: File[]) => void
  onCover: (id: string) => void
  onRetry: (id: string) => void
  onRemove: (id: string) => void
}) => {
  const words = useT().catalog.newProduct.photos
  const empty = photos.length === 0

  const pick = (picked: File[]) => {
    const usable = picked.filter((file) => PHOTO_TYPES.includes(file.type))
    const fit = usable.slice(0, MAX_PHOTOS - photos.length)
    if (usable.length < picked.length) {
      toast.error(words.badType)
    }
    if (fit.length < usable.length) {
      toast.error(words.tooMany(MAX_PHOTOS))
    }
    if (fit.length > 0) {
      onAdd(fit)
    }
  }

  return (
    <ul className={empty ? undefined : "grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6"}>
      {photos.map((photo, index) => (
        <Tile
          key={photo.id}
          photo={photo}
          position={index + 1}
          onCover={() => onCover(photo.id)}
          onRetry={() => onRetry(photo.id)}
          onRemove={() => onRemove(photo.id)}
        />
      ))}
      {photos.length < MAX_PHOTOS && (
        <li className={empty ? undefined : "aspect-[3/4]"}>
          <label
            className={clx(
              "border-ui-border-strong text-ui-fg-subtle hover:bg-ui-bg-base-hover relative flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-2 text-center transition-colors",
              "focus-within:shadow-borders-interactive-with-focus",
              empty ? "h-32" : "h-full"
            )}
          >
            <Camera />
            <Text as="span" size="small" leading="compact" weight="plus">
              {empty ? words.add : words.addMore}
            </Text>
            <input
              type="file"
              multiple
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              onChange={(event) => {
                pick(Array.from(event.target.files ?? []))
                // The same photo can be picked again after taking it out.
                event.target.value = ""
              }}
            />
          </label>
        </li>
      )}
    </ul>
  )
}
