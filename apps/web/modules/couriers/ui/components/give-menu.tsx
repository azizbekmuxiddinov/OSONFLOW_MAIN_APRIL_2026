"use client"

import type * as React from "react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import type { CourierChoice } from "../../lib/use-couriers"

/** A button that asks which courier before it does anything. */
export const GiveMenu = ({
  choices,
  label,
  without,
  onGive,
  onWithout,
  ...props
}: {
  choices: CourierChoice[]
  label: string
  /** The last line, for when nobody on the list is meant. */
  without: string
  onGive: (courier: CourierChoice) => void
  onWithout: () => void
} & Omit<React.ComponentProps<typeof Button>, "children">) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button {...props}>{label}</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      className="max-h-80 min-w-52 overflow-y-auto"
    >
      <DropdownMenuLabel>Who takes it?</DropdownMenuLabel>
      {choices.map((courier) => (
        <DropdownMenuItem
          className="py-2 text-[0.9375rem]"
          key={courier._id}
          onSelect={() => onGive(courier)}
        >
          <span translate="no">{courier.name}</span>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem className="py-2" onSelect={onWithout}>
        {without}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
)
