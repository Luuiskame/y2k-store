"use client"

import { trackVisitorEvent } from "@lib/analytics/visitor-events"
import { useSearchParams } from "next/navigation"
import { useEffect } from "react"

/**
 * Tells the dashboard how far into the checkout people get. The steps are one
 * page that only changes `?step=`, so none of them is a page view.
 */
export default function StepTracker() {
  const step = useSearchParams().get("step")

  useEffect(() => {
    if (step) {
      trackVisitorEvent("checkout_step", { detail: step })
    }
  }, [step])

  return null
}
