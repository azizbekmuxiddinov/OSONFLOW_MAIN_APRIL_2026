"use client"

import { useEffect, useRef } from "react"
import { XIcon } from "lucide-react"

/** A sheet over the shop: from below on a phone, from the side on a desk. */
export const Panel = ({
  label,
  closeLabel,
  className = "",
  onClose,
  children,
}: {
  label: string
  closeLabel: string
  className?: string
  onClose: () => void
  children: React.ReactNode
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  return (
    <dialog
      aria-label={label}
      className={`shop-dialog ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // The dialog itself is only hit outside the sheet inside it.
        if (event.target === event.currentTarget) onClose()
      }}
      ref={dialogRef}
    >
      <div className="shop-sheet">
        <button
          aria-label={closeLabel}
          className="shop-close"
          onClick={onClose}
          type="button"
        >
          <XIcon size={20} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
