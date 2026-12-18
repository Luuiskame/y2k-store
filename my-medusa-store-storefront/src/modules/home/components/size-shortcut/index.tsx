import { CATALOG_PARAMS } from "@lib/util/catalog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import TrustStrip from "@modules/store/components/trust-strip"

type SizeShortcutProps = {
  /** Sizes with stock somewhere in the catalog, in fit order. */
  sizes: string[]
}

/**
 * "Tu talla" and the three promises of the store, side by side on a computer.
 *
 * In a small-batch catalog the usual dead end is opening a garment to find the
 * size gone. Each chip opens the store already narrowed to what is left in
 * that size, the same filter the store's own size row applies.
 */
const SizeShortcut = ({ sizes }: SizeShortcutProps) => (
  <section
    aria-label="Tu talla y cómo se compra"
    className="content-container mt-7 grid gap-7 small:mt-6 small:grid-cols-2 small:gap-4"
  >
    {sizes.length > 0 && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-amethyst bg-brand-abyss-purple p-4 small:flex-nowrap small:justify-start small:gap-5 small:px-6 small:py-5">
        <span
          id="tu-talla"
          className="whitespace-nowrap font-heading text-xs uppercase tracking-[0.2em] text-brand-silver-ash small:text-[13px]"
        >
          Tu talla
        </span>
        <ul
          aria-labelledby="tu-talla"
          className="flex flex-wrap gap-2 small:shrink-0 small:gap-2.5"
        >
          {sizes.map((size) => (
            <li key={size}>
              <LocalizedClientLink
                href={`/store?${CATALOG_PARAMS.size}=${encodeURIComponent(
                  size
                )}`}
                aria-label={`Ver lo que queda en talla ${size}`}
                className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-brand-amethyst bg-brand-void-black text-sm font-medium text-brand-ghost-white transition-colors hover:border-brand-sacred-violet hover:text-brand-ghost-white small:h-12 small:w-12"
              >
                {size}
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm leading-normal text-brand-silver-ash small:block">
          Abre la tienda solo con lo que queda en esa talla.
        </p>
      </div>
    )}

    {/* The same three lines as the store's header: one list, one wording. */}
    <TrustStrip
      size="large"
      className="small:justify-center small:rounded-xl small:border small:border-brand-amethyst small:px-6 small:py-5"
    />
  </section>
)

export default SizeShortcut
