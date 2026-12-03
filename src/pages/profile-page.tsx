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
  const { profile, isAdmin, isIntern, signOut, sessionExpiresAt } = useAuth()
  const updateName = useUpdateOwnName()
  const [name, setName] = useState(profile?.full_name ?? "")

  if (!profile) return null

  const dirty = name.trim() !== (profile.full_name ?? "")

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length > 120) {
      toast.error("სახელი ძალიან გრძელია", { description: "გამოიყენეთ მაქსიმუმ 120 სიმბოლო." })
      return
    }
    try {
      await updateName.mutateAsync({ id: profile.id, fullName: name })
      toast.success("პროფილი განახლდა")
    } catch (error) {
      toast.error("პროფილის განახლება ვერ მოხერხდა", { description: errorMessage(error) })
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="ანგარიში" title="პროფილი და პარამეტრები" description="თქვენი LUMEN ანგარიშის მონაცემები." />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">პირადი ინფორმაცია</CardTitle>
            <CardDescription>ასე გხედავენ კოლეგები პლატფორმაზე.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex items-center gap-4">
              <UserAvatar profile={profile} className="size-14" />
              <div>
                <p className="font-semibold">{profile.full_name || "LUMEN-ის წევრი"}</p>
                <Badge
                  variant="outline"
                  className={isAdmin ? "mt-1 border-lumen/50 bg-lumen-soft text-lumen-strong" : "mt-1"}
                >
                  {isAdmin ? <ShieldCheck /> : null}
                  {isAdmin ? "ადმინისტრატორი" : isIntern ? "სტაჟიორი" : "თანამშრომელი"}
                </Badge>
              </div>
            </div>

            <form onSubmit={handleSave} className="grid gap-5">
              <FormField label="სახელი" htmlFor="full_name">
                <Input
                  id="full_name"
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="თქვენი სახელი"
                />
              </FormField>
              <FormField
                label="ელფოსტა"
                htmlFor="email"
                hint="ელფოსტა თქვენი Google ანგარიშიდან მოდის და აქ მისი შეცვლა შეუძლებელია."
              >
                <Input id="email" value={profile.email} disabled readOnly />
              </FormField>
              <div>
                <Button type="submit" disabled={!dirty || updateName.isPending}>
                  {updateName.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
                  ცვლილებების შენახვა
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">შესვლა და უსაფრთხოება</CardTitle>
            <CardDescription>შესული ხართ Google-ით.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoRow icon={Mail} label="Google ანგარიში" value={profile.email} />
            <InfoRow icon={CalendarDays} label="წევრია" value={formatDate(profile.created_at)} />
            <InfoRow
              icon={Clock3}
              label="შემდეგი სავალდებულო შესვლა"
              value={
                sessionExpiresAt
                  ? formatDate(sessionExpiresAt, { withTime: true })
                  : "დაახლოებით 30 დღეში"
              }
            />
            <p className="rounded-xl bg-secondary/70 p-3 text-xs leading-relaxed text-muted-foreground">
              ამ მოწყობილობაზე სისტემაში რჩებით. უსაფრთხოებისთვის LUMEN ყოველ 30 დღეში ერთხელ
              გთხოვთ Google ანგარიშის დადასტურებას.
            </p>
            <Button variant="outline" className="w-full" onClick={() => void signOut()}>
              <LogOut data-icon="inline-start" />
              გასვლა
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
