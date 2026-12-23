"use client"

import { Loader2Icon } from "lucide-react"

import { Toaster } from "@workspace/ui/components/sonner"
import { Object3D } from "@/modules/dashboard/ui/components/object-3d"

/**
 * The app's toasts, with the dashboard's 3D objects as their icons: a saved
 * change spins the green coin, an error waves the flag, a warning raises the
 * hand, news rings the bell. Each plays its motion once as the toast arrives.
 */
export const Toaster3D = () => (
  <Toaster
    icons={{
      success: <Object3D className="size-5" greet name="resolved" />,
      info: <Object3D className="size-5" greet name="bell" />,
      warning: <Object3D className="size-5" greet name="waiting" />,
      error: <Object3D className="size-5" greet name="priority" />,
      loading: <Loader2Icon className="size-4 animate-spin" />,
    }}
    toastOptions={{
      classNames: {
        toast: "cn-toast",
        icon: "toast-object",
      },
    }}
  />
)
