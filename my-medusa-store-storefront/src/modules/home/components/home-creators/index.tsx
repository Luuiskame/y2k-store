import {
  Influencer,
  listInfluencersWithUploadedMedia,
} from "@lib/data/influencers"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import MediaTile from "@modules/influencers/components/media-tile"
import {
  CreatorCaption,
  flattenTiles,
} from "@modules/products/components/creator-wall"

// One row on a computer. A phone scrolls them sideways.
const MAX_TILES = 4

// On a computer the row is as wide as its tiles need, each one the size it has
// in a full row. Written out because Tailwind only ships class names it can
// read in the source.
const ROW_WIDTH: Record<number, string> = {
  1: "small:max-w-[212px] small:grid-cols-1",
  2: "small:max-w-[440px] small:grid-cols-2",
  3: "small:max-w-[668px] small:grid-cols-3",
  4: "small:max-w-[896px] small:grid-cols-4",
}

const COLLABS_LINK =
  "text-sm text-brand-ghost-white transition-colors hover:text-brand-divine-lilac small:text-[15px]"

/** The creators that have media of one kind, each with only that kind. */
const withOnly = (
  influencers: Influencer[],
  type: "video" | "image"
): Influencer[] =>
  influencers
    .map((influencer) => ({
      ...influencer,
      media: influencer.media.filter((item) => item.type === type),
    }))
    .filter((influencer) => influencer.media.length > 0)

/**
 * Creators wearing the garments, on the start page. The product page shows
 * only the creators tied to that product; here the whole feed counts, since
 * the page is about the store and not about one garment.
 *
 * Clips come first, as on the product page, which shows nothing else. Here
 * the row has four places, and while the feed has fewer clips than that the
 * creators' photos take the rest.
 *
 * Only files that are really uploaded get a tile: this is the store's front
 * door, and a placeholder with an initial would read as a broken page. With
 * fewer than four the text and the tiles sit together in the middle, and with
 * none the section is not there.
 */
const HomeCreators = async () => {
  const influencers = (await listInfluencersWithUploadedMedia())
    .slice()
    // Stable: the feed's own order survives among the featured and the rest.
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))

  const clips = flattenTiles(withOnly(influencers, "video"), MAX_TILES)
  const photos = flattenTiles(
    withOnly(influencers, "image"),
    MAX_TILES - clips.length
  ).map((tile) => ({ ...tile, key: `foto-${tile.key}` }))

  const tiles = [...clips, ...photos]

  if (!tiles.length) return null

  return (
    <section
      aria-labelledby="creadores-titulo"
      className={`content-container flex flex-col gap-3 pr-0 pt-10 small:flex-row small:items-center small:gap-12 small:pr-6 small:pt-16 ${
        tiles.length < MAX_TILES ? "small:justify-center" : "small:justify-between"
      }`}
    >
      <div className="flex flex-col gap-3 pr-6 small:w-[320px] small:shrink-0 small:gap-3.5 small:pr-0 medium:w-[420px]">
        <span className="badge-glow w-fit px-2.5 py-[3px] text-[10px] tracking-[0.25em] small:text-[11px]">
          Colaboraciones
        </span>
        <h2
          id="creadores-titulo"
          className="font-heading text-lg font-normal uppercase leading-[1.35] tracking-[0.18em] text-brand-ghost-white small:text-2xl small:leading-[1.35]"
        >
          Creadores que ya visten Y2K Fit
        </h2>
        <p className="text-sm leading-[1.6] text-brand-silver-ash small:text-[15px]">
          Creadores hondureños en movimiento con la prenda. Tocá un video para
          verlo completo en su perfil.
        </p>
        <LocalizedClientLink
          href="/colaboraciones"
          className={`hidden w-fit py-2.5 small:inline-block ${COLLABS_LINK}`}
        >
          Ver todas las colaboraciones →
        </LocalizedClientLink>
      </div>

      <ul
        className={`no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pr-6 small:grid small:flex-1 small:gap-4 small:overflow-visible small:pr-0 ${
          ROW_WIDTH[tiles.length]
        }`}
      >
        {tiles.map(({ key, media, influencer }) => (
          <li
            key={key}
            className="w-[196px] shrink-0 snap-start small:w-auto small:min-w-0"
          >
            <MediaTile
              media={media}
              name={influencer.name}
              aspect="portrait"
              sizes="(max-width: 1023px) 196px, 220px"
            />
            <CreatorCaption influencer={influencer} />
          </li>
        ))}
      </ul>

      <LocalizedClientLink
        href="/colaboraciones"
        className={`w-fit py-3 small:hidden ${COLLABS_LINK}`}
      >
        Ver todas las colaboraciones →
      </LocalizedClientLink>
    </section>
  )
}

export default HomeCreators
