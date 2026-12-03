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
  { title: "LUMEN-ის შესახებ", to: "/", icon: Sparkles, end: true },
  { title: "შეტყობინებები კლიენტებისთვის", to: "/messages", icon: MessagesSquare },
  { title: "ფასები და გადახდები", to: "/pricing", icon: Wallet },
  { title: "ანალიტიკა", to: "/analytics", icon: ChartNoAxesCombined, badge: "მალე" },
]

export const PAGE_TITLES: Record<string, string> = {
  "/": "LUMEN-ის შესახებ",
  "/messages": "შეტყობინებები კლიენტებისთვის",
  "/pricing": "ფასები და გადახდები",
  "/analytics": "ანალიტიკა",
  "/profile": "პროფილი და პარამეტრები",
  "/internship": "ჩემი სტაჟირება",
  "/admin": "ადმინ-პანელი",
}
