import Image from "next/image"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

export type TypeTile = {
  id: string
  name: string
  handle: string
  /** A garment of the category that is in stock, when there is one. */
  photo: string | null
  /** Photographed laid flat: the garment sits lower in the frame. */
  laidFlat: boolean
}

/**
 * One tile per category of the admin, in the admin's order. They link to the
 * category's own page: it is the page a search for "hoodies góticas" should
 * land on, and these links are what tell a search engine that it exists.
 */
const ShopByType = ({ tiles }: { tiles: TypeTile[] }) => {
  if (!tiles.length) return null

  return (
    <section
      aria-labelledby="por-tipo-titulo"
      className="content-container pt-9 small:pt-14"
    >
      <h2
        id="por-tipo-titulo"
        className="font-heading text-base font-normal uppercase tracking-[0.18em] text-brand-ghost-white small:text-[22px]"
      >
        Comprar por tipo
      </h2>

      <ul className="mt-3.5 grid grid-cols-2 gap-3 md:grid-cols-4 small:mt-[18px] small:gap-4">
        {tiles.map((tile) => (
          <li key={tile.id}>
            <LocalizedClientLink
              href={`/categories/${tile.handle}`}
              className="group relative block aspect-[5/6] overflow-hidden rounded-xl border border-brand-amethyst bg-brand-abyss-purple small:aspect-square"
            >
              {tile.photo && (
                <Image
                  src={tile.photo}
                  // The label below names the tile; the photo adds nothing to it.
                  alt=""
                  fill
                  sizes="(max-width: 767px) 50vw, 25vw"
                  className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                    tile.laidFlat
                      ? "small:object-[center_60%]"
                      : "small:object-[center_20%]"
                  }`}
                />
              )}
              <span
                className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-10 font-heading text-[13px] uppercase tracking-[0.14em] text-brand-ghost-white small:px-[18px] small:pb-4 small:pt-14 small:text-base"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,0.92) 70%)",
                }}
              >
                {tile.name}
              </span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ShopByType
