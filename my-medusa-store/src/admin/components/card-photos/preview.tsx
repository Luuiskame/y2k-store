import { clx } from "@medusajs/ui"

import { useT } from "../../i18n/use-t"
import type { CardArrangement, CardPhoto } from "../../lib/card-photos"

/**
 * A product's photo as the store draws it on its card: same proportions,
 * same crops (`product-preview/photos.tsx` in the storefront). Where there is
 * no photo yet it says who goes there, so a style can be judged before any
 * product has both.
 */
export const CardPhotosPreview = ({
  arrangement: { style, main, other },
  className,
}: {
  arrangement: CardArrangement
  className?: string
}) => {
  const words = useT().cardPhotos

  const fill = ({ url, woman }: CardPhoto, crop?: string) => {
    const who = woman ? words.woman : words.man

    return url ? (
      <img
        src={url}
        alt={who}
        draggable={false}
        className={clx("absolute inset-0 h-full w-full object-cover", crop)}
      />
    ) : (
      <span
        className={clx(
          "text-ui-fg-subtle absolute inset-0 flex items-center justify-center text-[11px] font-medium leading-none",
          woman ? "bg-ui-bg-component-hover" : "bg-ui-bg-component"
        )}
      >
        {who}
      </span>
    )
  }

  return (
    <div
      className={clx(
        "bg-ui-bg-component shadow-elevation-card-rest relative aspect-[3/4] overflow-hidden rounded-xl",
        className
      )}
      data-y2k-card-preview={other ? style : "single"}
    >
      {!other ? (
        fill(main)
      ) : style === "split" ? (
        <div className="absolute inset-0 flex">
          {[main, other].map((photo, index) => (
            <div
              key={index}
              className={clx(
                "relative flex-1 overflow-hidden",
                index > 0 && "border-ui-border-strong border-l"
              )}
            >
              {fill(photo, photo.woman ? "object-[52%_50%]" : "object-[46%_50%]")}
            </div>
          ))}
        </div>
      ) : (
        <>
          {fill(main)}
          {/* The store's own light edge, whatever palette the panel is in. */}
          <span className="absolute bottom-1.5 right-1.5 aspect-[3/4] w-[31%] max-w-[88px] overflow-hidden rounded-lg border border-[rgba(245,240,255,0.7)]">
            {fill(other, "origin-[50%_22%] scale-[1.3]")}
          </span>
        </>
      )}
    </div>
  )
}
