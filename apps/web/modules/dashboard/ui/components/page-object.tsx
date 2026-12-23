"use client"

import { usePathname } from "next/navigation"

import { Object3D, objectForIcon, type ObjectName } from "./object-3d"
import { NAV_AREAS } from "./shell/navigation"

/** Pages that are not in the sidebar but still deserve their object. */
const EXTRA: Record<string, ObjectName> = {
  "/start": "magic",
  "/settings": "settings",
  "/home": "home",
}

const objectForPath = (pathname: string): ObjectName | undefined => {
  const exact = EXTRA[pathname]
  if (exact) return exact

  let best: { length: number; name: ObjectName } | undefined
  for (const area of NAV_AREAS) {
    for (const section of area.sections) {
      for (const item of section.items) {
        if (item.view) continue
        if (pathname === item.url || pathname.startsWith(`${item.url}/`)) {
          const name = objectForIcon(item.icon)
          if (name && (!best || item.url.length > best.length)) {
            best = { length: item.url.length, name }
          }
        }
      }
    }
  }
  if (best) return best.name

  const area = NAV_AREAS.find((candidate) =>
    candidate.match.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  )
  return area ? objectForIcon(area.icon) : undefined
}

/**
 * The page's own object beside its title, taken from the sidebar entry the
 * page belongs to. It plays once when the page opens and again on hover.
 */
export const PageObject = ({ name }: { name?: ObjectName }) => {
  const pathname = usePathname()
  const resolved = name ?? objectForPath(pathname)
  if (!resolved) return null

  return (
    <Object3D
      className="dash-topbar-object size-9"
      greet
      key={`${pathname}-${resolved}`}
      name={resolved}
    />
  )
}
