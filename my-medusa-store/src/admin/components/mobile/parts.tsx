import { MagnifyingGlass, XMarkMini } from "@medusajs/icons"
import { Button, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"

import { cleanSize } from "../../../lib/sizes"
import { useT } from "../../i18n/use-t"
import type { CompactProduct } from "../../lib/compact"
import { useScreenful } from "../../lib/use-screenful"

/**
 * Pieces shared by the phone lists (Pedidos, Productos, Inventario) and the
 * ones products are chosen from: the search field, the filter pills, the
 * placeholder cards and the footer.
 */

export const SearchField = ({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
}) => {
  const words = useT().orders.list

  return (
  <div className="relative">
    <MagnifyingGlass className="text-ui-fg-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
    <input
      type="search"
      inputMode="search"
      enterKeyHint="search"
      autoComplete="off"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        // It looks as it is typed: what "Buscar" is left to do on a phone's
        // keyboard is to take the keyboard away.
        if (event.key === "Enter" && window.matchMedia("(pointer: coarse)").matches) {
          event.currentTarget.blur()
        }
      }}
      placeholder={placeholder}
      aria-label={label}
      className="bg-ui-bg-field shadow-borders-base placeholder:text-ui-fg-muted text-ui-fg-base focus-visible:shadow-borders-interactive-with-active h-11 w-full appearance-none rounded-xl pl-10 pr-10 outline-none transition-shadow"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label={words.clearSearch}
        className="text-ui-fg-muted hover:text-ui-fg-base absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg"
      >
        <XMarkMini />
      </button>
    )}
  </div>
  )
}

export const Chip = ({
  on,
  onClick,
  count,
  dim = false,
  children,
}: {
  on: boolean
  onClick: () => void
  count?: number | null
  /** There is nothing behind it. */
  dim?: boolean
  children: ReactNode
}) => (
  <button
    type="button"
    className={clx("y2k-chip", dim && "opacity-50")}
    aria-pressed={on}
    onClick={onClick}
  >
    {children}
    {typeof count === "number" && count > 0 && (
      <span className="y2k-chip-count">{count}</span>
    )}
  </button>
)

/** What sets the sold-out products of a list apart from the rest. */
export const SoldOutHeading = ({
  count,
  sizes = [],
  className,
}: {
  count: number
  /** The sizes that were asked for, when it is only those that are. */
  sizes?: readonly string[]
  className?: string
}) => {
  const words = useT().catalog

  return (
    <Text
      as="p"
      size="small"
      leading="compact"
      weight="plus"
      className={clx("text-ui-fg-subtle", className)}
    >
      {sizes.length > 0
        ? words.soldOutIn(sizes.map(cleanSize).join(", "))
        : words.soldOut}{" "}
      <span className="text-ui-fg-muted tabular-nums">{count}</span>
    </Text>
  )
}

/** A list of products, with the sold-out ones after the rest. */
export const SoldOutLast = ({
  first,
  soldOut,
  sizes,
  card,
}: {
  first: CompactProduct[]
  soldOut: CompactProduct[]
  /** The sizes asked for, when that is what they are sold out in. */
  sizes: readonly string[]
  card: (product: CompactProduct) => ReactNode
}) => {
  const limit = useScreenful()
  const left = limit - first.length
  const list = (products: CompactProduct[]) => (
    <ul className="flex flex-col gap-3">{products.map(card)}</ul>
  )

  return (
    <>
      {first.length > 0 && list(first.slice(0, limit))}
      {soldOut.length > 0 && left > 0 && (
        <>
          <SoldOutHeading count={soldOut.length} sizes={sizes} className="px-1 pt-2" />
          {list(soldOut.slice(0, left))}
        </>
      )}
    </>
  )
}

/** A card-shaped placeholder while the first page loads. */
export const CardSkeleton = ({ lines = 3 }: { lines?: number }) => (
  <div
    aria-hidden
    className="bg-ui-bg-base shadow-elevation-card-rest flex animate-pulse flex-col gap-3 rounded-xl p-4"
  >
    <div className="flex items-center justify-between">
      <span className="bg-ui-bg-component h-4 w-24 rounded" />
      <span className="bg-ui-bg-component h-5 w-20 rounded" />
    </div>
    {Array.from({ length: lines - 1 }, (_, i) => (
      <span
        key={i}
        className={clx("bg-ui-bg-component h-3 rounded", i % 2 ? "w-2/5" : "w-3/5")}
      />
    ))}
  </div>
)

export const EmptyState = ({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) => (
  <div className="bg-ui-bg-base shadow-elevation-card-rest flex flex-col items-center gap-1 rounded-xl px-6 py-10 text-center">
    <Text size="base" leading="compact" weight="plus">
      {title}
    </Text>
    {children && (
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        {children}
      </Text>
    )}
  </div>
)

export const ErrorState = ({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) => {
  const words = useT().orders.list

  return (
    <div className="bg-ui-bg-base shadow-elevation-card-rest flex flex-col items-center gap-3 rounded-xl px-6 py-8 text-center">
      <Text size="small" leading="compact" className="text-ui-fg-error">
        {message}
      </Text>
      <Button size="small" variant="secondary" onClick={onRetry}>
        {words.retry}
      </Button>
    </div>
  )
}

/** "Cargar más" and how far the list has got. */
export const ListFooter = ({
  shown,
  total,
  noun,
  hasMore,
  loading,
  onMore,
}: {
  shown: number
  total: number
  /** What is being counted, for that many: "pedido" or "pedidos". */
  noun: (count: number) => string
  hasMore: boolean
  loading: boolean
  onMore: () => void
}) => {
  const words = useT().orders.list

  return (
  <div className="flex flex-col items-center gap-2 py-1">
    {hasMore && (
      <Button
        variant="secondary"
        className="h-11 w-full rounded-xl"
        onClick={onMore}
        isLoading={loading}
        disabled={loading}
      >
        {words.loadMore}
      </Button>
    )}
    <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
      {words.shownOf(shown, total, noun(total))}
    </Text>
  </div>
  )
}
