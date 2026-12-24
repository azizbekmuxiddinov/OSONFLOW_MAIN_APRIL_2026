/**
 * The address of a shop page: osonflow.uz/shop/<address>. Pure, so the
 * dashboard can suggest and check one while it is being typed; the server
 * checks it again.
 */

export const MIN_ADDRESS = 3
export const MAX_ADDRESS = 40
export const MAX_PAGE_NAME = 60

/** Every address a business has used stays its own, so this stops hoarding. */
export const MAX_ADDRESSES = 10

/** Real or likely parts of our own site, and words that would pass for us. */
const RESERVED = new Set([
  "about",
  "account",
  "admin",
  "administrator",
  "api",
  "app",
  "assets",
  "auth",
  "billing",
  "blog",
  "cart",
  "chat",
  "checkout",
  "click",
  "contact",
  "convex",
  "dashboard",
  "demo",
  "dev",
  "developers",
  "docs",
  "download",
  "edit",
  "embed",
  "error",
  "favicon",
  "files",
  "help",
  "home",
  "image",
  "images",
  "index",
  "legal",
  "login",
  "logout",
  "mail",
  "me",
  "new",
  "news",
  "null",
  "official",
  "order",
  "orders",
  "page",
  "pay",
  "payme",
  "payment",
  "payments",
  "photo",
  "photos",
  "pricing",
  "privacy",
  "product",
  "products",
  "register",
  "root",
  "search",
  "security",
  "settings",
  "shop",
  "shops",
  "sign-in",
  "sign-up",
  "signin",
  "signup",
  "sitemap",
  "static",
  "status",
  "store",
  "support",
  "system",
  "team",
  "terms",
  "test",
  "undefined",
  "user",
  "widget",
  "www",
])

const LETTERS: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "x",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o",
  қ: "q",
  ғ: "g",
  ҳ: "h",
}

/** Turns what was typed into an address, keeping a hyphen still being typed. */
export const typeAddress = (value: string) =>
  value
    .toLowerCase()
    .replace(/[ʻʼ‘’'`´]/g, "")
    .replace(/[а-яёўқғҳ]/g, (letter) => LETTERS[letter] ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, MAX_ADDRESS)

/** "Oq Ko'ylak Do'koni" → "oq-koylak-dokoni" */
export const suggestAddress = (name: string) =>
  typeAddress(name).replace(/-+$/, "")

export type AddressProblem = "invalid" | "reserved"

export const addressProblem = (slug: string): AddressProblem | null => {
  if (
    slug.length < MIN_ADDRESS ||
    slug.length > MAX_ADDRESS ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    return "invalid"
  }

  return RESERVED.has(slug) || slug.replace(/-/g, "").includes("osonflow")
    ? "reserved"
    : null
}
