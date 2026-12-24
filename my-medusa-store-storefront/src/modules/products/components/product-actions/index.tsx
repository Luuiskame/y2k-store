"use client"

import { addToCart, retrieveCart } from "@lib/data/cart"
import { trackAddToCart } from "@lib/analytics/meta-events"
import { trackVisitorEvent } from "@lib/analytics/visitor-events"
import { HttpTypes } from "@medusajs/types"
import InlineAlert from "@modules/cart/components/inline-alert"
import FitNote from "@modules/products/components/fit-note"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { translateCartError } from "@modules/cart/util/translate-cart-error"
import {
  getProductStock,
  getStockLine,
  isVariantInStock,
} from "@lib/util/product-availability"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import ProductPrice from "../product-price"
import { useRouter } from "next/navigation"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt: any) => {
    acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  // Snapshot of the current cart so we know how many of each variant are already
  // in it — inventory_quantity is raw availability and doesn't account for that.
  const [cart, setCart] = useState<HttpTypes.StoreCart | null>(null)
  // Units added during this session that may not yet be reflected in `cart`,
  // keyed by variant id. Prevents the button re-enabling before a refetch.
  const [pendingByVariant, setPendingByVariant] = useState<
    Record<string, number>
  >({})
  const [error, setError] = useState<{ message: string; signal: number } | null>(
    null
  )
  const countryCode = useParams().countryCode as string

  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
    }
  }, [product.variants])

  // Load the cart once so we can cap adds against what's already in it.
  useEffect(() => {
    let active = true
    retrieveCart()
      .then((c) => {
        if (active) setCart(c)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  // Which sizes people reach for, above all the ones there are none of.
  const pickOption = (option: HttpTypes.StoreProductOption, value: string) => {
    trackVisitorEvent("select_size", {
      product: product.handle ?? undefined,
      size: value,
      out: getSoldOutValues(option).includes(value),
    })
    setOptionValue(option.id, value)
  }

  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString(), { scroll: false })
  }, [selectedVariant, isValidVariant])

  const inStock = useMemo(() => {
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }

    if (selectedVariant?.allow_backorder) {
      return true
    }

    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }

    return false
  }, [selectedVariant])

  // How many units of the selected variant can exist in the cart total.
  // Infinity when inventory isn't managed or backorder is allowed.
  const availableQty = useMemo(() => {
    if (!selectedVariant) return 0
    if (!selectedVariant.manage_inventory) return Number.POSITIVE_INFINITY
    if (selectedVariant.allow_backorder) return Number.POSITIVE_INFINITY
    return selectedVariant.inventory_quantity ?? 0
  }, [selectedVariant])

  // Units of the selected variant already committed to the cart (server
  // snapshot + optimistic adds not yet reflected in it).
  const cartQtyForSelected = useMemo(() => {
    if (!selectedVariant?.id) return 0
    const fromCart = (cart?.items ?? [])
      .filter((i) => i.variant_id === selectedVariant.id)
      .reduce((sum, i) => sum + (i.quantity ?? 0), 0)
    return fromCart + (pendingByVariant[selectedVariant.id] ?? 0)
  }, [cart, pendingByVariant, selectedVariant])

  // Remaining units we can still add for this variant.
  const remaining = availableQty - cartQtyForSelected
  // Everything that exists is already in the cart — block further adds.
  const atMax = inStock && Number.isFinite(remaining) && remaining <= 0

  const lowStock = useMemo(() => {
    if (!Number.isFinite(remaining)) return false
    return remaining > 0 && remaining <= 5
  }, [remaining])

  const stock = useMemo(() => getProductStock(product), [product])
  const soldOut = stock.status === "sold_out"

  // The values of an option that no variant in stock has, given what is
  // already picked in the other ones.
  const getSoldOutValues = (option: HttpTypes.StoreProductOption): string[] =>
    stock.status === "unknown"
      ? []
      : (option.values ?? [])
          .map(({ value }) => value)
          .filter(
            (value) =>
              !product.variants?.some((variant) => {
                const own = optionsAsKeymap(variant.options) ?? {}

                return (
                  isVariantInStock(variant) &&
                  own[option.id] === value &&
                  Object.entries(options).every(
                    ([id, picked]) =>
                      id === option.id || !picked || own[id] === picked
                  )
                )
              })
          )

  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return null
    // Guard against clicks that would exceed available stock.
    if (atMax) return null

    const variantId = selectedVariant.id
    setError(null)
    setIsAdding(true)

    try {
      await addToCart({
        variantId,
        quantity: 1,
        countryCode,
      })

      // Optimistically count this unit so the button caps immediately, before
      // the next cart refetch lands.
      setPendingByVariant((prev) => ({
        ...prev,
        [variantId]: (prev[variantId] ?? 0) + 1,
      }))

      trackAddToCart({ product, variant: selectedVariant, quantity: 1 })
      trackVisitorEvent("add_to_cart", {
        product: product.handle ?? undefined,
        size: selectedVariant.title ?? undefined,
        qty: 1,
      })
    } catch (e: any) {
      const friendly = translateCartError(e?.message)
      setError({
        message:
          friendly?.message ?? "No pudimos añadir al carrito. Inténtalo de nuevo.",
        signal: Date.now(),
      })
      // Our snapshot may be stale (e.g. stock changed) — resync from the server
      // and drop optimistic counts so `atMax` reflects reality.
      setPendingByVariant({})
      retrieveCart()
        .then((c) => setCart(c))
        .catch(() => {})
    } finally {
      setIsAdding(false)
    }
  }

  // Some sizes are offered as an option and have no variant behind them.
  // Picking one of those is still having picked, and it is as gone as a size
  // that ran out.
  const hasPicked =
    !!product.options?.length &&
    product.options.every((option) => options[option.id])

  const buttonLabel =
    soldOut || (hasPicked && !inStock)
      ? "Agotado"
      : !selectedVariant
      ? "Selecciona una talla"
      : atMax
      ? "Máximo disponible en carrito"
      : isAdding
      ? "Añadiendo..."
      : "Añadir al carrito"

  const buttonDisabled =
    !inStock ||
    !selectedVariant ||
    !!disabled ||
    isAdding ||
    !isValidVariant ||
    atMax

  const canBuySelected = !!selectedVariant && inStock && !atMax
  const plentyLeft = canBuySelected && !lowStock

  // The very last unit keeps its own words after its size is picked: "Queda 1"
  // would say less than what was on screen a second before.
  const scarcityLine = soldOut
    ? null
    : canBuySelected && stock.units !== 1
    ? `Stock limitado · ${remaining === 1 ? "Queda" : "Quedan"} ${remaining}`
    : getStockLine(stock)

  return (
    <>
      <div className="flex flex-col gap-y-6">
        <ProductPrice product={product} variant={selectedVariant} />

        {(product.variants?.length ?? 0) > 1 && (
          <div className="flex flex-col gap-y-5">
            {(product.options || []).map((option) => (
              <div key={option.id}>
                <OptionSelect
                  option={option}
                  current={options[option.id]}
                  updateOption={(_, value) => pickOption(option, value)}
                  title={option.title ?? ""}
                  soldOutValues={getSoldOutValues(option)}
                  data-testid="product-options"
                  disabled={!!disabled || isAdding}
                />
              </div>
            ))}

            {/* Fit advice sits with the sizes, not in the description —
                it only means anything while a size is being picked. Gated
                on there being more than one size to pick from. */}
            <FitNote product={product} />
          </div>
        )}

        {/* What is left: which sizes, until one that can be bought is
            picked; from there on, how many of that one. Says nothing when all
            of them are gone, which the button already does. */}
        {plentyLeft ? (
          <div
            className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-brand-silver-ash"
            data-testid="product-stock"
          >
            <span aria-hidden style={{ color: "var(--brand-sacred-violet)" }}>
              ●
            </span>
            En stock · Listo para envío
          </div>
        ) : (
          scarcityLine && (
            <div
              className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]"
              style={{ color: "var(--brand-divine-lilac)" }}
              data-testid="product-stock"
            >
              <span aria-hidden>●</span>
              {scarcityLine}
            </div>
          )
        )}

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={buttonDisabled}
          aria-busy={isAdding}
          data-testid="add-product-button"
          className="btn-glow w-full disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
        >
          {buttonLabel}
        </button>

        {error && (
          <InlineAlert
            message={error.message}
            signal={error.signal}
            variant="error"
            data-testid="add-product-error-message"
          />
        )}

        <p className="text-[11px] uppercase tracking-[0.22em] text-brand-silver-ash/70 text-center">
          Pagos seguros · Envío a toda Honduras
        </p>
      </div>
    </>
  )
}
