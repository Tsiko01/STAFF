import { Compass } from "lucide-react"
import { Link } from "react-router"

import { EmptyState } from "@/components/common/states"
import { Button } from "@/components/ui/button"

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you're looking for doesn't exist or has moved."
      action={
        <Button asChild>
          <Link to="/">Back to LUMEN</Link>
        </Button>
      }
      className="mt-10"
    />
  )
}
