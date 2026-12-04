import {
  Award,
  Compass,
  Gem,
  Globe,
  Handshake,
  Heart,
  Languages,
  LayoutTemplate,
  Lightbulb,
  Palette,
  QrCode,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from "lucide-react"

import type { Text } from "@/lib/i18n"

export const COMPANY_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  globe: Globe,
  "qr-code": QrCode,
  gem: Gem,
  handshake: Handshake,
  "trending-up": TrendingUp,
  target: Target,
  heart: Heart,
  "shield-check": ShieldCheck,
  rocket: Rocket,
  users: Users,
  lightbulb: Lightbulb,
  layout: LayoutTemplate,
  languages: Languages,
  utensils: UtensilsCrossed,
  zap: Zap,
  award: Award,
  compass: Compass,
  smartphone: Smartphone,
  palette: Palette,
}

/** Names shown in the admin icon picker: [Georgian, English]. */
export const ICON_LABELS: Record<string, Text> = {
  sparkles: ["ნაპერწკლები", "Sparkles"],
  globe: ["გლობუსი", "Globe"],
  "qr-code": ["QR კოდი", "QR code"],
  gem: ["ძვირფასი ქვა", "Gem"],
  handshake: ["ხელის ჩამორთმევა", "Handshake"],
  "trending-up": ["ზრდა", "Growth"],
  target: ["მიზანი", "Target"],
  heart: ["გული", "Heart"],
  "shield-check": ["ფარი", "Shield"],
  rocket: ["რაკეტა", "Rocket"],
  users: ["ადამიანები", "People"],
  lightbulb: ["ნათურა", "Light bulb"],
  layout: ["განლაგება", "Layout"],
  languages: ["ენები", "Languages"],
  utensils: ["დანა-ჩანგალი", "Cutlery"],
  zap: ["ელვა", "Lightning"],
  award: ["ჯილდო", "Award"],
  compass: ["კომპასი", "Compass"],
  smartphone: ["სმარტფონი", "Smartphone"],
  palette: ["პალიტრა", "Palette"],
}

export function iconFor(name: string | null | undefined, fallback: LucideIcon = Sparkles) {
  return (name && COMPANY_ICONS[name]) || fallback
}
