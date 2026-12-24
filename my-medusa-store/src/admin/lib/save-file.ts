import { isAppleMobile, isStandalone } from "./push"

/**
 * How a file that was made or fetched by the page gets out of it. Both have to
 * be called from a tap: after a wait, Safari refuses.
 */

/** Hands it to the browser, which saves it with the rest of the downloads. */
export const saveFile = (file: File): void => {
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = file.name
  link.click()
  // The browser starts reading it after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * Whether the device's share sheet takes it. Chrome says yes to any file and
 * then refuses the types that are not on a list of its own, where the only
 * one of ours is the CSV.
 */
export const canShareFile = (file: File): boolean =>
  typeof navigator.canShare === "function" &&
  navigator.canShare({ files: [file] }) &&
  (!("userAgentData" in navigator) || file.name.endsWith(".csv"))

/**
 * The panel on the home screen of an iPhone opens a download over itself, and
 * there may be no way back but closing it (WebKit bugs 275288 and 290847).
 * There, a file is kept from the share sheet: "Guardar en Archivos".
 */
export const isSavingSafe = (): boolean => !(isAppleMobile() && isStandalone())
