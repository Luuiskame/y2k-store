import { Label, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"

import { useT } from "../../i18n/use-t"

/** A field of a form: its name above, and under it what is wrong or a hint. */
export const Field = ({
  id,
  label,
  optional = false,
  error,
  hint,
  className,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  error?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}) => {
  const words = useT().manualOrder.customer

  return (
    <div className={clx("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline gap-1.5">
        <Label htmlFor={id} size="small" weight="plus">
          {label}
        </Label>
        {optional && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
            {words.optional}
          </Text>
        )}
      </div>
      {children}
      {error ? (
        <Text size="xsmall" leading="compact" className="text-ui-fg-error" role="alert">
          {error}
        </Text>
      ) : (
        hint && (
          <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
            {hint}
          </Text>
        )
      )}
    </div>
  )
}
