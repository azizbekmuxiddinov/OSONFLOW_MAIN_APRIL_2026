import { Suspense } from "react"

import { CustomersView } from "@/modules/customers/ui/views/customers-view"

const Page = () => {
  return (
    <Suspense>
      <CustomersView />
    </Suspense>
  )
}

export default Page
