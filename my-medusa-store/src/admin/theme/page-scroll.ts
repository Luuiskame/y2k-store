/**
 * Each page opens at its top, and coming back to one returns to where it was.
 *
 * Medusa's pages scroll inside <main>, which stays when the page in it
 * changes and keeps how far down it was: a product opened from the middle of
 * the list opened in the middle of its own page. The router only looks after
 * the scroll of the window, which here never moves.
 *
 * Plain DOM for the same reason as the bottom bar (tabbar.ts): there is no
 * component of ours on every page.
 */

import { NAVIGATION_EVENT, adminPath } from "./tabbar"

/** How far down each page was when it was left. */
const left = new Map<string, number>()

export const mountPageScroll = () => {
  /** The root of the page on screen, its path, and how far down it is. */
  let page: Element | null = null
  let path = adminPath()
  let at = 0
  /** Where to return to, once what loads late makes the page long enough. */
  let goal = 0
  let returning = false

  // Links push the new address. Going back does not, and the bottom bar
  // pushes and then says `popstate`: both return to where a page was.
  window.addEventListener(NAVIGATION_EVENT, () => {
    returning = false
  })
  window.addEventListener("popstate", () => {
    returning = true
  })

  // Scrolling does not bubble: it is heard on its way down.
  document.addEventListener(
    "scroll",
    ({ target }) => {
      if (target instanceof HTMLElement && target.tagName === "MAIN") {
        at = target.scrollTop
      }
    },
    { capture: true, passive: true }
  )

  // Whoever moves the page themselves is not moved again.
  for (const type of ["touchstart", "wheel", "keydown"]) {
    window.addEventListener(type, () => (goal = 0), { passive: true })
  }

  new MutationObserver(() => {
    const main = document.querySelector("main")
    const current = main?.firstElementChild?.firstElementChild
    if (!main || !current) {
      return
    }
    if (current !== page) {
      page = current
      // Medusa's dialogs are routes too, but leave the page under them.
      const next = adminPath()
      if (next !== path) {
        left.set(path, at)
        path = next
        goal = returning ? left.get(path) ?? 0 : 0
        main.scrollTop = goal
        at = main.scrollTop
      }
    } else if (goal > 0) {
      main.scrollTop = goal
    }
    // Asking how far down it is makes the browser lay the page out.
    if (goal > 0 && main.scrollTop >= goal) {
      goal = 0
    }
  }).observe(document.body, { childList: true, subtree: true })
}
