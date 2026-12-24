import { REUSED_FOR_MS, createAnswers } from "../store-data/answers"
import {
  findKey,
  forgetKeys,
  hashOf,
  keyFrom,
  lastUses,
  newKey,
  noteUse,
} from "../store-data/keys"

describe("a key to the store's data", () => {
  it("is long, random, and kept only as a hash", () => {
    const { key, hash, hint } = newKey()
    expect(key).toMatch(/^y2k_[A-Za-z0-9_-]{43}$/)
    expect(hash).toBe(hashOf(key))
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hint).toBe(`${key.slice(0, 8)}…${key.slice(-4)}`)
    expect(newKey().key).not.toBe(key)
  })

  it("is read from the header only when it looks like one", () => {
    const { key } = newKey()
    expect(keyFrom(`Bearer ${key}`)).toBe(key)
    expect(keyFrom(`bearer  ${key}`)).toBe(key)
    for (const wrong of [
      undefined,
      "",
      key,
      `Basic ${key}`,
      "Bearer y2k_short",
      `Bearer ${key}x`,
      `Bearer ${key} extra`,
      [`Bearer ${key}`],
    ]) {
      expect(keyFrom(wrong)).toBeNull()
    }
  })

  it("is looked up in memory, and forgotten the moment it is revoked", async () => {
    forgetKeys()
    const { key, hash } = newKey()
    let rows = [{ id: "skey_1", hash, customers: false }]
    const listStatsKeys = jest.fn(async () => rows)
    const stats = { listStatsKeys } as any

    expect(await findKey(stats, key, 1_000)).toEqual({ id: "skey_1", customers: false })
    expect(await findKey(stats, newKey().key, 2_000)).toBeNull()
    expect(listStatsKeys).toHaveBeenCalledTimes(1)

    rows = []
    forgetKeys()
    expect(await findKey(stats, key, 3_000)).toBeNull()
    expect(listStatsKeys).toHaveBeenCalledTimes(2)

    // And a minute later it is read again even if nobody said anything.
    rows = [{ id: "skey_1", hash, customers: true }]
    expect(await findKey(stats, key, 70_000)).toEqual({ id: "skey_1", customers: true })
    forgetKeys()
  })

  it("remembers when it was last used, without writing on every request", async () => {
    const kept = new Map<string, unknown>()
    const cache = {
      set: jest.fn(async (key: string, value: unknown) => void kept.set(key, value)),
      get: jest.fn(async (key: string) => kept.get(key) ?? null),
    } as any
    const now = Date.parse("2026-12-24T12:00:00Z")

    noteUse(cache, "skey_use", now)
    noteUse(cache, "skey_use", now + 30_000)
    expect(cache.set).toHaveBeenCalledTimes(1)
    noteUse(cache, "skey_use", now + 61_000)
    expect(cache.set).toHaveBeenCalledTimes(2)

    const uses = await lastUses(cache, ["skey_use", "skey_never"])
    expect([...uses]).toEqual([["skey_use", "2026-12-24T12:01:01.000Z"]])
  })
})

describe("answers given a moment ago", () => {
  const answer = (body: string) => ({ body, headers: {} })

  it("are given again, and shared by two requests at once", async () => {
    const answers = createAnswers()
    const make = jest.fn(async () => answer("a"))
    const [one, two] = await Promise.all([
      answers.get("k", make, 0),
      answers.get("k", make, 0),
    ])
    expect(one).toBe(two)
    await answers.get("k", make, REUSED_FOR_MS)
    expect(make).toHaveBeenCalledTimes(1)
    await answers.get("k", make, REUSED_FOR_MS + 1)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it("do not include one that failed", async () => {
    const answers = createAnswers()
    await expect(
      answers.get("k", async () => Promise.reject(new Error("down")), 0)
    ).rejects.toThrow("down")
    expect((await answers.get("k", async () => answer("up"), 1)).body).toBe("up")
  })

  it("make room by letting the oldest go", async () => {
    const answers = createAnswers(10)
    const make = (body: string) => jest.fn(async () => answer(body))
    const [first, second] = [make("123456"), make("123456")]
    await answers.get("first", first, 0)
    await answers.get("second", second, 1)
    await answers.get("second", second, 2)
    expect(second).toHaveBeenCalledTimes(1)
    await answers.get("first", first, 3)
    expect(first).toHaveBeenCalledTimes(2)
  })
})
