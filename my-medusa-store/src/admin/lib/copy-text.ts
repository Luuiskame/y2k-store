/**
 * Puts text on the clipboard; false when the browser would not. The modern
 * way needs a secure page (https or localhost) and a tap or click just
 * before; the old one, a selected field, still works where that does not.
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Refused (no focus, no permission): try the old way below.
  }

  const area = document.createElement("textarea")
  area.value = text
  area.setAttribute("readonly", "")
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none"
  const focused = document.activeElement as HTMLElement | null
  document.body.appendChild(area)
  area.select()
  area.setSelectionRange(0, text.length)
  let copied = false
  try {
    copied = document.execCommand("copy")
  } catch {
    copied = false
  }
  area.remove()
  focused?.focus?.({ preventScroll: true })
  return copied
}
