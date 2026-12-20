import type { ReactNode } from "react"

/** The minus and the plus next to a number, the size of a thumb. */
export const StepButton = ({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className="shadow-borders-base bg-ui-bg-field hover:bg-ui-bg-field-hover text-ui-fg-subtle disabled:text-ui-fg-disabled focus-visible:shadow-borders-interactive-with-focus flex h-10 w-10 items-center justify-center rounded-lg outline-none"
  >
    {children}
  </button>
)
