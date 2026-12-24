import { Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"

import { Empty } from "./section"

export type BarItem = {
  key: string
  label: ReactNode
  /** What the bar length encodes. */
  value: number
  /** The value as shown, already formatted. */
  display: string
  /** Secondary figure after the value, e.g. a share or a second count. */
  detail?: string
  /** A line of its own under the bar. */
  note?: string
  leading?: ReactNode
}

/**
 * A ranked list: label and value in text, and a thin bar in one color under
 * each row. The categories carry no order of their own, so every bar is the
 * same hue; only the length says how much.
 */
export const BarList = ({
  items,
  empty,
  max,
  picked = null,
  onPick,
}: {
  items: BarItem[]
  empty: string
  /** Full-length value. Defaults to the largest item; pass a total for shares. */
  max?: number
  /** Makes each row a button. The picked one stands out from the rest. */
  picked?: string | null
  onPick?: (key: string) => void
}) => {
  if (items.length === 0) {
    return <Empty>{empty}</Empty>
  }

  const scale = max ?? Math.max(...items.map((item) => item.value), 0)
  // A sliver for small non-zero values so they stay visible; nothing for zero.
  const widthOf = (value: number) =>
    scale > 0 && value > 0 ? Math.min(100, Math.max(2, (value / scale) * 100)) : 0

  // Spans all the way in: a row can be a button, which takes nothing else.
  const row = (item: BarItem) => (
    <>
      <span className="flex items-center justify-between gap-x-3">
        <span className="flex min-w-0 items-center gap-x-2">
          {item.leading}
          <Text as="span" size="small" leading="compact" className="truncate">
            {item.label}
          </Text>
        </span>
        <span className="flex shrink-0 items-baseline gap-x-2">
          <Text as="span" size="small" leading="compact" weight="plus" className="tabular-nums">
            {item.display}
          </Text>
          {item.detail && (
            <Text
              as="span"
              size="xsmall"
              leading="compact"
              className="text-ui-fg-muted tabular-nums"
            >
              {item.detail}
            </Text>
          )}
        </span>
      </span>
      <span
        className="block h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--an-track)" }}
      >
        <span
          className="block h-full rounded-full"
          style={{
            width: `${widthOf(item.value)}%`,
            backgroundColor: "var(--an-series)",
          }}
        />
      </span>
      {item.note && (
        <Text as="span" size="xsmall" leading="compact" className="text-ui-fg-subtle tabular-nums">
          {item.note}
        </Text>
      )}
    </>
  )
  const rowClass =
    "hover:bg-ui-bg-base-hover flex flex-col gap-y-1.5 rounded-md px-2 py-1.5 transition-colors"

  return (
    <ul className="-mx-2 flex flex-col gap-y-1">
      {items.map((item) =>
        onPick ? (
          <li key={item.key}>
            <button
              type="button"
              aria-pressed={picked === item.key}
              onClick={() => onPick(item.key)}
              className={clx(
                rowClass,
                "focus-visible:shadow-borders-interactive-with-focus w-full text-left outline-none",
                picked === item.key && "bg-ui-bg-base-hover",
                picked !== null && picked !== item.key && "opacity-50"
              )}
            >
              {row(item)}
            </button>
          </li>
        ) : (
          <li key={item.key} className={rowClass}>
            {row(item)}
          </li>
        )
      )}
    </ul>
  )
}

/** Product image in the list, or an empty square of the same size. */
export const ProductThumb = ({ src, alt }: { src: string | null; alt: string }) =>
  src ? (
    <img
      src={src}
      alt={alt}
      className="shadow-elevation-card-rest h-8 w-6 shrink-0 rounded object-cover"
      loading="lazy"
    />
  ) : (
    <span
      aria-hidden
      className="bg-ui-bg-component shadow-elevation-card-rest h-8 w-6 shrink-0 rounded"
    />
  )
