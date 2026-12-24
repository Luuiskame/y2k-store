/**
 * What the panel and the server have to agree on about the keys of the data
 * API. Free of imports: the panel bundles this file for the browser.
 */

/** Longest name a key can be given. */
export const KEY_NAME_MAX = 60

/**
 * How long a use is remembered. A key with none in this long is one that can
 * be taken away, which is what the owner wants to know.
 */
export const LAST_USE_DAYS = 20
