import { api } from "@workspace/backend/_generated/api"
import { FormControl, FormField, FormItem } from "@workspace/ui/components/form"
import { Switch } from "@workspace/ui/components/switch"
import { useQuery } from "convex/react"
import { ShoppingBagIcon } from "lucide-react"
import Link from "next/link"
import { UseFormReturn } from "react-hook-form"

import { FormSchema } from "../../types"
import { SettingRow, SettingsGroup } from "./settings-primitives"

export const VoiceSellingFormFields = ({
  form,
}: {
  form: UseFormReturn<FormSchema>
}) => {
  const state = useQuery(api.private.voiceShop.getSellingState)
  const blocked = !state
    ? null
    : !state.hasProducts
      ? {
          text: "Add your products first. Until then calls only answer questions.",
          href: "/products",
          link: "Add products",
        }
      : !state.takesOrders
        ? {
            text: "Your assistant does not take orders now, so calls do not either.",
            href: "/products",
            link: "Turn on orders",
          }
        : state.hasWorkflow
          ? {
              text: "A published workflow is running your chat, so calls do not sell.",
              href: "/workflows",
              link: "See workflows",
            }
          : null

  return (
    <SettingsGroup
      description="Customers see your products on the screen while they talk."
      icon={ShoppingBagIcon}
      title="Selling in calls"
    >
      <FormField
        control={form.control}
        name="voiceCallSettings.sellDuringCalls"
        render={({ field }) => (
          <FormItem className="min-w-0 space-y-0">
            <SettingRow
              control={
                <FormControl>
                  <Switch
                    checked={(field.value ?? true) && !blocked}
                    disabled={Boolean(blocked)}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              }
              description="The assistant shows photos, prices and sizes and fills the basket. An order is only placed when the customer checks it and taps the button."
              label="Sell during calls"
            />
          </FormItem>
        )}
      />
      {blocked ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {blocked.text}{" "}
          <Link
            className="font-medium text-foreground underline underline-offset-4"
            href={blocked.href}
          >
            {blocked.link}
          </Link>
        </p>
      ) : null}
    </SettingsGroup>
  )
}
