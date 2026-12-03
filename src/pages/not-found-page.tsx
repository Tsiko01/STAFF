import { Compass } from "lucide-react"
import { Link } from "react-router"

import { EmptyState } from "@/components/common/states"
import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="გვერდი ვერ მოიძებნა"
      description="გვერდი, რომელსაც ეძებთ, არ არსებობს ან გადატანილია."
      action={
        <Button asChild>
          <Link to="/">მთავარზე დაბრუნება</Link>
        </Button>
      }
      className="mt-10"
    />
  )
}
