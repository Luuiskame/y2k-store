import { smallPhoto } from "../small-photo"

describe("the small copy of a photo", () => {
  it("is asked of Cloudflare, as the store does", () => {
    expect(smallPhoto("https://media.y2kfithn.com/Hoodie%20negra-01AB.webp")).toBe(
      "https://media.y2kfithn.com/cdn-cgi/image/width=256,quality=75,format=auto,fit=scale-down,onerror=redirect/Hoodie%20negra-01AB.webp"
    )
  })

  it("is the photo itself from anywhere else", () => {
    for (const src of [
      "http://localhost:9000/static/a.webp",
      "http://media.y2kfithn.com/a.webp",
      "https://example.com/a.webp",
      "/static/a.webp",
      "",
    ]) {
      expect(smallPhoto(src)).toBe(src)
    }
  })
})
