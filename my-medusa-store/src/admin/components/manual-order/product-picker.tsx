import { Plus } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useEffect } from "react"

import { useT } from "../../i18n/use-t"
import { formatMoney } from "../../lib/analytics-format"
import { useCatalog } from "../../lib/compact"
import { Line, estimateSubtotal, unitCount } from "../../lib/manual-order-form"
import { useIsPhone } from "../../lib/use-media"
import { useSheet } from "../../lib/use-sheet"
import { Sheet } from "../common/sheet"
import { OrderLines } from "./order-lines"
import { ProductBrowser } from "./product-browser"

/**
 * What goes in the order: the chosen lines with how many of each, and the
 * catalog to choose from, with the storefront's own prices and what is left
 * in stock. On a computer the catalog is right there; on a phone it opens
 * over the whole screen, so the rest of the order is not a long way down.
 */
export const ProductPicker = ({
  lines,
  currency,
  onChange,
  onCurrency,
}: {
  lines: Line[]
  currency: string
  onChange: (lines: Line[]) => void
  /** The catalog's currency, once known. */
  onCurrency: (currency: string) => void
}) => {
  const t = useT()
  const words = t.manualOrder.picker
  const phone = useIsPhone()
  const sheet = useSheet("productos")
  // Asked for with the page: the sheet opens with it already there.
  const catalogCurrency = useCatalog().data?.currency_code
  const units = unitCount(lines)

  useEffect(() => {
    if (catalogCurrency) {
      onCurrency(catalogCurrency)
    }
  }, [catalogCurrency, onCurrency])

  const browser = (
    <ProductBrowser
      lines={lines}
      currency={currency}
      onChange={onChange}
      inline={!phone}
    />
  )

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-1 px-6 py-4">
        <Heading level="h2">{words.heading}</Heading>
        {!phone && (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {words.hint}
          </Text>
        )}
      </div>

      {lines.length > 0 && (
        <OrderLines lines={lines} currency={currency} onChange={onChange} />
      )}

      {phone ? (
        <div className="px-6 py-4">
          <Button
            size="large"
            variant={units > 0 ? "secondary" : "primary"}
            className="w-full"
            onClick={sheet.open}
          >
            <Plus />
            {units > 0 ? words.addAnother : words.addProducts}
          </Button>
          <Sheet
            isOpen={sheet.isOpen}
            onClose={sheet.close}
            title={words.addProducts}
            footer={
              units > 0 && (
                <>
                  <Text size="base" leading="compact" weight="plus">
                    {t.manualOrder.unitsAndTotal(
                      units,
                      formatMoney(estimateSubtotal(lines), currency)
                    )}
                  </Text>
                  <Button size="large" className="shrink-0 px-8" onClick={sheet.close}>
                    {words.done}
                  </Button>
                </>
              )
            }
          >
            {browser}
          </Sheet>
        </div>
      ) : (
        browser
      )}
    </Container>
  )
}
