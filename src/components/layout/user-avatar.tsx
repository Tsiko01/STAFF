import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Profile } from "@/types/database"

export function UserAvatar({
  profile,
  className,
}: {
  profile: Pick<Profile, "full_name" | "email" | "avatar_url"> | null
  className?: string
}) {
  return (
    <Avatar className={cn("ring-1 ring-border", className)}>
      {profile?.avatar_url ? (
        <AvatarImage src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
      ) : null}
      <AvatarFallback className="bg-lumen-soft text-xs font-semibold text-lumen-strong">
        {initials(profile?.full_name || profile?.email)}
      </AvatarFallback>
    </Avatar>
  )
}
