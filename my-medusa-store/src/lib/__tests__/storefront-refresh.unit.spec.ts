const SECRET = "a-secret-for-the-specs"

type Refresh = typeof import("../storefront-refresh")

const ENV = { ...process.env }
const logger = { info: jest.fn(), warn: jest.fn() }
const fetchMock = jest.fn()

/** The module remembers when it last called: each spec gets a fresh one. */
let refresh: Refresh

const change = () => refresh.scheduleStorefrontRefresh(logger)
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  jest.useFakeTimers()
  jest.resetModules()
  jest.clearAllMocks()
  fetchMock.mockResolvedValue({ ok: true, status: 200 })
  global.fetch = fetchMock as unknown as typeof fetch
  process.env = { ...ENV, STOREFRONT_URL: "https://shop.example", REVALIDATE_SECRET: SECRET }
  refresh = require("../storefront-refresh")
})

afterEach(() => {
  jest.useRealTimers()
  process.env = ENV
})

describe("telling the storefront its catalog is old", () => {
  it("calls its revalidate route, with the secret in a header", async () => {
    process.env.STOREFRONT_URL = "https://shop.example//"
    change()
    expect(fetchMock).not.toHaveBeenCalled()

    await pass(refresh.SETTLE_MS)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://shop.example/api/revalidate")
    expect(init.method).toBe("POST")
    expect(init.headers).toEqual({ "x-revalidate-secret": SECRET })
  })

  it.each(["STOREFRONT_URL", "REVALIDATE_SECRET"])("does nothing without %s", async (name) => {
    delete process.env[name]
    change()
    await pass(10 * refresh.MIN_GAP_MS)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it("makes one call of a burst", async () => {
    for (let i = 0; i < 20; i++) {
      change()
      await pass(100)
    }
    await pass(refresh.SETTLE_MS)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await pass(10 * refresh.MIN_GAP_MS)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("keeps its calls apart, and never loses the last change", async () => {
    change()
    await pass(refresh.SETTLE_MS)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Two more changes right after: they wait for the gap, and share a call.
    change()
    await pass(1_000)
    change()
    await pass(refresh.MIN_GAP_MS - 1_001)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await pass(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("is quick again once things have been quiet", async () => {
    change()
    await pass(refresh.SETTLE_MS)
    await pass(5 * refresh.MIN_GAP_MS)
    change()
    await pass(refresh.SETTLE_MS)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("says so when it fails, without the secret, and keeps trying later", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 })
    change()
    await pass(refresh.SETTLE_MS)
    expect(logger.warn).toHaveBeenLastCalledWith(expect.stringContaining("401"))

    fetchMock.mockRejectedValueOnce(new Error("getaddrinfo ENOTFOUND"))
    change()
    await pass(refresh.MIN_GAP_MS)
    expect(logger.warn).toHaveBeenLastCalledWith(expect.stringContaining("ENOTFOUND"))

    change()
    await pass(refresh.MIN_GAP_MS)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(JSON.stringify([logger.warn.mock.calls, logger.info.mock.calls])).not.toContain(SECRET)
  })
})
