import {
  ChartNoAxesCombined,
  MessagesSquare,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  to: string
  icon: LucideIcon
  badge?: string
  end?: boolean
}

export const WORKSPACE_NAV: NavItem[] = [
  { title: "About LUMEN", to: "/", icon: Sparkles, end: true },
  { title: "Client Messages", to: "/messages", icon: MessagesSquare },
  { title: "Pricing & Payments", to: "/pricing", icon: Wallet },
  { title: "Analytics", to: "/analytics", icon: ChartNoAxesCombined, badge: "Soon" },
]

export const PAGE_TITLES: Record<string, string> = {
  "/": "About LUMEN",
  "/messages": "Client Messages",
  "/pricing": "Pricing & Payments",
  "/analytics": "Analytics",
  "/profile": "Profile & Settings",
  "/admin": "Admin Panel",
}
