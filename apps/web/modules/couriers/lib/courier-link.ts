import { marketingPath } from "@/lib/urls"

/** Where a courier's page is. The token is the whole key to it. */
export const courierLink = (token: string) =>
  /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    ? `${window.location.origin}/courier/${token}`
    : marketingPath(`/courier/${token}`)
