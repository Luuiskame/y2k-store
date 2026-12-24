import { Button, Container, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"

import { useT } from "../../i18n/use-t"

/** The way into "Valor del inventario" from the pages next to it. */
export const InventoryValueLink = () => {
  const words = useT().storeData.inventory.link

  return (
    <Container className="flex items-center justify-between gap-4 px-6 py-4">
      <div className="flex flex-col gap-1">
        <Text size="small" leading="compact" weight="plus">
          {words.question}
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {words.hint}
        </Text>
      </div>
      <Button size="small" variant="secondary" className="shrink-0" asChild>
        <Link to="/valor-inventario">{words.open}</Link>
      </Button>
    </Container>
  )
}
