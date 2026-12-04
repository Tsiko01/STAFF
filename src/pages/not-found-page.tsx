import { Compass } from "lucide-react"
import { Link } from "react-router"

import { EmptyState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"

export function NotFoundPage() {
  const t = useT()
  return (
    <EmptyState
      icon={Compass}
      title={t("გვერდი ვერ მოიძებნა", "Page not found")}
      description={t(
        "გვერდი, რომელსაც ეძებთ, არ არსებობს ან გადატანილია.",
        "The page you're looking for doesn't exist or has been moved."
      )}
      action={
        <Button asChild>
          <Link to="/">{t("მთავარზე დაბრუნება", "Back to home")}</Link>
        </Button>
      }
      className="mt-10"
    />
  )
}
