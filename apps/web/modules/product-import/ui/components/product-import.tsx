"use client"

import { useState } from "react"
import { ImagesIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import "@/modules/shop/ui/styles/shop.css"

import { ImportSheet } from "./import-sheet"

/** "Add from photos": the button on Products, and the sheet it opens. */
export const ProductImport = ({ size }: { size?: "default" | "lg" }) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setIsOpen(true)} size={size} variant="secondary">
        <ImagesIcon data-icon="inline-start" />
        Add from photos
      </Button>
      {isOpen ? <ImportSheet onClose={() => setIsOpen(false)} /> : null}
    </>
  )
}
