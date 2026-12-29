"use client"

import type * as React from "react"
import { ImagesIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

/**
 * "Add from photos". The page keeps the sheet it opens: the first product added
 * replaces the empty page, and would take a sheet living in there with it.
 */
export const ProductImportButton = ({
  onClick,
  size,
}: Pick<React.ComponentProps<typeof Button>, "onClick" | "size">) => (
  <Button onClick={onClick} size={size} variant="secondary">
    <ImagesIcon data-icon="inline-start" />
    Add from photos
  </Button>
)
