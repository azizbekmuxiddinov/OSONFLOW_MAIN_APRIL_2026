import type { AppGroupId } from "./types"

/** The library's shelves, named for the job rather than the kind of software. */
export const APP_GROUPS: Array<{ id: AppGroupId; label: string }> = [
  { id: "shop", label: "Orders and payments" },
  { id: "customers", label: "Customers and support" },
  { id: "team", label: "Tell your team" },
  { id: "write", label: "Write to customers" },
  { id: "bookings", label: "Bookings" },
  { id: "lists", label: "Spreadsheets and lists" },
  { id: "tasks", label: "Tasks" },
  { id: "automation", label: "Automation" },
  { id: "developers", label: "For developers" },
]
