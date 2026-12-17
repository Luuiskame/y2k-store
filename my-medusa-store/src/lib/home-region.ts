import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The country the store sells to; its prices are the ones of its region. */
const HOME_COUNTRY = "hn"

type Region = {
  id: string
  currency_code: string
  countries?: { iso_2?: string | null }[] | null
}

/** The region that sells at home, or else the first one; null with none. */
export const readHomeRegion = async (
  container: MedusaContainer
): Promise<{ region_id: string; currency_code: string } | null> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "countries.iso_2"],
  })
  const regions = data as unknown as Region[]
  const region =
    regions.find(({ countries }) =>
      countries?.some((country) => country?.iso_2 === HOME_COUNTRY)
    ) ?? regions[0]

  return region ? { region_id: region.id, currency_code: region.currency_code } : null
}
