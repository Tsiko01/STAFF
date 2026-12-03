import { useState } from "react"
import { CalendarDays, Clock3, Loader2, LogOut, Mail, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { FormField } from "@/components/common/form-field"
import { PageHeader } from "@/components/common/page-header"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useUpdateOwnName } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useAuth } from "@/providers/auth-provider"

export function ProfilePage() {
  const { profile, isAdmin, signOut, sessionExpiresAt } = useAuth()
  const updateName = useUpdateOwnName()
  const [name, setName] = useState(profile?.full_name ?? "")

  if (!profile) return null

  const dirty = name.trim() !== (profile.full_name ?? "")

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length > 120) {
      toast.error("Name is too long", { description: "Use 120 characters or fewer." })
      return
    }
    try {
      await updateName.mutateAsync({ id: profile.id, fullName: name })
      toast.success("Profile updated")
    } catch (error) {
      toast.error("Couldn't update your profile", { description: errorMessage(error) })
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Account" title="Profile & Settings" description="Your LUMEN account details." />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Personal information</CardTitle>
            <CardDescription>This is how teammates see you on the platform.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex items-center gap-4">
              <UserAvatar profile={profile} className="size-14" />
              <div>
                <p className="font-semibold">{profile.full_name || "LUMEN member"}</p>
                <Badge
                  variant="outline"
                  className={isAdmin ? "mt-1 border-lumen/50 bg-lumen-soft text-lumen-strong" : "mt-1"}
                >
                  {isAdmin ? <ShieldCheck /> : null}
                  {isAdmin ? "Administrator" : "Staff"}
                </Badge>
              </div>
            </div>

            <form onSubmit={handleSave} className="grid gap-5">
              <FormField label="Display name" htmlFor="full_name">
                <Input
                  id="full_name"
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </FormField>
              <FormField
                label="Email"
                htmlFor="email"
                hint="Your email comes from your Google account and can't be changed here."
              >
                <Input id="email" value={profile.email} disabled readOnly />
              </FormField>
              <div>
                <Button type="submit" disabled={!dirty || updateName.isPending}>
                  {updateName.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Sign-in & security</CardTitle>
            <CardDescription>You're signed in with Google.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoRow icon={Mail} label="Google account" value={profile.email} />
            <InfoRow icon={CalendarDays} label="Member since" value={formatDate(profile.created_at)} />
            <InfoRow
              icon={Clock3}
              label="Next sign-in required"
              value={
                sessionExpiresAt
                  ? formatDate(sessionExpiresAt, { hour: "2-digit", minute: "2-digit" })
                  : "In about 30 days"
              }
            />
            <p className="rounded-xl bg-secondary/70 p-3 text-xs leading-relaxed text-muted-foreground">
              You stay signed in on this device. For security, LUMEN asks you to confirm your
              Google account every 30 days.
            </p>
            <Button variant="outline" className="w-full" onClick={() => void signOut()}>
              <LogOut data-icon="inline-start" />
              Log out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  )
}
