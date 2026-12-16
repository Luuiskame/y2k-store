import Image from "next/image"

import { CardPhoto, CardPhotos } from "@lib/util/card-photos"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ProductPhotosProps = {
  title: string
  photos: CardPhotos
  soldOut: boolean
  priority: boolean
}

// Two columns on a phone, three on a small laptop, four above.
const CARD_SIZES = "(max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 340px"

/**
 * The photo area of a product card, in its 3:4 frame: one photo, him and her
 * half and half, or one of them with the other small in the corner. Which of
 * the three, and who goes where, is already settled in `photos`.
 */
const ProductPhotos = ({
  title,
  photos: { style, main, other },
  soldOut,
  priority,
}: ProductPhotosProps) => {
  if (!main) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ background: "var(--brand-abyss-purple)" }}
      >
        <PlaceholderImage size={32} />
      </div>
    )
  }

  const dimmed = soldOut ? "opacity-60" : ""

  const full = (photo: CardPhoto, position: string) => (
    <Image
      src={photo.url}
      alt={photo.woman ? `${title}, en una mujer` : title}
      fill
      priority={priority}
      className={`object-cover ${position} transition-transform duration-500 group-hover:scale-105 ${dimmed}`}
      draggable={false}
      quality={75}
      // The same in a half as in a whole card: a 3:4 photo that fills the
      // frame's height is as wide as the card, and the half crops its sides.
      sizes={CARD_SIZES}
    />
  )

  if (!other) return full(main, "object-center")

  if (style === "split") {
    return (
      <div className="absolute inset-0 flex" data-testid="card-photos-split">
        {[main, other].map((photo, index) => (
          <div
            key={photo.url}
            className={`relative flex-1 overflow-hidden ${
              index ? "border-l border-brand-amethyst" : ""
            }`}
          >
            {/* Both stand slightly off the middle of their photos. */}
            {full(photo, photo.woman ? "object-[52%_50%]" : "object-[46%_50%]")}
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      {full(main, "object-center")}
      <span
        className={`absolute bottom-1.5 right-1.5 aspect-[3/4] w-[31%] max-w-[88px] overflow-hidden rounded-rounded ${dimmed}`}
        style={{
          background: "var(--brand-void-black)",
          border: "1px solid rgba(245, 240, 255, 0.7)",
        }}
        data-testid="card-photos-corner"
      >
        {/* Zoomed on the upper body: at this size the whole garment is a
            blur, and what has to come across is who is wearing it. His adds
            nothing to the title already read out, so it stays silent. */}
        <Image
          src={other.url}
          alt={other.woman ? "La misma prenda en una mujer" : ""}
          fill
          className="origin-[50%_22%] scale-[1.3] object-cover"
          draggable={false}
          quality={75}
          sizes="(max-width: 1023px) 20vw, 115px"
        />
      </span>
    </>
  )
}

export default ProductPhotos
