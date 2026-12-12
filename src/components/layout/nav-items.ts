import {
  ChartNoAxesCombined,
  Gift,
  MessagesSquare,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import type { Text } from "@/lib/i18n"

export type NavItem = {
  title: Text
  to: string
  icon: LucideIcon
  badge?: Text
  end?: boolean
}

export const WORKSPACE_NAV: NavItem[] = [
  { title: ["LUMEN-ის შესახებ", "About LUMEN"], to: "/", icon: Sparkles, end: true },
  { title: ["შეტყობინებები კლიენტებისთვის", "Client messages"], to: "/messages", icon: MessagesSquare },
  { title: ["ფასები და გადახდები", "Pricing & payments"], to: "/pricing", icon: Wallet },
  { title: ["უფასო შეთავაზებები", "Free offers"], to: "/free-offers", icon: Gift },
  { title: ["ანალიტიკა", "Analytics"], to: "/analytics", icon: ChartNoAxesCombined },
]

export const PAGE_TITLES: Record<string, Text> = {
  "/": ["LUMEN-ის შესახებ", "About LUMEN"],
  "/messages": ["შეტყობინებები კლიენტებისთვის", "Client messages"],
  "/pricing": ["ფასები და გადახდები", "Pricing & payments"],
  "/free-offers": ["უფასო შეთავაზებები", "Free offers"],
  "/analytics": ["ანალიტიკა", "Analytics"],
  "/clients": ["ახალი კლიენტის რეგისტრაცია", "Register a new client"],
  "/profile": ["პროფილი და პარამეტრები", "Profile & settings"],
  "/internship": ["ჩემი სტაჟირება", "My internship"],
  "/admin": ["ადმინ-პანელი", "Admin panel"],
}
