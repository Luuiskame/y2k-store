/**
 * Whether this is the store itself and not a copy running on somebody's
 * computer. A local backend can be pointed at the live database while it
 * counts visits in a Redis of its own: saving from there would write made-up
 * traffic over the store's history, and nothing would tell them apart later.
 */
export const isLiveStore = (): boolean => process.env.NODE_ENV === "production"
