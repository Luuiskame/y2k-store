import { startTransition, useEffect, useState } from "react"

/** Cards enough to go past the end of a phone's screen. */
const SCREENFUL = 8

/**
 * How many of a long list to draw: a screenful as soon as there is one, and
 * the rest right after, a bit at a time between one touch and the next. The
 * whole catalog at once keeps a slow phone from answering for close to a
 * second.
 */
export const useScreenful = (ready = true): number => {
  const [all, setAll] = useState(false)

  useEffect(() => {
    if (ready) {
      startTransition(() => setAll(true))
    }
  }, [ready])

  return all ? Infinity : SCREENFUL
}
