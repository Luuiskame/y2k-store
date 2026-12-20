import { FocusModal, Heading } from "@medusajs/ui"
import type { ReactNode } from "react"

/** Moving the list with the thumb puts the keyboard of its search away. */
const hideKeyboard = () => {
  if (document.activeElement instanceof HTMLInputElement) {
    document.activeElement.blur()
  }
}

/**
 * A dialog to choose from a list; on a phone, the whole screen. What is
 * `sticky` in it stays under its title while the rest moves. Open it with
 * `useSheet`, so that going back closes it.
 */
export const Sheet = ({
  isOpen,
  onClose,
  title,
  footer,
  children,
}: {
  isOpen: boolean
  onClose: () => void
  title: string
  footer?: ReactNode
  children: ReactNode
}) => (
  <FocusModal
    open={isOpen}
    onOpenChange={(open) => {
      if (!open) {
        onClose()
      }
    }}
  >
    <FocusModal.Content
      className="y2k-sheet md:mx-auto md:max-w-2xl"
      aria-describedby={undefined}
    >
      <FocusModal.Header className="justify-start">
        <FocusModal.Title asChild>
          <Heading level="h2">{title}</Heading>
        </FocusModal.Title>
      </FocusModal.Header>
      <FocusModal.Body
        className="min-h-0 overflow-y-auto overscroll-contain"
        onTouchMove={hideKeyboard}
      >
        {children}
      </FocusModal.Body>
      {footer && (
        <FocusModal.Footer className="justify-between gap-x-3 px-4 py-3">
          {footer}
        </FocusModal.Footer>
      )}
    </FocusModal.Content>
  </FocusModal>
)
