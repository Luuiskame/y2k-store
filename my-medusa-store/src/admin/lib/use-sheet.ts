import { useEffect, useRef } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"

/**
 * A full-screen sheet that is open while `name` is in the address. On a phone
 * going back is how one is closed, so it has to be a step of the way: with
 * the sheet only in the page's state, it would leave the page under it.
 */
export const useSheet = (name: string) => {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const isOpen = params.has(name)

  // Going back takes a moment: a second tap must not go back twice.
  const closing = useRef(false)
  useEffect(() => {
    closing.current = false
  }, [isOpen])

  const open = () => {
    const next = new URLSearchParams(params)
    next.set(name, "1")
    setParams(next, { state: { sheet: name } })
  }

  const close = () => {
    if (!isOpen || closing.current) {
      return
    }
    closing.current = true
    if (state?.sheet === name) {
      navigate(-1)
      return
    }
    // The page was opened with the sheet in its address: nothing behind it.
    const rest = new URLSearchParams(params)
    rest.delete(name)
    setParams(rest, { replace: true })
  }

  return { isOpen, open, close }
}
