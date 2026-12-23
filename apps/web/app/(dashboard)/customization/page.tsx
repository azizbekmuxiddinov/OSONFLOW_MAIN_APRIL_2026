import { ProFeatureGate } from "@/modules/billing/ui/components/pro-feature-gate"
import { ConsoleSkeleton } from "@/modules/dashboard/ui/components/console"
import { CustomizationView } from "@/modules/customization/ui/views/customization-view"

const Page = () => {
  return (
    <ProFeatureGate fallback={<ConsoleSkeleton rows={3} stats={0} />}>
      <CustomizationView />
    </ProFeatureGate>
  )
}

export default Page
