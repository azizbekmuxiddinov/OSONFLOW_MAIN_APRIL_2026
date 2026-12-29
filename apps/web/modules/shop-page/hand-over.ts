/**
 * Lets the shop's chat, on another subdomain, know that this is the browser the
 * orders came from. A cookie and not part of the link: a link can be copied or
 * made up, this only our own pages can leave. The widget's server trades it for
 * the chat contact and deletes it (`apps/widget/app/api/visitor`).
 */
export const introduceToChat = (organizationId: string, token: string) => {
  const isOurs = location.hostname.endsWith(".osonflow.uz")

  document.cookie = [
    `osonflow_shop=${organizationId}.${token}`,
    "Path=/api/visitor",
    "Max-Age=120",
    "SameSite=Strict",
    ...(isOurs ? ["Domain=osonflow.uz"] : []),
    ...(location.protocol === "https:" ? ["Secure"] : []),
  ].join("; ")
}
