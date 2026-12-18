import { getStoreCardStyle } from "@lib/data/card-photos"
import { getCardPhotos } from "@lib/util/card-photos"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getProductStock, getStockLine } from "@lib/util/product-availability"
import { isBestSeller, isOriginal, isUnisex } from "@lib/util/product-tags"
import OriginalBadge from "@modules/products/components/original-badge"
import ProductPhotos from "./photos"
import PreviewPrice from "./price"

export default async function ProductPreview({
  product,
  isFeatured,
  region,
  priority = false,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  /** First cards of a listing: load eagerly, they are the LCP on a phone. */
  priority?: boolean
}) {
  const { cheapestPrice } = getProductPrice({ product })

  // Stock is only judged when the caller fetched it; otherwise status is
  // "unknown" and the card says nothing about it.
  const stock = getProductStock(product)
  const soldOut = stock.status === "sold_out"
  const stockLine = getStockLine(stock)

  const photos = getCardPhotos(product, stock, await getStoreCardStyle())

  // "Más vendido" is social proof, which is what actually earns a tap on a
  // grid. It sits top-left so it never collides with the "Destacado" badge,
  // and gives way to "Agotado": the one thing a shopper must know first.
  const bestSeller = !soldOut && isBestSeller(product)
  const original = isOriginal(product)

  return (
    <LocalizedClientLink
      href={`/products/${product.handle}`}
      className="group block h-full"
    >
      <div
        data-testid="product-wrapper"
        className="relative flex h-full flex-col overflow-hidden rounded-xl transition-all duration-300 group-hover:glow-lilac"
        style={{
          background: "linear-gradient(180deg, var(--brand-void-black) 0%, var(--brand-abyss-purple) 100%)",
          border: "1px solid var(--brand-amethyst)",
        }}
      >
        {/* Image area */}
        <div className="relative w-full overflow-hidden aspect-[3/4]">
          <ProductPhotos
            title={product.title}
            photos={photos}
            soldOut={soldOut}
            priority={priority}
          />

          {/* The labels share the top-left corner and stack, so none of them
              pushes another out: a phone card is too narrow for two side by
              side. "Agotado" leads when it applies; otherwise the "Original"
              seal does, in the same spot on every card that carries it. */}
          {(soldOut || original || bestSeller) && (
            <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
              {soldOut && (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]"
                  style={{
                    background: "var(--brand-void-black)",
                    border: "1px solid var(--brand-silver-ash)",
                    color: "var(--brand-ghost-white)",
                  }}
                  data-testid="sold-out-badge"
                >
                  Agotado
                </span>
              )}

              {original && <OriginalBadge />}

              {bestSeller && (
                <span
                  className="badge-glow text-[9px] tracking-[0.12em] px-2 py-0.5"
                  data-testid="best-seller-badge"
                >
                  Más vendido
                </span>
              )}
            </div>
          )}

          {isFeatured && (
            <span className="badge-glow absolute top-2 right-2 text-[10px]">
              Destacado
            </span>
          )}
        </div>

        {/* Info area */}
        <div
          className="flex flex-1 flex-col items-center gap-1.5 px-3 py-3 text-center"
          style={{ borderTop: "1px solid var(--brand-amethyst)" }}
        >
          {/* Names lead with the kind of garment, so what tells one from the
              next (the colour, then "premium") comes last. On a phone the
              longest ones need a fourth line to show it; on a computer two
              are enough. */}
          <h3
            className="font-heading text-xs small:text-[13px] leading-snug line-clamp-4 small:line-clamp-3"
            style={{ color: "var(--brand-ghost-white)" }}
            data-testid="product-title"
          >
            {product.title}
          </h3>

          {isUnisex(product) && (
            <p
              className="font-body text-[11px] leading-none text-brand-silver-ash"
              data-testid="product-unisex"
            >
              Unisex
            </p>
          )}

          {/* Pinned to the bottom so prices line up across a grid row. */}
          <div className="mt-auto flex flex-col items-center gap-1.5 pt-1">
            <div
              className="w-6 h-px mx-auto"
              style={{ background: "var(--brand-amethyst)" }}
            />

            {cheapestPrice && (
              <div
                className="font-body text-[11px] font-medium"
                style={{ color: "var(--brand-sacred-violet)" }}
              >
                <PreviewPrice price={cheapestPrice} />
              </div>
            )}

            {/* Sizes left, on the card: in a small-batch catalog the usual
                reason not to buy is that your size is gone, and this answers
                it before the tap instead of after. */}
            {stockLine && (
              <p
                className={`font-body text-[11.5px] font-medium leading-snug ${
                  soldOut ? "text-brand-silver-ash" : "text-brand-divine-lilac"
                }`}
                data-testid="product-stock"
              >
                {stockLine}
              </p>
            )}
          </div>
        </div>
      </div>
    </LocalizedClientLink>
  )
}
