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
import { useT } from "@/lib/i18n"
import { useAuth } from "@/providers/auth-provider"

export function ProfilePage() {
  const { profile, isAdmin, isIntern, signOut, sessionExpiresAt } = useAuth()
  const updateName = useUpdateOwnName()
  const t = useT()
  const [name, setName] = useState(profile?.full_name ?? "")

  if (!profile) return null

  const dirty = name.trim() !== (profile.full_name ?? "")

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length > 120) {
      toast.error(t("სახელი ძალიან გრძელია", "Name is too long"), {
        description: t("გამოიყენეთ მაქსიმუმ 120 სიმბოლო.", "Use at most 120 characters."),
      })
      return
    }
    try {
      await updateName.mutateAsync({ id: profile.id, fullName: name })
      toast.success(t("პროფილი განახლდა", "Profile updated"))
    } catch (error) {
      toast.error(t("პროფილის განახლება ვერ მოხერხდა", "Couldn't update profile"), {
        description: errorMessage(error),
      })
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("ანგარიში", "Account")}
        title={t("პროფილი და პარამეტრები", "Profile & settings")}
        description={t("თქვენი LUMEN ანგარიშის მონაცემები.", "Your LUMEN account details.")}
      />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">{t("პირადი ინფორმაცია", "Personal information")}</CardTitle>
            <CardDescription>
              {t("ასე გხედავენ კოლეგები პლატფორმაზე.", "This is how colleagues see you on the platform.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex items-center gap-4">
              <UserAvatar profile={profile} className="size-14" />
              <div>
                <p className="font-semibold">{profile.full_name || t("LUMEN-ის წევრი", "LUMEN member")}</p>
                <Badge
                  variant="outline"
                  className={isAdmin ? "mt-1 border-lumen/50 bg-lumen-soft text-lumen-strong" : "mt-1"}
                >
                  {isAdmin ? <ShieldCheck /> : null}
                  {isAdmin
                    ? t("ადმინისტრატორი", "Administrator")
                    : isIntern
                      ? t("სტაჟიორი", "Intern")
                      : t("თანამშრომელი", "Staff member")}
                </Badge>
              </div>
            </div>

            <form onSubmit={handleSave} className="grid gap-5">
              <FormField label={t("სახელი", "Name")} htmlFor="full_name">
                <Input
                  id="full_name"
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("თქვენი სახელი", "Your name")}
                />
              </FormField>
              <FormField
                label={t("ელფოსტა", "Email")}
                htmlFor="email"
                hint={t(
                  "ელფოსტა თქვენი Google ანგარიშიდან მოდის და აქ მისი შეცვლა შეუძლებელია.",
                  "Your email comes from your Google account and can't be changed here."
                )}
              >
                <Input id="email" value={profile.email} disabled readOnly />
              </FormField>
              <div>
                <Button type="submit" disabled={!dirty || updateName.isPending}>
                  {updateName.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
                  {t("ცვლილებების შენახვა", "Save changes")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base font-semibold">{t("შესვლა და უსაფრთხოება", "Sign-in & security")}</CardTitle>
            <CardDescription>{t("შესული ხართ Google-ით.", "You're signed in with Google.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoRow icon={Mail} label={t("Google ანგარიში", "Google account")} value={profile.email} />
            <InfoRow icon={CalendarDays} label={t("გაწევრიანდა", "Member since")} value={formatDate(profile.created_at)} />
            <InfoRow
              icon={Clock3}
              label={t("შემდეგი სავალდებულო შესვლა", "Next required sign-in")}
              value={
                sessionExpiresAt
                  ? formatDate(sessionExpiresAt, { withTime: true })
                  : t("დაახლოებით 30 დღეში", "In about 30 days")
              }
            />
            <p className="rounded-xl bg-secondary/70 p-3 text-xs leading-relaxed text-muted-foreground">
              {t(
                "ამ მოწყობილობაზე სისტემაში რჩებით. უსაფრთხოებისთვის LUMEN ყოველ 30 დღეში ერთხელ გთხოვთ Google ანგარიშის დადასტურებას.",
                "You stay signed in on this device. For security, LUMEN asks you to confirm your Google account once every 30 days."
              )}
            </p>
            <Button variant="outline" className="w-full" onClick={() => void signOut()}>
              <LogOut data-icon="inline-start" />
              {t("გასვლა", "Sign out")}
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
