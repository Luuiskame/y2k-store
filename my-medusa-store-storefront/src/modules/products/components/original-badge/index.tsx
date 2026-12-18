type OriginalBadgeProps = {
  /** "card" goes on a product card's photo, "page" on the product page. */
  size?: "card" | "page"
  className?: string
}

const SIZES = {
  // Same height and letter size as the card's other labels, so they stack
  // as one column.
  card: {
    pill: "gap-1 py-0.5 pl-1 pr-2 text-[9px] leading-4 tracking-[0.12em]",
    seal: 12,
  },
  page: {
    pill: "gap-1.5 py-1 pl-1.5 pr-3 text-[11px] leading-4 tracking-[0.16em]",
    seal: 15,
  },
}

// Eight lobes around a disc: the seal shape people already read as "verified".
const LOBES = [
  [19.4, 12],
  [17.23, 17.23],
  [12, 19.4],
  [6.77, 17.23],
  [4.6, 12],
  [6.77, 6.77],
  [12, 4.6],
  [17.23, 6.77],
]

/**
 * The "Original" seal. The store's other labels are dark or violet, so this
 * one is light: on the catalog's dark photos it is the first thing read,
 * without taking anything away from "Más vendido" beside it.
 */
const OriginalBadge = ({ size = "card", className = "" }: OriginalBadgeProps) => {
  const { pill, seal } = SIZES[size]

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full font-body font-semibold uppercase ${pill} ${className}`}
      style={{
        background:
          "linear-gradient(180deg, #FFFFFF 0%, var(--brand-ghost-white) 55%, #DCD5EA 100%)",
        color: "var(--brand-void-black)",
        // Keeps its edge on a white garment too.
        boxShadow:
          "0 0 0 1px rgba(10, 10, 10, 0.35), 0 2px 8px rgba(10, 10, 10, 0.55)",
      }}
      data-testid="original-badge"
    >
      <svg
        width={seal}
        height={seal}
        viewBox="0 0 24 24"
        aria-hidden
        className="shrink-0"
      >
        <g fill="var(--brand-amethyst)">
          <circle cx="12" cy="12" r="8.2" />
          {LOBES.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.9" />
          ))}
        </g>
        <path
          d="M8 12.5l2.7 2.7 5.4-5.9"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Original
    </span>
  )
}

export default OriginalBadge
