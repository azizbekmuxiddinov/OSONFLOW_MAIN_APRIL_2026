import { notFound } from "next/navigation"

/**
 * Every address nothing else answers. The site and the public pages have root
 * layouts of their own, so Next has none to show a missing page in by itself.
 */
const Page = () => notFound()

export default Page
