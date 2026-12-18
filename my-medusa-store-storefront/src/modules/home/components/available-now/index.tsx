import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

// Two cards reach the first screen of a tall phone, right under the hero.
const EAGER_CARDS = 2

type AvailableNowProps = {
  /** In stock, already picked and ordered by the page. */
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}

/**
 * The first products of the start page: a handful that can be bought today,
 * with the store's own cards. It is a sample, not a catalog: both of its links
 * lead to the store, where the sizes and types can be filtered.
 */
const AvailableNow = ({ products, region }: AvailableNowProps) => {
  // A store with nothing to sell has nothing to say here; the hero's button
  // still opens the catalog.
  if (!products.length) return null

  return (
    <section
      id="disponible"
      aria-labelledby="disponible-titulo"
      className="content-container scroll-mt-16 pt-5"
    >
      <div className="flex items-center justify-between gap-3 small:gap-4">
        <h2
          id="disponible-titulo"
          className="font-heading text-base font-normal uppercase tracking-[0.18em] text-brand-ghost-white small:text-[22px]"
        >
          Disponible ahora
        </h2>
        <LocalizedClientLink
          href="/store"
          className="whitespace-nowrap py-3.5 font-heading text-[11px] uppercase tracking-[0.18em] text-brand-divine-lilac small:hidden"
        >
          Ver todo →
        </LocalizedClientLink>
        <LocalizedClientLink
          href="/store"
          className="hidden h-11 items-center whitespace-nowrap rounded-full border border-brand-amethyst bg-brand-abyss-purple px-[18px] font-heading text-xs uppercase tracking-[0.18em] text-brand-ghost-white transition-colors hover:border-brand-sacred-violet small:inline-flex"
        >
          Ver toda la tienda →
        </LocalizedClientLink>
      </div>

      <ul className="mt-3.5 grid grid-cols-2 gap-3 md:grid-cols-4 small:mt-[18px] small:gap-4">
        {products.map((product, index) => (
          <li key={product.id}>
            <ProductPreview
              product={product}
              region={region}
              priority={index < EAGER_CARDS}
            />
          </li>
        ))}
      </ul>

      <LocalizedClientLink
        href="/store"
        className="mt-3.5 flex h-12 items-center justify-center rounded-rounded border border-brand-amethyst font-heading text-xs uppercase tracking-[0.18em] text-brand-divine-lilac transition-colors hover:bg-brand-abyss-purple small:hidden"
      >
        Ver toda la tienda →
      </LocalizedClientLink>
    </section>
  )
}

export default AvailableNow
