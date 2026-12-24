import { Label, Switch, Text, clx } from "@medusajs/ui"

/** Something that is on or off: its name, what it does, and the switch. */
export const Toggle = ({
  id,
  label,
  description,
  checked,
  onChange,
  className,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
  className?: string
}) => (
  <div className={clx("flex items-start justify-between gap-4", className)}>
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} size="small" weight="plus">
        {label}
      </Label>
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        {description}
      </Text>
    </div>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </div>
)
