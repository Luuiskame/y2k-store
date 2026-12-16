const run = jest.fn()
jest.mock("@medusajs/medusa/core-flows", () => ({
  updateStoresWorkflow: () => ({ run }),
}))

import { CARD_PHOTO_STYLES as ADMIN_STYLES } from "../../admin/lib/card-photos"
import { CardPhotosSchema } from "../../api/admin/card-photos/validators"
import {
  CARD_PHOTO_STYLES,
  CARD_PHOTO_STYLE_KEY,
  cardStyleOf,
  saveCardStyle,
} from "../card-photos"

/** A container whose only store has this metadata. */
const storeWith = (metadata: Record<string, unknown> | null) =>
  ({
    resolve: () => ({ graph: async () => ({ data: [{ id: "store_1", metadata }] }) }),
  } as any)

describe("the card style of the store", () => {
  it("is side by side until the owner chooses, or if what is stored makes no sense", () => {
    expect(cardStyleOf(null)).toBe("split")
    expect(cardStyleOf(undefined)).toBe("split")
    expect(cardStyleOf({ something: "else" })).toBe("split")
    expect(cardStyleOf({ [CARD_PHOTO_STYLE_KEY]: "carousel" })).toBe("split")
    expect(cardStyleOf({ [CARD_PHOTO_STYLE_KEY]: 3 })).toBe("split")
  })

  it("is the one stored", () => {
    for (const style of CARD_PHOTO_STYLES) {
      expect(cardStyleOf({ [CARD_PHOTO_STYLE_KEY]: style })).toBe(style)
    }
  })

  it("can only be saved as one the store can draw", () => {
    for (const style of CARD_PHOTO_STYLES) {
      expect(CardPhotosSchema.safeParse({ style }).success).toBe(true)
    }
    for (const body of [{}, { style: "carousel" }, { style: "split", extra: 1 }, null]) {
      expect(CardPhotosSchema.safeParse(body).success).toBe(false)
    }
  })

  it("is saved without losing what else the store's metadata holds", async () => {
    await saveCardStyle(storeWith({ note: "keep me", [CARD_PHOTO_STYLE_KEY]: "split" }), "corner")
    expect(run).toHaveBeenLastCalledWith({
      input: {
        selector: { id: "store_1" },
        update: { metadata: { note: "keep me", [CARD_PHOTO_STYLE_KEY]: "corner" } },
      },
    })

    await saveCardStyle(storeWith(null), "split")
    expect(run.mock.lastCall[0].input.update).toEqual({
      metadata: { [CARD_PHOTO_STYLE_KEY]: "split" },
    })
  })

  it("has the same options in the panel", () => {
    expect([...CARD_PHOTO_STYLES]).toEqual([...ADMIN_STYLES])
  })
})
